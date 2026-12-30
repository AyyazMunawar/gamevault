// Collection actions: add/remove/toggle membership, favorites, per-game
// record updates (status/progress/hours/notes), quick session logging,
// and creating custom games. All writes go through setVaultData; the
// provider persists the payload.
import { useCallback } from "react";
import type {
  Game,
  GameStatus,
  GameVaultDataPayload,
  NewGameInput,
  OwnedPlatform,
} from "../../types/gamevault";
import { applyBulkEdit, type BulkAction } from "../../utils/bulkEdit";
import {
  isCustomGame,
  removeCustomGame,
  renameCustomGame,
} from "../../utils/customGames";
import {
  mergePastedGames,
  type PasteImportStats,
} from "../../utils/pasteImport";
import {
  mergeSteamLibrary,
  type SteamImportStats,
  type SteamLibraryGame,
} from "../../utils/steamLibrary";
import {
  deriveStatusDates,
  sanitizeGameTags,
  sanitizeIsoDate,
  sanitizeOwnedPlatform,
  sanitizePersonalRating,
} from "../../utils/storage";
import type { SetVaultData, ShowToast } from "./types";

interface UseCollectionOptions {
  vaultData: GameVaultDataPayload;
  setVaultData: SetVaultData;
  gamesById: Map<string, Game>;
  collectionSet: Set<string>;
  favoriteSet: Set<string>;
  showToast: ShowToast;
}

