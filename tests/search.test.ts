import { describe, expect, it } from "vitest";
import {
  expandSearchQuery,
  matchesSearch,
  searchAliasesForTitle,
} from "../src/utils/search";
import {
  buildSteamGame,
  parseSteamSearchResponse,
} from "../src/utils/steamSearch";

describe("search aliases", () => {
  it("gta vice city matches Grand Theft Auto: Vice City", () => {
    const index =
      "grand theft auto: vice city gta rockstar games rockstar games action 2002";
    expect(matchesSearch(index, "gta vice city")).toBe(true);
    expect(matchesSearch(index, "vice city")).toBe(true);
    expect(matchesSearch(index, "gta")).toBe(true);
    expect(matchesSearch(index, "gta san andreas")).toBe(false);
  });

  it("expands abbreviations to tokens", () => {
    expect(expandSearchQuery("gta vc")).toEqual(["grand", "theft", "auto", "vc"]);
    expect(expandSearchQuery("cod mw")).toEqual(["call", "of", "duty", "mw"]);
  });

  it("derives alias text from titles", () => {
    expect(searchAliasesForTitle("Grand Theft Auto V")).toContain("gta");
    expect(searchAliasesForTitle("Elden Ring")).toBe("");
  });
});

describe("steam search parsing", () => {
  it("parses storesearch items defensively", () => {
    const items = parseSteamSearchResponse({
      items: [
        {
          id: 12110,
          name: "Grand Theft Auto: Vice City",
          tiny_image: "https://cdn.example/capsule.jpg",
          price: { final: 999, currency: "USD" },
        },
        { id: "bad", name: "Nope" },
        { id: 42, name: "" },
        null,
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(12110);
    expect(items[0].price).toEqual({ final: 999, currency: "USD" });
  });

  it("returns empty for malformed payloads", () => {
    expect(parseSteamSearchResponse(null)).toEqual([]);
    expect(parseSteamSearchResponse({ items: "x" })).toEqual([]);
  });

  it("builds a persistable Game from a search result", () => {
    const game = buildSteamGame(
      { id: 999999, name: "Some Game", tinyImage: null, price: null },
      { genre: "RPG", releaseYear: 2020, developer: "Studio", header: "https://x/h.jpg" }
    );
    expect(game.id).toBe("steam-999999");
    expect(game.steamAppId).toBe(999999);
    expect(game.genre).toBe("RPG");
    expect(game.releaseYear).toBe(2020);
    expect(game.headerImage).toBe("https://x/h.jpg");
    expect(game.cover).toContain("999999");
  });
});
