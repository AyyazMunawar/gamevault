import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  countFinishedInYear,
  getAveragePersonalRating,
} from "../src/utils/analytics";
import {
  GAMEVAULT_SCHEMA_VERSION,
  STORAGE_KEYS,
  createEmptyVaultData,
  deriveStatusDates,
  getReplaceSafetyBackup,
  loadVaultSnapshot,
  mergeVaultData,
  persistVaultData,
  sanitizeGameTags,
  sanitizeIsoDate,
  sanitizePersonalRating,
  saveReplaceSafetyBackup,
  validateGameVaultBackup,
} from "../src/utils/storage";
import { createLocalStorageMock, makeBackup, makePayload } from "./helpers";

let localStorageMock: ReturnType<typeof createLocalStorageMock>;

beforeEach(() => {
  localStorageMock = createLocalStorageMock();
  vi.stubGlobal("localStorage", localStorageMock);
});

const v2Maps = {
  personalRatings: { hades: 5, "elden-ring": 4 },
  startedAt: { hades: "2026-01-05" },
  finishedAt: { hades: "2026-02-01" },
  ownedPlatform: { hades: "PC" as const, "elden-ring": "PlayStation" as const },
  tagsByGame: { hades: ["roguelike", "co-op"] },
};

describe("schema v2 migration", () => {
  it("schema version is bumped to 2", () => {
    expect(GAMEVAULT_SCHEMA_VERSION).toBe(2);
    expect(loadVaultSnapshot().schemaVersion).toBe(2);
  });

  it("v1 localStorage (no v2 keys) loads with empty maps, data intact", () => {
    localStorageMock.setItem(STORAGE_KEYS.collection, JSON.stringify(["hades"]));
    localStorageMock.setItem(
      STORAGE_KEYS.status,
      JSON.stringify({ hades: "completed" })
    );
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");
    const loaded = loadVaultSnapshot().data;
    expect(loaded.collectionIds).toEqual(["hades"]);
    expect(loaded.status).toEqual({ hades: "completed" });
    expect(loaded.personalRatings).toEqual({});
    expect(loaded.startedAt).toEqual({});
    expect(loaded.finishedAt).toEqual({});
    expect(loaded.ownedPlatform).toEqual({});
    expect(loaded.tagsByGame).toEqual({});
  });

  it("v2 maps persist and round-trip through localStorage", () => {
    const data = makePayload({ collectionIds: ["hades"], ...v2Maps });
    expect(persistVaultData(data)).toBe(true);
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");
    const loaded = loadVaultSnapshot().data;
    expect(loaded.personalRatings).toEqual(v2Maps.personalRatings);
    expect(loaded.startedAt).toEqual(v2Maps.startedAt);
    expect(loaded.finishedAt).toEqual(v2Maps.finishedAt);
    expect(loaded.ownedPlatform).toEqual(v2Maps.ownedPlatform);
    expect(loaded.tagsByGame).toEqual(v2Maps.tagsByGame);
  });

  it("accepts a v1 backup (maps default empty) and a v2 backup", () => {
    const known = new Set(["hades"]);
    const v1Data = makePayload({ collectionIds: ["hades"] }) as unknown as Record<
      string,
      unknown
    >;
    delete v1Data.personalRatings;
    delete v1Data.startedAt;
    delete v1Data.finishedAt;
    delete v1Data.ownedPlatform;
    delete v1Data.tagsByGame;
    const v1 = validateGameVaultBackup(
      { app: "GameVault", schemaVersion: 1, exportedAt: "", data: v1Data },
      known
    );
    expect(v1.valid).toBe(true);
    expect(v1.data?.personalRatings).toEqual({});
    expect(v1.data?.tagsByGame).toEqual({});

    const v2 = validateGameVaultBackup(
      makeBackup(makePayload({ collectionIds: ["hades"], ...v2Maps })),
      known
    );
    expect(v2.valid).toBe(true);
    expect(v2.data?.personalRatings).toEqual(v2Maps.personalRatings);
    expect(v2.data?.ownedPlatform.hades).toBe("PC");
  });

  it("rejects schema versions outside v1-v2", () => {
    const known = new Set<string>();
    for (const schemaVersion of [0, 3, 99, "2", undefined]) {
      const result = validateGameVaultBackup(
        { app: "GameVault", schemaVersion, data: makePayload() },
        known
      );
      expect(result.valid).toBe(false);
    }
  });

  it("migrates a pre-v2 safety backup on read", () => {
    const legacy = makePayload({ collectionIds: ["hades"] }) as unknown as Record<
      string,
      unknown
    >;
    delete legacy.personalRatings;
    delete legacy.tagsByGame;
    saveReplaceSafetyBackup({
      schemaVersion: 1,
      exportedAt: "2026-01-01T00:00:00.000Z",
      app: "GameVault",
      data: legacy as never,
    });
    const restored = getReplaceSafetyBackup();
    expect(restored?.schemaVersion).toBe(2);
    expect(restored?.data.collectionIds).toEqual(["hades"]);
    expect(restored?.data.personalRatings).toEqual({});
    expect(restored?.data.tagsByGame).toEqual({});
  });

  it("reset (empty payload) clears the v2 maps", () => {
    persistVaultData(makePayload({ collectionIds: ["hades"], ...v2Maps }));
    persistVaultData(createEmptyVaultData());
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");
    const loaded = loadVaultSnapshot().data;
    expect(loaded.personalRatings).toEqual({});
    expect(loaded.startedAt).toEqual({});
    expect(loaded.finishedAt).toEqual({});
    expect(loaded.ownedPlatform).toEqual({});
    expect(loaded.tagsByGame).toEqual({});
    const empty = createEmptyVaultData();
    expect(empty.personalRatings).toEqual({});
    expect(empty.tagsByGame).toEqual({});
  });
});

