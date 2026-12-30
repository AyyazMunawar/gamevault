// Personalized recommendations: pure, deterministic scoring over the
// user's own taste signals. No network, no randomness except the
// seeded Play Next shuffle (weighted by taste, so rerolls vary but
// games matching the user's genres come up more often).
//
// Taste signals (from collection games only):
//   favorite            +3
//   personal rating 4   +1.5   (5 -> +3; below 4 contributes nothing)
//   completed           +2
//   hours played        +min(3, hours / 20)
// Weights accumulate per genre into a genre-affinity profile.
import type { Game } from "../types/gamevault";
import { displayDeveloper } from "./catalogDisplay";

export interface TasteSignals {
  favoriteIds: ReadonlySet<string> | readonly string[];
  personalRatings: Record<string, number>;
}

export interface TasteProfile {
  /** Raw accumulated weight per genre. */
  genreAffinity: Record<string, number>;
  /** Highest single-genre weight (0 when there is no taste data). */
  maxGenreWeight: number;
  /** Total weight across genres (0 when there is no taste data). */
  totalWeight: number;
  /** Genres sorted by affinity, strongest first. */
  topGenres: string[];
  /** Collection games that contributed any taste signal. */
  signalGameCount: number;
}

export function buildTasteProfile(
  collectionGames: readonly Game[],
  signals: TasteSignals
): TasteProfile {
  const favorites =
    signals.favoriteIds instanceof Set
      ? signals.favoriteIds
      : new Set(signals.favoriteIds);
  const genreAffinity: Record<string, number> = {};
  let signalGameCount = 0;

  for (const game of collectionGames) {
    let weight = 0;
    if (favorites.has(game.id)) weight += 3;
    const personal = signals.personalRatings[game.id];
    if (typeof personal === "number" && personal >= 4) {
      weight += (Math.min(5, personal) - 3) * 1.5;
    }
    if (game.status === "completed") weight += 2;
    const hours = Number(game.hoursPlayed) || 0;
    if (hours > 0) weight += Math.min(3, hours / 20);

    if (weight > 0 && game.genre) {
      genreAffinity[game.genre] = (genreAffinity[game.genre] || 0) + weight;
      signalGameCount += 1;
    }
  }

  const entries = Object.entries(genreAffinity).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  return {
    genreAffinity,
    maxGenreWeight: entries[0]?.[1] ?? 0,
    totalWeight: entries.reduce((sum, [, w]) => sum + w, 0),
    topGenres: entries.map(([genre]) => genre),
    signalGameCount,
  };
}

export function hasTasteData(profile: TasteProfile): boolean {
  return profile.totalWeight > 0 && profile.maxGenreWeight > 0;
}

/** 0..1 affinity of a genre relative to the user's strongest genre. */
export function genreAffinityRatio(
  profile: TasteProfile,
  genre: string
): number {
  if (!hasTasteData(profile)) return 0;
  return (profile.genreAffinity[genre] || 0) / profile.maxGenreWeight;
}

function ratingScore(rating: number): number {
  // 3.0 -> 0, 5.0 -> 25. Catalog ratings cluster at 4+, so the
  // useful spread is in the top two stars.
  return Math.max(0, Math.min(1, (rating - 3) / 2)) * 25;
}

function recencyScore(releaseYear: number, currentYear: number): number {
  // Full marks for this year, fading to 0 at 15+ years old. A small
  // nudge toward newer games, never enough to bury a classic the
  // user is likely to love.
  const age = currentYear - releaseYear;
  return Math.max(0, Math.min(1, 1 - age / 15)) * 10;
}

/**
 * Recommendation score for a not-in-collection catalog game:
 * genre affinity (0..40) + community rating (0..25) + recency (0..10).
 */
export function scoreRecommendation(
  game: Game,
  profile: TasteProfile,
  currentYear: number = new Date().getFullYear()
): number {
  return (
    genreAffinityRatio(profile, game.genre) * 40 +
    ratingScore(Number(game.rating) || 0) +
    recencyScore(game.releaseYear, currentYear)
  );
}

export interface RecommendationPick {
  game: Game;
  score: number;
  reasons: string[];
}

export interface ForYouResult {
  /** False when there was no taste data and picks are just popular. */
  personalized: boolean;
  topGenres: string[];
  picks: RecommendationPick[];
}

function popularityScore(game: Game): number {
  // Rating first, review volume as the confidence weight behind it.
  const reviews = Math.max(0, game.reviewCount || 0);
  return (Number(game.rating) || 0) * 10 + Math.min(30, Math.log10(reviews + 1) * 5);
}

function pickReasons(
  game: Game,
  profile: TasteProfile,
  personalized: boolean
): string[] {
  if (!personalized) return ["Popular in the catalog"];
  const reasons: string[] = [];
  if (genreAffinityRatio(profile, game.genre) > 0) {
    reasons.push(`Because you play ${game.genre}`);
  }
  if (game.rating >= 4.7) reasons.push(`Rated ★ ${game.rating.toFixed(1)}`);
  else if (game.rating >= 4.4) reasons.push("Well reviewed");
  return reasons.length > 0 ? reasons : ["Worth a look"];
}

