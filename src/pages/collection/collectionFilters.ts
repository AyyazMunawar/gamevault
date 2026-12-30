// Collection filter/sort types and status tab definitions.
import type { GameStatus } from "../../types/gamevault";

export type CategoryFilter = "all" | Exclude<GameStatus, "catalog">;
export type SortKey = "recent" | "az" | "za" | "rating" | "release";

export const STATUS_TABS: { key: CategoryFilter; label: string }[] = [
  { key: "all", label: "All Games" },
  { key: "playing", label: "Currently Playing" },
  { key: "completed", label: "Completed" },
  { key: "backlog", label: "Want to Play" },
  { key: "on-hold", label: "On Hold" },
  { key: "dropped", label: "Dropped" },
];
