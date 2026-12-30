// Keyless paste-list import: parse a pasted list of game titles (or a
// Steam profile games XML/HTML paste) and match titles against the
// catalog. No Steam account or API key needed.
import type { Game, GameStatus, GameVaultDataPayload } from "../types/gamevault";
import {
  expandSearchQuery,
  matchesSearch,
  searchAliasesForTitle,
} from "./search";

export interface PastedEntry {
  title: string;
  appId?: number;
}

export interface PasteMatch {
  entry: PastedEntry;
  game: Game | null;
}

const ENTITY: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|apos|#39);/g, (m) => ENTITY[m] ?? m);
}

/** Parse Steam games XML (<game><appID>..</appID><name>..</name>) or HTML. */
export function parseSteamGamesPaste(text: string): PastedEntry[] {
  const entries: PastedEntry[] = [];
  const seen = new Set<number>();
  const xmlRe =
    /<appID>(\d+)<\/appID>[\s\S]*?<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/gi;
  let m: RegExpExecArray | null;
  while ((m = xmlRe.exec(text))) {
    const appId = Number(m[1]);
    const title = decodeEntities(m[2].trim());
    if (title && !seen.has(appId)) {
      seen.add(appId);
      entries.push({ title, appId });
    }
  }
  if (entries.length) return entries;
  // HTML: links to store.steampowered.com/app/<id>/<slug>/ or
  // steamcommunity.com/app/<id>, title from link text or slug.
  const htmlRe =
    /(?:store\.steampowered\.com|steamcommunity\.com)\/app\/(\d+)(?:\/([^/"'<>\s]+))?[^>]*>([^<]*)/gi;
  while ((m = htmlRe.exec(text))) {
    const appId = Number(m[1]);
    if (seen.has(appId)) continue;
    const linkText = decodeEntities((m[3] || "").trim());
    const slugTitle = (m[2] || "").replace(/_/g, " ").trim();
    const title = linkText || slugTitle;
    if (title) {
      seen.add(appId);
      entries.push({ title, appId });
    }
  }
  return entries;
}

/** Parse a plain title list: lines, commas or semicolons; strip bullets. */
export function parseTitleList(text: string): PastedEntry[] {
  const steam = parseSteamGamesPaste(text);
  if (steam.length) return steam;
  const seen = new Set<string>();
  const entries: PastedEntry[] = [];
  for (const raw of text.split(/[\n\r;,]+/)) {
    let title = raw.trim();
    title = title.replace(/^[-*•·>]+\s*/, "");
    title = title.replace(/^\d+\s*[.)\-:]\s*/, "");
    title = title.replace(/^["'“”]+|["'“”]+$/g, "").trim();
    // Drop trailing "(12.5 hrs)" / "- 12 hours played" style suffixes.
    title = title.replace(/\s*[-–(]\s*[\d.,]+\s*(h|hr|hrs|hours?)\b.*$/i, "").trim();
    if (!title || title.length < 2) continue;
    const key = normalizeTitle(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    entries.push({ title });
  }
  return entries;
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const EDITION_WORDS =
  /\b(game of the year|goty|definitive|complete|ultimate|enhanced|remastered|deluxe|gold|anniversary|special|directors cut|edition|collection|bundle|hd)\b/g;

function stripEdition(normalized: string): string {
  return normalized.replace(EDITION_WORDS, " ").replace(/\s+/g, " ").trim();
}

export function matchTitleToGame(
  entry: PastedEntry,
  games: Game[]
): Game | null {
  if (entry.appId) {
    const byApp = games.find((g) => g.steamAppId === entry.appId);
    if (byApp) return byApp;
  }
  const target = normalizeTitle(entry.title);
  if (!target) return null;
  let best: Game | null = null;
  let bestScore = 0;
  for (const game of games) {
    const norm = normalizeTitle(game.title);
    let score = 0;
    if (norm === target) score = 100;
    else if (stripEdition(norm) === stripEdition(target) && stripEdition(target))
      score = 90;
    else if (
      matchesSearch(`${game.title} ${searchAliasesForTitle(game.title)}`, entry.title)
    ) {
      // Alias/token match, but require most title tokens covered so
      // "gta" alone does not match every GTA game equally well.
      const titleTokens = norm.split(" ").filter((t) => t.length > 2);
      const expanded = expandSearchQuery(entry.title).join(" ");
      const covered = titleTokens.filter(
        (t) => expanded.includes(t) || target.includes(t)
      ).length;
      if (titleTokens.length && covered / titleTokens.length >= 0.6) score = 80;
    }
    else if (norm.includes(target) || target.includes(norm)) {
      // Prefer closer length to avoid "Doom" matching "Doom Eternal".
      const ratio =
        Math.min(norm.length, target.length) /
        Math.max(norm.length, target.length);
      if (ratio >= 0.6) score = 50 + ratio * 20;
    }
    if (score > bestScore) {
      bestScore = score;
      best = game;
      if (score === 100) break;
    }
  }
  return bestScore >= 60 ? best : null;
}

export function matchPastedEntries(
  entries: PastedEntry[],
  games: Game[]
): PasteMatch[] {
  return entries.map((entry) => ({
    entry,
    game: matchTitleToGame(entry, games),
  }));
}

export interface PasteImportStats {
  added: number;
  alreadyInCollection: number;
  registered: number;
}

/** Merge matched games into the payload: dedupe, status, "Imported" tag. */
export function mergePastedGames(
  payload: GameVaultDataPayload,
  games: Game[],
  knownIds: Set<string>,
  status: Exclude<GameStatus, "catalog">
): { payload: GameVaultDataPayload; stats: PasteImportStats } {
  const collection = new Set(payload.collectionIds);
  const customGames = [...payload.customGames];
  const customIds = new Set(customGames.map((g) => g.id));
  const nextStatus = { ...payload.status };
  const tagsByGame = { ...payload.tagsByGame };
  let added = 0;
  let alreadyInCollection = 0;
  let registered = 0;
  const seen = new Set<string>();
  for (const game of games) {
    if (seen.has(game.id)) continue;
    seen.add(game.id);
    if (!knownIds.has(game.id) && !customIds.has(game.id)) {
      customGames.push(game);
      customIds.add(game.id);
      registered += 1;
    }
    if (collection.has(game.id)) {
      alreadyInCollection += 1;
    } else {
      collection.add(game.id);
      added += 1;
      if (!nextStatus[game.id] || nextStatus[game.id] === "catalog") {
        nextStatus[game.id] = status;
      }
    }
    const tags = tagsByGame[game.id] ?? [];
    if (!tags.includes("Imported")) {
      tagsByGame[game.id] = [...tags, "Imported"];
    }
  }
  return {
    payload: {
      ...payload,
      collectionIds: [...collection],
      customGames,
      status: nextStatus,
      tagsByGame,
    },
    stats: { added, alreadyInCollection, registered },
  };
}
