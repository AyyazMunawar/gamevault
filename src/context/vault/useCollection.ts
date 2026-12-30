// Collection actions: add/remove/toggle membership, favorites, per-game
// record updates (status/progress/hours/notes), quick session logging,
// and creating custom games. All writes go through setVaultData; the
// provider persists the payload.
import { useCallback } from "react";
import type { Game, GameStatus, NewGameInput } from "../../types/gamevault";
import type { SetVaultData, ShowToast } from "./types";

interface UseCollectionOptions {
  setVaultData: SetVaultData;
  gamesById: Map<string, Game>;
  collectionSet: Set<string>;
  favoriteSet: Set<string>;
  showToast: ShowToast;
}

export function useCollection({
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

        return {
          ...prev,
          collectionIds: [...new Set([...prev.collectionIds, gameId])],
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
        rating: 4.5,
        status: input.status,
        progress: input.status === "completed" ? 100 : 0,
        hoursPlayed: Math.max(0, Number(input.hoursPlayed) || 0),
        dateAdded: new Date().toISOString().slice(0, 10),
        developer: input.developer?.trim() || "Independent Studio",
        publisher: input.developer?.trim() || "Independent Studio",
        platforms: ["PC"],
        description:
          input.description?.trim() || "Added directly to your personal GameVault library.",
        inCollection: true,
      };

      setVaultData((prev) => ({
        ...prev,
        customGames: [...prev.customGames, newGame],
        collectionIds: [...new Set([...prev.collectionIds, id])],
        status: { ...prev.status, [id]: newGame.status },
        progress: { ...prev.progress, [id]: newGame.progress },
        hours: { ...prev.hours, [id]: newGame.hoursPlayed },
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

  return {
    addToCollection,
    removeFromCollection,
    toggleCollection,
    toggleFavorite,
    updateGameRecord,
    logSessionProgress,
    addCustomGame,
    registerSteamGame,
  };
}
