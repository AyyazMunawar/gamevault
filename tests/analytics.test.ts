import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatCompactCount,
  formatDisplayDate,
  formatReviewLabel,
  formatShortStatus,
  getCollectionAnalytics,
  getDashboardStats,
  getJournalAnalytics,
} from "../src/utils/analytics";
import { makeGame, makeJournalEntry } from "./helpers";

describe("formatters", () => {
  it("formatShortStatus covers every status", () => {
    expect(formatShortStatus("playing")).toBe("Playing");
    expect(formatShortStatus("completed")).toBe("Completed");
    expect(formatShortStatus("backlog")).toBe("Want to play");
    expect(formatShortStatus("on-hold")).toBe("On hold");
    expect(formatShortStatus("dropped")).toBe("Dropped");
    expect(formatShortStatus("catalog")).toBe("Catalog");
  });

  it("formatCompactCount handles zero, thousands and millions", () => {
    expect(formatCompactCount(0)).toBe("0");
    expect(formatCompactCount(999)).toBe("999");
    expect(formatCompactCount(1500)).toBe("2K");
    expect(formatCompactCount(1_250_000)).toBe("1.3M");
  });

  it("formatReviewLabel falls back when count is missing/zero", () => {
    expect(formatReviewLabel(undefined, "No reviews")).toBe("No reviews");
    expect(formatReviewLabel(0, "No reviews")).toBe("No reviews");
    expect(formatReviewLabel(2500)).toBe("3K reviews");
  });

  it("formatBytes scales units", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1048576)).toBe("5.0 MB");
  });

  it("formatDisplayDate formats ISO dates and passes through invalid ones", () => {
    expect(formatDisplayDate("2026-01-02")).toContain("2026");
    expect(formatDisplayDate("not-a-date")).toBe("not-a-date");
  });
});

describe("getDashboardStats", () => {
  it("empty collection yields zeros, no NaN", () => {
    expect(getDashboardStats([])).toEqual({
      total: 0,
      playing: 0,
      completed: 0,
      backlog: 0,
      backlogProgress: 0,
    });
  });

  it("counts statuses and backlog progress", () => {
    const games = [
      makeGame({ id: "1", status: "completed" }),
      makeGame({ id: "2", status: "completed" }),
      makeGame({ id: "3", status: "playing" }),
      makeGame({ id: "4", status: "backlog" }),
      makeGame({ id: "5", status: "backlog" }),
    ];
    const stats = getDashboardStats(games);
    expect(stats).toMatchObject({
      total: 5,
      playing: 1,
      completed: 2,
      backlog: 2,
      backlogProgress: 50,
    });
  });
});

describe("getCollectionAnalytics", () => {
  it("empty collection is safe", () => {
    const result = getCollectionAnalytics([]);
    expect(result.total).toBe(0);
    expect(result.totalHours).toBe(0);
    expect(result.averageProgress).toBe(0);
    expect(result.averageRating).toBe("0.0");
    expect(result.mostPlayed).toEqual([]);
  });

  it("aggregates hours, averages, genres and most played", () => {
    const games = [
      makeGame({
        id: "1",
        genre: "RPG",
        status: "playing",
        hoursPlayed: 30,
        progress: 60,
        rating: 5,
      }),
      makeGame({
        id: "2",
        genre: "RPG",
        status: "completed",
        hoursPlayed: 10,
        progress: 100,
        rating: 4,
      }),
      makeGame({
        id: "3",
        genre: "Horror",
        status: "dropped",
        hoursPlayed: 0,
        progress: 5,
        rating: 3,
      }),
    ];
    const result = getCollectionAnalytics(games);
    expect(result.totalHours).toBe(40);
    expect(result.averageProgress).toBe(55);
    expect(result.averageRating).toBe("4.0");
    expect(result.remaining).toBe(1);
    expect(result.favoriteGenres[0]).toEqual(["RPG", 2]);
    expect(result.mostPlayed[0].id).toBe("1");
  });
});

describe("getJournalAnalytics", () => {
  it("empty journal is safe", () => {
    const result = getJournalAnalytics([], new Map());
    expect(result.total).toBe(0);
    expect(result.averageRating).toBe("0.0");
    expect(result.mostMentioned).toBe("No entries yet");
    expect(result.recentDate).toBe("No activity");
  });

  it("aggregates entries and finds the most mentioned game", () => {
    const game = makeGame({ id: "hades", title: "Hades" });
    const entries = [
      makeJournalEntry({ id: "e1", gameId: "hades", personalRating: 9, hoursPlayed: 3, date: "2026-01-01" }),
      makeJournalEntry({
        id: "e2",
        gameId: "hades",
        entryType: "review",
        personalRating: 10,
        hoursPlayed: 2,
        date: "2026-02-01",
      }),
      makeJournalEntry({ id: "e3", gameId: "other", personalRating: 5, hoursPlayed: 1, date: "2025-12-01" }),
    ];
    const result = getJournalAnalytics(entries, new Map([["hades", game]]));
    expect(result.total).toBe(3);
    expect(result.totalHours).toBe(6);
    expect(result.averageRating).toBe("8.0");
    expect(result.reviewedGames).toBe(1);
    expect(result.mostMentioned).toBe("Hades");
    expect(result.recentDate).toContain("2026");
  });
});
