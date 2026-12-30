import { describe, expect, it } from "vitest";
import {
  extractSteamAppId,
  imageCandidates,
  parseScreenshotsResponse,
  readScreenshotCache,
  steamCoverCandidates,
  steamWideCandidates,
  writeScreenshotCache,
  SCREENSHOT_CACHE_TTL_MS,
} from "../src/utils/gameImages";

const CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps";

describe("steam artwork candidates", () => {
  it("orders portrait covers highest quality first", () => {
    expect(steamCoverCandidates(730)).toEqual([
      `${CDN}/730/library_600x900_2x.jpg`,
      `${CDN}/730/library_600x900.jpg`,
      `${CDN}/730/capsule_616x353.jpg`,
      `${CDN}/730/header.jpg`,
    ]);
  });

  it("orders wide artwork highest quality first", () => {
    expect(steamWideCandidates(730)[0]).toBe(`${CDN}/730/library_hero.jpg`);
    expect(steamWideCandidates(730)).toContain(`${CDN}/730/header.jpg`);
  });

  it("expands a cover URL into the full fallback chain", () => {
    const chain = imageCandidates(`${CDN}/19800/library_600x900_2x.jpg`);
    expect(chain).toEqual(steamCoverCandidates(19800));
    expect(chain[chain.length - 1]).toBe(`${CDN}/19800/header.jpg`);
  });

  it("upgrades a low-quality header to hero/capsule first", () => {
    const chain = imageCandidates(`${CDN}/730/header.jpg`);
    expect(chain[0]).toBe(`${CDN}/730/library_hero.jpg`);
    expect(chain).toContain(`${CDN}/730/header.jpg`);
  });

  it("keeps custom covers and appends fallback without duplicates", () => {
    expect(imageCandidates("https://example.com/a.jpg", "https://example.com/b.jpg")).toEqual([
      "https://example.com/a.jpg",
      "https://example.com/b.jpg",
    ]);
    expect(imageCandidates("", "")).toEqual([]);
    const dup = imageCandidates(`${CDN}/730/library_600x900_2x.jpg`, `${CDN}/730/header.jpg`);
    expect(new Set(dup).size).toBe(dup.length);
  });

  it("extracts app ids only from steam artwork URLs", () => {
    expect(extractSteamAppId(`${CDN}/1245620/header.jpg`)).toBe("1245620");
    expect(extractSteamAppId("https://example.com/apps/730/x.jpg")).toBeNull();
    expect(extractSteamAppId(undefined)).toBeNull();
  });
});

describe("screenshots response parsing", () => {
  it("parses full/thumb pairs and defaults thumb to full", () => {
    const shots = parseScreenshotsResponse({
      screenshots: [
        { full: "https://cdn.example/ss.1920x1080.jpg", thumb: "https://cdn.example/ss.600x338.jpg" },
        { full: "https://cdn.example/ss2.1920x1080.jpg" },
      ],
    });
    expect(shots).toHaveLength(2);
    expect(shots[1].thumb).toBe(shots[1].full);
  });

  it("rejects malformed payloads and non-https URLs", () => {
    expect(parseScreenshotsResponse(null)).toEqual([]);
    expect(parseScreenshotsResponse({})).toEqual([]);
    expect(parseScreenshotsResponse({ screenshots: "nope" })).toEqual([]);
    expect(
      parseScreenshotsResponse({
        screenshots: [{ full: "http://insecure.example/x.jpg" }, { full: 42 }, null],
      })
    ).toEqual([]);
  });
});

describe("screenshot cache", () => {
  function fakeStorage() {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      map,
    };
  }

  it("round-trips within TTL and expires after it", () => {
    const storage = fakeStorage();
    const shots = [{ full: "https://cdn.example/a.jpg", thumb: "https://cdn.example/b.jpg" }];
    writeScreenshotCache(storage, 730, shots, 1_000);
    expect(readScreenshotCache(storage, 730, 2_000)).toEqual(shots);
    expect(
      readScreenshotCache(storage, 730, 1_000 + SCREENSHOT_CACHE_TTL_MS + 1)
    ).toBeNull();
    expect(readScreenshotCache(storage, 999, 2_000)).toBeNull();
  });

  it("survives corrupted cache entries", () => {
    const storage = fakeStorage();
    storage.map.set("gamevault-screenshots-730", "{not json");
    expect(readScreenshotCache(storage, 730)).toBeNull();
  });
});

describe("screenshot passthrough regression", () => {
  it("real screenshot URLs are not replaced by artwork chain", async () => {
    const { imageCandidates } = await import("../src/utils/gameImages");
    const shot =
      "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/abc/ss_abc.600x338.jpg?t=1";
    const candidates = imageCandidates(
      shot,
      "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg"
    );
    expect(candidates[0]).toBe(shot);
  });
});

describe("artwork fallback parsing/cache", () => {
  it("parses header/capsule/screenshots and rejects non-https", async () => {
    const { parseArtworkResponse, artworkImageUrls } = await import(
      "../src/utils/gameImages"
    );
    const artwork = parseArtworkResponse({
      header: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5041260/hash/header.jpg?t=1",
      capsule: "http://insecure.example/capsule.jpg",
      screenshots: [
        { full: "https://example.com/ss_1.1920x1080.jpg", thumb: "https://example.com/ss_1.600x338.jpg" },
        { full: "not-a-url" },
      ],
    });
    expect(artwork.header).toContain("header.jpg");
    expect(artwork.capsule).toBeNull();
    expect(artwork.screenshots).toHaveLength(1);
    expect(artworkImageUrls(artwork)[0]).toBe(artwork.header);
    expect(parseArtworkResponse(null)).toEqual({
      header: null,
      capsule: null,
      screenshots: [],
    });
    expect(parseArtworkResponse("junk").header).toBeNull();
  });

  it("artwork cache round-trips and expires", async () => {
    const { readArtworkCache, writeArtworkCache } = await import(
      "../src/utils/gameImages"
    );
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const artwork = {
      header: "https://example.com/header.jpg",
      capsule: null,
      screenshots: [],
    };
    writeArtworkCache(storage, 5041260, artwork, 1_000);
    expect(readArtworkCache(storage, 5041260, 2_000)?.header).toBe(
      artwork.header
    );
    expect(
      readArtworkCache(storage, 5041260, 1_000 + 8 * 24 * 60 * 60 * 1000)
    ).toBeNull();
    store.set("gamevault-artwork-1", "{broken");
    expect(readArtworkCache(storage, 1)).toBeNull();
  });
});
