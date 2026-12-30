// Delete / rename for games stored in payload.customGames (manually
// added custom games and live Steam-search registrations). Pure
// payload transforms so the cleanup of every per-game reference is
// unit-testable; the context hook only toasts and persists.
import type { GameVaultDataPayload, TierRank } from "../types/gamevault";

const TIER_RANKS: TierRank[] = ["S", "A", "B", "C", "D"];

function withoutKey<T>(record: Record<string, T>, gameId: string): Record<string, T> {
  if (!(gameId in record)) return record;
  const next = { ...record };
  delete next[gameId];
  return next;
}

/** True when the game lives in customGames (so it can be deleted/renamed). */
export function isCustomGame(
  payload: Pick<GameVaultDataPayload, "customGames">,
  gameId: string
): boolean {
  return payload.customGames.some((game) => game.id === gameId);
}

/**
 * Remove a custom/registered game and every reference to it:
 * collection, favorites, wishlist, following, tier list, shelves,
 * journal entries, milestones, and all per-game record maps.
 * Returns the payload unchanged when the game is not a custom game
 * (catalog games cannot be deleted, only removed from the library).
 */
export function removeCustomGame(
  payload: GameVaultDataPayload,
  gameId: string
): GameVaultDataPayload {
  if (!isCustomGame(payload, gameId)) return payload;
  const tierList = { ...payload.tierList };
  for (const rank of TIER_RANKS) {
    tierList[rank] = (tierList[rank] ?? []).filter((id) => id !== gameId);
  }
  return {
    ...payload,
    customGames: payload.customGames.filter((game) => game.id !== gameId),
    collectionIds: payload.collectionIds.filter((id) => id !== gameId),
    favorites: payload.favorites.filter((id) => id !== gameId),
    wantToBuy: (payload.wantToBuy ?? []).filter((id) => id !== gameId),
    followingIds: (payload.followingIds ?? []).filter((id) => id !== gameId),
    journalEntries: payload.journalEntries.filter(
      (entry) => entry.gameId !== gameId
    ),
    tierList,
    shelves: payload.shelves.map((shelf) => ({
      ...shelf,
      gameIds: shelf.gameIds.filter((id) => id !== gameId),
    })),
    status: withoutKey(payload.status, gameId),
    progress: withoutKey(payload.progress, gameId),
    hours: withoutKey(payload.hours, gameId),
    notes: withoutKey(payload.notes, gameId),
    milestones: withoutKey(payload.milestones, gameId),
    personalRatings: withoutKey(payload.personalRatings, gameId),
    startedAt: withoutKey(payload.startedAt, gameId),
    finishedAt: withoutKey(payload.finishedAt, gameId),
    ownedPlatform: withoutKey(payload.ownedPlatform, gameId),
    tagsByGame: withoutKey(payload.tagsByGame, gameId),
    estimatedHours: withoutKey(payload.estimatedHours ?? {}, gameId),
    lastSeenPrices: withoutKey(payload.lastSeenPrices ?? {}, gameId),
  };
}

/**
 * Rename a custom game. Only manually added games (custom- ids) can
 * be renamed: a registered Steam game that also exists in the
 * catalog is shadowed by the catalog entry, so renaming it would
 * have no visible effect. Blank titles are ignored.
 */
export function renameCustomGame(
  payload: GameVaultDataPayload,
  gameId: string,
  title: string
): GameVaultDataPayload {
  const clean = title.trim().slice(0, 120);
  if (!clean || !gameId.startsWith("custom-")) return payload;
  if (!isCustomGame(payload, gameId)) return payload;
  return {
    ...payload,
    customGames: payload.customGames.map((game) =>
      game.id === gameId ? { ...game, title: clean } : game
    ),
  };
}
