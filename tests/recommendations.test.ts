import { describe, expect, it } from "vitest";
import { buildCatalogDescription, CURATED_GAMES_LIST } from "../src/data/games";
import {
  MAX_RENDERED_CARDS,
  PAGE_STEP,
  visibleWindow,
} from "../src/pages/explore/exploreFilters";
import {
  collectionOrderIndex,
  compareRecentlyAdded,
  displayDeveloper,
  displayPublisher,
  isPlaceholderStudio,
} from "../src/utils/catalogDisplay";
import {
  IMAGE_SIZES,
  steamCoverSmallUrl,
  steamCoverSrcSet,
} from "../src/utils/gameImages";
import {
  buildTasteProfile,
  genreAffinityRatio,
  hasTasteData,
  playNextWeight,
  recommendForYou,
  relatedGames,
  scoreRecommendation,
  scoreRelatedGame,
  weightedPickOrder,
} from "../src/utils/recommendations";
import { buildSteamGame } from "../src/utils/steamSearch";
import { makeGame } from "./helpers";

const CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps";

describe("genre affinity from taste signals", () => {
  it("weights favorites, high personal ratings, completions, and hours", () => {
    const collection = [
      makeGame({ id: "rpg-fav", genre: "RPG", status: "backlog", hoursPlayed: 0 }),
      makeGame({ id: "rpg-done", genre: "RPG", status: "completed", hoursPlayed: 60 }),
      makeGame({ id: "horror", genre: "Horror", status: "backlog", hoursPlayed: 10 }),
      makeGame({ id: "plain", genre: "Racing", status: "backlog", hoursPlayed: 0 }),
    ];
    const profile = buildTasteProfile(collection, {
      favoriteIds: new Set(["rpg-fav"]),
      personalRatings: { "rpg-fav": 5, horror: 4, plain: 2 },
    });
    // RPG: favorite 3 + rating5 3 + completed 2 + hours capped 3 = 11
    expect(profile.genreAffinity.RPG).toBe(11);
    // Horror: rating4 1.5 + 10h 0.5 = 2; Racing rating 2 contributes 0
    expect(profile.genreAffinity.Horror).toBe(2);
    expect(profile.genreAffinity.Racing).toBeUndefined();
    expect(profile.topGenres).toEqual(["RPG", "Horror"]);
    expect(profile.signalGameCount).toBe(3);
    expect(genreAffinityRatio(profile, "RPG")).toBe(1);
    expect(genreAffinityRatio(profile, "Horror")).toBeCloseTo(2 / 11);
    expect(genreAffinityRatio(profile, "Sports")).toBe(0);
    expect(hasTasteData(profile)).toBe(true);
  });

  it("has no taste data for an empty or signal-free collection", () => {
    const empty = buildTasteProfile([], {
      favoriteIds: new Set(),
      personalRatings: {},
    });
    expect(hasTasteData(empty)).toBe(false);
    expect(empty.topGenres).toEqual([]);

    const noSignals = buildTasteProfile(
      [makeGame({ status: "backlog", hoursPlayed: 0 })],
      { favoriteIds: [], personalRatings: { "game-1": 3 } }
    );
    expect(hasTasteData(noSignals)).toBe(false);
  });
});

describe("recommendation scoring", () => {
  const collection = [
    makeGame({ id: "owned-rpg", genre: "RPG", status: "completed", hoursPlayed: 40 }),
  ];
  const signals = { favoriteIds: new Set(["owned-rpg"]), personalRatings: {} };

  it("scores affinity above rating/recency alone and excludes owned games", () => {
    const catalog = [
      ...collection,
      makeGame({
        id: "rpg-pick",
        title: "RPG Pick",
        genre: "RPG",
        rating: 4.6,
        releaseYear: 2020,
        inCollection: false,
        status: "catalog",
      }),
      makeGame({
        id: "new-shooter",
        title: "New Shooter",
        genre: "Shooter",
        rating: 4.9,
        releaseYear: 2026,
        inCollection: false,
        status: "catalog",
      }),
      makeGame({
        id: "owned-flag",
        title: "Owned Flag",
        genre: "RPG",
        rating: 5,
        releaseYear: 2026,
        inCollection: true,
      }),
    ];
    const result = recommendForYou(catalog, collection, signals, {
      currentYear: 2026,
    });
    expect(result.personalized).toBe(true);
    expect(result.topGenres).toEqual(["RPG"]);
    expect(result.picks.map((p) => p.game.id)).toEqual(["rpg-pick", "new-shooter"]);
    expect(result.picks[0].reasons[0]).toBe("Because you play RPG");
  });

  it("is deterministic and bounded", () => {
    const profile = buildTasteProfile(collection, signals);
    const game = makeGame({ genre: "RPG", rating: 5, releaseYear: 2026 });
    expect(scoreRecommendation(game, profile, 2026)).toBe(75);
    const old = makeGame({ genre: "Sports", rating: 3, releaseYear: 2000 });
    expect(scoreRecommendation(old, profile, 2026)).toBe(0);
  });

  it("falls back to popular games, labelled not personalized, with no taste data", () => {
    const catalog = [
      makeGame({
        id: "obscure",
        title: "Obscure",
        rating: 4.9,
        reviewCount: 12,
        inCollection: false,
        status: "catalog",
      }),
      makeGame({
        id: "beloved",
        title: "Beloved",
        rating: 4.8,
        reviewCount: 900_000,
        inCollection: false,
        status: "catalog",
      }),
      makeGame({ id: "owned", inCollection: true }),
    ];
    const result = recommendForYou(catalog, [], {
      favoriteIds: new Set(),
      personalRatings: {},
    });
    expect(result.personalized).toBe(false);
    expect(result.picks.map((p) => p.game.id)).toEqual(["beloved", "obscure"]);
    expect(result.picks[0].reasons).toEqual(["Popular in the catalog"]);
  });
});

