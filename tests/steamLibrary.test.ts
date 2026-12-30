import { describe, expect, it } from "vitest";
// The serverless handler's pure helpers are exported for testing.
import {
  parseOwnedGamesResponse,
  parseSteamGamesHtml,
  parseSteamGamesXml,
  parseSteamProfileInput as parseServerInput,
  parseSteamProfileXml,
} from "../api/steam-library.js";
import {
  mergeSteamLibrary,
  parseSteamLibraryResponse,
  parseSteamProfileInput,
} from "../src/utils/steamLibrary";
import { makeGame, makePayload } from "./helpers";

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<gamesList>
  <steamID64>76561198000000000</steamID64>
  <games>
    <game>
      <appID>570</appID>
      <name><![CDATA[Dota 2]]></name>
      <logo>https://example.invalid/logo.jpg</logo>
      <hoursLast2Weeks>3.5</hoursLast2Weeks>
      <hoursOnRecord>1,234.5</hoursOnRecord>
    </game>
    <game>
      <appID>1245620</appID>
      <name>ELDEN RING &amp; Friends</name>
      <hoursOnRecord>40</hoursOnRecord>
    </game>
    <game>
      <appID>999999</appID>
      <name>Never Played</name>
    </game>
    <game>
      <appID>570</appID>
      <name><![CDATA[Dota 2]]></name>
      <hoursOnRecord>10</hoursOnRecord>
    </game>
    <game>
      <appID>not-a-number</appID>
      <name>Broken Entry</name>
    </game>
  </games>
