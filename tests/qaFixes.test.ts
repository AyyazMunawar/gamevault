// QA part 1 (data/logic) regressions: curated defaults, unrated
// games, custom-game delete/rename, popularity ordering, Wrapped
// empty-library archetype, and the yearly-goal numerator source.
import { describe, expect, it } from "vitest";
import { CURATED_GAMES_LIST } from "../src/data/games";
import {
  countFinishedInYear,
  formatRatingLabel,
  getCollectionAnalytics,
} from "../src/utils/analytics";
import { comparePopularity } from "../src/utils/catalogDisplay";
import {
  isCustomGame,
  removeCustomGame,
  renameCustomGame,
} from "../src/utils/customGames";
import { buildPublicProfileSnapshot } from "../src/utils/shareProfile";
import { buildSteamGame } from "../src/utils/steamSearch";
import { validateGameVaultBackup } from "../src/utils/storage";
import {
  deriveArchetype,
  WRAPPED_NO_GENRE,
} from "../src/utils/wrappedArchetype";
import { makeBackup, makeGame, makeJournalEntry, makePayload } from "./helpers";

describe("curated games carry no fake personal progress", () => {
  it("every curated game is catalog / 0% / 0h / not in collection", () => {
    for (const game of CURATED_GAMES_LIST) {
      expect(game.status).toBe("catalog");
      expect(game.progress).toBe(0);
      expect(game.hoursPlayed).toBe(0);
      expect(game.inCollection).toBe(false);
    }
  });
});

describe("unrated (rating 0) games", () => {
  it("live Steam search games are not rated", () => {
    const game = buildSteamGame(
      { id: 424242, name: "Obscure Game", tinyImage: null, price: null },
      {}
    );
    expect(game.rating).toBe(0);
    expect(game.reviewCount).toBeUndefined();
  });

  it("formatRatingLabel hides the star for unrated games", () => {
    expect(formatRatingLabel(0)).toBe("Not rated");
    expect(formatRatingLabel(4.8)).toBe("★ 4.8");
  });

  it("catalog average excludes unrated games", () => {
    const analytics = getCollectionAnalytics([
      makeGame({ id: "a", rating: 5 }),
      makeGame({ id: "b", rating: 4 }),
      makeGame({ id: "custom-1", rating: 0 }),
    ]);
    expect(analytics.averageRating).toBe("4.5");
    expect(analytics.ratedCount).toBe(2);
  });

  it("all-unrated library reports 0.0 with ratedCount 0", () => {
    const analytics = getCollectionAnalytics([
      makeGame({ id: "custom-1", rating: 0 }),
    ]);
    expect(analytics.averageRating).toBe("0.0");
    expect(analytics.ratedCount).toBe(0);
  });

  it("public profile average excludes unrated games", () => {
    const snapshot = buildPublicProfileSnapshot(
      [makeGame({ id: "a", rating: 4 }), makeGame({ id: "custom-1", rating: 0 })],
      "Tester"
    );
    expect(snapshot.stats.averageRating).toBe("4.0");
  });

  it("backup import migrates invented 4.5 on custom/steam games to 0", () => {
    const payload = makePayload({
      customGames: [
        makeGame({ id: "custom-1", rating: 4.5 }),
        makeGame({ id: "steam-999", rating: 4.5 }),
        // Registered catalog game: real 4.5 backed by review data.
        makeGame({ id: "steam-111", rating: 4.5, reviewCount: 68000 }),
        makeGame({ id: "custom-2", rating: 0 }),
      ],
    });
    const result = validateGameVaultBackup(makeBackup(payload), new Set());
    expect(result.valid).toBe(true);
    const byId = new Map(result.data!.customGames.map((g) => [g.id, g.rating]));
    expect(byId.get("custom-1")).toBe(0);
    expect(byId.get("steam-999")).toBe(0);
    expect(byId.get("steam-111")).toBe(4.5);
    expect(byId.get("custom-2")).toBe(0);
  });
});