describe("Play Next weighted picks", () => {
  it("weights taste-matched genres higher and is seed-deterministic", () => {
    const collection = [
      makeGame({ id: "owned", genre: "Horror", status: "completed", hoursPlayed: 20 }),
    ];
    const profile = buildTasteProfile(collection, {
      favoriteIds: new Set(["owned"]),
      personalRatings: {},
    });
    const horror = makeGame({ id: "h", genre: "Horror", rating: 4.5 });
    const racing = makeGame({ id: "r", genre: "Racing", rating: 4.5 });
    expect(playNextWeight(horror, profile)).toBeGreaterThan(
      playNextWeight(racing, profile)
    );

    const pool = Array.from({ length: 20 }, (_, i) =>
      makeGame({
        id: `g-${i}`,
        title: `Game ${i}`,
        genre: i % 2 === 0 ? "Horror" : "Racing",
        rating: 4.5,
      })
    );
    const first = weightedPickOrder(pool, profile, 7).map((g) => g.id);
    expect(weightedPickOrder(pool, profile, 7).map((g) => g.id)).toEqual(first);
    expect(new Set(first).size).toBe(20);
    // Over many rerolls, horror (taste-matched) wins the top spot
    // far more often than the 50% pure chance would give.
    let horrorWins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      if (weightedPickOrder(pool, profile, seed)[0].genre === "Horror") {
        horrorWins += 1;
      }
    }
    expect(horrorWins).toBeGreaterThan(120);
  });
});

describe("related games scoring", () => {
  it("combines genre, real developer, era, and rating", () => {
    const target = makeGame({
      id: "target",
      genre: "RPG",
      developer: "FromSoftware",
      releaseYear: 2022,
      rating: 4.9,
    });
    const sameStudioOtherGenre = makeGame({
      id: "sekiro-like",
      genre: "Action",
      developer: "FromSoftware",
      releaseYear: 2019,
      rating: 4.9,
    });
    const sameGenreFarEra = makeGame({
      id: "old-rpg",
      genre: "RPG",
      developer: "Other Studio",
      releaseYear: 2002,
      rating: 4.9,
    });
    expect(scoreRelatedGame(target, sameStudioOtherGenre)).toBeGreaterThan(40);
    const picks = relatedGames(
      [target, sameGenreFarEra, sameStudioOtherGenre],
      target,
      2
    );
    expect(picks.map((p) => p.game.id)).toEqual(["sekiro-like", "old-rpg"]);
    expect(picks[0].reason).toBe("More from FromSoftware");
    expect(picks[1].reason).toBe("More RPG");
  });

  it("never treats the placeholder developer as a shared studio", () => {
    const target = makeGame({
      id: "t",
      genre: "RPG",
      developer: "Steam Partner Studio",
      releaseYear: 2020,
    });
    const placeholderTwin = makeGame({
      id: "twin",
      genre: "Shooter",
      developer: "Steam Partner Studio",
      releaseYear: 2020,
      rating: 3,
    });
    // Era only: no genre, no developer points.
    expect(scoreRelatedGame(target, placeholderTwin)).toBe(20);
  });
});

describe("placeholder studio hiding", () => {
  it("hides placeholder/empty studios and keeps real ones", () => {
    expect(isPlaceholderStudio("Steam Partner Studio")).toBe(true);
    expect(isPlaceholderStudio(" steam partner studio ")).toBe(true);
    expect(isPlaceholderStudio("Steam")).toBe(true);
    expect(isPlaceholderStudio("Independent Studio")).toBe(true);
    expect(isPlaceholderStudio("")).toBe(true);
    expect(isPlaceholderStudio(undefined)).toBe(true);
    expect(isPlaceholderStudio("Valve")).toBe(false);

    expect(displayDeveloper("Steam Partner Studio")).toBeNull();
    expect(displayDeveloper(" FromSoftware ")).toBe("FromSoftware");
    expect(displayPublisher("Steam")).toBeNull();
    expect(displayPublisher("Bandai Namco Entertainment")).toBe(
      "Bandai Namco Entertainment"
    );
  });
});

