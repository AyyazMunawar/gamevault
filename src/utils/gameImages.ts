// Steam artwork URL building, fallback chains, and real-screenshot
// fetching/caching. Pure helpers are unit-tested in tests/gameImages.test.ts.

export interface GameScreenshot {
  full: string;
  thumb: string;
}

const STEAM_CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps";

/** Portrait cover candidates, highest quality first (1200x1800 -> 600x900). */
export function steamCoverCandidates(appId: string | number): string[] {
  return [
    `${STEAM_CDN}/${appId}/library_600x900_2x.jpg`,
    `${STEAM_CDN}/${appId}/library_600x900.jpg`,
    `${STEAM_CDN}/${appId}/capsule_616x353.jpg`,
    `${STEAM_CDN}/${appId}/header.jpg`,
  ];
}

/** Wide artwork candidates, highest quality first. */
export function steamWideCandidates(appId: string | number): string[] {
  return [
    `${STEAM_CDN}/${appId}/library_hero.jpg`,
    `${STEAM_CDN}/${appId}/capsule_616x353.jpg`,
    `${STEAM_CDN}/${appId}/header.jpg`,
    `${STEAM_CDN}/${appId}/library_600x900_2x.jpg`,
    `${STEAM_CDN}/${appId}/library_600x900.jpg`,
  ];
}

export function extractSteamAppId(url: string | undefined | null): string | null {
  if (!url) return null;
  return url.match(/steam\/apps\/(\d+)\//)?.[1] ?? null;
}

const PORTRAIT_FILES = ["library_600x900_2x.jpg", "library_600x900.jpg"];

/**
 * Ordered, de-duplicated fallback chain for a game image. Steam artwork
 * expands to the full quality-ordered chain for its orientation; any other
 * URL (custom cover, real screenshot) is tried as-is, then the fallback.
 */
export function imageCandidates(
  src: string,
  fallbackSrc?: string
): string[] {
  const urls: string[] = [];
  const push = (url?: string) => {
    if (url && !urls.includes(url)) urls.push(url);
  };

  const appId = extractSteamAppId(src) ?? extractSteamAppId(fallbackSrc);
  // Real screenshots (ss_<hash> paths) must pass through untouched;
  // only named artwork files expand into the quality chain. Otherwise
  // every screenshot would be replaced by the same hero artwork.
  const ARTWORK_FILES = [
    "library_600x900_2x.jpg",
    "library_600x900.jpg",
    "library_hero.jpg",
    "capsule_616x353.jpg",
    "header.jpg",
  ];
  const isSteamArtwork = ARTWORK_FILES.some((file) => src.includes(file));
  if (appId && isSteamArtwork) {
    const portrait = PORTRAIT_FILES.some((file) => src.includes(file));
    const chain = portrait
      ? steamCoverCandidates(appId)
      : steamWideCandidates(appId);
    // Keep the requested URL first only if it is the best of its chain;
    // otherwise start from the highest-quality variant.
    for (const url of chain) push(url);
    push(src);
  } else {
    push(src);
  }

  if (appId && fallbackSrc && extractSteamAppId(fallbackSrc)) {
    const portrait = PORTRAIT_FILES.some((file) =>
      fallbackSrc.includes(file)
    );
    const chain = portrait
      ? steamCoverCandidates(appId)
      : steamWideCandidates(appId);
    for (const url of chain) push(url);
  }
  push(fallbackSrc);
  return urls;
}

export function isPortraitArtwork(url: string): boolean {
  return PORTRAIT_FILES.some((file) => url.includes(file));
}

/** Parse the /api/screenshots response (or raw Steam shape) defensively. */
export function parseScreenshotsResponse(data: unknown): GameScreenshot[] {
  if (!data || typeof data !== "object") return [];
  const list = (data as { screenshots?: unknown }).screenshots;
  if (!Array.isArray(list)) return [];
  const shots: GameScreenshot[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const full = (item as { full?: unknown }).full;
    const thumb = (item as { thumb?: unknown }).thumb;
    if (typeof full !== "string" || !full.startsWith("https://")) continue;
    if (shots.some((shot) => shot.full === full)) continue;
    shots.push({
      full,
      thumb:
        typeof thumb === "string" && thumb.startsWith("https://")
          ? thumb
          : full,
    });
    if (shots.length >= 8) break;
  }
  return shots;
}

// --- Screenshot cache (memory + localStorage, 7-day TTL) ---

export const SCREENSHOT_CACHE_PREFIX = "gamevault-screenshots-";
export const SCREENSHOT_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedScreenshots {
  savedAt: number;
  screenshots: GameScreenshot[];
}

export function readScreenshotCache(
  storage: Pick<Storage, "getItem">,
  appId: string | number,
  now: number = Date.now()
): GameScreenshot[] | null {
  try {
    const raw = storage.getItem(`${SCREENSHOT_CACHE_PREFIX}${appId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedScreenshots;
    if (
      typeof parsed?.savedAt !== "number" ||
      now - parsed.savedAt > SCREENSHOT_CACHE_TTL_MS
    ) {
      return null;
    }
    return parseScreenshotsResponse(parsed);
  } catch {
    return null;
  }
}

export function writeScreenshotCache(
  storage: Pick<Storage, "setItem">,
  appId: string | number,
  screenshots: GameScreenshot[],
  now: number = Date.now()
): void {
  try {
    const payload: CachedScreenshots = { savedAt: now, screenshots };
    storage.setItem(
      `${SCREENSHOT_CACHE_PREFIX}${appId}`,
      JSON.stringify(payload)
    );
  } catch {
    // Storage full/blocked: screenshots still work for this session.
  }
}

const memoryCache = new Map<string, GameScreenshot[]>();

/**
 * Real per-game screenshots via the Vercel proxy (/api/screenshots).
 * Resolves to [] when unavailable (local dev, age-gated, no screenshots)
 * so callers can fall back to artwork.
 */
export async function fetchGameScreenshots(
  appId: string | number
): Promise<GameScreenshot[]> {
  const key = String(appId);
  const inMemory = memoryCache.get(key);
  if (inMemory) return inMemory;

  if (typeof localStorage !== "undefined") {
    const cached = readScreenshotCache(localStorage, key);
    if (cached) {
      memoryCache.set(key, cached);
      return cached;
    }
  }

  let shots: GameScreenshot[] = [];
  try {
    const response = await fetch(`/api/screenshots?appId=${key}`);
    if (response.ok) {
      shots = parseScreenshotsResponse(await response.json());
    }
  } catch {
    shots = [];
  }

  // Only cache real results; an empty answer may be a transient failure
  // (e.g. local dev without serverless functions) worth retrying later.
  if (shots.length > 0) {
    memoryCache.set(key, shots);
    if (typeof localStorage !== "undefined") {
      writeScreenshotCache(localStorage, key, shots);
    }
  }
  return shots;
}
