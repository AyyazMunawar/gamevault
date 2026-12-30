// Sharing (Phase F): library summary text + the public-profile
// snapshot shape. Pure logic; the Firestore read/write lives in
// src/lib/publicProfile.ts.
//
// The public snapshot is deliberately small and opt-in: display name,
// headline stats, and up to 12 top games (title/genre/year/rating).
// No notes, journal, email, or hours-per-game leave the device.
import type { Game } from "../types/gamevault";

export interface PublicProfileGame {
  title: string;
  genre: string;
  releaseYear: number;
  rating: number;
  status: string;
}

export interface PublicProfileSnapshot {
  displayName: string;
  updatedAt: string;
  stats: {
    total: number;
    completed: number;
    playing: number;
    backlog: number;
    totalHours: number;
    averageRating: string;
  };
  topGames: PublicProfileGame[];
}

export function buildLibrarySummaryText(
  collectionGames: Game[],
  displayName?: string | null
): string {
  const total = collectionGames.length;
  const completed = collectionGames.filter((g) => g.status === "completed").length;
  const playing = collectionGames.filter((g) => g.status === "playing").length;
  const backlog = collectionGames.filter(
    (g) => g.status === "backlog" || g.status === "on-hold"
  ).length;
  const hours = Math.round(
    collectionGames.reduce((sum, g) => sum + (Number(g.hoursPlayed) || 0), 0)
  );
  const top = [...collectionGames]
    .sort((a, b) => (Number(b.hoursPlayed) || 0) - (Number(a.hoursPlayed) || 0))
    .slice(0, 5)
    .map((g) => g.title);
  const who = displayName?.trim() ? `${displayName.trim()}'s` : "My";
  const lines = [
    `${who} GameVault library: ${total} games · ${completed} completed · ${playing} playing · ${backlog} in backlog · ${hours}h played`,
  ];
  if (top.length > 0) lines.push(`Most played: ${top.join(", ")}`);
  lines.push("https://gamevault-liard.vercel.app");
  return lines.join("\n");
}

export function buildPublicProfileSnapshot(
  collectionGames: Game[],
  displayName: string | null,
  personalRatings: Record<string, number> = {},
  now: Date = new Date()
): PublicProfileSnapshot {
  const completed = collectionGames.filter((g) => g.status === "completed").length;
  const playing = collectionGames.filter((g) => g.status === "playing").length;
  const backlog = collectionGames.filter(
    (g) => g.status === "backlog" || g.status === "on-hold"
  ).length;
  const totalHours = Math.round(
    collectionGames.reduce((sum, g) => sum + (Number(g.hoursPlayed) || 0), 0)
  );
  // Exclude unrated games (rating 0: custom / live-search) so they
  // do not drag the catalog average down.
  const ratedGames = collectionGames.filter((g) => Number(g.rating) > 0);
  const averageRating = ratedGames.length
    ? (
        ratedGames.reduce((sum, g) => sum + Number(g.rating), 0) /
        ratedGames.length
      ).toFixed(1)
    : "0.0";
  const topGames = [...collectionGames]
    .sort(
      (a, b) =>
        (personalRatings[b.id] || 0) - (personalRatings[a.id] || 0) ||
        (Number(b.hoursPlayed) || 0) - (Number(a.hoursPlayed) || 0) ||
        b.rating - a.rating
    )
    .slice(0, 12)
    .map((g) => ({
      title: g.title,
      genre: g.genre,
      releaseYear: g.releaseYear,
      rating: g.rating,
      status: g.status,
    }));
  return {
    displayName: displayName?.trim() || "GameVault player",
    updatedAt: now.toISOString(),
    stats: {
      total: collectionGames.length,
      completed,
      playing,
      backlog,
      totalHours,
      averageRating,
    },
    topGames,
  };
}

/** Validate a publicProfiles/{uid} document read from Firestore. */
export function parsePublicProfile(value: unknown): PublicProfileSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const rec = value as Record<string, unknown>;
  if (typeof rec.displayName !== "string" || !rec.displayName.trim()) return null;
  const stats = (rec.stats ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const topGames = Array.isArray(rec.topGames)
    ? rec.topGames
        .filter(
          (g): g is Record<string, unknown> =>
            Boolean(g) && typeof g === "object" && typeof g.title === "string"
        )
        .slice(0, 12)
        .map((g) => ({
          title: String(g.title).slice(0, 120),
          genre: typeof g.genre === "string" ? g.genre.slice(0, 40) : "",
          releaseYear: num(g.releaseYear),
          rating: num(g.rating),
          status: typeof g.status === "string" ? g.status.slice(0, 20) : "",
        }))
    : [];
  return {
    displayName: rec.displayName.slice(0, 80),
    updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : "",
    stats: {
      total: num(stats.total),
      completed: num(stats.completed),
      playing: num(stats.playing),
      backlog: num(stats.backlog),
      totalHours: num(stats.totalHours),
      averageRating:
        typeof stats.averageRating === "string" ? stats.averageRating : "0.0",
    },
    topGames,
  };
}
