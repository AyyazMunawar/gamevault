import { describe, expect, it } from "vitest";
import type { Game, GameVaultDataPayload } from "../src/types/gamevault";
import {
  matchPastedEntries,
  matchTitleToGame,
  mergePastedGames,
  parseSteamGamesPaste,
  parseTitleList,
} from "../src/utils/pasteImport";

function game(id: string, title: string, steamAppId?: number): Game {
  return {
    id,
    title,
    steamAppId,
    cover: "",
    releaseYear: 2020,
    genre: "Action",
    rating: 4.5,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "",
    publisher: "",
    platforms: ["PC"],
    description: "",
    inCollection: false,
  };
}

const catalog = [
  game("vice", "Grand Theft Auto: Vice City", 12110),
  game("elden", "Elden Ring", 1245620),
  game("hades", "Hades", 1145360),
  game("doom", "DOOM", 379720),
  game("doom-eternal", "DOOM Eternal", 782330),
  game("witcher", "The Witcher 3: Wild Hunt", 292030),
];

describe("parseTitleList", () => {
  it("parses lines, commas, bullets, numbering and dedupes", () => {
    const entries = parseTitleList(
      "1. Elden Ring\n- Hades, Stardew Valley\n• Elden Ring\n2) DOOM (12.5 hrs)"
    );
    expect(entries.map((e) => e.title)).toEqual([
      "Elden Ring",
      "Hades",
      "Stardew Valley",
      "DOOM",
    ]);
  });

  it("parses Steam games XML paste with appIds", () => {
    const xml = `<games><game><appID>12110</appID><name><![CDATA[Grand Theft Auto: Vice City]]></name></game><game><appID>1145360</appID><name>Hades</name></game></games>`;
    expect(parseTitleList(xml)).toEqual([
      { title: "Grand Theft Auto: Vice City", appId: 12110 },
      { title: "Hades", appId: 1145360 },
    ]);
  });

  it("parses Steam HTML links", () => {
    const html = `<a href="https://store.steampowered.com/app/1245620/ELDEN_RING/">ELDEN RING</a>`;
    expect(parseSteamGamesPaste(html)).toEqual([
      { title: "ELDEN RING", appId: 1245620 },
    ]);
  });
});

describe("matching", () => {
  it("matches exact, alias and edition variants", () => {
    expect(matchTitleToGame({ title: "gta vice city" }, catalog)?.id).toBe("vice");
    expect(matchTitleToGame({ title: "ELDEN RING" }, catalog)?.id).toBe("elden");
    expect(
      matchTitleToGame({ title: "The Witcher 3: Wild Hunt - Game of the Year Edition" }, catalog)?.id
    ).toBe("witcher");
    expect(matchTitleToGame({ title: "Doom" }, catalog)?.id).toBe("doom");
  });

  it("matches by appId and leaves unknown unmatched", () => {
    const matches = matchPastedEntries(
      [{ title: "whatever", appId: 1145360 }, { title: "Nonexistent Game XYZ" }],
      catalog
    );
    expect(matches[0].game?.id).toBe("hades");
    expect(matches[1].game).toBeNull();
  });
});

describe("mergePastedGames", () => {
  it("adds, dedupes, tags and registers unknown games", () => {
    const payload = {
      collectionIds: ["elden"],
      status: { elden: "playing" },
      tagsByGame: {},
      customGames: [],
    } as unknown as GameVaultDataPayload;
    const extra = game("steam-999", "Some Steam Game", 999);
    const { payload: next, stats } = mergePastedGames(
      payload,
      [catalog[1], catalog[2], extra],
      new Set(catalog.map((g) => g.id)),
      "backlog"
    );
    expect(stats).toEqual({ added: 2, alreadyInCollection: 1, registered: 1 });
    expect(next.collectionIds).toContain("hades");
    expect(next.status.elden).toBe("playing");
    expect(next.status.hades).toBe("backlog");
    expect(next.tagsByGame.hades).toContain("Imported");
    expect(next.customGames.map((g) => g.id)).toContain("steam-999");
  });
});
