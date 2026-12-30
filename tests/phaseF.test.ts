import { describe, expect, it } from "vitest";
import { parseSteamPrice } from "../api/_price.js";
import {
  backlogEstimate,
  estimateForGame,
  remainingEstimatedHours,
} from "../src/utils/estimates";
import { followedFirst, toggleId, upcomingReleases } from "../src/utils/releases";
import {
  buildLibrarySummaryText,
  buildPublicProfileSnapshot,
  parsePublicProfile,
} from "../src/utils/shareProfile";
import {
  checkWishlistPrices,
  isPriceDrop,
  parsePriceResponse,
  type SteamPrice,
} from "../src/utils/steamPrice";
import { mergeVaultData, validateGameVaultBackup } from "../src/utils/storage";
import { makeBackup, makeGame, makePayload } from "./helpers";

describe("genre time estimates (rough, labeled)", () => {
  it("uses genre averages and user overrides", () => {
    const rpg = makeGame({ id: "a", genre: "RPG" });
    expect(estimateForGame(rpg)).toEqual({ hours: 45, isOverride: false });
    expect(estimateForGame(rpg, { a: 100 })).toEqual({ hours: 100, isOverride: true });
    expect(estimateForGame(makeGame({ genre: "Unknown" })).hours).toBe(15);
  });

  it("scales remaining hours by progress; completed = 0", () => {
    expect(
      remainingEstimatedHours(makeGame({ genre: "Action", status: "backlog", progress: 0 }))
    ).toBe(14);
    expect(
      remainingEstimatedHours(makeGame({ genre: "Action", status: "playing", progress: 50 }))
    ).toBe(7);
    expect(
      remainingEstimatedHours(makeGame({ genre: "Action", status: "completed", progress: 100 }))
    ).toBe(0);
  });

  it("totals backlog + finish estimate at X hrs/day", () => {
    const games = [
      makeGame({ id: "1", genre: "RPG", status: "backlog" }), // 45
      makeGame({ id: "2", genre: "Indie", status: "on-hold" }), // 7
      makeGame({ id: "3", genre: "Action", status: "playing", progress: 50 }), // 7 left
      makeGame({ id: "4", genre: "Action", status: "completed", progress: 100 }),
    ];
    const result = backlogEstimate(games, {}, 2, new Date("2026-12-30T12:00:00"));
    expect(result.gameCount).toBe(2);
    expect(result.totalHours).toBe(52);
    expect(result.playingHours).toBe(7);
    expect(result.daysToFinish).toBe(26);
    expect(result.finishDate).toBe("2027-01-25");
    expect(backlogEstimate([], {}, 2).finishDate).toBeNull();
  });
});

describe("Steam price parsing", () => {
  it("parses PKR price_overview with discount", () => {
    const price = parseSteamPrice(
      {
        "1245620": {
          success: true,
          data: {
            is_free: false,
            price_overview: {
              currency: "PKR",
              initial: 1199900,
              final: 599900,
              discount_percent: 50,
              initial_formatted: "Rs 11,999",
              final_formatted: "Rs 5,999",
            },
          },
        },
      },
      1245620
    );
    expect(price).toMatchObject({ currency: "PKR", final: 599900, discountPercent: 50 });
  });

  it("handles free, missing, and failed entries", () => {
    expect(
      parseSteamPrice({ "730": { success: true, data: { is_free: true } } }, 730)
    ).toMatchObject({ isFree: true, final: 0 });
    expect(parseSteamPrice({ "1": { success: true, data: {} } }, 1)).toBeNull();
    expect(parseSteamPrice({ "1": { success: false } }, 1)).toBeNull();
    expect(parseSteamPrice(null, 1)).toBeNull();
  });

  it("validates the /api/price client response", () => {
    expect(parsePriceResponse({ price: null })).toBeNull();
    expect(parsePriceResponse({})).toBeNull();
    expect(
      parsePriceResponse({
        price: { final: 1999, initial: 3999, currency: "USD", region: "US", discountPercent: 50 },
      })
    ).toMatchObject({ final: 1999, currency: "USD", region: "US" });
  });
});

