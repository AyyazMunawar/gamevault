import { describe, expect, it } from "vitest";
import {
  matchesDecade,
  matchesExploreFilters,
} from "../src/pages/explore/exploreFilters";
import { applyBulkEdit } from "../src/utils/bulkEdit";
import { makePayload } from "./helpers";

function seededPayload() {
  return makePayload({
    collectionIds: ["a", "b", "c"],
    favorites: ["a"],
    status: { a: "backlog", b: "playing", c: "backlog" },
    tagsByGame: { a: ["Co-op"] },
  });
}

describe("applyBulkEdit", () => {
  it("sets status for selected games only, stamping dates", () => {
    const next = applyBulkEdit(
      seededPayload(),
      ["a", "c", "missing", "a"],
      { type: "set-status", status: "completed" },
      "2026-12-30"
    );
    expect(next.status).toEqual({
      a: "completed",
      b: "playing",
      c: "completed",
    });
    expect(next.progress.a).toBe(100);
    expect(next.finishedAt.a).toBe("2026-12-30");
    expect(next.finishedAt.b).toBeUndefined();
  });

  it("favorites and unfavorites without duplicates", () => {
    const fav = applyBulkEdit(seededPayload(), ["a", "b"], {
      type: "favorite",
    });
    expect(fav.favorites).toEqual(["a", "b"]);
    const unfav = applyBulkEdit(fav, ["a", "b"], { type: "unfavorite" });
    expect(unfav.favorites).toEqual([]);
  });

  it("adds a tag preserving existing tags, ignoring blank tags", () => {
    const next = applyBulkEdit(seededPayload(), ["a", "b"], {
      type: "add-tag",
      tag: "  Steam ",
    });
    expect(next.tagsByGame.a).toEqual(["Co-op", "Steam"]);
    expect(next.tagsByGame.b).toEqual(["Steam"]);
    const blank = applyBulkEdit(seededPayload(), ["a"], {
      type: "add-tag",
      tag: "   ",
    });
    expect(blank.tagsByGame.a).toEqual(["Co-op"]);
  });

  it("removes games from collection, favorites and status", () => {
    const next = applyBulkEdit(seededPayload(), ["a", "c"], {
      type: "remove",
    });
    expect(next.collectionIds).toEqual(["b"]);
    expect(next.favorites).toEqual([]);
    expect(next.status).toEqual({ b: "playing" });
  });

  it("is a no-op for empty or unknown selections", () => {
    const payload = seededPayload();
    expect(applyBulkEdit(payload, [], { type: "favorite" })).toBe(payload);
    expect(applyBulkEdit(payload, ["nope"], { type: "remove" })).toBe(payload);
  });
});

describe("explore decade/rating filters", () => {
  it("matches decades at the boundaries", () => {
    expect(matchesDecade(2026, "2020s")).toBe(true);
    expect(matchesDecade(2019, "2020s")).toBe(false);
    expect(matchesDecade(2010, "2010s")).toBe(true);
    expect(matchesDecade(2009, "2010s")).toBe(false);
    expect(matchesDecade(2000, "2000s")).toBe(true);
    expect(matchesDecade(1995, "1990s")).toBe(true);
    expect(matchesDecade(1989, "before-1990")).toBe(true);
    expect(matchesDecade(1990, "before-1990")).toBe(false);
    expect(matchesDecade(1975, "all")).toBe(true);
  });

  it("combines decade and minimum rating", () => {
    const game = { releaseYear: 2015, rating: 4.6 };
    expect(
      matchesExploreFilters(game, { decade: "2010s", minRating: 4.5 })
    ).toBe(true);
    expect(
      matchesExploreFilters(game, { decade: "2010s", minRating: 4.8 })
    ).toBe(false);
    expect(
      matchesExploreFilters(game, { decade: "2020s", minRating: 0 })
    ).toBe(false);
  });
});
