import type { Game, GameStatus, JournalEntry } from "../types/gamevault";

export function formatShortStatus(status: GameStatus): string {
  switch (status) {
    case "playing":
      return "Playing";
    case "completed":
      return "Completed";
    case "backlog":
      return "Want to play";
    case "on-hold":
      return "On hold";
    case "dropped":
      return "Dropped";
    default:
      return "Catalog";
  }
}

export function formatCompactCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return String(count);
}

export function formatReviewLabel(count?: number, fallback = ""): string {
  if (!count) return fallback;
  return `${formatCompactCount(count)} reviews`;
}

/** "★ 4.8" for a real catalog score, "Not rated" when rating is 0. */
export function formatRatingLabel(rating: number): string {
  return Number(rating) > 0 ? `★ ${Number(rating).toFixed(1)}` : "Not rated";
}

export function formatDisplayDate(isoDate: string): string {
  try {
    const parsed = new Date(`${isoDate}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(parsed);
  } catch {
    return isoDate;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function getDashboardStats(collectionGames: Game[]) {
  let completed = 0;
  let playing = 0;
  let backlog = 0;

  for (const game of collectionGames) {
    if (game.status === "completed") completed++;
    else if (game.status === "playing") playing++;
    else if (game.status === "backlog") backlog++;
  }

  const backlogDenominator = completed + backlog;

  return {
    total: collectionGames.length,
    playing,
    completed,
    backlog,
    backlogProgress: backlogDenominator
      ? Math.round((completed / backlogDenominator) * 100)
      : 0,
  };
}

export function getCollectionAnalytics(collectionGames: Game[]) {
  let totalHours = 0;
  let totalProgress = 0;
  let totalRating = 0;
  let ratedCount = 0;
  let playing = 0;
  let completed = 0;
  let backlog = 0;
  let onHold = 0;
  let dropped = 0;

  const genreCounts: Record<string, number> = {};
  const genreHours: Record<string, number> = {};

  for (const game of collectionGames) {
    const hrs = Number(game.hoursPlayed) || 0;
    totalHours += hrs;
    totalProgress += Number(game.progress) || 0;
    // Rating 0 means "not rated" (custom / live-search games have no
    // catalog score); it must not drag the catalog average down.
    if (Number(game.rating) > 0) {
      totalRating += Number(game.rating);
      ratedCount++;
    }

    if (game.status === "playing") playing++;
    else if (game.status === "completed") completed++;
    else if (game.status === "backlog") backlog++;
    else if (game.status === "on-hold") onHold++;
    else if (game.status === "dropped") dropped++;

    genreCounts[game.genre] = (genreCounts[game.genre] || 0) + 1;
    genreHours[game.genre] = (genreHours[game.genre] || 0) + hrs;
  }

  const count = collectionGames.length;
  const averageProgress = count ? Math.round(totalProgress / count) : 0;
  const averageRating = ratedCount
    ? (totalRating / ratedCount).toFixed(1)
    : "0.0";

  const favoriteGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]);
  const hoursByGenre = Object.entries(genreHours).sort((a, b) => b[1] - a[1]);
  const mostPlayed = [...collectionGames].sort(
    (a, b) => (Number(b.hoursPlayed) || 0) - (Number(a.hoursPlayed) || 0)
  );

  return {
    total: count,
    playing,
    completed,
    backlog,
    onHold,
    dropped,
    totalHours,
    averageProgress,
    averageRating,
    ratedCount,
    remaining: backlog + onHold + dropped,
    favoriteGenres,
    hoursByGenre,
    mostPlayed,
  };
}

export function getJournalAnalytics(
  entries: JournalEntry[],
  gamesById: Map<string, Game>
) {
  const mentions: Record<string, number> = {};
  let totalHours = 0;
  let totalRating = 0;
  let latestDate = "";
  const reviewedGameIds = new Set<string>();

  for (const entry of entries) {
    mentions[entry.gameId] = (mentions[entry.gameId] || 0) + 1;
    totalHours += Number(entry.hoursPlayed) || 0;
    totalRating += Number(entry.personalRating) || 0;
    if (entry.entryType === "review") reviewedGameIds.add(entry.gameId);
    if (!latestDate || entry.date > latestDate) latestDate = entry.date;
  }

  const topGameId = Object.entries(mentions).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topGameTitle = topGameId
    ? gamesById.get(topGameId)?.title || "Unknown"
    : "No entries yet";

  const averageRating = entries.length
    ? (totalRating / entries.length).toFixed(1)
    : "0.0";

  return {
    total: entries.length,
    totalHours,
    averageRating,
    reviewedGames: reviewedGameIds.size,
    mostMentioned: topGameTitle,
    recentDate: latestDate ? formatDisplayDate(latestDate) : "No activity",
  };
}

/** Games finished in a given calendar year, from the finishedAt map. */
export function countFinishedInYear(
  finishedAt: Record<string, string>,
  year: number
): number {
  const prefix = `${year}-`;
  return Object.values(finishedAt).filter(
    (date) => typeof date === "string" && date.startsWith(prefix)
  ).length;
}

/** Average 1-5 personal rating across rated games ("0.0" when none). */
export function getAveragePersonalRating(
  personalRatings: Record<string, number>
): { average: string; ratedCount: number } {
  const values = Object.values(personalRatings).filter(
    (value) => Number.isFinite(value) && value >= 1 && value <= 5
  );
  return {
    average: values.length
      ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)
      : "0.0",
    ratedCount: values.length,
  };
}