describe("wishlist price-drop check", () => {
  const price = (final: number, currency = "PKR"): SteamPrice => ({
    isFree: final === 0,
    currency,
    initial: final,
    final,
    discountPercent: 0,
    initialFormatted: "",
    finalFormatted: `Rs ${final / 100}`,
    region: "PK",
  });

  it("detects drops only in the same currency", () => {
    const prev = { final: 500000, currency: "PKR", formatted: "Rs 5,000", checkedAt: "" };
    expect(isPriceDrop(prev, price(400000))).toBe(true);
    expect(isPriceDrop(prev, price(500000))).toBe(false);
    expect(isPriceDrop(prev, price(100, "USD"))).toBe(false);
    expect(isPriceDrop(undefined, price(1))).toBe(false);
  });

  it("caps fetches, skips games without app ids, records updates", async () => {
    const games = Array.from({ length: 30 }, (_, i) =>
      makeGame({ id: `g${i}`, steamAppId: 1000 + i })
    );
    games.push(makeGame({ id: "no-app" }));
    let fetches = 0;
    const result = await checkWishlistPrices(
      games,
      { g0: { final: 900000, currency: "PKR", formatted: "Rs 9,000", checkedAt: "" } },
      async () => {
        fetches += 1;
        return price(400000);
      }
    );
    expect(fetches).toBe(20);
    expect(result.checked).toBe(20);
    expect(result.drops.map((d) => d.game.id)).toEqual(["g0"]);
    expect(Object.keys(result.updates)).toHaveLength(20);
  });
});

describe("release calendar + following", () => {
  it("lists current/future years sorted, followed pinned first", () => {
    const games = [
      makeGame({ id: "old", releaseYear: 2020 }),
      makeGame({ id: "b", releaseYear: 2027, reviewCount: 10 }),
      makeGame({ id: "a", releaseYear: 2026, reviewCount: 5 }),
      makeGame({ id: "c", releaseYear: 2026, reviewCount: 50 }),
    ];
    const releases = upcomingReleases(games, ["b"], 2026);
    expect(releases.map((r) => r.game.id)).toEqual(["c", "a", "b"]);
    expect(followedFirst(releases).map((r) => r.game.id)).toEqual(["b", "c", "a"]);
    expect(releases.find((r) => r.game.id === "b")?.followed).toBe(true);
  });

  it("toggles ids", () => {
    expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("share summary + public profile snapshot", () => {
  const games = [
    makeGame({ id: "1", title: "Hades", status: "completed", hoursPlayed: 40 }),
    makeGame({ id: "2", title: "Elden Ring", status: "backlog", hoursPlayed: 0 }),
  ];

  it("builds summary text", () => {
    const text = buildLibrarySummaryText(games, "Mian");
    expect(text).toContain("Mian's GameVault library: 2 games");
    expect(text).toContain("Most played: Hades");
  });

  it("builds and parses a snapshot, rejecting junk", () => {
    const snap = buildPublicProfileSnapshot(games, "Mian", { "1": 5 });
    expect(snap.stats).toMatchObject({ total: 2, completed: 1, backlog: 1, totalHours: 40 });
    expect(snap.topGames[0].title).toBe("Hades");
    expect(parsePublicProfile(snap)).toEqual(snap);
    expect(parsePublicProfile(null)).toBeNull();
    expect(parsePublicProfile({ displayName: "" })).toBeNull();
    expect(parsePublicProfile("x")).toBeNull();
  });
});

describe("Phase F schema compatibility (additive v2)", () => {
  it("old backups without Phase F fields load with defaults", () => {
    const legacy = makePayload({ collectionIds: ["hades"] }) as unknown as Record<string, unknown>;
    delete legacy.estimatedHours;
    delete legacy.wantToBuy;
    delete legacy.lastSeenPrices;
    delete legacy.followingIds;
    delete legacy.publicProfileEnabled;
    const result = validateGameVaultBackup(
      makeBackup(legacy as never),
      new Set(["hades"])
    );
    expect(result.valid).toBe(true);
    expect(result.data).toMatchObject({
      estimatedHours: {},
      wantToBuy: [],
      lastSeenPrices: {},
      followingIds: [],
      publicProfileEnabled: false,
    });
  });

  it("sanitizes Phase F fields and merges unions", () => {
    const incoming = makePayload({
      collectionIds: ["hades"],
      estimatedHours: { hades: 33.3, bad: -5 },
      wantToBuy: ["hades", "unknown-game"],
      followingIds: ["hades"],
      lastSeenPrices: {
        hades: { final: 100, currency: "PKR", formatted: "Rs 1", checkedAt: "x" },
        junk: { final: -1 } as never,
      },
      publicProfileEnabled: true,
    });
    const result = validateGameVaultBackup(makeBackup(incoming), new Set(["hades"]));
    expect(result.data?.estimatedHours).toEqual({ hades: 33.5 });
    expect(result.data?.wantToBuy).toEqual(["hades"]);
    expect(result.data?.lastSeenPrices).toEqual({
      hades: { final: 100, currency: "PKR", formatted: "Rs 1", checkedAt: "x" },
    });
    const merged = mergeVaultData(
      makePayload({ wantToBuy: ["a"], followingIds: ["x"] }),
      makePayload({ wantToBuy: ["b"], followingIds: ["y"], publicProfileEnabled: true })
    );
    expect(merged.wantToBuy.sort()).toEqual(["a", "b"]);
    expect(merged.followingIds.sort()).toEqual(["x", "y"]);
    expect(merged.publicProfileEnabled).toBe(true);
  });
});
