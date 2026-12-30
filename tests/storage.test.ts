import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  STORAGE_KEYS,
  createEmptyTierList,
  createEmptyVaultData,
  getReplaceSafetyBackup,
  loadVaultSnapshot,
  mergeVaultData,
  normalizeThemeMode,
  persistVaultData,
  saveReplaceSafetyBackup,
  validateGameVaultBackup,
} from "../src/utils/storage";
import {
  createLocalStorageMock,
  makeBackup,
  makeGame,
  makeJournalEntry,
  makePayload,
} from "./helpers";

let localStorageMock: ReturnType<typeof createLocalStorageMock>;

beforeEach(() => {
  localStorageMock = createLocalStorageMock();
  vi.stubGlobal("localStorage", localStorageMock);
});

describe("loadVaultSnapshot", () => {
  it("first run starts with an empty library (no demo seeding)", () => {
    const snapshot = loadVaultSnapshot();
    expect(snapshot.app).toBe("GameVault");
    expect(snapshot.data.collectionIds).toEqual([]);
    expect(snapshot.data.favorites).toEqual([]);
    expect(snapshot.data.journalEntries).toEqual([]);
    expect(snapshot.data.customGames).toEqual([]);
    expect(snapshot.data.shelves).toEqual([]);
    expect(snapshot.data.milestones).toEqual({});
    expect(snapshot.data.progress).toEqual({});
    expect(snapshot.data.hours).toEqual({});
    expect(snapshot.data.status).toEqual({});
    expect(snapshot.data.tierList).toEqual(createEmptyTierList());
    expect(snapshot.data.yearlyGoal.target).toBe(12);
    expect(snapshot.data.preferences.theme).toBe("playstation");
  });

  it("preserves existing stored data exactly", () => {
    const data = makePayload({
      collectionIds: ["elden-ring", "hades"],
      favorites: ["hades"],
      progress: { "elden-ring": 40 },
      hours: { "elden-ring": 25 },
      status: { "elden-ring": "playing", hades: "completed" },
      notes: { hades: "great" },
      journalEntries: [makeJournalEntry({ gameId: "hades" })],
      tierList: { S: ["hades"], A: [], B: [], C: [], D: [] },
      preferences: { theme: "dark" },
    });
    persistVaultData(data);
    // Theme migration already done for existing users.
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");
    localStorageMock.setItem(STORAGE_KEYS.theme, "dark");

    const loaded = loadVaultSnapshot().data;
    expect(loaded.collectionIds).toEqual(["elden-ring", "hades"]);
    expect(loaded.favorites).toEqual(["hades"]);
    expect(loaded.progress).toEqual({ "elden-ring": 40 });
    expect(loaded.hours).toEqual({ "elden-ring": 25 });
    expect(loaded.status).toEqual({
      "elden-ring": "playing",
      hades: "completed",
    });
    expect(loaded.notes).toEqual({ hades: "great" });
    expect(loaded.journalEntries).toHaveLength(1);
    expect(loaded.tierList.S).toEqual(["hades"]);
    expect(loaded.preferences.theme).toBe("dark");
  });

  it("persist/load round-trips a full payload", () => {
    const custom = makeGame({ id: "custom-1", title: "My Game" });
    const data = makePayload({
      collectionIds: ["custom-1"],
      customGames: [custom],
      shelves: [
        {
          id: "shelf-1",
          name: "Favorites shelf",
          description: "",
          gameIds: ["custom-1"],
          createdAt: "2026-01-01",
        },
      ],
      milestones: {
        "custom-1": [{ id: "m1", label: "Beat boss", completed: true }],
      },
      yearlyGoal: { year: 2026, target: 20 },
    });
    expect(persistVaultData(data)).toBe(true);
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");

    const loaded = loadVaultSnapshot().data;
    expect(loaded.collectionIds).toEqual(["custom-1"]);
    expect(loaded.customGames[0].title).toBe("My Game");
    expect(loaded.shelves[0].gameIds).toEqual(["custom-1"]);
    expect(loaded.milestones["custom-1"][0].completed).toBe(true);
    expect(loaded.yearlyGoal).toEqual({ year: 2026, target: 20 });
  });

  it("survives corrupted JSON in storage", () => {
    localStorageMock.setItem(STORAGE_KEYS.collection, "{not json");
    localStorageMock.setItem(STORAGE_KEYS.journal, "][");
    const loaded = loadVaultSnapshot().data;
    expect(loaded.collectionIds).toEqual([]);
    expect(loaded.journalEntries).toEqual([]);
  });

  it("drops invalid statuses and non-numeric progress on load", () => {
    localStorageMock.setItem(
      STORAGE_KEYS.status,
      JSON.stringify({ a: "playing", b: "bogus-status" })
    );
    localStorageMock.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({ a: 50, b: "not-a-number" })
    );
    const loaded = loadVaultSnapshot().data;
    expect(loaded.status).toEqual({ a: "playing" });
    expect(loaded.progress).toEqual({ a: 50 });
  });
});

