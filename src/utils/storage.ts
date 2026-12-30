import type {
  BackupValidationResult,
  CustomShelf,
  Game,
  GameMilestone,
  GameStatus,
  GameVaultBackupSnapshot,
  GameVaultDataPayload,
  JournalEntry,
  LastSeenPrice,
  OwnedPlatform,
  ThemeMode,
  TierListState,
  TierRank,
  YearlyGoal,
} from "../types/gamevault";

export const GAMEVAULT_SCHEMA_VERSION = 2;

/** Oldest backup/cloud schema still accepted (migrated on read). */
export const GAMEVAULT_MIN_SCHEMA_VERSION = 1;

export const OWNED_PLATFORMS: OwnedPlatform[] = [
  "PC",
  "PlayStation",
  "Xbox",
  "Nintendo Switch",
  "Steam Deck",
  "Mobile",
  "Other",
];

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
  personalRatings: "gamevault-personal-ratings",
  startedAt: "gamevault-started-at",
  finishedAt: "gamevault-finished-at",
  ownedPlatform: "gamevault-owned-platform",
  tagsByGame: "gamevault-tags-by-game",
  estimatedHours: "gamevault-estimated-hours",
  wantToBuy: "gamevault-want-to-buy",
  lastSeenPrices: "gamevault-last-seen-prices",
  followingIds: "gamevault-following",
  publicProfileEnabled: "gamevault-public-profile-enabled",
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

// --- Storage write failures are surfaced, never silent ---------------
// A full/blocked localStorage used to fail quietly: the UI kept
// working but nothing persisted. Writers now notify subscribers so
// the app can toast (throttled) and record the failure in the local
// error log. Cache-only writers (screenshot/artwork) stay silent on
// purpose; this covers the library payload and safety backups.
export interface StorageWriteError {
  key: string;
  /** DOMException name, e.g. "QuotaExceededError". */
  errorName: string;
  isQuota: boolean;
  message: string;
}

type StorageWriteErrorListener = (error: StorageWriteError) => void;

const storageWriteErrorListeners = new Set<StorageWriteErrorListener>();

export function onStorageWriteError(
  listener: StorageWriteErrorListener
): () => void {
  storageWriteErrorListeners.add(listener);
  return () => {
    storageWriteErrorListeners.delete(listener);
  };
}

function notifyStorageWriteError(key: string, error: unknown): void {
  const errorName =
    error && typeof error === "object" && "name" in error
      ? String((error as { name: unknown }).name)
      : "Error";
  const code =
    error && typeof error === "object" && "code" in error
      ? Number((error as { code: unknown }).code)
      : NaN;
  const message =
    error instanceof Error ? error.message : "localStorage write failed";
  const payload: StorageWriteError = {
    key,
    errorName,
    isQuota:
      errorName === "QuotaExceededError" ||
      errorName === "NS_ERROR_DOM_QUOTA_REACHED" ||
      code === 22 ||
      code === 1014 ||
      /quota/i.test(message),
    message,
  };
  for (const listener of storageWriteErrorListeners) {
    try {
      listener(payload);
    } catch {
      // A broken listener must not break persistence.
    }
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    notifyStorageWriteError(key, error);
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
  } catch (error) {
    notifyStorageWriteError(key, error);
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

const VALID_PLATFORMS = new Set<string>(OWNED_PLATFORMS);

/** Clamp/round a personal rating to an integer 1-5; null when unrated/invalid. */
export function sanitizePersonalRating(value: unknown): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.min(5, Math.max(1, Math.round(num)));
}

/** Keep only real calendar dates in ISO YYYY-MM-DD form. */
export function sanitizeIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const valid =
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d);
  return valid ? `${y}-${m}-${d}` : null;
}

export function sanitizeOwnedPlatform(value: unknown): OwnedPlatform | null {
  return typeof value === "string" && VALID_PLATFORMS.has(value)
    ? (value as OwnedPlatform)
    : null;
}

/** Trim, cap length/count, and dedupe tags case-insensitively (first wins). */
export function sanitizeGameTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const tag = item.trim().slice(0, 30);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= 12) break;
  }
  return result;
}

function sanitizeMap<T>(
  value: unknown,
  clean: (item: unknown) => T | null
): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [key, item] of Object.entries(toObject(value))) {
    if (!key.trim()) continue;
    const cleaned = clean(item);
    if (cleaned !== null) result[key] = cleaned;
  }
  return result;
}

export function sanitizePersonalRatings(value: unknown): Record<string, number> {
  return sanitizeMap(value, sanitizePersonalRating);
}

export function sanitizeDateMap(value: unknown): Record<string, string> {
  return sanitizeMap(value, sanitizeIsoDate);
}

