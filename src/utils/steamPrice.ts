// Steam price client (Phase F): talks to /api/price, caches results
// for 6 hours (memory + localStorage), and powers the wishlist
// price-drop check. Prices come from Steam via the proxy: Pakistan
// region (PKR) when Steam offers it, otherwise US (USD) — the
// response's `region`/`currency` say which, and the UI shows the
// formatted string Steam sent, never a converted guess.
import type { Game, LastSeenPrice } from "../types/gamevault";

export interface SteamPrice {
  isFree: boolean;
  currency: string | null;
  /** Minor units (paisa/cents). */
  initial: number;
  final: number;
  discountPercent: number;
  initialFormatted: string;
  finalFormatted: string;
  region: string | null;
}

export const PRICE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_KEY = "gamevault-price-cache-v1";
/** Cap wishlist price checks per app load so we never hammer Steam. */
export const WISHLIST_CHECK_LIMIT = 20;

interface CacheEntry {
  price: SteamPrice | null;
  fetchedAt: number;
}

const memoryCache = new Map<number, CacheEntry>();

function readStoredCache(): Record<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, CacheEntry>)
      : {};
  } catch {
    return {};
  }
}

function writeStoredCache(appId: number, entry: CacheEntry): void {
  try {
    const cache = readStoredCache();
    cache[String(appId)] = entry;
    // Keep the stored cache bounded (drop oldest beyond 200 entries).
    const keys = Object.keys(cache);
    if (keys.length > 200) {
      keys
        .sort((a, b) => (cache[a].fetchedAt || 0) - (cache[b].fetchedAt || 0))
        .slice(0, keys.length - 200)
        .forEach((key) => delete cache[key]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Cache is best-effort; a full/blocked storage just means refetch.
  }
}

/** Validate/normalize an /api/price response body. */
export function parsePriceResponse(body: unknown): SteamPrice | null {
  if (!body || typeof body !== "object") return null;
  const price = (body as { price?: unknown }).price;
  if (!price || typeof price !== "object") return null;
  const rec = price as Record<string, unknown>;
  const final = Number(rec.final);
  if (!Number.isFinite(final) || final < 0) return null;
  const initial = Number(rec.initial);
  return {
    isFree: rec.isFree === true || final === 0,
    currency: typeof rec.currency === "string" ? rec.currency : null,
    initial: Number.isFinite(initial) && initial >= final ? initial : final,
    final,
    discountPercent: Math.min(
      100,
      Math.max(0, Math.round(Number(rec.discountPercent) || 0))
    ),
    initialFormatted:
      typeof rec.initialFormatted === "string" ? rec.initialFormatted : "",
    finalFormatted:
      typeof rec.finalFormatted === "string" ? rec.finalFormatted : "",
    region: typeof rec.region === "string" ? rec.region : null,
  };
}

export function formatPrice(price: SteamPrice): string {
  if (price.isFree) return "Free to play";
  if (price.finalFormatted) return price.finalFormatted;
  const amount = (price.final / 100).toFixed(2);
  return price.currency ? `${price.currency} ${amount}` : amount;
}

export async function fetchSteamPrice(
  appId: number,
  fetcher: typeof fetch = fetch,
  now: number = Date.now()
): Promise<SteamPrice | null> {
  const cached = memoryCache.get(appId) ?? readStoredCache()[String(appId)];
  if (cached && now - cached.fetchedAt < PRICE_CACHE_TTL_MS) {
    memoryCache.set(appId, cached);
    return cached.price;
  }
  let price: SteamPrice | null = null;
  try {
    const response = await fetcher(`/api/price?appId=${appId}`);
    if (response.ok) price = parsePriceResponse(await response.json());
  } catch {
    price = null;
  }
  const entry = { price, fetchedAt: now };
  memoryCache.set(appId, entry);
  writeStoredCache(appId, entry);
  return price;
}

export function toLastSeenPrice(
  price: SteamPrice,
  now: Date = new Date()
): LastSeenPrice {
  return {
    final: price.final,
    currency: price.currency ?? "USD",
    formatted: formatPrice(price),
    checkedAt: now.toISOString(),
  };
}

/** A drop = same currency, strictly cheaper than last seen. */
export function isPriceDrop(
  previous: LastSeenPrice | undefined,
  current: SteamPrice | null
): boolean {
  if (!previous || !current) return false;
  if ((current.currency ?? "USD") !== previous.currency) return false;
  return current.final < previous.final;
}

export interface WishlistPriceCheck {
  /** gameId -> new last-seen price to persist. */
  updates: Record<string, LastSeenPrice>;
  /** Games whose price dropped since last seen. */
  drops: { game: Game; previous: LastSeenPrice; current: SteamPrice }[];
  checked: number;
}

/**
 * Check wishlist games' prices (capped, sequential-ish via Promise.all
 * on the capped set; the 6h cache makes repeat loads free). Only
 * games with a Steam app id can be priced.
 */
export async function checkWishlistPrices(
  wishlistGames: Game[],
  lastSeenPrices: Record<string, LastSeenPrice>,
  fetchPrice: (appId: number) => Promise<SteamPrice | null> = (appId) =>
    fetchSteamPrice(appId),
  limit: number = WISHLIST_CHECK_LIMIT
): Promise<WishlistPriceCheck> {
  const candidates = wishlistGames
    .filter((game) => typeof game.steamAppId === "number" && game.steamAppId > 0)
    .slice(0, Math.max(0, limit));
  const updates: Record<string, LastSeenPrice> = {};
  const drops: WishlistPriceCheck["drops"] = [];
  await Promise.all(
    candidates.map(async (game) => {
      const current = await fetchPrice(game.steamAppId as number).catch(() => null);
      if (!current) return;
      const previous = lastSeenPrices[game.id];
      if (previous && isPriceDrop(previous, current)) {
        drops.push({ game, previous, current });
      }
      updates[game.id] = toLastSeenPrice(current);
    })
  );
  return { updates, drops, checked: candidates.length };
}
