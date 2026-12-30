// Release calendar (Phase F).
//
// HONESTY NOTE: the catalog snapshot only knows a release YEAR, never
// a month/day. "Upcoming" therefore means releaseYear >= current year
// (games dated this year may already be out), sorted by year then by
// community interest (review count). The UI says this plainly.
import type { Game } from "../types/gamevault";

export interface UpcomingRelease {
  game: Game;
  followed: boolean;
}

export function upcomingReleases(
  games: Game[],
  followingIds: Iterable<string> = [],
  currentYear: number = new Date().getFullYear(),
  limit = 60
): UpcomingRelease[] {
  const following = new Set(followingIds);
  return games
    .filter((game) => game.releaseYear >= currentYear)
    .sort(
      (a, b) =>
        a.releaseYear - b.releaseYear ||
        (b.reviewCount || 0) - (a.reviewCount || 0) ||
        b.rating - a.rating ||
        a.title.localeCompare(b.title)
    )
    .slice(0, Math.max(0, limit))
    .map((game) => ({ game, followed: following.has(game.id) }));
}

/** Followed games first (still year-sorted within each group). */
export function followedFirst(releases: UpcomingRelease[]): UpcomingRelease[] {
  return [
    ...releases.filter((r) => r.followed),
    ...releases.filter((r) => !r.followed),
  ];
}

export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