describe("validateGameVaultBackup", () => {
  const known = new Set(["elden-ring", "hades"]);

  it("accepts a valid backup", () => {
    const backup = makeBackup(
      makePayload({
        collectionIds: ["elden-ring"],
        status: { "elden-ring": "playing" },
      })
    );
    const result = validateGameVaultBackup(backup, known);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.data?.collectionIds).toEqual(["elden-ring"]);
  });

  it("rejects non-objects, wrong app, and wrong schema version", () => {
    expect(validateGameVaultBackup(null, known).valid).toBe(false);
    expect(validateGameVaultBackup("text", known).valid).toBe(false);
    expect(
      validateGameVaultBackup({ app: "Other", schemaVersion: 1, data: {} }, known)
        .valid
    ).toBe(false);
    expect(
      validateGameVaultBackup(
        { app: "GameVault", schemaVersion: 99, data: {} },
        known
      ).valid
    ).toBe(false);
    expect(
      validateGameVaultBackup(
        { app: "GameVault", schemaVersion: 1, data: "nope" },
        known
      ).valid
    ).toBe(false);
  });

  it("filters unknown game ids with warnings instead of failing", () => {
    const backup = makeBackup(
      makePayload({
        collectionIds: ["elden-ring", "unknown-game"],
        favorites: ["ghost"],
        journalEntries: [
          makeJournalEntry({ id: "ok", gameId: "hades" }),
          makeJournalEntry({ id: "orphan", gameId: "unknown-game" }),
        ],
        tierList: { S: ["elden-ring", "unknown-game"], A: [], B: [], C: [], D: [] },
      })
    );
    const result = validateGameVaultBackup(backup, known);
    expect(result.valid).toBe(true);
    expect(result.data?.collectionIds).toEqual(["elden-ring"]);
    expect(result.data?.favorites).toEqual([]);
    expect(result.data?.journalEntries.map((e) => e.id)).toEqual(["ok"]);
    expect(result.data?.tierList.S).toEqual(["elden-ring"]);
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps custom games from the backup as valid references", () => {
    const backup = makeBackup(
      makePayload({
        collectionIds: ["custom-9"],
        customGames: [makeGame({ id: "custom-9" })],
      })
    );
    const result = validateGameVaultBackup(backup, known);
    expect(result.valid).toBe(true);
    expect(result.data?.collectionIds).toEqual(["custom-9"]);
    expect(result.data?.customGames).toHaveLength(1);
  });

  it("sanitizes malformed field types", () => {
    const backup = makeBackup({
      ...makePayload(),
      // Deliberately wrong types, as a hand-edited/corrupt file might have.
      collectionIds: "elden-ring",
      progress: { "elden-ring": "55", hades: "abc" },
      status: { "elden-ring": "playing", hades: "invalid" },
      journalEntries: [{ id: 5 }, makeJournalEntry({ gameId: "hades" })],
    } as never);
    const result = validateGameVaultBackup(backup, known);
    expect(result.valid).toBe(true);
    expect(result.data?.collectionIds).toEqual([]);
    expect(result.data?.progress).toEqual({ "elden-ring": 55 });
    expect(result.data?.status).toEqual({ "elden-ring": "playing" });
    expect(result.data?.journalEntries).toHaveLength(1);
  });

  it("dedupes tier list entries across ranks, first rank wins", () => {
    const backup = makeBackup(
      makePayload({
        tierList: {
          S: ["elden-ring"],
          A: ["elden-ring", "hades"],
          B: [],
          C: [],
          D: [],
        },
      })
    );
    const result = validateGameVaultBackup(backup, known);
    expect(result.data?.tierList.S).toEqual(["elden-ring"]);
    expect(result.data?.tierList.A).toEqual(["hades"]);
  });
});

