// Explore catalog sort keys, page size, and decade/rating filters.

export type SortKey =
  | "popular"
  | "rating-desc"
  | "rating-asc"
  | "newest"
  | "oldest"
  | "az"
  | "za";

export const PAGE_STEP = 24;

export type DecadeFilter =
  | "all"
  | "2020s"
  | "2010s"
  | "2000s"
  | "1990s"
  | "before-1990";

export const DECADE_OPTIONS: { value: DecadeFilter; label: string }[] = [
  { value: "all", label: "All years" },
  { value: "2020s", label: "2020s" },
  { value: "2010s", label: "2010s" },
  { value: "2000s", label: "2000s" },
  { value: "1990s", label: "1990s" },
  { value: "before-1990", label: "Before 1990" },
];

export const MIN_RATING_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Any rating" },
  { value: 4, label: "4.0+ rating" },
  { value: 4.5, label: "4.5+ rating" },
  { value: 4.8, label: "4.8+ rating" },
];

export function matchesDecade(releaseYear: number, decade: DecadeFilter): boolean {
  switch (decade) {
    case "all":
      return true;
    case "2020s":
      return releaseYear >= 2020;
    case "2010s":
      return releaseYear >= 2010 && releaseYear < 2020;
    case "2000s":
      return releaseYear >= 2000 && releaseYear < 2010;
    case "1990s":
      return releaseYear >= 1990 && releaseYear < 2000;
    case "before-1990":
      return releaseYear < 1990;
  }
}

export function matchesExploreFilters(
  game: { releaseYear: number; rating: number },
  filters: { decade: DecadeFilter; minRating: number }
): boolean {
  return (
    matchesDecade(game.releaseYear, filters.decade) &&
    Number(game.rating) >= filters.minRating
  );
}

/**
 * Hard cap on catalog cards in the DOM at once. Load-more advances a
 * sliding window of at most this many cards instead of appending
 * forever, so browsing thousands of games never builds a
 * thousand-card DOM. Initial render is PAGE_STEP (24).
 */
export const MAX_RENDERED_CARDS = 120;

export interface VisibleWindow<T> {
  games: T[];
  /** 0-based index of the first rendered game in the filtered list. */
  start: number;
  /** Exclusive end index (<= filtered length). */
  end: number;
}

/**
 * Window of `games` ending at `visibleCount` (the load-more cursor),
 * at most `cap` long. Before the cap is reached this is simply the
 * first `visibleCount` games.
 */
export function visibleWindow<T>(
  games: readonly T[],
  visibleCount: number,
  cap: number = MAX_RENDERED_CARDS
): VisibleWindow<T> {
  const end = Math.max(0, Math.min(visibleCount, games.length));
  const start = Math.max(0, end - cap);
  return { games: games.slice(start, end), start, end };
}