describe("schema v2 validation / sanitization", () => {
  it("sanitizePersonalRating clamps to integer 1-5, drops invalid", () => {
    expect(sanitizePersonalRating(5)).toBe(5);
    expect(sanitizePersonalRating(1)).toBe(1);
    expect(sanitizePersonalRating(7)).toBe(5);
    expect(sanitizePersonalRating(3.6)).toBe(4);
    expect(sanitizePersonalRating(0)).toBeNull();
    expect(sanitizePersonalRating(-2)).toBeNull();
    expect(sanitizePersonalRating("4")).toBe(4);
    expect(sanitizePersonalRating("abc")).toBeNull();
    expect(sanitizePersonalRating(null)).toBeNull();
    expect(sanitizePersonalRating(undefined)).toBeNull();
  });

  it("sanitizeIsoDate keeps only real YYYY-MM-DD calendar dates", () => {
    expect(sanitizeIsoDate("2026-02-28")).toBe("2026-02-28");
    expect(sanitizeIsoDate("2024-02-29")).toBe("2024-02-29");
    expect(sanitizeIsoDate("2026-02-29")).toBeNull();
    expect(sanitizeIsoDate("2026-13-01")).toBeNull();
    expect(sanitizeIsoDate("2026-00-10")).toBeNull();
    expect(sanitizeIsoDate("01/05/2026")).toBeNull();
    expect(sanitizeIsoDate("2026-1-5")).toBeNull();
    expect(sanitizeIsoDate(20260105)).toBeNull();
    expect(sanitizeIsoDate("")).toBeNull();
  });

  it("sanitizeGameTags trims, dedupes case-insensitively, caps count/length", () => {
    expect(sanitizeGameTags([" Co-op ", "co-op", "", "  ", "RPG", 42, null])).toEqual([
      "Co-op",
      "RPG",
    ]);
    expect(sanitizeGameTags("not-an-array")).toEqual([]);
    expect(sanitizeGameTags(["x".repeat(50)])[0]).toHaveLength(30);
    expect(
      sanitizeGameTags(Array.from({ length: 20 }, (_, i) => `tag-${i}`))
    ).toHaveLength(12);
  });

  it("backup validation sanitizes malformed v2 maps instead of failing", () => {
    const backup = makeBackup({
      ...makePayload({ collectionIds: ["hades"] }),
      personalRatings: { hades: 9, bad: "nope", zero: 0 },
      startedAt: { hades: "2026-01-05", bad: "yesterday" },
      finishedAt: { hades: "2026-02-30" },
      ownedPlatform: { hades: "PC", bad: "Sega Genesis" },
      tagsByGame: { hades: ["Roguelike", "roguelike", ""], bad: "nope" },
    } as never);
    const result = validateGameVaultBackup(backup, new Set(["hades"]));
    expect(result.valid).toBe(true);
    expect(result.data?.personalRatings).toEqual({ hades: 5 });
    expect(result.data?.startedAt).toEqual({ hades: "2026-01-05" });
    expect(result.data?.finishedAt).toEqual({});
    expect(result.data?.ownedPlatform).toEqual({ hades: "PC" });
    expect(result.data?.tagsByGame).toEqual({ hades: ["Roguelike"] });
  });

  it("load sanitizes corrupted v2 storage values", () => {
    localStorageMock.setItem(
      STORAGE_KEYS.personalRatings,
      JSON.stringify({ a: 4, b: 99, c: "x" })
    );
    localStorageMock.setItem(STORAGE_KEYS.tagsByGame, "{not json");
    localStorageMock.setItem(
      STORAGE_KEYS.ownedPlatform,
      JSON.stringify({ a: "Xbox", b: "Atari" })
    );
    const loaded = loadVaultSnapshot().data;
    expect(loaded.personalRatings).toEqual({ a: 4, b: 5 });
    expect(loaded.tagsByGame).toEqual({});
    expect(loaded.ownedPlatform).toEqual({ a: "Xbox" });
  });
});

