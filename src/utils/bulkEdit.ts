// Pure bulk-edit operations over the vault payload, used by the
// Collection page select mode. Each returns a new payload; unknown
// or duplicate ids are ignored.
import type { GameStatus, GameVaultDataPayload } from "../types/gamevault";
import { deriveStatusDates, sanitizeGameTags } from "./storage";

export type BulkAction =
  | { type: "set-status"; status: Exclude<GameStatus, "catalog"> }
  | { type: "favorite" }
  | { type: "unfavorite" }
  | { type: "add-tag"; tag: string }
  | { type: "remove" };

export function applyBulkEdit(
  payload: GameVaultDataPayload,
  gameIds: string[],
  action: BulkAction,
  today?: string
): GameVaultDataPayload {
  const ids = [...new Set(gameIds)].filter((id) =>
    payload.collectionIds.includes(id)
  );
  if (ids.length === 0) return payload;
  const idSet = new Set(ids);

  switch (action.type) {
    case "set-status": {
      const status = { ...payload.status };
      const startedAt = { ...payload.startedAt };
      const finishedAt = { ...payload.finishedAt };
      const progress = { ...payload.progress };
      for (const id of ids) {
        status[id] = action.status;
        const autoDates = deriveStatusDates(
          { startedAt: startedAt[id], finishedAt: finishedAt[id] },
          action.status,
          today
        );
        if (autoDates.startedAt) startedAt[id] = autoDates.startedAt;
        if (autoDates.finishedAt) finishedAt[id] = autoDates.finishedAt;
        if (action.status === "completed") progress[id] = 100;
      }
      return { ...payload, status, startedAt, finishedAt, progress };
    }
    case "favorite":
      return {
        ...payload,
        favorites: [...new Set([...payload.favorites, ...ids])],
      };
    case "unfavorite":
      return {
        ...payload,
        favorites: payload.favorites.filter((id) => !idSet.has(id)),
      };
    case "add-tag": {
      const tag = action.tag.trim().slice(0, 30);
      if (!tag) return payload;
      const tagsByGame = { ...payload.tagsByGame };
      for (const id of ids) {
        tagsByGame[id] = sanitizeGameTags([...(tagsByGame[id] ?? []), tag]);
      }
      return { ...payload, tagsByGame };
    }
    case "remove": {
      const status = { ...payload.status };
      for (const id of ids) delete status[id];
      return {
        ...payload,
        collectionIds: payload.collectionIds.filter((id) => !idSet.has(id)),
        favorites: payload.favorites.filter((id) => !idSet.has(id)),
        status,
      };
    }
  }
}
