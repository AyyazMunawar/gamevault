// Vault Wrapped archetype derivation (all-time library stats).
// Pure logic, extracted from the modal so it is unit-testable.
import type { getCollectionAnalytics } from "./analytics";

/** Shared fallback so archetype, slides, and the share card agree. */
export const WRAPPED_NO_GENRE = "None yet";

export function deriveArchetype(
  analytics: ReturnType<typeof getCollectionAnalytics>,
  journalCount: number
): { title: string; tagline: string } {
  const completionRate = analytics.total
    ? Math.round((analytics.completed / analytics.total) * 100)
    : 0;
  const topGenre = analytics.favoriteGenres[0]?.[0] || WRAPPED_NO_GENRE;

  if (analytics.total === 0) {
    return {
      title: "The Blank Slate",
      tagline:
        "Your vault is empty — add your first game and your Wrapped story starts here.",
    };
  }

  if (analytics.completed >= 5 && completionRate >= 55) {
    return {
      title: "The Completionist",
      tagline: `You finish what you start — ${completionRate}% of your vault is cleared, led by ${topGenre} journeys.`,
    };
  }
  if (analytics.totalHours >= 250) {
    return {
      title: "The Deep Diver",
      tagline: `With ${analytics.totalHours.toLocaleString("en-US")} hours logged, you commit fully to unforgettable worlds.`,
    };
  }
  if (journalCount >= 4) {
    return {
      title: "The Archivist",
      tagline: `You treat games as stories worth remembering — ${journalCount} journal reflections recorded in your vault.`,
    };
  }
  if (analytics.favoriteGenres.length >= 5) {
    return {
      title: "The Genre Explorer",
      tagline: `Curious across ${analytics.favoriteGenres.length} distinct genres, with ${topGenre} leading your rotation.`,
    };
  }
  if (analytics.backlog > analytics.completed) {
    return {
      title: "The Curator",
      tagline: `Always building the ultimate queue — ${analytics.backlog} hand-picked worlds waiting for the right evening.`,
    };
  }
  return {
    title: "The Story Seeker",
    tagline: `A focused library built around high-craft ${topGenre} adventures and memorable campaigns.`,
  };
}