export function sanitizeOwnedPlatformMap(
  value: unknown
): Record<string, OwnedPlatform> {
  return sanitizeMap(value, sanitizeOwnedPlatform);
}

export function sanitizeTagsByGame(value: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [key, item] of Object.entries(toObject(value))) {
    if (!key.trim()) continue;
    const tags = sanitizeGameTags(item);
    if (tags.length > 0) result[key] = tags;
  }
  return result;
}

/** Clamp a user hour-estimate override to 0.5-1000h; null clears it. */
export function sanitizeEstimatedHours(value: unknown): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.min(1000, Math.max(0.5, Math.round(num * 2) / 2));
}

export function sanitizeEstimatedHoursMap(value: unknown): Record<string, number> {
  return sanitizeMap(value, sanitizeEstimatedHours);
}

export function sanitizeLastSeenPrices(value: unknown): Record<string, LastSeenPrice> {
  const result: Record<string, LastSeenPrice> = {};
  for (const [key, item] of Object.entries(toObject(value))) {
    if (!key.trim() || !item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const final = Number(rec.final);
    if (!Number.isFinite(final) || final < 0) continue;
    result[key] = {
      final: Math.round(final),
      currency: typeof rec.currency === "string" && rec.currency ? rec.currency.slice(0, 8) : "USD",
      formatted: typeof rec.formatted === "string" ? rec.formatted.slice(0, 40) : "",
      checkedAt: typeof rec.checkedAt === "string" ? rec.checkedAt.slice(0, 40) : "",
    };
  }
  return result;
}

export function todayIsoDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Dates to auto-fill when a status is set: "playing" stamps startedAt and
 * "completed" stamps finishedAt, each only when currently empty.
 */
export function deriveStatusDates(
  current: { startedAt?: string; finishedAt?: string },
  status: GameStatus | undefined,
  today: string = todayIsoDate()
): { startedAt?: string; finishedAt?: string } {
  const patch: { startedAt?: string; finishedAt?: string } = {};
  if (status === "playing" && !current.startedAt) patch.startedAt = today;
  if (status === "completed" && !current.finishedAt) patch.finishedAt = today;
  return patch;
}

export function createEmptyTierList(): TierListState {
  return { S: [], A: [], B: [], C: [], D: [] };
}

/** A brand-new, empty library payload (first run / reset library). */
export function createEmptyVaultData(): GameVaultDataPayload {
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
    yearlyGoal: { year: new Date().getFullYear(), target: 12 },
    preferences: { theme: "playstation" },
  };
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

function sanitizeCustomGame(item: Record<string, unknown>, defaultDescription: string): Game {
  const progress = Math.min(100, Math.max(0, Number(item.progress) || 0));
  const hoursPlayed = Math.max(0, Number(item.hoursPlayed) || 0);
  const releaseYear = Number(item.releaseYear);
  return {
    id: String(item.id),
    title: String(item.title || "Untitled Game"),
    cover: String(item.cover || ""),
    headerImage:
      typeof item.headerImage === "string" && item.headerImage
        ? item.headerImage
        : undefined,
    steamAppId:
      Number.isInteger(Number(item.steamAppId)) && Number(item.steamAppId) > 0
        ? Number(item.steamAppId)
        : undefined,
    reviewCount:
      Number.isFinite(Number(item.reviewCount)) && Number(item.reviewCount) > 0
        ? Number(item.reviewCount)
        : undefined,
    releaseYear:
      Number.isFinite(releaseYear) && releaseYear >= 1970 && releaseYear <= 2035
        ? releaseYear
        : new Date().getFullYear(),
    genre: String(item.genre || "Action"),
    // Rating 0 = not rated. Older builds invented 4.5 for custom /
    // live-search games (which never have review data), so that exact
    // value on those ids is migrated back to 0; a 4.5 with real
    // review counts (a registered catalog game) is kept.
    rating: (() => {
      const raw = Math.min(5, Math.max(0, Number(item.rating) || 0));
      const id = String(item.id);
      const hasReviews =
        Number.isFinite(Number(item.reviewCount)) &&
        Number(item.reviewCount) > 0;
      return raw === 4.5 &&
        !hasReviews &&
        (id.startsWith("custom-") || id.startsWith("steam-"))
        ? 0
        : raw;
    })(),
    status: VALID_STATUSES.has(item.status as GameStatus)
      ? (item.status as GameStatus)
      : "backlog",
    progress,
    hoursPlayed,
    // Empty = unknown (e.g. a live-search game not yet collected);
    // never invent an added date or a studio name on reload/import.
    dateAdded: sanitizeIsoDate(item.dateAdded) ?? "",
    developer: String(item.developer || ""),
    publisher: String(item.publisher || item.developer || ""),
    platforms: Array.isArray(item.platforms)
      ? item.platforms.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      : ["PC"],
    description: String(item.description || defaultDescription),
    inCollection: true,
  };
}

export function loadVaultSnapshot(): GameVaultBackupSnapshot {
  // First run (no stored keys) starts with an empty library: no demo
  // collection, journal, tier list, shelves, or milestones are seeded.
  // Existing users keep whatever is already in localStorage untouched.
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
  // Schema v2 maps: absent on v1 installs, default to empty (migration).
  const storedPersonalRatings = readJson<unknown>(STORAGE_KEYS.personalRatings, null);
  const storedStartedAt = readJson<unknown>(STORAGE_KEYS.startedAt, null);
  const storedFinishedAt = readJson<unknown>(STORAGE_KEYS.finishedAt, null);
  const storedOwnedPlatform = readJson<unknown>(STORAGE_KEYS.ownedPlatform, null);
  const storedTagsByGame = readJson<unknown>(STORAGE_KEYS.tagsByGame, null);
  const storedEstimatedHours = readJson<unknown>(STORAGE_KEYS.estimatedHours, null);
  const storedWantToBuy = readJson<unknown>(STORAGE_KEYS.wantToBuy, null);
  const storedLastSeenPrices = readJson<unknown>(STORAGE_KEYS.lastSeenPrices, null);
  const storedFollowing = readJson<unknown>(STORAGE_KEYS.followingIds, null);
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
    : customGames.map((g) => g.id);

  const journalEntries: JournalEntry[] = Array.isArray(storedJournal)
    ? (storedJournal as JournalEntry[]).filter(
        (entry) =>
          Boolean(entry) &&
          typeof entry.id === "string" &&
          typeof entry.gameId === "string" &&
          typeof entry.title === "string"
      )
    : [];

  return {
    schemaVersion: GAMEVAULT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: "GameVault",
    data: {
      collectionIds,
      favorites: toStringArray(readJson<unknown>(STORAGE_KEYS.favorites, [])),
      progress: hasKey(STORAGE_KEYS.progress) ? toNumberMap(storedProgress) : {},
      hours: hasKey(STORAGE_KEYS.hours) ? toNumberMap(storedHours) : {},
      notes: toStringMap(readJson<unknown>(STORAGE_KEYS.notes, {})),
      status: hasKey(STORAGE_KEYS.status) ? toStatusMap(storedStatus) : {},
      customGames,
      journalEntries,
      tierList: hasKey(STORAGE_KEYS.tierList)
        ? sanitizeTierList(storedTierList)
        : createEmptyTierList(),
      shelves: hasKey(STORAGE_KEYS.shelves)
        ? sanitizeShelves(storedShelves)
        : [],
      milestones: hasKey(STORAGE_KEYS.milestones)
        ? sanitizeMilestones(storedMilestones)
        : {},
      personalRatings: sanitizePersonalRatings(storedPersonalRatings),
      startedAt: sanitizeDateMap(storedStartedAt),
      finishedAt: sanitizeDateMap(storedFinishedAt),
      ownedPlatform: sanitizeOwnedPlatformMap(storedOwnedPlatform),
      tagsByGame: sanitizeTagsByGame(storedTagsByGame),
      estimatedHours: sanitizeEstimatedHoursMap(storedEstimatedHours),
      wantToBuy: toStringArray(storedWantToBuy),
      lastSeenPrices: sanitizeLastSeenPrices(storedLastSeenPrices),
      followingIds: toStringArray(storedFollowing),
      publicProfileEnabled: safeGetItem(STORAGE_KEYS.publicProfileEnabled) === "1",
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
    writeJson(STORAGE_KEYS.personalRatings, data.personalRatings),
    writeJson(STORAGE_KEYS.startedAt, data.startedAt),
    writeJson(STORAGE_KEYS.finishedAt, data.finishedAt),
    writeJson(STORAGE_KEYS.ownedPlatform, data.ownedPlatform),
    writeJson(STORAGE_KEYS.tagsByGame, data.tagsByGame),
    writeJson(STORAGE_KEYS.estimatedHours, data.estimatedHours ?? {}),
    writeJson(STORAGE_KEYS.wantToBuy, data.wantToBuy ?? []),
    writeJson(STORAGE_KEYS.lastSeenPrices, data.lastSeenPrices ?? {}),
    writeJson(STORAGE_KEYS.followingIds, data.followingIds ?? []),
    safeSetItem(STORAGE_KEYS.publicProfileEnabled, data.publicProfileEnabled ? "1" : "0"),
    writeJson(STORAGE_KEYS.yearlyGoal, data.yearlyGoal),
    safeSetItem(STORAGE_KEYS.theme, data.preferences.theme),
  ];
  return results.every(Boolean);
}

export function getReplaceSafetyBackup(): GameVaultBackupSnapshot | null {
  const snapshot = readJson<GameVaultBackupSnapshot | null>(
    STORAGE_KEYS.replaceBackup,
    null
  );
  if (!snapshot || typeof snapshot !== "object" || !snapshot.data) return null;
  // Migrate pre-v2 safety backups: fill the new per-game maps with
  // sanitized values (empty when absent) so restore never sees undefined.
  const data = snapshot.data as Partial<GameVaultDataPayload>;
  return {
    ...snapshot,
    schemaVersion: GAMEVAULT_SCHEMA_VERSION,
    data: {
      ...createEmptyVaultData(),
      ...data,
      personalRatings: sanitizePersonalRatings(data.personalRatings),
      startedAt: sanitizeDateMap(data.startedAt),
      finishedAt: sanitizeDateMap(data.finishedAt),
      ownedPlatform: sanitizeOwnedPlatformMap(data.ownedPlatform),
      tagsByGame: sanitizeTagsByGame(data.tagsByGame),
      estimatedHours: sanitizeEstimatedHoursMap(data.estimatedHours),
      wantToBuy: toStringArray(data.wantToBuy),
      lastSeenPrices: sanitizeLastSeenPrices(data.lastSeenPrices),
      followingIds: toStringArray(data.followingIds),
      publicProfileEnabled: data.publicProfileEnabled === true,
    },
  };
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
  const schemaVersion =
    typeof record?.schemaVersion === "number" ? record.schemaVersion : NaN;
  if (
    !Number.isInteger(schemaVersion) ||
    schemaVersion < GAMEVAULT_MIN_SCHEMA_VERSION ||
    schemaVersion > GAMEVAULT_SCHEMA_VERSION
  ) {
    errors.push(
      `Unsupported schema version. Expected v${GAMEVAULT_MIN_SCHEMA_VERSION}-v${GAMEVAULT_SCHEMA_VERSION}.`
    );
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
      personalRatings: sanitizePersonalRatings(rawData.personalRatings),
      startedAt: sanitizeDateMap(rawData.startedAt),
      finishedAt: sanitizeDateMap(rawData.finishedAt),
      ownedPlatform: sanitizeOwnedPlatformMap(rawData.ownedPlatform),
      tagsByGame: sanitizeTagsByGame(rawData.tagsByGame),
      estimatedHours: sanitizeEstimatedHoursMap(rawData.estimatedHours),
      wantToBuy: toStringArray(rawData.wantToBuy).filter((id) => validIds.has(id)),
      lastSeenPrices: sanitizeLastSeenPrices(rawData.lastSeenPrices),
      followingIds: toStringArray(rawData.followingIds).filter((id) => validIds.has(id)),
      publicProfileEnabled: rawData.publicProfileEnabled === true,
      yearlyGoal: sanitizeYearlyGoal(rawData.yearlyGoal),
      preferences: {
        theme: normalizeThemeMode(rawPrefs.theme, "playstation"),
      },
    },
  };
}

function mergeTagsByGame(
  current: Record<string, string[]>,
  imported: Record<string, string[]>
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const gameId of new Set([...Object.keys(imported), ...Object.keys(current)])) {
    const tags = sanitizeGameTags([
      ...(current[gameId] ?? []),
      ...(imported[gameId] ?? []),
    ]);
    if (tags.length > 0) result[gameId] = tags;
  }
  return result;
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
    // Schema v2 maps: union of keys, current device wins conflicts;
    // tags union per game (current tags first).
    personalRatings: { ...imported.personalRatings, ...current.personalRatings },
    startedAt: { ...imported.startedAt, ...current.startedAt },
    finishedAt: { ...imported.finishedAt, ...current.finishedAt },
    ownedPlatform: { ...imported.ownedPlatform, ...current.ownedPlatform },
    tagsByGame: mergeTagsByGame(current.tagsByGame, imported.tagsByGame),
    estimatedHours: { ...(imported.estimatedHours ?? {}), ...(current.estimatedHours ?? {}) },
    wantToBuy: [...new Set([...(current.wantToBuy ?? []), ...(imported.wantToBuy ?? [])])],
    lastSeenPrices: { ...(imported.lastSeenPrices ?? {}), ...(current.lastSeenPrices ?? {}) },
    followingIds: [...new Set([...(current.followingIds ?? []), ...(imported.followingIds ?? [])])],
    publicProfileEnabled: current.publicProfileEnabled === true || imported.publicProfileEnabled === true,
    yearlyGoal: current.yearlyGoal || imported.yearlyGoal,
    preferences:
      current.preferences.theme !== "light" ? current.preferences : imported.preferences,
  };
}