describe("schema v2 merge (union, current wins)", () => {
  it("unions map keys and keeps current values on conflict", () => {
    const current = makePayload({
      personalRatings: { a: 5 },
      startedAt: { a: "2026-01-01" },
      finishedAt: { a: "2026-03-01" },
      ownedPlatform: { a: "PC" },
      tagsByGame: { a: ["co-op"] },
    });
    const imported = makePayload({
      personalRatings: { a: 2, b: 4 },
      startedAt: { a: "2025-01-01", b: "2026-02-02" },
      finishedAt: { b: "2026-04-04" },
      ownedPlatform: { a: "Xbox", b: "Mobile" },
      tagsByGame: { a: ["Co-op", "story"], b: ["puzzle"] },
    });
    const merged = mergeVaultData(current, imported);
    expect(merged.personalRatings).toEqual({ a: 5, b: 4 });
    expect(merged.startedAt).toEqual({ a: "2026-01-01", b: "2026-02-02" });
    expect(merged.finishedAt).toEqual({ a: "2026-03-01", b: "2026-04-04" });
    expect(merged.ownedPlatform).toEqual({ a: "PC", b: "Mobile" });
    expect(merged.tagsByGame).toEqual({
      a: ["co-op", "story"],
      b: ["puzzle"],
    });
  });

  it("merging a v1-shaped payload (empty maps) loses nothing", () => {
    const current = makePayload({ ...v2Maps });
    const merged = mergeVaultData(current, makePayload());
    expect(merged.personalRatings).toEqual(v2Maps.personalRatings);
    expect(merged.tagsByGame).toEqual(v2Maps.tagsByGame);
  });
});

describe("yearly goal + status dates", () => {
  it("countFinishedInYear counts only finishedAt in that year", () => {
    const finishedAt = {
      a: "2026-01-15",
      b: "2026-12-31",
      c: "2025-12-31",
      d: "2027-01-01",
    };
    expect(countFinishedInYear(finishedAt, 2026)).toBe(2);
    expect(countFinishedInYear(finishedAt, 2025)).toBe(1);
    expect(countFinishedInYear({}, 2026)).toBe(0);
  });

  it("deriveStatusDates stamps playing/completed only when empty", () => {
    const today = "2026-06-15";
    expect(deriveStatusDates({}, "playing", today)).toEqual({
      startedAt: today,
    });
    expect(deriveStatusDates({}, "completed", today)).toEqual({
      finishedAt: today,
    });
    expect(
      deriveStatusDates({ startedAt: "2026-01-01" }, "playing", today)
    ).toEqual({});
    expect(
      deriveStatusDates({ finishedAt: "2026-02-02" }, "completed", today)
    ).toEqual({});
    expect(deriveStatusDates({}, "backlog", today)).toEqual({});
    expect(deriveStatusDates({}, undefined, today)).toEqual({});
  });

  it("getAveragePersonalRating averages rated games only", () => {
    expect(getAveragePersonalRating({ a: 5, b: 4, c: 3 })).toEqual({
      average: "4.0",
      ratedCount: 3,
    });
    expect(getAveragePersonalRating({})).toEqual({
      average: "0.0",
      ratedCount: 0,
    });
    expect(getAveragePersonalRating({ a: 9, b: 0 })).toEqual({
      average: "0.0",
      ratedCount: 0,
    });
  });
});
