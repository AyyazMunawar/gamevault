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

/**
 * `sizes` presets for GameCover. Cards render a few hundred CSS px
 * wide, so the browser picks the 600w variant (even on retina);
 * heroes span the viewport and get the 1200w variant.
 */
export const IMAGE_SIZES = {
  card: "(max-width: 640px) 50vw, 320px",
  hero: "100vw",
} as const;

/**
 * Responsive srcSet for Steam portrait covers: library_600x900.jpg is
 * 600x900, library_600x900_2x.jpg is 1200x1800. Returns undefined for
 * anything else (wide artwork, real screenshots, custom covers) so
 * those keep loading exactly as before — screenshots in particular
 * must pass through untouched.
 */
export function steamCoverSrcSet(
  src: string | undefined | null
): string | undefined {
  if (!src || !isPortraitArtwork(src)) return undefined;
  const appId = extractSteamAppId(src);
  if (!appId) return undefined;
  return [
    `${STEAM_CDN}/${appId}/library_600x900.jpg 600w`,
    `${STEAM_CDN}/${appId}/library_600x900_2x.jpg 1200w`,
  ].join(", ");
}

/** The 600x900 variant URL for a portrait cover, else the URL itself. */
export function steamCoverSmallUrl(src: string): string {
  const appId = extractSteamAppId(src);
  if (!appId || !isPortraitArtwork(src)) return src;
  return `${STEAM_CDN}/${appId}/library_600x900.jpg`;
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

// --- Hashed-path artwork fallback (/api/artwork) ---
// New/upcoming games often have NO image at predictable CDN paths; their
// header/capsule live at hashed store_item_assets paths. When the normal
// chain exhausts, GameCover lazily asks the proxy for the real URLs.

export interface GameArtwork {
  header: string | null;
  capsule: string | null;
  screenshots: GameScreenshot[];
}

export const ARTWORK_CACHE_PREFIX = "gamevault-artwork-";
export const ARTWORK_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const httpsOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.startsWith("https://") ? value : null;

/** Parse the /api/artwork response defensively. */
export function parseArtworkResponse(data: unknown): GameArtwork {
  if (!data || typeof data !== "object") {
    return { header: null, capsule: null, screenshots: [] };
  }
  const record = data as Record<string, unknown>;
  return {
    header: httpsOrNull(record.header),
    capsule: httpsOrNull(record.capsule),
    screenshots: parseScreenshotsResponse(record),
  };
}

/** Ordered display URLs from artwork: header first, then capsule, then a screenshot. */
export function artworkImageUrls(artwork: GameArtwork): string[] {
  const urls: string[] = [];
  for (const url of [
    artwork.header,
    artwork.capsule,
    artwork.screenshots[0]?.full,
    artwork.screenshots[0]?.thumb,
  ]) {
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

interface CachedArtwork {
  savedAt: number;
  artwork: GameArtwork;
}

export function readArtworkCache(
  storage: Pick<Storage, "getItem">,
  appId: string | number,
  now: number = Date.now()
): GameArtwork | null {
  try {
    const raw = storage.getItem(`${ARTWORK_CACHE_PREFIX}${appId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedArtwork;
    if (
      typeof parsed?.savedAt !== "number" ||
      now - parsed.savedAt > ARTWORK_CACHE_TTL_MS
    ) {
      return null;
    }
    return parseArtworkResponse(parsed.artwork);
  } catch {
    return null;
  }
}

export function writeArtworkCache(
  storage: Pick<Storage, "setItem">,
  appId: string | number,
  artwork: GameArtwork,
  now: number = Date.now()
): void {
  try {
    const payload: CachedArtwork = { savedAt: now, artwork };
    storage.setItem(`${ARTWORK_CACHE_PREFIX}${appId}`, JSON.stringify(payload));
  } catch {
    // Storage full/blocked: artwork still works for this session.
  }
}

const artworkMemoryCache = new Map<string, GameArtwork>();
const artworkInFlight = new Map<string, Promise<GameArtwork>>();

// Small concurrency cap so a grid full of missing covers does not fire
// dozens of proxy requests at once.
const MAX_ARTWORK_REQUESTS = 4;
let activeArtworkRequests = 0;
const artworkQueue: Array<() => void> = [];

function acquireArtworkSlot(): Promise<void> {
  if (activeArtworkRequests < MAX_ARTWORK_REQUESTS) {
    activeArtworkRequests += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    artworkQueue.push(() => {
      activeArtworkRequests += 1;
      resolve();
    });
  });
}

function releaseArtworkSlot(): void {
  activeArtworkRequests -= 1;
  const next = artworkQueue.shift();
  if (next) next();
}

/**
 * Real header/capsule/screenshot URLs via /api/artwork. Deduped in-flight,
 * cached in memory + localStorage (7 days). Resolves to empty artwork when
 * unavailable so callers keep their placeholder.
 */
export function fetchGameArtwork(
  appId: string | number
): Promise<GameArtwork> {
  const key = String(appId);
  const inMemory = artworkMemoryCache.get(key);
  if (inMemory) return Promise.resolve(inMemory);
  const pending = artworkInFlight.get(key);
  if (pending) return pending;

  if (typeof localStorage !== "undefined") {
    const cached = readArtworkCache(localStorage, key);
    if (cached && artworkImageUrls(cached).length > 0) {
      artworkMemoryCache.set(key, cached);
      return Promise.resolve(cached);
    }
  }

  const request = (async (): Promise<GameArtwork> => {
    await acquireArtworkSlot();
    try {
      const response = await fetch(`/api/artwork?appId=${key}`);
      const artwork = response.ok
        ? parseArtworkResponse(await response.json())
        : { header: null, capsule: null, screenshots: [] };
      // Only cache real results; empty may be transient (local dev).
      if (artworkImageUrls(artwork).length > 0) {
        artworkMemoryCache.set(key, artwork);
        if (typeof localStorage !== "undefined") {
          writeArtworkCache(localStorage, key, artwork);
        }
      }
      return artwork;
    } catch {
      return { header: null, capsule: null, screenshots: [] };
    } finally {
      releaseArtworkSlot();
      artworkInFlight.delete(key);
    }
  })();

  artworkInFlight.set(key, request);
  return request;
}