</gamesList>`;

describe("parseSteamGamesXml", () => {
  it("parses appId, name and hours, dedupes and sorts by hours", () => {
    const { games, error } = parseSteamGamesXml(SAMPLE_XML);
    expect(error).toBeNull();
    expect(games).toEqual([
      { appId: 570, name: "Dota 2", hours: 1234.5 },
      { appId: 1245620, name: "ELDEN RING & Friends", hours: 40 },
      { appId: 999999, name: "Never Played", hours: 0 },
    ]);
  });

  it("reports a private profile error", () => {
    const xml = `<response><error><![CDATA[This profile is private.]]></error></response>`;
    expect(parseSteamGamesXml(xml)).toEqual({
      games: [],
      error: "profile_private",
    });
  });

  it("reports Steam's generic not-found error", () => {
    const xml = `<response><error><![CDATA[The specified profile could not be found.]]></error></response>`;
    expect(parseSteamGamesXml(xml).error).toBe("profile_not_found");
  });

  it("treats a profile without a games list as private", () => {
    expect(parseSteamGamesXml("<profile><steamID>x</steamID></profile>").error).toBe(
      "profile_private"
    );
    expect(parseSteamGamesXml("").error).toBe("profile_not_found");
  });
});

describe("parseSteamProfileInput", () => {
  const cases: [string, unknown][] = [
    ["76561198000000000", { kind: "steamid", value: "76561198000000000" }],
    ["gaben", { kind: "vanity", value: "gaben" }],
    [
      "https://steamcommunity.com/id/gaben/",
      { kind: "vanity", value: "gaben" },
    ],
    [
      "https://steamcommunity.com/profiles/76561198000000000/games/?tab=all",
      { kind: "steamid", value: "76561198000000000" },
    ],
    [
      "http://www.steamcommunity.com/id/Some_User-1",
      { kind: "vanity", value: "Some_User-1" },
    ],
    ["  https://steamcommunity.com/id/gaben  ", { kind: "vanity", value: "gaben" }],
  ];

  it.each(cases)("parses %s", (input, expected) => {
    expect(parseSteamProfileInput(input)).toEqual(expected);
    // Client and server validation must agree.
    expect(parseServerInput(input)).toEqual(expected);
  });

  it.each([
    "",
    "a",
    "https://evil.example.com/id/gaben",
    "https://steamcommunity.com.evil.com/id/gaben",
    "https://steamcommunity.com/profiles/123",
    "https://steamcommunity.com/groups/valve",
    "steamcommunity.com/id/gaben",
    "../etc/passwd",
    "vanity with spaces",
    "123456789012345678", // 18 digits: not a steamid64, too long for vanity rules? (digits allowed, 18 <= 32)
  ])("rejects or classifies safely: %s", (input) => {
    const client = parseSteamProfileInput(input);
    expect(parseServerInput(input)).toEqual(client);
    if (input !== "123456789012345678") expect(client).toBeNull();
  });
});

describe("parseSteamLibraryResponse", () => {
  it("sanitizes and dedupes API games", () => {
    expect(
      parseSteamLibraryResponse({
        games: [
          { appId: 570, name: " Dota 2 ", hours: 5 },
          { appId: 570, name: "Dota 2", hours: 9 },
          { appId: -1, name: "Bad", hours: 1 },
          { appId: 10, name: "", hours: 1 },
          { appId: 20, name: "No Hours", hours: "many" },
          "junk",
        ],
      })
    ).toEqual([
      { appId: 570, name: "Dota 2", hours: 9 },
      { appId: 20, name: "No Hours", hours: 0 },
    ]);
    expect(parseSteamLibraryResponse(null)).toEqual([]);
    expect(parseSteamLibraryResponse({})).toEqual([]);
  });
});

describe("mergeSteamLibrary", () => {
  const catalog = [
    makeGame({
      id: "elden-ring",
      title: "Elden Ring",
      steamAppId: 1245620,
      status: "catalog",
      hoursPlayed: 40, // curated demo hours must not leak into the import
      inCollection: false,
    }),
    makeGame({
      id: "steam-570",
      title: "Dota 2",
      steamAppId: 570,
      status: "catalog",
      hoursPlayed: 0,
      inCollection: false,
    }),
  ];

  it("adds new games with status by hours, PC platform and Steam tag", () => {
    const payload = makePayload();
    const { payload: next, stats } = mergeSteamLibrary(
      payload,
      [
        { appId: 1245620, name: "ELDEN RING", hours: 25 },
        { appId: 570, name: "Dota 2", hours: 2 },
        { appId: 424242, name: "Obscure Gem", hours: 0 },
      ],
      catalog,
      "2026-12-30"
    );

    expect(stats).toEqual({
      total: 3,
      added: 3,
      updated: 0,
      registered: 1,
      catalogMatches: 2,
    });
    expect(next.collectionIds).toEqual([
      "elden-ring",
      "steam-570",
      "steam-424242",
    ]);
    expect(next.status["elden-ring"]).toBe("playing"); // >10h
    expect(next.status["steam-570"]).toBe("backlog");
    expect(next.hours["elden-ring"]).toBe(25); // not the demo 40
    expect(next.startedAt["elden-ring"]).toBe("2026-12-30");
    expect(next.ownedPlatform["elden-ring"]).toBe("PC");
    expect(next.tagsByGame["steam-424242"]).toEqual(["Steam"]);
    const registered = next.customGames.find((g) => g.id === "steam-424242");
    expect(registered?.title).toBe("Obscure Gem");
    expect(registered?.steamAppId).toBe(424242);
    // Input payload is not mutated.
    expect(payload.collectionIds).toEqual([]);
  });

  it("keeps existing status/platform/tags and never lowers hours", () => {
    const payload = makePayload({
      collectionIds: ["elden-ring"],
      status: { "elden-ring": "completed" },
      hours: { "elden-ring": 90 },
      ownedPlatform: { "elden-ring": "PlayStation" },
      tagsByGame: { "elden-ring": ["Souls-like"] },
    });
    const { payload: next, stats } = mergeSteamLibrary(
      payload,
      [{ appId: 1245620, name: "ELDEN RING", hours: 25 }],
      catalog,
      "2026-12-30"
    );
    expect(stats.added).toBe(0);
    expect(stats.updated).toBe(1);
    expect(next.status["elden-ring"]).toBe("completed");
    expect(next.hours["elden-ring"]).toBe(90);
    expect(next.ownedPlatform["elden-ring"]).toBe("PlayStation");
    expect(next.tagsByGame["elden-ring"]).toEqual(["Souls-like", "Steam"]);
  });

  it("dedupes repeated appIds and re-imports idempotently", () => {
    const games = [
      { appId: 570, name: "Dota 2", hours: 100 },
      { appId: 570, name: "Dota 2", hours: 100 },
    ];
    const first = mergeSteamLibrary(makePayload(), games, catalog, "2026-12-30");
    const second = mergeSteamLibrary(first.payload, games, catalog, "2026-12-31");
    expect(first.stats.total).toBe(1);
    expect(second.stats).toMatchObject({ added: 0, updated: 1, registered: 0 });
    expect(second.payload.collectionIds).toEqual(["steam-570"]);
    expect(second.payload.tagsByGame["steam-570"]).toEqual(["Steam"]);
    expect(second.payload.status["steam-570"]).toBe("playing");
  });
});

describe("parseSteamProfileXml", () => {
  it("resolves steamID64 and privacy state", () => {
    const xml = `<profile><steamID64>76561198137050266</steamID64><privacyState>public</privacyState></profile>`;
    expect(parseSteamProfileXml(xml)).toEqual({
      steamId64: "76561198137050266",
      privacyState: "public",
      error: null,
    });
  });

  it("reports unknown profiles", () => {
    const xml = `<response><error><![CDATA[The specified profile could not be found.]]></error></response>`;
    expect(parseSteamProfileXml(xml).error).toBe("profile_not_found");
    expect(parseSteamProfileXml("").error).toBe("profile_not_found");
  });
});

describe("parseSteamGamesHtml", () => {
  it("parses the embedded rgGames library", () => {
    const html = `<script>var rgGames = [{"appid":730,"name":"Counter-Strike 2","hours_forever":"1,550.5"},{"appid":570,"name":"Dota 2","hours_forever":"12"}];</script>`;
    expect(parseSteamGamesHtml(html)).toEqual({
      games: [
        { appId: 730, name: "Counter-Strike 2", hours: 1550.5 },
        { appId: 570, name: "Dota 2", hours: 12 },
      ],
      error: null,
    });
  });

  it("detects Steam's sign-in wall as upstream_blocked", () => {
    const html = `<title>Steam Community :: Sign In</title> Sign in with account name`;
    expect(parseSteamGamesHtml(html).error).toBe("upstream_blocked");
  });
});

describe("parseOwnedGamesResponse", () => {
  it("converts playtime minutes to hours", () => {
    const data = {
      response: {
        game_count: 2,
        games: [
          { appid: 730, name: "Counter-Strike 2", playtime_forever: 93030 },
          { appid: 570, name: "Dota 2", playtime_forever: 0 },
        ],
      },
    };
    expect(parseOwnedGamesResponse(data)).toEqual({
      games: [
        { appId: 730, name: "Counter-Strike 2", hours: 1550.5 },
        { appId: 570, name: "Dota 2", hours: 0 },
      ],
      error: null,
    });
  });

  it("treats an empty response as private game details", () => {
    expect(parseOwnedGamesResponse({ response: {} }).error).toBe(
      "profile_private"
    );
    expect(parseOwnedGamesResponse(null).error).toBe("profile_private");
  });
});
