export type GameStatus =
  | "playing"
  | "completed"
  | "backlog"
  | "on-hold"
  | "dropped"
  | "catalog";

export type ActivePage =
  | "overview"
  | "explore"
  | "collection"
  | "tierlist"
  | "discover"
  | "details"
  | "journal"
  | "statistics"
  | "data"
  | "profile";

export type ThemeMode = "light" | "dark" | "playstation";

export type TierRank = "S" | "A" | "B" | "C" | "D";

/** Platform the user owns a game on (schema v2 per-game map). */
export type OwnedPlatform =
  | "PC"
  | "PlayStation"
  | "Xbox"
  | "Nintendo Switch"
  | "Steam Deck"
  | "Mobile"
  | "Other";

export type TierListState = Record<TierRank, string[]>;

export interface CustomShelf {
  id: string;
  name: string;
  description: string;
  gameIds: string[];
  createdAt: string;
}

export interface GameMilestone {
  id: string;
  label: string;
  completed: boolean;
}

export interface YearlyGoal {
  year: number;
  target: number;
}

export interface Game {
  id: string;
  title: string;
  cover: string;
  headerImage?: string;
  steamAppId?: number;
  reviewCount?: number;
  releaseYear: number;
  genre: string;
  rating: number;
  status: GameStatus;
  progress: number;
  hoursPlayed: number;
  dateAdded: string;
  developer: string;
  publisher: string;
  platforms: string[];
  description: string;
  inCollection: boolean;
}

export interface ScreenshotItem {
  /** Full-size image (1920x1080 for real Steam screenshots). */
  src: string;
  /** Grid thumbnail; falls back to src when absent. */
  thumb?: string;
  alt: string;
}

export interface GameMediaEntry {
  appId?: string;
  screenshots: ScreenshotItem[];
}

export interface JournalEntry {
  id: string;
  gameId: string;
  entryType: "journal" | "review";
  title: string;
  content: string;
  personalRating: number;
  hoursPlayed: number;
  date: string;
  memorableMoment?: string;
  tags: string[];
}

/** Last Steam price seen for a wishlist game (Phase F). Amounts are
 * Steam's minor units (cents/paisa): final = 1999 means 19.99. */
export interface LastSeenPrice {
  final: number;
  currency: string;
  formatted: string;
  checkedAt: string;
}

export interface GameVaultDataPayload {
  collectionIds: string[];
  favorites: string[];
  progress: Record<string, number>;
  hours: Record<string, number>;
  notes: Record<string, string>;
  status: Record<string, GameStatus>;
  customGames: Game[];
  journalEntries: JournalEntry[];
  tierList: TierListState;
  shelves: CustomShelf[];
  milestones: Record<string, GameMilestone[]>;
  /** Schema v2 per-game maps, keyed by game id. */
  personalRatings: Record<string, number>;
  startedAt: Record<string, string>;
  finishedAt: Record<string, string>;
  ownedPlatform: Record<string, OwnedPlatform>;
  tagsByGame: Record<string, string[]>;
  /** Phase F additive v2 fields (absent in older v2/v1 data -> defaults). */
  estimatedHours: Record<string, number>;
  wantToBuy: string[];
  lastSeenPrices: Record<string, LastSeenPrice>;
  followingIds: string[];
  publicProfileEnabled: boolean;
  yearlyGoal: YearlyGoal;
  preferences: {
    theme: ThemeMode;
  };
}

export interface GameVaultBackupSnapshot {
  schemaVersion: number;
  exportedAt: string;
  app: "GameVault";
  data: GameVaultDataPayload;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  data: GameVaultDataPayload | null;
}

export interface NewGameInput {
  title: string;
  releaseYear: number;
  genre: string;
  status: Exclude<GameStatus, "catalog">;
  hoursPlayed: number;
  cover?: string;
  developer?: string;
  description?: string;
}