describe("mergeVaultData", () => {
  it("unions collection, favorites, journal, shelves and custom games", () => {
    const current = makePayload({
      collectionIds: ["a", "b"],
      favorites: ["a"],
      journalEntries: [makeJournalEntry({ id: "e1" })],
      customGames: [makeGame({ id: "custom-1" })],
      shelves: [
        { id: "s1", name: "One", description: "", gameIds: [], createdAt: "2026-01-01" },
      ],
    });
    const imported = makePayload({
      collectionIds: ["b", "c"],
      favorites: ["c"],
      journalEntries: [
        makeJournalEntry({ id: "e1" }),
        makeJournalEntry({ id: "e2" }),
      ],
      customGames: [makeGame({ id: "custom-1" }), makeGame({ id: "custom-2" })],
      shelves: [
        { id: "s1", name: "Dup", description: "", gameIds: [], createdAt: "2026-01-01" },
        { id: "s2", name: "Two", description: "", gameIds: [], createdAt: "2026-01-01" },
      ],
    });
    const merged = mergeVaultData(current, imported);
    expect(merged.collectionIds).toEqual(["a", "b", "c"]);
    expect(merged.favorites).toEqual(["a", "c"]);
    expect(merged.journalEntries.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(merged.customGames.map((g) => g.id)).toEqual(["custom-1", "custom-2"]);
    expect(merged.shelves.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(merged.shelves[0].name).toBe("One");
  });

  it("current device wins scalar conflicts (progress/hours/notes/status)", () => {
    const current = makePayload({
      progress: { a: 80 },
      hours: { a: 10 },
      notes: { a: "mine" },
      status: { a: "playing" },
    });
    const imported = makePayload({
      progress: { a: 20, b: 5 },
      hours: { a: 2 },
      notes: { a: "theirs", b: "keep" },
      status: { a: "backlog", b: "completed" },
    });
    const merged = mergeVaultData(current, imported);
    expect(merged.progress).toEqual({ a: 80, b: 5 });
    expect(merged.hours).toEqual({ a: 10 });
    expect(merged.notes).toEqual({ a: "mine", b: "keep" });
    expect(merged.status).toEqual({ a: "playing", b: "completed" });
  });

  it("tier list merge keeps current ranks first, no duplicates", () => {
    const current = makePayload({
      tierList: { S: ["a"], A: [], B: [], C: [], D: [] },
    });
    const imported = makePayload({
      tierList: { S: ["b"], A: ["a"], B: [], C: [], D: [] },
    });
    const merged = mergeVaultData(current, imported);
    expect(merged.tierList.S).toEqual(["a", "b"]);
    expect(merged.tierList.A).toEqual([]);
  });

  it("merging with an empty payload loses nothing", () => {
    const current = makePayload({
      collectionIds: ["a"],
      journalEntries: [makeJournalEntry()],
    });
    const merged = mergeVaultData(current, makePayload());
    expect(merged.collectionIds).toEqual(["a"]);
    expect(merged.journalEntries).toHaveLength(1);
  });
});

describe("replace safety backup", () => {
  it("saves and reads back a snapshot; null when absent", () => {
    expect(getReplaceSafetyBackup()).toBeNull();
    const snapshot = makeBackup(makePayload({ collectionIds: ["a"] }));
    expect(saveReplaceSafetyBackup(snapshot)).toBe(true);
    expect(getReplaceSafetyBackup()?.data.collectionIds).toEqual(["a"]);
  });
});

describe("normalizeThemeMode", () => {
  it("accepts known themes and falls back otherwise", () => {
    expect(normalizeThemeMode("dark")).toBe("dark");
    expect(normalizeThemeMode("light")).toBe("light");
    expect(normalizeThemeMode("neon")).toBe("playstation");
    expect(normalizeThemeMode(undefined, "light")).toBe("light");
  });
});


describe("createEmptyVaultData (reset library)", () => {
  it("returns a fully empty payload with defaults", () => {
    const empty = createEmptyVaultData();
    expect(empty.collectionIds).toEqual([]);
    expect(empty.favorites).toEqual([]);
    expect(empty.progress).toEqual({});
    expect(empty.hours).toEqual({});
    expect(empty.notes).toEqual({});
    expect(empty.status).toEqual({});
    expect(empty.customGames).toEqual([]);
    expect(empty.journalEntries).toEqual([]);
    expect(empty.tierList).toEqual(createEmptyTierList());
    expect(empty.shelves).toEqual([]);
    expect(empty.milestones).toEqual({});
    expect(empty.yearlyGoal.target).toBe(12);
    expect(empty.preferences.theme).toBe("playstation");
  });

  it("persisting the empty payload clears stored library data", () => {
    persistVaultData(
      makePayload({
        collectionIds: ["elden-ring"],
        journalEntries: [makeJournalEntry({ gameId: "elden-ring" })],
        tierList: { S: ["elden-ring"], A: [], B: [], C: [], D: [] },
      })
    );
    persistVaultData(createEmptyVaultData());
    localStorageMock.setItem(STORAGE_KEYS.psThemeMigrated, "1");
    const loaded = loadVaultSnapshot().data;
    expect(loaded.collectionIds).toEqual([]);
    expect(loaded.journalEntries).toEqual([]);
    expect(loaded.tierList).toEqual(createEmptyTierList());
  });

  it("merging empty into existing data loses nothing (merge is union)", () => {
    const current = makePayload({ collectionIds: ["hades"] });
    const merged = mergeVaultData(current, createEmptyVaultData());
    expect(merged.collectionIds).toEqual(["hades"]);
  });
});
