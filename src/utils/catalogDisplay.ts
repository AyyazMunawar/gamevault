// Honest display helpers for catalog data.
//
// The built-in Steam catalog snapshot does not know the real developer
// for most rows: those rows carry the placeholder "Steam Partner
// Studio" (and publisher "Steam"). Live-search / custom games used to
// invent "Steam" / "Independent Studio" when the studio was unknown.
// None of those are real studios, so the UI hides them instead of
// presenting them as fact. The raw values stay on the Game object
// (search, backups, and related-game matching treat them as unknown).

const PLACEHOLDER_STUDIOS = new Set([
  "steam partner studio",
  "steam",
  "independent studio",
]);

/** True when a developer/publisher value is a placeholder, not a studio. */
export function isPlaceholderStudio(
  name: string | null | undefined
): boolean {
  if (!name) return true;
  const normalized = name.trim().toLowerCase();
  return normalized.length === 0 || PLACEHOLDER_STUDIOS.has(normalized);
}

/**
 * Developer name safe to show in the UI, or null when unknown /
 * placeholder (callers omit the label entirely).
 */
export function displayDeveloper(
  name: string | null | undefined
): string | null {
  return isPlaceholderStudio(name) ? null : name!.trim();
}

/** Publisher name safe to show in the UI, or null when placeholder. */
export function displayPublisher(
  name: string | null | undefined
): string | null {
  return isPlaceholderStudio(name) ? null : name!.trim();
}

/**
 * Position of each game in the user's collection, by insertion order.
 * collectionIds is append-on-add (and preserved by backup/cloud), so
 * its order is the real "recently added" order — unlike catalog
 * dateAdded values, which were fabricated from the release year.
 */
export function collectionOrderIndex(
  collectionIds: readonly string[]
): Map<string, number> {
  const index = new Map<string, number>();
  collectionIds.forEach((id, position) => {
    if (!index.has(id)) index.set(id, position);
  });
  return index;
}

interface OrderableGame {
  id: string;
  title: string;
  dateAdded?: string;
}

/**
 * "Recently added" comparison: later in collectionIds = added later.
 * Games missing from the order (should not happen for collection
 * games) fall back to a real dateAdded when present, then title, and
 * sort after known-order games in newest-first order.
 */
export function compareRecentlyAdded(
  a: OrderableGame,
  b: OrderableGame,
  order: Map<string, number>,
  newestFirst = true
): number {
  const posA = order.get(a.id);
  const posB = order.get(b.id);
  let diff: number;
  if (posA !== undefined && posB !== undefined) {
    diff = posB - posA;
  } else if (posA !== undefined) {
    diff = -1;
  } else if (posB !== undefined) {
    diff = 1;
  } else {
    const dateA = a.dateAdded || "";
    const dateB = b.dateAdded || "";
    diff =
      dateB.localeCompare(dateA) || a.title.localeCompare(b.title);
    return newestFirst ? diff : -diff;
  }
  if (diff === 0) diff = a.title.localeCompare(b.title);
  return newestFirst ? diff : -diff;
}

/**
 * "Most popular" ordering: Steam review count descending (the only
 * popularity signal the catalog snapshot carries), then rating, then
 * title for a stable order. Games with no review data sort last.
 */
export function comparePopularity(
  a: { title: string; rating: number; reviewCount?: number },
  b: { title: string; rating: number; reviewCount?: number }
): number {
  return (
    (b.reviewCount || 0) - (a.reviewCount || 0) ||
    b.rating - a.rating ||
    a.title.localeCompare(b.title)
  );
}
