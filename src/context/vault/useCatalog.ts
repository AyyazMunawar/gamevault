// Catalog lazy-loading and derived game lists: curated games render
// immediately, the full catalog chunk loads in the background on idle
// (or on demand via ensureCatalogLoaded), then merges with custom games
// and the persisted per-game records into allGames / gamesById /
// searchIndex / collectionGames.
import { useCallback, useEffect, useMemo, useState } from "react";
import { CURATED_GAMES_LIST, loadCatalogGames } from "../../data/games";
import type { Game, GameStatus, GameVaultDataPayload } from "../../types/gamevault";
import type { ShowToast } from "./types";
import { searchAliasesForTitle } from "../../utils/search";
import {
  displayDeveloper,
  displayPublisher,
} from "../../utils/catalogDisplay";

interface UseCatalogOptions {
  vaultData: GameVaultDataPayload;
  showToast: ShowToast;
}

export function useCatalog({ vaultData, showToast }: UseCatalogOptions) {
  // Full catalog loads in the background; curated games render immediately.
  const [catalogGames, setCatalogGames] = useState<Game[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);

  const ensureCatalogLoaded = useCallback(async (): Promise<Game[]> => {
    const games = await loadCatalogGames();
    setCatalogGames((prev) => (prev.length > 0 ? prev : games));
    setCatalogReady(true);
    return games;
  }, []);

  // Fetch the catalog chunk after first paint so it never blocks rendering.
  useEffect(() => {
    let cancelled = false;
    const start = () => {
      loadCatalogGames()
        .then((games) => {
          if (cancelled) return;
          setCatalogGames(games);
          setCatalogReady(true);
        })
        .catch(() => {
          if (!cancelled) {
            showToast("Game catalog could not load. Your collection is safe.", true);
          }
        });
    };
    const idleId =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 2000 })
        : window.setTimeout(start, 50);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId as number);
      } else {
        window.clearTimeout(idleId as number);
      }
    };
  }, [showToast]);

  const collectionSet = useMemo(
    () => new Set(vaultData.collectionIds),
    [vaultData.collectionIds]
  );
  const favoriteSet = useMemo(() => new Set(vaultData.favorites), [vaultData.favorites]);

  const allGames = useMemo<Game[]>(() => {
    const seenIds = new Set<string>();
    const mergedRaw = [
      ...CURATED_GAMES_LIST,
      ...catalogGames,
      ...vaultData.customGames,
    ].filter((game) => {
      if (seenIds.has(game.id)) return false;
      seenIds.add(game.id);
      return true;
    });

    return mergedRaw.map((game) => {
      const inCollection = collectionSet.has(game.id);
      const savedStatus = vaultData.status[game.id];
      const savedProgress = vaultData.progress[game.id];
      const savedHours = vaultData.hours[game.id];

      const resolvedStatus: GameStatus = inCollection
        ? savedStatus
          ? savedStatus
          : game.status === "catalog"
            ? "backlog"
            : game.status
        : "catalog";

      const resolvedProgress = savedProgress !== undefined ? savedProgress : game.progress;
      const resolvedHours = savedHours !== undefined ? savedHours : game.hoursPlayed;

      if (
        game.inCollection === inCollection &&
        game.status === resolvedStatus &&
        game.progress === resolvedProgress &&
        game.hoursPlayed === resolvedHours
      ) {
        return game;
      }

      return {
        ...game,
        inCollection,
        status: resolvedStatus,
        progress: resolvedProgress,
        hoursPlayed: resolvedHours,
      };
    });
  }, [
    catalogGames,
    vaultData.customGames,
    collectionSet,
    vaultData.status,
    vaultData.progress,
    vaultData.hours,
  ]);

  const gamesById = useMemo(() => {
    const map = new Map<string, Game>();
    for (const game of allGames) {
      map.set(game.id, game);
    }
    return map;
  }, [allGames]);

  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    const source = [
      ...CURATED_GAMES_LIST,
      ...catalogGames,
      ...vaultData.customGames,
    ];
    for (const game of source) {
      map.set(
        game.id,
        // Placeholder studios are excluded so searching one does not
        // match thousands of unrelated catalog games; real developer
        // and publisher names stay searchable.
        `${game.title} ${searchAliasesForTitle(game.title)} ${
          displayDeveloper(game.developer) ?? ""
        } ${displayPublisher(game.publisher) ?? ""} ${game.genre} ${
          game.releaseYear
        }`.toLowerCase()
      );
    }
    return map;
  }, [catalogGames, vaultData.customGames]);

  const collectionGames = useMemo(
    () => allGames.filter((game) => game.inCollection),
    [allGames]
  );

  return {
    catalogReady,
    ensureCatalogLoaded,
    collectionSet,
    favoriteSet,
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
  };
}
