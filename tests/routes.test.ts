import { describe, expect, it } from "vitest";
import { parseRoute, pathForPage, titleForPage } from "../src/context/vault/routes";
import type { ActivePage } from "../src/types/gamevault";

describe("pathForPage / parseRoute round trips", () => {
  const pages: ActivePage[] = [
    "overview",
    "explore",
    "collection",
    "tierlist",
    "discover",
    "journal",
    "statistics",
    "data",
  ];

  it.each(pages)("%s round-trips", (page) => {
    const path = pathForPage(page);
    const route = parseRoute(path, "");
    expect(route.page).toBe(page);
    expect(route.gameId).toBeNull();
    expect(route.unknown).toBe(false);
  });

  it("game details round-trips, including ids needing encoding", () => {
    expect(pathForPage("details", "elden-ring")).toBe("/game/elden-ring");
    expect(parseRoute("/game/elden-ring", "")).toMatchObject({
      page: "details",
      gameId: "elden-ring",
      unknown: false,
    });
    const weird = "steam 123/x";
    const path = pathForPage("details", weird);
    expect(parseRoute(path, "").gameId).toBe(weird);
  });

  it("details without a game id falls back to explore", () => {
    expect(pathForPage("details")).toBe("/explore");
    expect(pathForPage("details", null)).toBe("/explore");
  });

  it("collection filter is carried in the query string", () => {
    expect(pathForPage("collection", null, "playing")).toBe(
      "/collection?filter=playing"
    );
    expect(pathForPage("collection", null, "all")).toBe("/collection");
    expect(parseRoute("/collection", "?filter=completed")).toMatchObject({
      page: "collection",
      collectionFilter: "completed",
    });
    expect(parseRoute("/collection", "?filter=bogus").collectionFilter).toBe(
      "all"
    );
    expect(parseRoute("/collection", "").collectionFilter).toBe("all");
  });

  it("unknown paths fall back to overview and are flagged", () => {
    expect(parseRoute("/nope", "")).toMatchObject({
      page: "overview",
      unknown: true,
    });
    expect(parseRoute("/games/elden-ring", "").unknown).toBe(true);
  });

  it("trailing slashes are tolerated", () => {
    expect(parseRoute("/explore/", "").page).toBe("explore");
    expect(parseRoute("/", "").page).toBe("overview");
  });
});

describe("titleForPage", () => {
  it("gives every static page a GameVault title", () => {
    expect(titleForPage("overview")).toBe("GameVault — Your Gaming Universe");
    expect(titleForPage("explore")).toBe("Explore Games · GameVault");
    expect(titleForPage("collection")).toBe("My Collection · GameVault");
    expect(titleForPage("tierlist")).toBe("Tier List & Shelves · GameVault");
    expect(titleForPage("data")).toBe("Data & Settings · GameVault");
  });

  it("uses the game title on details, with a fallback", () => {
    expect(titleForPage("details", "Hades")).toBe("Hades · GameVault");
    expect(titleForPage("details")).toBe("Game Details · GameVault");
    expect(titleForPage("details", null)).toBe("Game Details · GameVault");
  });
});