describe("custom game delete / rename", () => {
  const payload = makePayload({
    collectionIds: ["custom-1", "hades"],
    favorites: ["custom-1"],
    wantToBuy: ["custom-1"],
    followingIds: ["custom-1"],
    customGames: [makeGame({ id: "custom-1", title: "My Game" })],
    journalEntries: [
      makeJournalEntry({ id: "j1", gameId: "custom-1" }),
      makeJournalEntry({ id: "j2", gameId: "hades" }),
    ],
    tierList: { S: ["custom-1"], A: [], B: [], C: [], D: ["hades"] },
    shelves: [
      { id: "s1", name: "Shelf", description: "", gameIds: ["custom-1", "hades"], createdAt: "" },
    ],
    status: { "custom-1": "playing", hades: "backlog" },
    progress: { "custom-1": 40 },
    hours: { "custom-1": 3 },
    notes: { "custom-1": "note" },
    milestones: { "custom-1": [{ id: "m1", label: "Boss", completed: false }] },
    personalRatings: { "custom-1": 5 },
    startedAt: { "custom-1": "2026-01-01" },
    finishedAt: { "custom-1": "2026-02-01" },
    ownedPlatform: { "custom-1": "PC" },
    tagsByGame: { "custom-1": ["Cozy"] },
    estimatedHours: { "custom-1": 10 },
    lastSeenPrices: {
      "custom-1": { final: 100, currency: "USD", formatted: "$1", checkedAt: "" },
    },
  });

  it("removes the game and every reference to it", () => {
    const next = removeCustomGame(payload, "custom-1");
    expect(next.customGames).toEqual([]);
    expect(next.collectionIds).toEqual(["hades"]);
    expect(next.favorites).toEqual([]);
    expect(next.wantToBuy).toEqual([]);
    expect(next.followingIds).toEqual([]);
    expect(next.journalEntries.map((e) => e.id)).toEqual(["j2"]);
    expect(next.tierList.S).toEqual([]);
    expect(next.tierList.D).toEqual(["hades"]);
    expect(next.shelves[0].gameIds).toEqual(["hades"]);
    for (const record of [
      next.status,
      next.progress,
      next.hours,
      next.notes,
      next.milestones,
      next.personalRatings,
      next.startedAt,
      next.finishedAt,
      next.ownedPlatform,
      next.tagsByGame,
      next.estimatedHours,
      next.lastSeenPrices,
    ]) {
      expect(record).not.toHaveProperty("custom-1");
    }
    expect(next.status.hades).toBe("backlog");
  });

  it("catalog games cannot be deleted this way", () => {
    expect(isCustomGame(payload, "hades")).toBe(false);
    expect(removeCustomGame(payload, "hades")).toBe(payload);
  });

  it("renames manual games only, ignoring blank titles", () => {
    const renamed = renameCustomGame(payload, "custom-1", "  New Name  ");
    expect(renamed.customGames[0].title).toBe("New Name");
    expect(renameCustomGame(payload, "custom-1", "   ")).toBe(payload);
    const steamPayload = makePayload({
      customGames: [makeGame({ id: "steam-999", title: "Steam Game" })],
    });
    expect(renameCustomGame(steamPayload, "steam-999", "Other")).toBe(
      steamPayload
    );
  });
});

describe("popularity ordering", () => {
  it("sorts by review count desc, unrated/no-review games last", () => {
    const games = [
      makeGame({ id: "a", title: "A", rating: 4.9, reviewCount: 100 }),
      makeGame({ id: "b", title: "B", rating: 4.0, reviewCount: 5000 }),
      makeGame({ id: "custom-1", title: "C", rating: 0 }),
      makeGame({ id: "d", title: "D", rating: 4.9, reviewCount: 5000 }),
    ];
    const sorted = [...games].sort(comparePopularity).map((g) => g.id);
    // b/d tie on reviews -> higher rating first; no-review game last.
    expect(sorted).toEqual(["d", "b", "a", "custom-1"]);
  });
});

describe("yearly goal numerator", () => {
  it("counts only games finished in the goal year", () => {
    const finishedAt = {
      a: "2026-03-01",
      b: "2025-12-31",
      c: "2026-11-20",
    };
    expect(countFinishedInYear(finishedAt, 2026)).toBe(2);
    expect(countFinishedInYear(finishedAt, 2025)).toBe(1);
    expect(countFinishedInYear({}, 2026)).toBe(0);
  });
});

describe("Wrapped archetype", () => {
  it("empty library gets the blank-slate archetype, no invented genre", () => {
    const analytics = getCollectionAnalytics([]);
    const archetype = deriveArchetype(analytics, 0);
    expect(archetype.title).toBe("The Blank Slate");
    expect(archetype.tagline).not.toContain("Adventure");
    expect(archetype.tagline).not.toContain("Action");
    expect(analytics.favoriteGenres[0]?.[0] || WRAPPED_NO_GENRE).toBe(
      WRAPPED_NO_GENRE
    );
  });

  it("non-empty library still derives a real archetype", () => {
    const analytics = getCollectionAnalytics([
      makeGame({ id: "a", genre: "RPG", status: "backlog" }),
      makeGame({ id: "b", genre: "RPG", status: "backlog" }),
    ]);
    const archetype = deriveArchetype(analytics, 0);
    expect(archetype.title).toBe("The Curator");
    expect(archetype.tagline).toContain("2 hand-picked");
  });
});
