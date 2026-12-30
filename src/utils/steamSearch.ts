// Live Steam store search fallback for games missing from the built-in
// catalog snapshot. Results become real Game objects (persisted via
// customGames) so details/collection work end-to-end after reload.
import type { Game } from "../types/gamevault";

export interface SteamSearchItem {
  id: number;
  name: string;
  tinyImage: string | null;
  price: { final: number; currency: string } | null;
}

export function parseSteamSearchResponse(data: unknown): SteamSearchItem[] {
  if (!data || typeof data !== "object") return [];
  const items = (data as { items?: unknown }).items;
  if (!Array.isArray(items)) return [];
  const out: SteamSearchItem[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { id?: unknown }).id;
    const name = (item as { name?: unknown }).name;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) continue;
    if (typeof name !== "string" || !name.trim()) continue;
    const tiny = (item as { tiny_image?: unknown }).tiny_image;
    const price = (item as { price?: unknown }).price as
      | { final?: unknown; currency?: unknown }
      | null
      | undefined;
    out.push({
      id,
      name: name.trim(),
      tinyImage:
        typeof tiny === "string" && tiny.startsWith("https://") ? tiny : null,
      price:
        price && typeof price.final === "number"
          ? { final: price.final, currency: String(price.currency || "USD") }
          : null,
    });
  }
  return out;
}

export interface SteamGameInfo {
  name?: string | null;
  genre?: string | null;
  releaseYear?: number | null;
  developer?: string | null;
  publisher?: string | null;
  description?: string | null;
  header?: string | null;
  capsule?: string | null;
}

export function buildSteamGame(item: SteamSearchItem, info?: SteamGameInfo): Game {
  const appId = item.id;
  return {
    id: `steam-${appId}`,
    title: info?.name || item.name,
    steamAppId: appId,
    cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900_2x.jpg`,
    headerImage:
      info?.header ||
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
    releaseYear: info?.releaseYear || new Date().getFullYear(),
    genre: info?.genre || "Game",
    // Live search carries no review score; 0 = not rated.
    rating: 0,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    // Unknown until the user actually adds it to their collection.
    dateAdded: "",
    developer: info?.developer || "",
    publisher: info?.publisher || info?.developer || "",
    platforms: ["PC"],
    description:
      info?.description ||
      `${item.name} on Steam. Added to GameVault from live Steam search.`,
    inCollection: false,
  };
}

export async function fetchSteamSearch(query: string): Promise<SteamSearchItem[]> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) return [];
    return parseSteamSearchResponse(await res.json());
  } catch {
    return [];
  }
}

export async function fetchSteamGameInfo(appId: number): Promise<SteamGameInfo> {
  try {
    const res = await fetch(`/api/artwork?appId=${appId}`);
    if (!res.ok) return {};
    const data = (await res.json()) as {
      header?: string | null;
      capsule?: string | null;
      info?: SteamGameInfo | null;
    };
    return { ...(data.info || {}), header: data.header, capsule: data.capsule };
  } catch {
    return {};
  }
}
