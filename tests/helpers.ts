import type {
  Game,
  GameVaultBackupSnapshot,
  GameVaultDataPayload,
  JournalEntry,
} from "../src/types/gamevault";
import { createEmptyTierList } from "../src/utils/storage";

export function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: "game-1",
    title: "Test Game",
    cover: "",
    releaseYear: 2024,
    genre: "Action",
    rating: 4.5,
    status: "backlog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "2026-01-01",
    developer: "Studio",
    publisher: "Studio",
    platforms: ["PC"],
    description: "A test game.",
    inCollection: true,
    ...overrides,
  };
}

export function makeJournalEntry(
  overrides: Partial<JournalEntry> = {}
): JournalEntry {
  return {
    id: "entry-1",
    gameId: "game-1",
    entryType: "journal",
    title: "First session",
    content: "Fun.",
    personalRating: 8,
    hoursPlayed: 2,
    date: "2026-01-02",
    tags: [],
    ...overrides,
  };
}

export function makePayload(
  overrides: Partial<GameVaultDataPayload> = {}
): GameVaultDataPayload {
  return {
    collectionIds: [],
    favorites: [],
    progress: {},
    hours: {},
    notes: {},
    status: {},
    customGames: [],
    journalEntries: [],
    tierList: createEmptyTierList(),
    shelves: [],
    milestones: {},
    personalRatings: {},
    startedAt: {},
    finishedAt: {},
    ownedPlatform: {},
    tagsByGame: {},
    estimatedHours: {},
    wantToBuy: [],
    lastSeenPrices: {},
    followingIds: [],
    publicProfileEnabled: false,
    yearlyGoal: { year: 2026, target: 12 },
    preferences: { theme: "playstation" },
    ...overrides,
  };
}

export function makeBackup(
  data: GameVaultDataPayload,
  schemaVersion = 2
): GameVaultBackupSnapshot {
  return {
    schemaVersion,
    exportedAt: "2026-01-01T00:00:00.000Z",
    app: "GameVault",
    data,
  };
}

/** Minimal in-memory localStorage stand-in for node tests. */
export function createLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    _store: store,
  };
}
