// Backlog time estimates (Phase F).
//
// HONESTY NOTE: these are rough genre-average guesses baked into the
// app, NOT HowLongToBeat (or any measured) data. A genre average can
// be way off for a specific game (a 100h RPG vs a 6h one), so the UI
// always labels them "rough estimate" and the user can override the
// estimate per game (stored in vaultData.estimatedHours).
import type { Game } from "../types/gamevault";

/** Rough typical hours-to-finish by catalog genre. Estimate only. */
export const GENRE_ESTIMATED_HOURS: Record<string, number> = {
  RPG: 45,
  Adventure: 18,
  Action: 14,
  Shooter: 10,
  Horror: 9,
  Platformer: 8,
  Indie: 7,
  Racing: 12,
  Sports: 15,
  Strategy: 30,
  Simulation: 35,
};

export const DEFAULT_ESTIMATED_HOURS = 15;

export interface GameEstimate {
  hours: number;
  /** True when the user set their own estimate for this game. */
  isOverride: boolean;
}

export function estimateForGame(
  game: Pick<Game, "id" | "genre">,
  overrides: Record<string, number> = {}
): GameEstimate {
  const override = overrides[game.id];
  if (Number.isFinite(override) && override > 0) {
    return { hours: override, isOverride: true };
  }
  return {
    hours: GENRE_ESTIMATED_HOURS[game.genre] ?? DEFAULT_ESTIMATED_HOURS,
    isOverride: false,
  };
}

/**
 * Estimated hours still to go: the estimate scaled by unfinished
 * progress. Completed games need 0; a game at 50% needs ~half its
 * estimate (progress is user-reported, so this stays rough).
 */
export function remainingEstimatedHours(
  game: Pick<Game, "id" | "genre" | "status" | "progress">,
  overrides: Record<string, number> = {}
): number {
  if (game.status === "completed") return 0;
  const { hours } = estimateForGame(game, overrides);
  const progress = Math.min(100, Math.max(0, Number(game.progress) || 0));
  return Math.round(hours * (1 - progress / 100) * 2) / 2;
}

export interface BacklogEstimate {
  /** Games counted: status backlog or on-hold. */
  gameCount: number;
  /** Sum of remaining estimated hours for those games. */
  totalHours: number;
  /** Currently-playing games' remaining estimate, shown separately. */
  playingCount: number;
  playingHours: number;
  hoursPerDay: number;
  /** Whole days to clear the backlog at hoursPerDay (0 when empty). */
  daysToFinish: number;
  /** ISO date (YYYY-MM-DD) the backlog would finish, or null if empty. */
  finishDate: string | null;
}

export function backlogEstimate(
  collectionGames: Game[],
  overrides: Record<string, number> = {},
  hoursPerDay = 2,
  now: Date = new Date()
): BacklogEstimate {
  const rate = Number.isFinite(hoursPerDay) && hoursPerDay > 0 ? hoursPerDay : 2;
  let gameCount = 0;
  let totalHours = 0;
  let playingCount = 0;
  let playingHours = 0;
  for (const game of collectionGames) {
    if (game.status === "backlog" || game.status === "on-hold") {
      gameCount += 1;
      totalHours += remainingEstimatedHours(game, overrides);
    } else if (game.status === "playing") {
      playingCount += 1;
      playingHours += remainingEstimatedHours(game, overrides);
    }
  }
  totalHours = Math.round(totalHours * 2) / 2;
  playingHours = Math.round(playingHours * 2) / 2;
  const daysToFinish = totalHours > 0 ? Math.ceil(totalHours / rate) : 0;
  let finishDate: string | null = null;
  if (daysToFinish > 0) {
    const finish = new Date(now);
    finish.setDate(finish.getDate() + daysToFinish);
    finishDate = finish.toISOString().slice(0, 10);
  }
  return {
    gameCount,
    totalHours,
    playingCount,
    playingHours,
    hoursPerDay: rate,
    daysToFinish,
    finishDate,
  };
}
