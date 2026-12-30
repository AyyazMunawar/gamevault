// Shared types for the vault context: the public useVault() value shape
// (unchanged from the original monolithic VaultContext) plus the small
// helper types the internal hooks use to receive shared state explicitly.
import type { Dispatch, SetStateAction } from "react";
import type { CloudSyncStatus, CloudUser } from "../../lib/firebase";
import type {
  ActivePage,
  CustomShelf,
  Game,
  GameMilestone,
  GameStatus,
  GameVaultBackupSnapshot,
  GameVaultDataPayload,
  JournalEntry,
  NewGameInput,
  OwnedPlatform,
  ThemeMode,
  TierListState,
  TierRank,
  YearlyGoal,
} from "../../types/gamevault";
import type { PriceDrop } from "./useWishlist";
import type {
  AccountSwitchChoice,
  AccountSwitchReason,
  LibraryCounts,
} from "../../utils/accountSafety";
import type { BulkAction } from "../../utils/bulkEdit";
import type {
  SteamImportStats,
  SteamLibraryGame,
} from "../../utils/steamLibrary";

export interface ToastItem {
  id: number;
  message: string;
  isError: boolean;
}

/** Setter for the single persisted vault payload owned by VaultProvider. */
export type SetVaultData = Dispatch<SetStateAction<GameVaultDataPayload>>;

/** Signature of the toast helper shared by the action hooks. */
export type ShowToast = (message: string, isError?: boolean) => void;

/**
 * A sign-in paused by the account-switch guard: the local library is
 * non-empty and is not known to belong to this account, so sync waits
 * for an explicit merge / start-fresh / cancel choice.
 */
export interface PendingAccountSwitch {
  user: CloudUser;
  reason: Exclude<AccountSwitchReason, "empty-local" | "same-owner">;
  localCounts: LibraryCounts;
}

