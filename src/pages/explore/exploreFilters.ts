// Explore catalog sort keys and page size (moved from ExplorePage).

export type SortKey =
  | "popular"
  | "rating-desc"
  | "rating-asc"
  | "newest"
  | "oldest"
  | "az"
  | "za";

export const PAGE_STEP = 24;
