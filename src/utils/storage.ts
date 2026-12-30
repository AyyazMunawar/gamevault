import { SEED_GAMES } from "../data/games";
import { DEFAULT_JOURNAL_ENTRIES } from "../data/journalDefaults";
import type {
  BackupValidationResult,
  CustomShelf,
  Game,
  GameMilestone,
  GameStatus,
  GameVaultBackupSnapshot,
  GameVaultDataPayload,
  JournalEntry,
  ThemeMode,
  TierListState,
  TierRank,
  YearlyGoal,
} from "../types/gamevault";

export const GAMEVAULT_SCHEMA_VERSION = 1;

export const TIER_RANKS: TierRank[] = ["S", "A", "B", "C", "D"];

export const STORAGE_KEYS = {
  collection: "gamevault-collection",
  favorites: "gamevault-favorites",
  progress: "gamevault-progress",
  hours: "gamevault-hours",
  notes: "gamevault-notes",
  status: "gamevault-status",
  customGames: "gamevault-games",
  journal: "gamevault-journal",
  tierList: "gamevault-tierlist",
  shelves: "gamevault-shelves",
  milestones: "gamevault-milestones",
  yearlyGoal: "gamevault-yearly-goal",
  theme: "gamevault-theme",
  psThemeMigrated: "gamevault-ps-theme-v1",
  replaceBackup: "gamevault-last-replace-backup",
} as const;

export function normalizeThemeMode(value: unknown, fallback: ThemeMode = "playstation"): ThemeMode {
  if (value === "light" || value === "dark" || value === "playstation") {
    return value;
  }
  return fallback;
}

const VALID_STATUSES = new Set<GameStatus>([
  "playing",
  "completed",
  "backlog",
  "on-hold",
  "dropped",
  "catalog",
]);

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = safeGetItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

function hasKey(key: string): boolean {
  return safeGetItem(key) !== null;
}

function toObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    ),
  ];
}

function toNumberMap(value: unknown): Record<string, number> {
  const entries = Object.entries(toObject(value))
    .filter(([, item]) => Number.isFinite(Number(item)))
    .map(([key, item]) => [key, Number(item)] as const);
  return Object.fromEntries(entries);
}

function toStringMap(value: unknown): Record<string, string> {
  const entries = Object.entries(toObject(value))
    .filter(([, item]) => typeof item === "string")
    .map(([key, item]) => [key, item as string] as const);
  return Object.fromEntries(entries);
}

function toStatusMap(value: unknown): Record<string, GameStatus> {
  const entries = Object.entries(toObject(value))
    .filter(([, item]) => typeof item === "string" && VALID_STATUSES.has(item as GameStatus))
    .map(([key, item]) => [key, item as GameStatus] as const);
  return Object.fromEntries(entries);
}

export function createEmptyTierList(): TierListState {
  return { S: [], A: [], B: [], C: [], D: [] };
}