export interface VaultContextValue {
  page: ActivePage;
  selectedGameId: string | null;
  profileUid: string | null;
  previousPage: ActivePage;
  collectionFilter: "all" | Exclude<GameStatus, "catalog">;
  setCollectionFilter: (filter: "all" | Exclude<GameStatus, "catalog">) => void;
  navigate: (nextPage: ActivePage, gameId?: string) => void;
  openCollectionWithFilter: (filter: "all" | Exclude<GameStatus, "catalog">) => void;
  openGameDetails: (gameId: string) => void;
  openJournalForGame: (gameId: string) => void;
  draftJournalGameId: string | null;
  clearDraftJournalGameId: () => void;
  /** Explore "wishlist only" filter (settable from the price-drop banner). */
  exploreWishlistOnly: boolean;
  setExploreWishlistOnly: (only: boolean) => void;
  discoverTab: "picker" | "compare" | "releases";
  setDiscoverTab: (tab: "picker" | "compare" | "releases") => void;
  comparePair: [string, string];
  setComparePair: Dispatch<SetStateAction<[string, string]>>;
  openCompareWithGame: (gameId: string) => void;
  wrappedOpen: boolean;
  setWrappedOpen: (open: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  addGameOpen: boolean;
  setAddGameOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  overviewSearch: string;
  setOverviewSearch: (q: string) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode, origin?: { x: number; y: number }) => void;
  toggleTheme: () => void;
  vaultData: GameVaultDataPayload;
  /** True once the full catalog chunk has loaded and merged in. */
  catalogReady: boolean;
  /** Resolve with catalog games, loading the chunk first if needed. */
  ensureCatalogLoaded: () => Promise<Game[]>;
  allGames: Game[];
  gamesById: Map<string, Game>;
  searchIndex: Map<string, string>;
  collectionGames: Game[];
  favoriteIds: Set<string>;
  notesByGame: Record<string, string>;
  journalEntries: JournalEntry[];
  tierList: TierListState;
  shelves: CustomShelf[];
  milestonesByGame: Record<string, GameMilestone[]>;
  personalRatings: Record<string, number>;
  startedAt: Record<string, string>;
  finishedAt: Record<string, string>;
  ownedPlatform: Record<string, OwnedPlatform>;
  tagsByGame: Record<string, string[]>;
  estimatedHours: Record<string, number>;
  wantToBuyIds: Set<string>;
  lastSeenPrices: Record<string, import("../../types/gamevault").LastSeenPrice>;
  followingIds: Set<string>;
  publicProfileEnabled: boolean;
  priceDrops: PriceDrop[];
  dismissPriceDrops: () => void;
  setEstimatedHours: (gameId: string, hours: number | null) => void;
  toggleWantToBuy: (gameId: string) => void;
  toggleFollowing: (gameId: string) => void;
  setPublicProfileEnabled: (enabled: boolean) => void;
  recordLastSeenPrice: (gameId: string, price: import("../../types/gamevault").LastSeenPrice) => void;
  yearlyGoal: YearlyGoal;
  safetyBackup: GameVaultBackupSnapshot | null;
  toasts: ToastItem[];
  showToast: (message: string, isError?: boolean) => void;
  dismissToast: (id: number) => void;
  setToastsPaused: (paused: boolean) => void;
  addToCollection: (gameId: string) => void;
  removeFromCollection: (gameId: string) => void;
  toggleCollection: (gameId: string) => void;
  toggleFavorite: (gameId: string) => void;
  updateGameRecord: (
    gameId: string,
    patch: {
      status?: Exclude<GameStatus, "catalog">;
      progress?: number;
      hoursPlayed?: number;
      notes?: string;
    },
    silent?: boolean
  ) => void;
  logSessionProgress: (gameId: string) => void;
  /** Set/clear (null) the 1-5 personal star rating for a game. */
  setPersonalRating: (gameId: string, rating: number | null) => void;
  /** Set/clear (null) ISO YYYY-MM-DD started/finished dates. */
  setStartedAt: (gameId: string, date: string | null) => void;
  setFinishedAt: (gameId: string, date: string | null) => void;
  /** Set/clear (null) the platform the game is owned on. */
  setOwnedPlatform: (gameId: string, platform: OwnedPlatform | null) => void;
  /** Replace a game's tags (sanitized; empty array clears). */
  setGameTags: (gameId: string, tags: string[]) => void;
  addCustomGame: (input: NewGameInput) => Game;
  /**
   * Delete a custom / Steam-registered game and all references to it
   * (collection, favorites, tier list, shelves, journal, records).
   * Returns false for catalog games, which cannot be deleted.
   */
  deleteCustomGame: (gameId: string) => boolean;
  /** Rename a manually added (custom-) game; false when not allowed. */
  renameCustomGame: (gameId: string, title: string) => boolean;
  /** Persist a game fetched from live Steam search; optionally collect it. */
  registerSteamGame: (game: Game, addToCollection?: boolean) => void;
  /**
   * Merge an imported Steam library into the collection. Pass the
   * freshly loaded catalog so appId matching sees every catalog game.
   */
  importSteamLibrary: (
    games: SteamLibraryGame[],
    catalogGames: Game[]
  ) => SteamImportStats;
  /** Apply one bulk action to the given collection game ids. */
  bulkEditCollection: (gameIds: string[], action: BulkAction) => void;
  /** Merge paste-list matched games into the collection. */
  importPastedGames: (
    games: Game[],
    catalogGames: Game[],
    status: Exclude<GameStatus, "catalog">
  ) => import("../../utils/pasteImport").PasteImportStats;
  saveJournalEntry: (entry: Omit<JournalEntry, "id">, existingId?: string | null) => void;
  deleteJournalEntry: (entryId: string) => void;
  assignGameToTier: (
    gameId: string,
    targetTier: TierRank | "unranked",
    targetIndex?: number
  ) => void;
  resetTierList: () => void;
  createShelf: (name: string, description: string) => CustomShelf;
  updateShelf: (shelfId: string, patch: { name?: string; description?: string }) => void;
  deleteShelf: (shelfId: string) => void;
  toggleGameInShelf: (shelfId: string, gameId: string) => void;
  addGameMilestone: (gameId: string, label: string) => void;
  toggleGameMilestone: (gameId: string, milestoneId: string) => void;
  deleteGameMilestone: (gameId: string, milestoneId: string) => void;
  applyDefaultMilestones: (gameId: string) => void;
  syncProgressFromMilestones: (gameId: string) => void;
  setYearlyGoalTarget: (target: number) => void;
  getSnapshot: () => GameVaultBackupSnapshot;
  importBackupData: (incoming: GameVaultDataPayload, mode: "merge" | "replace") => void;
  restoreSafetyBackup: () => void;
  /** Signed-in Google user, or null when using local-only mode. */
  cloudUser: CloudUser | null;
  cloudStatus: CloudSyncStatus;
  /** Epoch ms of the last successful cloud sync, if any. */
  lastSyncedAt: number | null;
  signInWithGoogle: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  /** Non-null while sync is paused for an account-switch choice. */
  pendingAccountSwitch: PendingAccountSwitch | null;
  resolveAccountSwitch: (choice: AccountSwitchChoice) => Promise<void>;
  /**
   * Permanently delete the signed-in account: Firestore users/{uid}
   * document first, then the Firebase Auth user (reauthenticating if
   * Firebase requires a recent login). The local library is kept or
   * cleared per the flag; ownership memory is cleared either way.
   * Resolves false when deletion did not complete (local untouched).
   */
  deleteAccount: (keepLocalLibrary: boolean) => Promise<boolean>;
  /** Erase the whole library (local, plus cloud copy when signed in). */
  resetLibrary: () => Promise<void>;
}