describe("catalog cleanup honesty", () => {
  it("description names no placeholder studio and claims no reviews when zero", () => {
    const noReviews = buildCatalogDescription({
      t: "Mystery Game",
      g: "Horror",
      y: 2026,
      r: 4.9,
      c: 0,
      d: "Steam Partner Studio",
      p: "Steam",
    });
    expect(noReviews).toBe(
      "Mystery Game is a Horror game released in 2026 for PC."
    );
    expect(noReviews).not.toContain("review");
    expect(noReviews).not.toContain("Steam Partner");

    const reviewed = buildCatalogDescription({
      t: "Terraria-like",
      g: "Platformer",
      y: 2011,
      r: 4.9,
      c: 606_984,
      d: "Steam Partner Studio",
      p: "Steam",
    });
    expect(reviewed).toContain("Rated ★ 4.9 across 607K player reviews");
    expect(reviewed).not.toContain("Steam Partner");

    const realStudio = buildCatalogDescription({
      t: "Portal-like",
      g: "Strategy",
      y: 2011,
      r: 4.9,
      c: 412_000,
      d: "Valve",
      p: "Valve",
    });
    expect(realStudio).toContain("Developed by Valve.");
    expect(realStudio).not.toContain("published by Valve");
  });

  it("curated catalog games claim PC only and no fake added date", () => {
    for (const game of CURATED_GAMES_LIST) {
      expect(game.platforms).toEqual(["PC"]);
      expect(game.dateAdded).toBe("");
    }
  });

  it("live Steam search games claim PC only, no invented studio/date", () => {
    const game = buildSteamGame(
      { id: 999, name: "New Game", tinyImage: null, price: null },
      {}
    );
    expect(game.platforms).toEqual(["PC"]);
    expect(game.developer).toBe("");
    expect(game.publisher).toBe("");
    expect(game.dateAdded).toBe("");
  });

  it("recently-added follows collection insertion order, not dateAdded", () => {
    const order = collectionOrderIndex(["old", "mid", "new"]);
    const games = [
      makeGame({ id: "new", title: "New", dateAdded: "2001-06-15" }),
      makeGame({ id: "old", title: "Old", dateAdded: "2026-06-15" }),
      makeGame({ id: "mid", title: "Mid", dateAdded: "" }),
    ];
    const newestFirst = [...games].sort((a, b) =>
      compareRecentlyAdded(a, b, order)
    );
    expect(newestFirst.map((g) => g.id)).toEqual(["new", "mid", "old"]);
    const oldestFirst = [...games].sort((a, b) =>
      compareRecentlyAdded(a, b, order, false)
    );
    expect(oldestFirst.map((g) => g.id)).toEqual(["old", "mid", "new"]);
  });
});

describe("responsive cover srcSet", () => {
  it("builds 600w/1200w variants for Steam portrait covers", () => {
    expect(steamCoverSrcSet(`${CDN}/730/library_600x900_2x.jpg`)).toBe(
      `${CDN}/730/library_600x900.jpg 600w, ${CDN}/730/library_600x900_2x.jpg 1200w`
    );
    expect(steamCoverSrcSet(`${CDN}/730/library_600x900.jpg`)).toContain(
      "1200w"
    );
    expect(steamCoverSmallUrl(`${CDN}/730/library_600x900_2x.jpg`)).toBe(
      `${CDN}/730/library_600x900.jpg`
    );
    // Card sizes stay at/below the 600w variant even on retina;
    // hero sizes ask for the full viewport width.
    expect(IMAGE_SIZES.card).toContain("320px");
    expect(IMAGE_SIZES.hero).toBe("100vw");
  });

  it("leaves screenshots, wide artwork, and custom covers untouched", () => {
    const shot =
      "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/abc/ss_abc.600x338.jpg?t=1";
    expect(steamCoverSrcSet(shot)).toBeUndefined();
    expect(steamCoverSmallUrl(shot)).toBe(shot);
    expect(steamCoverSrcSet(`${CDN}/730/header.jpg`)).toBeUndefined();
    expect(steamCoverSrcSet(`${CDN}/730/library_hero.jpg`)).toBeUndefined();
    expect(steamCoverSrcSet("https://example.com/cover.jpg")).toBeUndefined();
    expect(steamCoverSrcSet("")).toBeUndefined();
    expect(steamCoverSrcSet(undefined)).toBeUndefined();
  });
});

describe("explore render window cap", () => {
  it("renders PAGE_STEP initially and never more than the DOM cap", () => {
    const games = Array.from({ length: 500 }, (_, i) => i);
    expect(visibleWindow(games, PAGE_STEP).games).toHaveLength(PAGE_STEP);
    expect(visibleWindow(games, PAGE_STEP).start).toBe(0);

    const deep = visibleWindow(games, 400);
    expect(deep.games).toHaveLength(MAX_RENDERED_CARDS);
    expect(deep.start).toBe(400 - MAX_RENDERED_CARDS);
    expect(deep.end).toBe(400);
    expect(deep.games[deep.games.length - 1]).toBe(399);

    const end = visibleWindow(games, 10_000);
    expect(end.end).toBe(500);
    expect(end.games).toHaveLength(MAX_RENDERED_CARDS);
    expect(visibleWindow([], PAGE_STEP)).toEqual({
      games: [],
      start: 0,
      end: 0,
    });
  });
});