function sanitizeTierList(value: unknown, validIds?: Set<string>): TierListState {
  const obj = toObject(value);
  const seen = new Set<string>();
  const result = createEmptyTierList();

  for (const rank of TIER_RANKS) {
    const rawList = toStringArray(obj[rank]);
    result[rank] = rawList.filter((id) => {
      if (seen.has(id)) return false;
      if (validIds && !validIds.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  return result;
}

function sanitizeShelves(value: unknown, validIds?: Set<string>): CustomShelf[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).id === "string" &&
        typeof (item as Record<string, unknown>).name === "string"
    )
    .map((item) => ({
      id: String(item.id),
      name: String(item.name).trim() || "Untitled Shelf",
      description: typeof item.description === "string" ? item.description.trim() : "",
      gameIds: toStringArray(item.gameIds).filter((id) => !validIds || validIds.has(id)),
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt
          : new Date().toISOString().slice(0, 10),
    }));
}

function sanitizeMilestones(
  value: unknown,
  validIds?: Set<string>
): Record<string, GameMilestone[]> {
  const obj = toObject(value);
  const result: Record<string, GameMilestone[]> = {};

  for (const [gameId, rawList] of Object.entries(obj)) {
    if (validIds && !validIds.has(gameId)) continue;
    if (!Array.isArray(rawList)) continue;
    const cleaned: GameMilestone[] = rawList
      .filter(
        (m): m is Record<string, unknown> =>
          Boolean(m) &&
          typeof m === "object" &&
          typeof (m as Record<string, unknown>).label === "string"
      )
      .map((m, idx) => ({
        id: typeof m.id === "string" && m.id.trim() ? m.id : `ms-${gameId}-${idx}`,
        label: String(m.label).trim(),
        completed: Boolean(m.completed),
      }))
      .filter((m) => m.label.length > 0);
    if (cleaned.length > 0) {
      result[gameId] = cleaned;
    }
  }

  return result;
}

function sanitizeYearlyGoal(value: unknown): YearlyGoal {
  const currentYear = new Date().getFullYear();
  const obj = toObject(value);
  const year = Number(obj.year);
  const target = Number(obj.target);
  return {
    year: Number.isFinite(year) && year >= 2020 && year <= 2035 ? Math.round(year) : currentYear,
    target: Number.isFinite(target) && target >= 1 && target <= 365 ? Math.round(target) : 12,
  };
}

function buildDefaultTierList(seededCollection: Game[]): TierListState {
  const sorted = [...seededCollection].sort((a, b) => b.rating - a.rating);
  return {
    S: sorted.slice(0, 2).map((g) => g.id),
    A: sorted.slice(2, 4).map((g) => g.id),
    B: sorted.slice(4, 5).map((g) => g.id),
    C: [],
    D: [],
  };
}

function buildDefaultShelves(seededCollection: Game[]): CustomShelf[] {
  const today = new Date().toISOString().slice(0, 10);
  const topRated = [...seededCollection]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4)
    .map((g) => g.id);
  const upNext = seededCollection
    .filter((g) => g.status === "playing" || g.status === "backlog")
    .slice(0, 4)
    .map((g) => g.id);

  return [
    {
      id: "shelf-essentials",
      name: "All-Time Essentials",
      description: "Unforgettable worlds and personal benchmarks worth replaying.",
      gameIds: topRated,
      createdAt: today,
    },
    {
      id: "shelf-weekend",
      name: "Weekend Rotation",
      description: "Active campaigns and short-list backlog picks ready to launch.",
      gameIds: upNext,
      createdAt: today,
    },
  ];
}

function buildDefaultMilestones(seededCollection: Game[]): Record<string, GameMilestone[]> {
  const active = seededCollection.find((g) => g.status === "playing");
  if (!active) return {};
  return {
    [active.id]: [
      { id: `ms-${active.id}-1`, label: "Complete opening chapter", completed: true },
      { id: `ms-${active.id}-2`, label: "Finish main story campaign", completed: false },
      { id: `ms-${active.id}-3`, label: "Clear major side quests", completed: false },
      { id: `ms-${active.id}-4`, label: "100% completion / achievements", completed: false },
    ],
  };
}

function sanitizeCustomGame(item: Record<string, unknown>, defaultDescription: string): Game {
  const progress = Math.min(100, Math.max(0, Number(item.progress) || 0));
  const hoursPlayed = Math.max(0, Number(item.hoursPlayed) || 0);
  const releaseYear = Number(item.releaseYear);
  return {
    id: String(item.id),
    title: String(item.title || "Untitled Game"),
    cover: String(item.cover || ""),
    releaseYear:
      Number.isFinite(releaseYear) && releaseYear >= 1970 && releaseYear <= 2035
        ? releaseYear
        : new Date().getFullYear(),
    genre: String(item.genre || "Action"),
    rating: Math.min(5, Math.max(0, Number(item.rating) || 4.5)),
    status: VALID_STATUSES.has(item.status as GameStatus)
      ? (item.status as GameStatus)
      : "backlog",
    progress,
    hoursPlayed,
    dateAdded: String(item.dateAdded || new Date().toISOString().slice(0, 10)),
    developer: String(item.developer || "Independent Studio"),
    publisher: String(item.publisher || item.developer || "Independent Studio"),
    platforms: Array.isArray(item.platforms)
      ? item.platforms.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      : ["PC"],
    description: String(item.description || defaultDescription),
    inCollection: true,
  };
}

export function loadVaultSnapshot(): GameVaultBackupSnapshot {
  const seededCollection = SEED_GAMES.filter((game) => game.inCollection);
  const storedCollection = readJson<unknown>(STORAGE_KEYS.collection, null);
  const storedProgress = readJson<unknown>(STORAGE_KEYS.progress, null);
  const storedHours = readJson<unknown>(STORAGE_KEYS.hours, null);
  const storedStatus = readJson<unknown>(STORAGE_KEYS.status, null);
  const storedJournal = readJson<unknown>(STORAGE_KEYS.journal, null);
  const storedCustom = readJson<unknown>(STORAGE_KEYS.customGames, []);
  const storedTierList = readJson<unknown>(STORAGE_KEYS.tierList, null);
  const storedShelves = readJson<unknown>(STORAGE_KEYS.shelves, null);
  const storedMilestones = readJson<unknown>(STORAGE_KEYS.milestones, null);
  const storedYearlyGoal = readJson<unknown>(STORAGE_KEYS.yearlyGoal, null);
  const rawTheme = safeGetItem(STORAGE_KEYS.theme);
  const hasPsMigration = safeGetItem(STORAGE_KEYS.psThemeMigrated) === "1";
  let theme: ThemeMode;
  if (!hasPsMigration) {
    theme = "playstation";
    safeSetItem(STORAGE_KEYS.psThemeMigrated, "1");
    safeSetItem(STORAGE_KEYS.theme, "playstation");
  } else {
    theme = normalizeThemeMode(rawTheme, "playstation");
  }

  const customGames: Game[] = Array.isArray(storedCustom)
    ? storedCustom
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof (item as Record<string, unknown>).id === "string"
        )
        .map((item) =>
          sanitizeCustomGame(item, "Added directly to your personal GameVault library.")
        )
    : [];

  const collectionIds = hasKey(STORAGE_KEYS.collection)
    ? toStringArray(storedCollection)
    : [...seededCollection.map((g) => g.id), ...customGames.map((g) => g.id)];

  const journalEntries: JournalEntry[] = Array.isArray(storedJournal)
    ? (storedJournal as JournalEntry[]).filter(
        (entry) =>
          Boolean(entry) &&
          typeof entry.id === "string" &&
          typeof entry.gameId === "string" &&
          typeof entry.title === "string"
      )
    : [...DEFAULT_JOURNAL_ENTRIES];

  return {
    schemaVersion: GAMEVAULT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: "GameVault",
    data: {
      collectionIds,
      favorites: toStringArray(readJson<unknown>(STORAGE_KEYS.favorites, [])),
      progress: hasKey(STORAGE_KEYS.progress)
        ? toNumberMap(storedProgress)
        : Object.fromEntries(seededCollection.map((g) => [g.id, Number(g.progress || 0)])),
      hours: hasKey(STORAGE_KEYS.hours)
        ? toNumberMap(storedHours)
        : Object.fromEntries(seededCollection.map((g) => [g.id, Number(g.hoursPlayed || 0)])),
      notes: toStringMap(readJson<unknown>(STORAGE_KEYS.notes, {})),
      status: hasKey(STORAGE_KEYS.status)
        ? toStatusMap(storedStatus)
        : Object.fromEntries(seededCollection.map((g) => [g.id, g.status])),
      customGames,
      journalEntries,
      tierList: hasKey(STORAGE_KEYS.tierList)
        ? sanitizeTierList(storedTierList)
        : buildDefaultTierList(seededCollection),
      shelves: hasKey(STORAGE_KEYS.shelves)
        ? sanitizeShelves(storedShelves)
        : buildDefaultShelves(seededCollection),
      milestones: hasKey(STORAGE_KEYS.milestones)
        ? sanitizeMilestones(storedMilestones)
        : buildDefaultMilestones(seededCollection),
      yearlyGoal: hasKey(STORAGE_KEYS.yearlyGoal)
        ? sanitizeYearlyGoal(storedYearlyGoal)
        : { year: new Date().getFullYear(), target: 12 },
      preferences: { theme },
    },
  };
}