export function useCollection({
  vaultData,
  setVaultData,
  gamesById,
  collectionSet,
  favoriteSet,
  showToast,
}: UseCollectionOptions) {
  const addToCollection = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      if (!target) return;
      if (collectionSet.has(gameId)) {
        showToast(`${target.title} is already in your collection.`);
        return;
      }
      setVaultData((prev) => ({
        ...prev,
        collectionIds: [...new Set([...prev.collectionIds, gameId])],
        status: {
          ...prev.status,
          [gameId]:
            prev.status[gameId] && prev.status[gameId] !== "catalog"
              ? prev.status[gameId]
              : "backlog",
        },
        // A fresh add starts at 0 progress / 0 hours; only a record
        // the user actually saved earlier (remove + re-add) is kept.
        progress: { ...prev.progress, [gameId]: prev.progress[gameId] ?? 0 },
        hours: { ...prev.hours, [gameId]: prev.hours[gameId] ?? 0 },
      }));
      showToast(`${target.title} added to your collection.`);
    },
    [gamesById, collectionSet, showToast, setVaultData]
  );

  const removeFromCollection = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      setVaultData((prev) => {
        const nextStatus = { ...prev.status };
        delete nextStatus[gameId];
        return {
          ...prev,
          collectionIds: prev.collectionIds.filter((id) => id !== gameId),
          favorites: prev.favorites.filter((id) => id !== gameId),
          status: nextStatus,
        };
      });
      if (target) {
        showToast(`${target.title} removed from your collection.`);
      }
    },
    [gamesById, showToast, setVaultData]
  );

  const toggleCollection = useCallback(
    (gameId: string) => {
      if (collectionSet.has(gameId)) {
        removeFromCollection(gameId);
      } else {
        addToCollection(gameId);
      }
    },
    [collectionSet, addToCollection, removeFromCollection]
  );

  const toggleFavorite = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      const isFav = favoriteSet.has(gameId);
      setVaultData((prev) => ({
        ...prev,
        favorites: isFav
          ? prev.favorites.filter((id) => id !== gameId)
          : [...new Set([...prev.favorites, gameId])],
      }));
      if (target) {
        showToast(
          isFav
            ? `${target.title} removed from favorites.`
            : `${target.title} added to favorites.`
        );
      }
    },
    [gamesById, favoriteSet, showToast, setVaultData]
  );

  const updateGameRecord = useCallback(
    (
      gameId: string,
      patch: {
        status?: Exclude<GameStatus, "catalog">;
        progress?: number;
        hoursPlayed?: number;
        notes?: string;
      },
      silent = false
    ) => {
      const target = gamesById.get(gameId);
      setVaultData((prev) => {
        const clampedProgress =
          patch.progress !== undefined
            ? Math.min(100, Math.max(0, Math.round(patch.progress)))
            : undefined;
        const sanitizedHours =
          patch.hoursPlayed !== undefined
            ? Math.max(0, Number(patch.hoursPlayed) || 0)
            : undefined;

        const autoDates = deriveStatusDates(
          { startedAt: prev.startedAt[gameId], finishedAt: prev.finishedAt[gameId] },
          patch.status
        );
        return {
          ...prev,
          collectionIds: [...new Set([...prev.collectionIds, gameId])],
          startedAt: autoDates.startedAt
            ? { ...prev.startedAt, [gameId]: autoDates.startedAt }
            : prev.startedAt,
          finishedAt: autoDates.finishedAt
            ? { ...prev.finishedAt, [gameId]: autoDates.finishedAt }
            : prev.finishedAt,
          status: patch.status ? { ...prev.status, [gameId]: patch.status } : prev.status,
          progress:
            clampedProgress !== undefined
              ? { ...prev.progress, [gameId]: clampedProgress }
              : prev.progress,
          hours:
            sanitizedHours !== undefined
              ? { ...prev.hours, [gameId]: sanitizedHours }
              : prev.hours,
          notes:
            patch.notes !== undefined
              ? { ...prev.notes, [gameId]: patch.notes }
              : prev.notes,
        };
      });
      if (!silent && target) {
        showToast(`${target.title} updated.`);
      }
    },
    [gamesById, showToast, setVaultData]
  );

  const logSessionProgress = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      if (!target) return;
      const nextHours = Number(target.hoursPlayed || 0) + 1;
      const nextProgress = Math.min(100, Number(target.progress || 0) + 4);
      const nextStatus: Exclude<GameStatus, "catalog"> =
        nextProgress >= 100 ? "completed" : "playing";

      updateGameRecord(
        gameId,
        { hoursPlayed: nextHours, progress: nextProgress, status: nextStatus },
        true
      );
      showToast(
        nextProgress >= 100
          ? `${target.title} marked as completed!`
          : `Logged +1h on ${target.title} (${nextProgress}%).`
      );
    },
    [gamesById, updateGameRecord, showToast]
  );

  const addCustomGame = useCallback(
    (input: NewGameInput): Game => {
      const id = `custom-${Date.now()}`;
      const newGame: Game = {
        id,
        title: input.title.trim(),
        cover: input.cover?.trim() || "",
        releaseYear: Number(input.releaseYear) || new Date().getFullYear(),
        genre: input.genre.trim() || "Action",
        // No catalog score exists for a manual entry; 0 = not rated.
        rating: 0,
        status: input.status,
        progress: input.status === "completed" ? 100 : 0,
        hoursPlayed: Math.max(0, Number(input.hoursPlayed) || 0),
        dateAdded: new Date().toISOString().slice(0, 10),
        developer: input.developer?.trim() || "",
        publisher: input.developer?.trim() || "",
        platforms: ["PC"],
        description:
          input.description?.trim() || "Added directly to your personal GameVault library.",
        inCollection: true,
      };

      const autoDates = deriveStatusDates({}, newGame.status);
      setVaultData((prev) => ({
        ...prev,
        customGames: [...prev.customGames, newGame],
        collectionIds: [...new Set([...prev.collectionIds, id])],
        status: { ...prev.status, [id]: newGame.status },
        progress: { ...prev.progress, [id]: newGame.progress },
        hours: { ...prev.hours, [id]: newGame.hoursPlayed },
        startedAt: autoDates.startedAt
          ? { ...prev.startedAt, [id]: autoDates.startedAt }
          : prev.startedAt,
        finishedAt: autoDates.finishedAt
          ? { ...prev.finishedAt, [id]: autoDates.finishedAt }
          : prev.finishedAt,
      }));

      showToast(`${newGame.title} added to your library.`);
      return newGame;
    },
    [showToast, setVaultData]
  );

  const registerSteamGame = useCallback(
    (game: Game, collect = false) => {
      setVaultData((prev) => {
        const exists =
          prev.customGames.some((g) => g.id === game.id) || gamesById.has(game.id);
        return {
          ...prev,
          customGames: exists ? prev.customGames : [...prev.customGames, game],
          collectionIds: collect
            ? [...new Set([...prev.collectionIds, game.id])]
            : prev.collectionIds,
          status: collect
            ? { ...prev.status, [game.id]: prev.status[game.id] || "backlog" }
            : prev.status,
        };
      });
      if (collect) showToast(`${game.title} added to your collection.`);
    },
    [gamesById, setVaultData, showToast]
  );


  // Schema v2 per-game map setters. Setting a value also adds the game
  // to the collection (same as updateGameRecord); clearing only removes
  // the map entry. All values are sanitized before they are stored.
  const setPersonalRating = useCallback(
    (gameId: string, rating: number | null) => {
      const clean = rating === null ? null : sanitizePersonalRating(rating);
      setVaultData((prev) => {
        const next = { ...prev.personalRatings };
        if (clean === null) delete next[gameId];
        else next[gameId] = clean;
        return {
          ...prev,
          personalRatings: next,
          collectionIds:
            clean === null
              ? prev.collectionIds
              : [...new Set([...prev.collectionIds, gameId])],
        };
      });
    },
    [setVaultData]
  );

  const setStartedAt = useCallback(
    (gameId: string, date: string | null) => {
      const clean = date === null ? null : sanitizeIsoDate(date);
      setVaultData((prev) => {
        const next = { ...prev.startedAt };
        if (clean === null) delete next[gameId];
        else next[gameId] = clean;
        return {
          ...prev,
          startedAt: next,
          collectionIds:
            clean === null
              ? prev.collectionIds
              : [...new Set([...prev.collectionIds, gameId])],
        };
      });
    },
    [setVaultData]
  );

  const setFinishedAt = useCallback(
    (gameId: string, date: string | null) => {
      const clean = date === null ? null : sanitizeIsoDate(date);
      setVaultData((prev) => {
        const next = { ...prev.finishedAt };
        if (clean === null) delete next[gameId];
        else next[gameId] = clean;
        return {
          ...prev,
          finishedAt: next,
          collectionIds:
            clean === null
              ? prev.collectionIds
              : [...new Set([...prev.collectionIds, gameId])],
        };
      });
    },
    [setVaultData]
  );

  const setOwnedPlatform = useCallback(
    (gameId: string, platform: OwnedPlatform | null) => {
      const clean = platform === null ? null : sanitizeOwnedPlatform(platform);
      setVaultData((prev) => {
        const next = { ...prev.ownedPlatform };
        if (clean === null) delete next[gameId];
        else next[gameId] = clean;
        return {
          ...prev,
          ownedPlatform: next,
          collectionIds:
            clean === null
              ? prev.collectionIds
              : [...new Set([...prev.collectionIds, gameId])],
        };
      });
    },
    [setVaultData]
  );

  const setGameTags = useCallback(
    (gameId: string, tags: string[]) => {
      const clean = sanitizeGameTags(tags);
      setVaultData((prev) => {
        const next = { ...prev.tagsByGame };
        if (clean.length === 0) delete next[gameId];
        else next[gameId] = clean;
        return {
          ...prev,
          tagsByGame: next,
          collectionIds:
            clean.length === 0
              ? prev.collectionIds
              : [...new Set([...prev.collectionIds, gameId])],
        };
      });
    },
    [setVaultData]
  );

  const importSteamLibrary = useCallback(
    (games: SteamLibraryGame[], catalogGames: Game[]): SteamImportStats => {
      const knownGames = [...gamesById.values(), ...catalogGames];
      const outcome = mergeSteamLibrary(vaultData, games, knownGames);
      setVaultData(outcome.payload);
      const { added, updated } = outcome.stats;
      showToast(
        `Steam import done: ${added} added, ${updated} updated in your collection.`
      );
      return outcome.stats;
    },
    [vaultData, gamesById, setVaultData, showToast]
  );

  const importPastedGames = useCallback(
    (
      games: Game[],
      catalogGames: Game[],
      status: Exclude<GameStatus, "catalog">
    ): PasteImportStats => {
      const knownIds = new Set([
        ...gamesById.keys(),
        ...catalogGames.map((g) => g.id),
      ]);
      const outcome = mergePastedGames(vaultData, games, knownIds, status);
      setVaultData(outcome.payload);
      showToast(
        `Import done: ${outcome.stats.added} added, ${outcome.stats.alreadyInCollection} already in your collection.`
      );
      return outcome.stats;
    },
    [vaultData, gamesById, setVaultData, showToast]
  );

  const bulkEditCollection = useCallback(
    (gameIds: string[], action: BulkAction) => {
      const ids = [...new Set(gameIds)];
      if (ids.length === 0) return;
      setVaultData((prev) => applyBulkEdit(prev, ids, action));
      const noun = ids.length === 1 ? "game" : "games";
      const messages: Record<BulkAction["type"], string> = {
        "set-status": `${ids.length} ${noun} updated.`,
        favorite: `${ids.length} ${noun} added to favorites.`,
        unfavorite: `${ids.length} ${noun} removed from favorites.`,
        "add-tag": `Tag added to ${ids.length} ${noun}.`,
        remove: `${ids.length} ${noun} removed from your collection.`,
      };
      showToast(messages[action.type]);
    },
    [setVaultData, showToast]
  );

  const deleteCustomGame = useCallback(
    (gameId: string): boolean => {
      if (!isCustomGame(vaultData, gameId)) return false;
      const target = gamesById.get(gameId);
      setVaultData((prev) => removeCustomGame(prev, gameId));
      showToast(
        target ? `${target.title} deleted from your library.` : "Game deleted."
      );
      return true;
    },
    [vaultData, gamesById, setVaultData, showToast]
  );

  const renameCustomGameById = useCallback(
    (gameId: string, title: string): boolean => {
      const clean = title.trim();
      if (!clean || !gameId.startsWith("custom-")) return false;
      if (!isCustomGame(vaultData, gameId)) return false;
      setVaultData((prev) => renameCustomGame(prev, gameId, clean));
      showToast(`Renamed to ${clean}.`);
      return true;
    },
    [vaultData, setVaultData, showToast]
  );

  return {
    addToCollection,
    removeFromCollection,
    toggleCollection,
    toggleFavorite,
    updateGameRecord,
    logSessionProgress,
    setPersonalRating,
    setStartedAt,
    setFinishedAt,
    setOwnedPlatform,
    setGameTags,
    addCustomGame,
    deleteCustomGame,
    renameCustomGame: renameCustomGameById,
    registerSteamGame,
    importSteamLibrary,
    importPastedGames,
    bulkEditCollection,
  };
}
