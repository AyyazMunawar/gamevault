// Steam library import: profile-input parsing, the /api/steam-library
// response shape, and the pure merge that folds an imported library
// into the vault payload. Merge rules:
// - Match by Steam appId against catalog + custom games; unknown games
//   are registered as persisted custom games (id `steam-<appId>`).
// - Every imported game joins the collection; hours become
//   max(existing, Steam hours) so a re-import never lowers playtime.
// - Status: games already in the collection keep their status; new
//   games with >10h on record start as "playing", the rest "backlog".
// - ownedPlatform defaults to "PC" (only when unset) and a "Steam"
//   tag is added without dropping existing tags.
import type {
  Game,
  GameStatus,
  GameVaultDataPayload,
} from "../types/gamevault";
import { deriveStatusDates, sanitizeGameTags } from "./storage";
import { buildSteamGame } from "./steamSearch";

export interface SteamProfileRef {
  kind: "steamid" | "vanity";
  value: string;
}

export interface SteamLibraryGame {
  appId: number;
  name: string;
  hours: number;
}

export interface SteamLibraryResult {
  games: SteamLibraryGame[];
  count: number;
  totalHours: number;
  profile: SteamProfileRef;
}

export type SteamLibraryErrorCode =
  | "invalid_input"
  | "profile_private"
  | "profile_not_found"
  | "upstream_error"
  | "upstream_blocked"
  | "network_error";