export function persistVaultData(data: GameVaultDataPayload): boolean {
  const results = [
    writeJson(STORAGE_KEYS.collection, data.collectionIds),
    writeJson(STORAGE_KEYS.favorites, data.favorites),
    writeJson(STORAGE_KEYS.progress, data.progress),
    writeJson(STORAGE_KEYS.hours, data.hours),
    writeJson(STORAGE_KEYS.notes, data.notes),
    writeJson(STORAGE_KEYS.status, data.status),
    writeJson(STORAGE_KEYS.customGames, data.customGames),
    writeJson(STORAGE_KEYS.journal, data.journalEntries),
    writeJson(STORAGE_KEYS.tierList, data.tierList),
    writeJson(STORAGE_KEYS.shelves, data.shelves),
    writeJson(STORAGE_KEYS.milestones, data.milestones),
    writeJson(STORAGE_KEYS.yearlyGoal, data.yearlyGoal),
    safeSetItem(STORAGE_KEYS.theme, data.preferences.theme),
  ];
  return results.every(Boolean);
}

export function getReplaceSafetyBackup(): GameVaultBackupSnapshot | null {
  return readJson<GameVaultBackupSnapshot | null>(STORAGE_KEYS.replaceBackup, null);
}

export function saveReplaceSafetyBackup(snapshot: GameVaultBackupSnapshot): boolean {
  return writeJson(STORAGE_KEYS.replaceBackup, snapshot);
}