/**
 * "For you" picks from games the user does not already own. With no
 * taste data (empty collection, or no favorites/ratings/completions/
 * hours yet) this falls back to popular catalog games and says so via
 * `personalized: false` so the UI can label it honestly.
 */
export function recommendForYou(
  allGames: readonly Game[],
  collectionGames: readonly Game[],
  signals: TasteSignals,
  options: { limit?: number; currentYear?: number } = {}
): ForYouResult {
  const limit = options.limit ?? 8;
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const profile = buildTasteProfile(collectionGames, signals);
  const personalized = hasTasteData(profile);
  const ownedIds = new Set(collectionGames.map((g) => g.id));

  const candidates = allGames.filter(
    (game) => !game.inCollection && !ownedIds.has(game.id)
  );

  const scored = candidates.map((game) => ({
    game,
    score: personalized
      ? scoreRecommendation(game, profile, currentYear)
      : popularityScore(game),
  }));

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (b.game.reviewCount || 0) - (a.game.reviewCount || 0) ||
      a.game.title.localeCompare(b.game.title)
  );

  return {
    personalized,
    topGenres: profile.topGenres.slice(0, 3),
    picks: scored.slice(0, limit).map(({ game, score }) => ({
      game,
      score,
      reasons: pickReasons(game, profile, personalized),
    })),
  };
}

// --- Play Next: taste-weighted seeded shuffle ---------------------------

function seededRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state ^ (state >>> 15)) * 2246822519;
    state = (state ^ (state >>> 13)) * 3266489917;
    return ((state ^ (state >>> 16)) >>> 0) / 4294967296;
  };
}

/**
 * Sampling weight for a Play Next candidate. Every game keeps a base
 * weight of 1 (shuffle still surprises), taste-matched genres and
 * higher ratings multiply it up to ~5x.
 */
export function playNextWeight(game: Game, profile: TasteProfile): number {
  const affinity = genreAffinityRatio(profile, game.genre);
  const ratingBoost = Math.max(0, (Number(game.rating) || 0) - 4) * 0.5;
  return 1 + affinity * 3 + ratingBoost;
}

/**
 * Order a pool by weighted sampling without replacement (Efraimidis–
 * Spirakis A-ES keys), deterministic for a given seed so rerolling
 * (seed + 1) gives fresh picks without render flicker.
 */
export function weightedPickOrder(
  pool: readonly Game[],
  profile: TasteProfile,
  seed: number
): Game[] {
  const random = seededRandom(seed);
  return pool
    .map((game) => {
      const weight = playNextWeight(game, profile);
      // A-ES key: u^(1/weight); heavier games skew toward 1.
      const key = Math.pow(Math.max(random(), Number.EPSILON), 1 / weight);
      return { game, key };
    })
    .sort((a, b) => b.key - a.key || a.game.title.localeCompare(b.game.title))
    .map(({ game }) => game);
}

/** Short "why this pick" line for the Play Next spotlight. */
export function playNextReason(
  game: Game,
  profile: TasteProfile
): string | null {
  if (!hasTasteData(profile)) return null;
  const ratio = genreAffinityRatio(profile, game.genre);
  if (ratio >= 0.99) return `Matches your top genre: ${game.genre}`;
  if (ratio > 0) return `Matches your taste in ${game.genre}`;
  return null;
}

// --- Related games -------------------------------------------------------

/**
 * Relatedness of a candidate to a target game:
 * same genre 40 + same (real) developer 30 + era proximity 0..20
 * (fades over 10 years) + community rating 0..10.
 * Placeholder developers never count as "same developer" — most of
 * the catalog shares that placeholder.
 */
export function scoreRelatedGame(target: Game, candidate: Game): number {
  let score = 0;
  if (candidate.genre && candidate.genre === target.genre) score += 40;
  const targetDev = displayDeveloper(target.developer);
  const candidateDev = displayDeveloper(candidate.developer);
  if (targetDev && candidateDev && targetDev === candidateDev) score += 30;
  const yearGap = Math.abs(candidate.releaseYear - target.releaseYear);
  score += Math.max(0, 20 - yearGap * 2);
  score += Math.max(0, Math.min(1, ((Number(candidate.rating) || 0) - 3) / 2)) * 10;
  return score;
}

export interface RelatedPick {
  game: Game;
  score: number;
  reason: string;
}

export function relatedGames(
  allGames: readonly Game[],
  target: Game,
  limit = 4
): RelatedPick[] {
  const targetDev = displayDeveloper(target.developer);
  return allGames
    .filter((candidate) => candidate.id !== target.id)
    .map((game) => ({ game, score: scoreRelatedGame(target, game) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.game.rating - a.game.rating ||
        (b.game.reviewCount || 0) - (a.game.reviewCount || 0) ||
        a.game.title.localeCompare(b.game.title)
    )
    .slice(0, limit)
    .map(({ game, score }) => ({
      game,
      score,
      reason:
        targetDev && displayDeveloper(game.developer) === targetDev
          ? `More from ${targetDev}`
          : game.genre === target.genre
            ? `More ${game.genre}`
            : "Similar era",
    }));
}
