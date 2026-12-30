// Custom shelves actions: create, rename/redescribe, delete shelves,
// and toggle a game's membership in a shelf.
import { useCallback } from "react";
import type { CustomShelf, Game } from "../../types/gamevault";
import type { SetVaultData, ShowToast } from "./types";

interface UseShelvesOptions {
  setVaultData: SetVaultData;
  gamesById: Map<string, Game>;
  showToast: ShowToast;
}

export function useShelves({ setVaultData, gamesById, showToast }: UseShelvesOptions) {
  const createShelf = useCallback(
    (name: string, description: string): CustomShelf => {
      const shelf: CustomShelf = {
        id: `shelf-${Date.now()}`,
        name: name.trim() || "Untitled Shelf",
        description: description.trim(),
        gameIds: [],
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setVaultData((prev) => ({
        ...prev,
        shelves: [shelf, ...prev.shelves],
      }));
      showToast(`Shelf "${shelf.name}" created.`);
      return shelf;
    },
    [showToast, setVaultData]
  );

  const updateShelf = useCallback(
    (shelfId: string, patch: { name?: string; description?: string }) => {
      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((shelf) =>
          shelf.id === shelfId
            ? {
                ...shelf,
                name: patch.name !== undefined ? patch.name.trim() || shelf.name : shelf.name,
                description:
                  patch.description !== undefined
                    ? patch.description.trim()
                    : shelf.description,
              }
            : shelf
        ),
      }));
      showToast("Shelf updated.");
    },
    [showToast, setVaultData]
  );

  const deleteShelf = useCallback(
    (shelfId: string) => {
      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.filter((shelf) => shelf.id !== shelfId),
      }));
      showToast("Shelf deleted.");
    },
    [showToast, setVaultData]
  );

  const toggleGameInShelf = useCallback(
    (shelfId: string, gameId: string) => {
      const game = gamesById.get(gameId);
      let added = false;
      let shelfName = "";

      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((shelf) => {
          if (shelf.id !== shelfId) return shelf;
          shelfName = shelf.name;
          const exists = shelf.gameIds.includes(gameId);
          added = !exists;
          return {
            ...shelf,
            gameIds: exists
              ? shelf.gameIds.filter((id) => id !== gameId)
              : [...shelf.gameIds, gameId],
          };
        }),
      }));

      if (game && shelfName) {
        showToast(
          added
            ? `${game.title} added to "${shelfName}".`
            : `${game.title} removed from "${shelfName}".`
        );
      }
    },
    [gamesById, showToast, setVaultData]
  );

  return { createShelf, updateShelf, deleteShelf, toggleGameInShelf };
}