export function validateGameVaultBackup(
  payload: unknown,
  knownGameIds: Set<string>
): BackupValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!payload || typeof payload !== "object") {
    errors.push("Backup must contain a JSON object.");
  }

  const record = payload as Record<string, unknown> | null;
  if (record?.app !== "GameVault") {
    errors.push("This file is not a GameVault backup.");
  }
  if (record?.schemaVersion !== GAMEVAULT_SCHEMA_VERSION) {
    errors.push(`Unsupported schema version. Expected v${GAMEVAULT_SCHEMA_VERSION}.`);
  }

  const rawData = record?.data as Record<string, unknown> | undefined;
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
    errors.push("Backup data is missing or malformed.");
  }

  if (errors.length > 0 || !rawData) {
    return { valid: false, errors, warnings, data: null };
  }

  const expectedFields = [
    "collectionIds",
    "favorites",
    "progress",
    "hours",
    "notes",
    "status",
    "customGames",
    "journalEntries",
    "preferences",
  ];
  const missingFields = expectedFields.filter((field) => !(field in rawData));
  if (missingFields.length > 0) {
    warnings.push(`Missing fields treated as defaults: ${missingFields.join(", ")}.`);
  }

  const customGames: Game[] = Array.isArray(rawData.customGames)
    ? rawData.customGames
        .filter(
          (g): g is Record<string, unknown> =>
            Boolean(g) &&
            typeof g === "object" &&
            typeof (g as Record<string, unknown>).id === "string" &&
            typeof (g as Record<string, unknown>).title === "string"
        )
        .map((g) => sanitizeCustomGame(g, "Imported custom game."))
    : [];

  const validIds = new Set([...knownGameIds, ...customGames.map((g) => g.id)]);

  const rawCollection = toStringArray(rawData.collectionIds);
  const orphanCollection = rawCollection.filter((id) => !validIds.has(id));
  if (orphanCollection.length > 0) {
    warnings.push(
      `${orphanCollection.length} collection reference(s) point to unknown games and will be skipped.`
    );
  }

  const rawJournal: JournalEntry[] = Array.isArray(rawData.journalEntries)
    ? rawData.journalEntries
        .filter(
          (entry): entry is Record<string, unknown> =>
            Boolean(entry) &&
            typeof entry === "object" &&
            typeof (entry as Record<string, unknown>).id === "string" &&
            typeof (entry as Record<string, unknown>).gameId === "string" &&
            typeof (entry as Record<string, unknown>).title === "string" &&
            typeof (entry as Record<string, unknown>).content === "string" &&
            Number((entry as Record<string, unknown>).personalRating) >= 1 &&
            Number((entry as Record<string, unknown>).personalRating) <= 10 &&
            typeof (entry as Record<string, unknown>).date === "string"
        )
        .map((entry) => ({
          id: String(entry.id),
          gameId: String(entry.gameId),
          entryType: entry.entryType === "review" ? "review" : "journal",
          title: String(entry.title),
          content: String(entry.content),
          personalRating: Number(entry.personalRating),
          hoursPlayed: Math.max(0, Number(entry.hoursPlayed) || 0),
          date: String(entry.date),
          memorableMoment:
            typeof entry.memorableMoment === "string" ? entry.memorableMoment : "",
          tags: toStringArray(entry.tags),
        }))
    : [];

  const orphanJournal = rawJournal.filter((entry) => !validIds.has(entry.gameId));
  if (orphanJournal.length > 0) {
    warnings.push(
      `${orphanJournal.length} journal entr${orphanJournal.length === 1 ? "y" : "ies"} reference unknown games and will be skipped.`
    );
  }

  const rawPrefs = toObject(rawData.preferences);

  return {
    valid: true,
    errors,
    warnings,
    data: {
      collectionIds: rawCollection.filter((id) => validIds.has(id)),
      favorites: toStringArray(rawData.favorites).filter((id) => validIds.has(id)),
      progress: toNumberMap(rawData.progress),
      hours: toNumberMap(rawData.hours),
      notes: toStringMap(rawData.notes),
      status: toStatusMap(rawData.status),
      customGames,
      journalEntries: rawJournal.filter((entry) => validIds.has(entry.gameId)),
      tierList: sanitizeTierList(rawData.tierList, validIds),
      shelves: sanitizeShelves(rawData.shelves, validIds),
      milestones: sanitizeMilestones(rawData.milestones, validIds),
      yearlyGoal: sanitizeYearlyGoal(rawData.yearlyGoal),
      preferences: {
        theme: normalizeThemeMode(rawPrefs.theme, "playstation"),
      },
    },
  };
}