export class SteamLibraryError extends Error {
  code: SteamLibraryErrorCode;
  constructor(code: SteamLibraryErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

const STEAM_ID_RE = /^\d{17}$/;
const VANITY_RE = /^[A-Za-z0-9_-]{2,32}$/;

/**
 * Parse a pasted Steam profile URL, vanity name, or SteamID64.
 * Mirrors the server-side validation in api/steam-library.js.
 */
export function parseSteamProfileInput(raw: string): SteamProfileRef | null {
  if (typeof raw !== "string") return null;
  const input = raw.trim();
  if (!input || input.length > 200) return null;

  if (STEAM_ID_RE.test(input)) return { kind: "steamid", value: input };
  if (VANITY_RE.test(input)) return { kind: "vanity", value: input };

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (
    url.hostname !== "steamcommunity.com" &&
    url.hostname !== "www.steamcommunity.com"
  ) {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  if (parts[0] === "profiles" && STEAM_ID_RE.test(parts[1])) {
    return { kind: "steamid", value: parts[1] };
  }
  if (parts[0] === "id" && VANITY_RE.test(parts[1])) {
    return { kind: "vanity", value: parts[1] };
  }
  return null;
}

export function parseSteamLibraryResponse(
  data: unknown
): SteamLibraryGame[] {
  if (!data || typeof data !== "object") return [];
  const games = (data as { games?: unknown }).games;
  if (!Array.isArray(games)) return [];
  const byAppId = new Map<number, SteamLibraryGame>();
  for (const item of games) {
    if (!item || typeof item !== "object") continue;
    const appId = (item as { appId?: unknown }).appId;
    const name = (item as { name?: unknown }).name;
    const hours = (item as { hours?: unknown }).hours;
    if (typeof appId !== "number" || !Number.isInteger(appId) || appId <= 0) {
      continue;
    }
    if (typeof name !== "string" || !name.trim()) continue;
    const cleanHours =
      typeof hours === "number" && Number.isFinite(hours) && hours > 0
        ? hours
        : 0;
    const existing = byAppId.get(appId);
    if (!existing || cleanHours > existing.hours) {
      byAppId.set(appId, { appId, name: name.trim(), hours: cleanHours });
    }
  }
  return [...byAppId.values()].sort(
    (a, b) => b.hours - a.hours || a.name.localeCompare(b.name)
  );
}

export async function fetchSteamLibrary(
  input: string
): Promise<SteamLibraryResult> {
  const profile = parseSteamProfileInput(input);
  if (!profile) {
    throw new SteamLibraryError(
      "invalid_input",
      "Enter a Steam profile URL, vanity name, or 17-digit SteamID64."
    );
  }
  let res: Response;
  try {
    res = await fetch(
      `/api/steam-library?profile=${encodeURIComponent(profile.value)}`
    );
  } catch {
    throw new SteamLibraryError(
      "network_error",
      "Could not reach the GameVault server. Check your connection and try again."
    );
  }
  const data = (await res.json().catch(() => null)) as {
    error?: string;
    code?: string;
  } | null;
  if (!res.ok) {
    const code = (data?.code as SteamLibraryErrorCode) || "upstream_error";
    throw new SteamLibraryError(
      code,
      data?.error || "Steam import failed. Try again in a minute."
    );
  }
  const games = parseSteamLibraryResponse(data);
  return {
    games,
    count: games.length,
    totalHours:
      Math.round(games.reduce((sum, game) => sum + game.hours, 0) * 10) / 10,
    profile,
  };
}

export interface SteamImportStats {
  total: number;
  /** Games newly added to the collection. */
  added: number;
  /** Games already in the collection whose record was refreshed. */
  updated: number;
  /** Unknown games registered as new custom (steam-*) games. */
  registered: number;
  /** Imported games matched to the built-in catalog. */
  catalogMatches: number;
}

export interface SteamImportOutcome {
  payload: GameVaultDataPayload;
  stats: SteamImportStats;
}

/** Hours above which a newly imported game starts as "playing". */
export const STEAM_PLAYING_HOURS_THRESHOLD = 10;

export function mergeSteamLibrary(
  payload: GameVaultDataPayload,
  steamGames: SteamLibraryGame[],
  knownGames: Game[],
  today?: string
): SteamImportOutcome {
  const byAppId = new Map<number, Game>();
  for (const game of knownGames) {
    if (game.steamAppId && !byAppId.has(game.steamAppId)) {
      byAppId.set(game.steamAppId, game);
    }
  }
  for (const game of payload.customGames) {
    if (game.steamAppId && !byAppId.has(game.steamAppId)) {
      byAppId.set(game.steamAppId, game);
    }
  }
  const customIds = new Set(payload.customGames.map((game) => game.id));
  const collectionSet = new Set(payload.collectionIds);

  const next: GameVaultDataPayload = {
    ...payload,
    collectionIds: [...payload.collectionIds],
    customGames: [...payload.customGames],
    status: { ...payload.status },
    hours: { ...payload.hours },
    ownedPlatform: { ...payload.ownedPlatform },
    tagsByGame: { ...payload.tagsByGame },
    startedAt: { ...payload.startedAt },
  };

  const stats: SteamImportStats = {
    total: 0,
    added: 0,
    updated: 0,
    registered: 0,
    catalogMatches: 0,
  };
  const seenAppIds = new Set<number>();

  for (const steamGame of steamGames) {
    if (seenAppIds.has(steamGame.appId)) continue;
    seenAppIds.add(steamGame.appId);
    stats.total += 1;

    let game = byAppId.get(steamGame.appId);
    if (!game) {
      game = buildSteamGame({
        id: steamGame.appId,
        name: steamGame.name,
        tinyImage: null,
        price: null,
      });
      byAppId.set(steamGame.appId, game);
      if (!customIds.has(game.id)) {
        next.customGames.push(game);
        customIds.add(game.id);
        stats.registered += 1;
      }
    } else if (!customIds.has(game.id)) {
      stats.catalogMatches += 1;
    }

    const alreadyCollected = collectionSet.has(game.id);
    if (alreadyCollected) stats.updated += 1;
    else {
      stats.added += 1;
      collectionSet.add(game.id);
      next.collectionIds.push(game.id);
    }

    const existingHours =
      next.hours[game.id] ?? (alreadyCollected ? game.hoursPlayed || 0 : 0);
    next.hours[game.id] = Math.max(existingHours, steamGame.hours);

    const existingStatus = next.status[game.id];
    let status: Exclude<GameStatus, "catalog">;
    if (alreadyCollected && existingStatus && existingStatus !== "catalog") {
      status = existingStatus;
    } else if (
      !alreadyCollected &&
      existingStatus &&
      existingStatus !== "catalog"
    ) {
      status = existingStatus;
    } else {
      status =
        steamGame.hours > STEAM_PLAYING_HOURS_THRESHOLD
          ? "playing"
          : "backlog";
    }
    next.status[game.id] = status;
    const autoDates = deriveStatusDates(
      { startedAt: next.startedAt[game.id] },
      status,
      today
    );
    if (autoDates.startedAt) next.startedAt[game.id] = autoDates.startedAt;

    if (!next.ownedPlatform[game.id]) {
      next.ownedPlatform[game.id] = "PC";
    }
    next.tagsByGame[game.id] = sanitizeGameTags([
      ...(next.tagsByGame[game.id] ?? []),
      "Steam",
    ]);
  }

  return { payload: next, stats };
}