export function mergeVaultData(
  current: GameVaultDataPayload,
  imported: GameVaultDataPayload
): GameVaultDataPayload {
  const existingCustomIds = new Set(current.customGames.map((g) => g.id));
  const existingJournalIds = new Set(current.journalEntries.map((e) => e.id));
  const existingShelfIds = new Set(current.shelves.map((s) => s.id));

  // Merge tierList preserving current rank assignments first
  const assignedIds = new Set<string>();
  const mergedTierList = createEmptyTierList();
  for (const rank of TIER_RANKS) {
    for (const id of current.tierList[rank]) {
      if (!assignedIds.has(id)) {
        assignedIds.add(id);
        mergedTierList[rank].push(id);
      }
    }
  }
  for (const rank of TIER_RANKS) {
    for (const id of imported.tierList[rank]) {
      if (!assignedIds.has(id)) {
        assignedIds.add(id);
        mergedTierList[rank].push(id);
      }
    }
  }

  return {
    collectionIds: [...new Set([...current.collectionIds, ...imported.collectionIds])],
    favorites: [...new Set([...current.favorites, ...imported.favorites])],
    progress: { ...imported.progress, ...current.progress },
    hours: { ...imported.hours, ...current.hours },
    notes: { ...imported.notes, ...current.notes },
    status: { ...imported.status, ...current.status },
    customGames: [
      ...current.customGames,
      ...imported.customGames.filter((g) => !existingCustomIds.has(g.id)),
    ],
    journalEntries: [
      ...current.journalEntries,
      ...imported.journalEntries.filter((entry) => !existingJournalIds.has(entry.id)),
    ],
    tierList: mergedTierList,
    shelves: [
      ...current.shelves,
      ...imported.shelves.filter((shelf) => !existingShelfIds.has(shelf.id)),
    ],
    milestones: { ...imported.milestones, ...current.milestones },
    yearlyGoal: current.yearlyGoal || imported.yearlyGoal,
    preferences:
      current.preferences.theme !== "light" ? current.preferences : imported.preferences,
  };
}
