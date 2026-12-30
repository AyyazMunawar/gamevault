import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CURATED_GAMES_LIST, loadCatalogGames } from "../data/games";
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
  ThemeMode,
  TierListState,
  TierRank,
  YearlyGoal,
} from "../types/gamevault";
import {
  GAMEVAULT_SCHEMA_VERSION,
  TIER_RANKS,
  createEmptyTierList,
  getReplaceSafetyBackup,
  loadVaultSnapshot,
  mergeVaultData,
  persistVaultData,
  saveReplaceSafetyBackup,
} from "../utils/storage";

interface ToastState {
  message: string;
  isError: boolean;
  visible: boolean;
}

interface VaultContextValue {
  page: ActivePage;
  selectedGameId: string | null;
  previousPage: ActivePage;
  collectionFilter: "all" | Exclude<GameStatus, "catalog">;
  setCollectionFilter: (filter: "all" | Exclude<GameStatus, "catalog">) => void;
  navigate: (nextPage: ActivePage, gameId?: string) => void;
  openCollectionWithFilter: (filter: "all" | Exclude<GameStatus, "catalog">) => void;
  openGameDetails: (gameId: string) => void;
  openJournalForGame: (gameId: string) => void;
  draftJournalGameId: string | null;
  clearDraftJournalGameId: () => void;
  discoverTab: "picker" | "compare";
  setDiscoverTab: (tab: "picker" | "compare") => void;
  comparePair: [string, string];
  setComparePair: React.Dispatch<React.SetStateAction<[string, string]>>;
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
  setTheme: (theme: ThemeMode) => void;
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
  yearlyGoal: YearlyGoal;
  safetyBackup: GameVaultBackupSnapshot | null;
  toast: ToastState;
  showToast: (message: string, isError?: boolean) => void;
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
  addCustomGame: (input: NewGameInput) => Game;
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
}

const VaultContext = createContext<VaultContextValue | null>(null);

const DEFAULT_COMPARE_PAIR: [string, string] = [
  CURATED_GAMES_LIST[0]?.id || "elden-ring",
  CURATED_GAMES_LIST[1]?.id || "baldurs-gate-3",
];

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [vaultData, setVaultData] = useState<GameVaultDataPayload>(
    () => loadVaultSnapshot().data
  );
  // Full catalog loads in the background; curated games render immediately.
  const [catalogGames, setCatalogGames] = useState<Game[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [page, setPage] = useState<ActivePage>("overview");
  const [previousPage, setPreviousPage] = useState<ActivePage>("overview");
  const [collectionFilter, setCollectionFilter] = useState<
    "all" | Exclude<GameStatus, "catalog">
  >("all");
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [draftJournalGameId, setDraftJournalGameId] = useState<string | null>(null);
  const [discoverTab, setDiscoverTab] = useState<"picker" | "compare">("picker");
  const [comparePair, setComparePair] = useState<[string, string]>(DEFAULT_COMPARE_PAIR);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [addGameOpen, setAddGameOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [overviewSearch, setOverviewSearch] = useState("");
  const [safetyBackup, setSafetyBackup] = useState<GameVaultBackupSnapshot | null>(() =>
    getReplaceSafetyBackup()
  );
  const [toast, setToast] = useState<ToastState>({
    message: "",
    isError: false,
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  const theme = vaultData.preferences.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content =
        theme === "playstation" ? "#050814" : theme === "dark" ? "#151614" : "#f4f4f0";
    }
  }, [theme]);

  useEffect(() => {
    persistVaultData(vaultData);
  }, [vaultData]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Close mobile sidebar drawer on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  // Global Cmd+K / Ctrl+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setAddGameOpen(false);
        setWrappedOpen(false);
        setSidebarOpen(false);
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError, visible: true });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  }, []);

  const ensureCatalogLoaded = useCallback(async (): Promise<Game[]> => {
    const games = await loadCatalogGames();
    setCatalogGames((prev) => (prev.length > 0 ? prev : games));
    setCatalogReady(true);
    return games;
  }, []);

  // Fetch the catalog chunk after first paint so it never blocks rendering.
  useEffect(() => {
    let cancelled = false;
    const start = () => {
      loadCatalogGames()
        .then((games) => {
          if (cancelled) return;
          setCatalogGames(games);
          setCatalogReady(true);
        })
        .catch(() => {
          if (!cancelled) {
            showToast("Game catalog could not load. Your collection is safe.", true);
          }
        });
    };
    const idleId =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 2000 })
        : window.setTimeout(start, 50);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId as number);
      } else {
        window.clearTimeout(idleId as number);
      }
    };
  }, [showToast]);

  const toggleSidebar = useCallback(() => {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  }, []);

  const navigate = useCallback((nextPage: ActivePage, gameId?: string) => {
    if (nextPage !== "details") {
      setPreviousPage(nextPage);
    }
    if (gameId !== undefined) {
      setSelectedGameId(gameId);
    }
    setPage(nextPage);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const openCollectionWithFilter = useCallback(
    (filter: "all" | Exclude<GameStatus, "catalog">) => {
      setCollectionFilter(filter);
      setPreviousPage("collection");
      setPage("collection");
      setSidebarOpen(false);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    },
    []
  );

  const openGameDetails = useCallback(
    (gameId: string) => {
      if (page !== "details") {
        setPreviousPage(page);
      }
      setSelectedGameId(gameId);
      setPage("details");
      setSidebarOpen(false);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    },
    [page]
  );

  const openJournalForGame = useCallback((gameId: string) => {
    setDraftJournalGameId(gameId);
    setPreviousPage("journal");
    setPage("journal");
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const openCompareWithGame = useCallback((gameId: string) => {
    setComparePair((prev) => {
      if (prev[0] === gameId) return prev;
      if (prev[1] === gameId) return [gameId, prev[0]];
      return [gameId, prev[0]];
    });
    setDiscoverTab("compare");
    setPreviousPage("discover");
    setPage("discover");
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const clearDraftJournalGameId = useCallback(() => {
    setDraftJournalGameId(null);
  }, []);

  const collectionSet = useMemo(
    () => new Set(vaultData.collectionIds),
    [vaultData.collectionIds]
  );
  const favoriteSet = useMemo(() => new Set(vaultData.favorites), [vaultData.favorites]);

  const allGames = useMemo<Game[]>(() => {
    const mergedRaw = [
      ...CURATED_GAMES_LIST,
      ...catalogGames,
      ...vaultData.customGames,
    ];

    return mergedRaw.map((game) => {
      const inCollection = collectionSet.has(game.id);
      const savedStatus = vaultData.status[game.id];
      const savedProgress = vaultData.progress[game.id];
      const savedHours = vaultData.hours[game.id];

      const resolvedStatus: GameStatus = inCollection
        ? savedStatus
          ? savedStatus
          : game.status === "catalog"
            ? "backlog"
            : game.status
        : "catalog";

      const resolvedProgress = savedProgress !== undefined ? savedProgress : game.progress;
      const resolvedHours = savedHours !== undefined ? savedHours : game.hoursPlayed;

      if (
        game.inCollection === inCollection &&
        game.status === resolvedStatus &&
        game.progress === resolvedProgress &&
        game.hoursPlayed === resolvedHours
      ) {
        return game;
      }

      return {
        ...game,
        inCollection,
        status: resolvedStatus,
        progress: resolvedProgress,
        hoursPlayed: resolvedHours,
      };
    });
  }, [
    catalogGames,
    vaultData.customGames,
    collectionSet,
    vaultData.status,
    vaultData.progress,
    vaultData.hours,
  ]);

  const gamesById = useMemo(() => {
    const map = new Map<string, Game>();
    for (const game of allGames) {
      map.set(game.id, game);
    }
    return map;
  }, [allGames]);

  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    const source = [
      ...CURATED_GAMES_LIST,
      ...catalogGames,
      ...vaultData.customGames,
    ];
    for (const game of source) {
      map.set(
        game.id,
        `${game.title} ${game.developer} ${game.publisher} ${game.genre} ${game.releaseYear}`.toLowerCase()
      );
    }
    return map;
  }, [catalogGames, vaultData.customGames]);

  const collectionGames = useMemo(
    () => allGames.filter((game) => game.inCollection),
    [allGames]
  );

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setVaultData((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, theme: nextTheme },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    const order: ThemeMode[] = ["playstation", "dark", "light"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  }, [theme, setTheme]);

  const addToCollection = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      if (!target) return;
      if (collectionSet.has(gameId)) {
        showToast(`${target.title} is already in your collection.`);
        return;
      }
      setVaultData((prev) => ({
        ...prev,
        collectionIds: [...new Set([...prev.collectionIds, gameId])],
        status: {
          ...prev.status,
          [gameId]:
            prev.status[gameId] && prev.status[gameId] !== "catalog"
              ? prev.status[gameId]
              : "backlog",
        },
      }));
      showToast(`${target.title} added to your collection.`);
    },
    [gamesById, collectionSet, showToast]
  );

  const removeFromCollection = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      setVaultData((prev) => {
        const nextStatus = { ...prev.status };
        delete nextStatus[gameId];
        return {
          ...prev,
          collectionIds: prev.collectionIds.filter((id) => id !== gameId),
          favorites: prev.favorites.filter((id) => id !== gameId),
          status: nextStatus,
        };
      });
      if (target) {
        showToast(`${target.title} removed from your collection.`);
      }
    },
    [gamesById, showToast]
  );

  const toggleCollection = useCallback(
    (gameId: string) => {
      if (collectionSet.has(gameId)) {
        removeFromCollection(gameId);
      } else {
        addToCollection(gameId);
      }
    },
    [collectionSet, addToCollection, removeFromCollection]
  );

  const toggleFavorite = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      const isFav = favoriteSet.has(gameId);
      setVaultData((prev) => ({
        ...prev,
        favorites: isFav
          ? prev.favorites.filter((id) => id !== gameId)
          : [...new Set([...prev.favorites, gameId])],
      }));
      if (target) {
        showToast(
          isFav
            ? `${target.title} removed from favorites.`
            : `${target.title} added to favorites.`
        );
      }
    },
    [gamesById, favoriteSet, showToast]
  );

  const updateGameRecord = useCallback(
    (
      gameId: string,
      patch: {
        status?: Exclude<GameStatus, "catalog">;
        progress?: number;
        hoursPlayed?: number;
        notes?: string;
      },
      silent = false
    ) => {
      const target = gamesById.get(gameId);
      setVaultData((prev) => {
        const clampedProgress =
          patch.progress !== undefined
            ? Math.min(100, Math.max(0, Math.round(patch.progress)))
            : undefined;
        const sanitizedHours =
          patch.hoursPlayed !== undefined
            ? Math.max(0, Number(patch.hoursPlayed) || 0)
            : undefined;

        return {
          ...prev,
          collectionIds: [...new Set([...prev.collectionIds, gameId])],
          status: patch.status ? { ...prev.status, [gameId]: patch.status } : prev.status,
          progress:
            clampedProgress !== undefined
              ? { ...prev.progress, [gameId]: clampedProgress }
              : prev.progress,
          hours:
            sanitizedHours !== undefined
              ? { ...prev.hours, [gameId]: sanitizedHours }
              : prev.hours,
          notes:
            patch.notes !== undefined
              ? { ...prev.notes, [gameId]: patch.notes }
              : prev.notes,
        };
      });
      if (!silent && target) {
        showToast(`${target.title} updated.`);
      }
    },
    [gamesById, showToast]
  );

  const logSessionProgress = useCallback(
    (gameId: string) => {
      const target = gamesById.get(gameId);
      if (!target) return;
      const nextHours = Number(target.hoursPlayed || 0) + 1;
      const nextProgress = Math.min(100, Number(target.progress || 0) + 4);
      const nextStatus: Exclude<GameStatus, "catalog"> =
        nextProgress >= 100 ? "completed" : "playing";

      updateGameRecord(
        gameId,
        { hoursPlayed: nextHours, progress: nextProgress, status: nextStatus },
        true
      );
      showToast(
        nextProgress >= 100
          ? `${target.title} marked as completed!`
          : `Logged +1h on ${target.title} (${nextProgress}%).`
      );
    },
    [gamesById, updateGameRecord, showToast]
  );

  const addCustomGame = useCallback(
    (input: NewGameInput): Game => {
      const id = `custom-${Date.now()}`;
      const newGame: Game = {
        id,
        title: input.title.trim(),
        cover: input.cover?.trim() || "",
        releaseYear: Number(input.releaseYear) || new Date().getFullYear(),
        genre: input.genre.trim() || "Action",
        rating: 4.5,
        status: input.status,
        progress: input.status === "completed" ? 100 : 0,
        hoursPlayed: Math.max(0, Number(input.hoursPlayed) || 0),
        dateAdded: new Date().toISOString().slice(0, 10),
        developer: input.developer?.trim() || "Independent Studio",
        publisher: input.developer?.trim() || "Independent Studio",
        platforms: ["PC"],
        description:
          input.description?.trim() || "Added directly to your personal GameVault library.",
        inCollection: true,
      };

      setVaultData((prev) => ({
        ...prev,
        customGames: [...prev.customGames, newGame],
        collectionIds: [...new Set([...prev.collectionIds, id])],
        status: { ...prev.status, [id]: newGame.status },
        progress: { ...prev.progress, [id]: newGame.progress },
        hours: { ...prev.hours, [id]: newGame.hoursPlayed },
      }));

      showToast(`${newGame.title} added to your library.`);
      return newGame;
    },
    [showToast]
  );

  const saveJournalEntry = useCallback(
    (entry: Omit<JournalEntry, "id">, existingId?: string | null) => {
      const duplicateReview =
        entry.entryType === "review"
          ? vaultData.journalEntries.find(
              (item) =>
                item.entryType === "review" &&
                item.gameId === entry.gameId &&
                item.id !== existingId
            )
          : undefined;

      if (duplicateReview) {
        setVaultData((prev) => ({
          ...prev,
          journalEntries: prev.journalEntries.map((item) =>
            item.id === duplicateReview.id ? { ...entry, id: duplicateReview.id } : item
          ),
        }));
        showToast("Existing personal review updated.");
        return;
      }

      if (existingId) {
        setVaultData((prev) => ({
          ...prev,
          journalEntries: prev.journalEntries.map((item) =>
            item.id === existingId ? { ...entry, id: existingId } : item
          ),
        }));
        showToast("Journal entry updated.");
        return;
      }

      setVaultData((prev) => ({
        ...prev,
        journalEntries: [{ ...entry, id: `journal-${Date.now()}` }, ...prev.journalEntries],
      }));
      showToast("Journal entry saved.");
    },
    [vaultData.journalEntries, showToast]
  );

  const deleteJournalEntry = useCallback(
    (entryId: string) => {
      setVaultData((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.filter((entry) => entry.id !== entryId),
      }));
      showToast("Journal entry deleted.");
    },
    [showToast]
  );

  /* ---------------- Tier List Actions ---------------- */
  const assignGameToTier = useCallback(
    (gameId: string, targetTier: TierRank | "unranked", targetIndex?: number) => {
      setVaultData((prev) => {
        const next: TierListState = createEmptyTierList();
        for (const rank of TIER_RANKS) {
          next[rank] = prev.tierList[rank].filter((id) => id !== gameId);
        }
        if (targetTier !== "unranked") {
          const list = [...next[targetTier]];
          if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= list.length) {
            list.splice(targetIndex, 0, gameId);
          } else {
            list.push(gameId);
          }
          next[targetTier] = list;
        }
        return { ...prev, tierList: next };
      });
    },
    []
  );

  const resetTierList = useCallback(() => {
    setVaultData((prev) => ({
      ...prev,
      tierList: createEmptyTierList(),
    }));
    showToast("Tier list cleared.");
  }, [showToast]);

  /* ---------------- Custom Shelves Actions ---------------- */
  const createShelf = useCallback(
    (name: string, description: string): CustomShelf => {
      const shelf: CustomShelf = {
        id: `shelf-${Date.now()}`,
        name: name.trim() || "Untitled Shelf",
        description: description.trim(),
        gameIds: [],
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setVaultData((prev) => ({
        ...prev,
        shelves: [shelf, ...prev.shelves],
      }));
      showToast(`Shelf "${shelf.name}" created.`);
      return shelf;
    },
    [showToast]
  );

  const updateShelf = useCallback(
    (shelfId: string, patch: { name?: string; description?: string }) => {
      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((shelf) =>
          shelf.id === shelfId
            ? {
                ...shelf,
                name: patch.name !== undefined ? patch.name.trim() || shelf.name : shelf.name,
                description:
                  patch.description !== undefined
                    ? patch.description.trim()
                    : shelf.description,
              }
            : shelf
        ),
      }));
      showToast("Shelf updated.");
    },
    [showToast]
  );

  const deleteShelf = useCallback(
    (shelfId: string) => {
      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.filter((shelf) => shelf.id !== shelfId),
      }));
      showToast("Shelf deleted.");
    },
    [showToast]
  );

  const toggleGameInShelf = useCallback(
    (shelfId: string, gameId: string) => {
      const game = gamesById.get(gameId);
      let added = false;
      let shelfName = "";

      setVaultData((prev) => ({
        ...prev,
        shelves: prev.shelves.map((shelf) => {
          if (shelf.id !== shelfId) return shelf;
          shelfName = shelf.name;
          const exists = shelf.gameIds.includes(gameId);
          added = !exists;
          return {
            ...shelf,
            gameIds: exists
              ? shelf.gameIds.filter((id) => id !== gameId)
              : [...shelf.gameIds, gameId],
          };
        }),
      }));

      if (game && shelfName) {
        showToast(
          added
            ? `${game.title} added to "${shelfName}".`
            : `${game.title} removed from "${shelfName}".`
        );
      }
    },
    [gamesById, showToast]
  );

  /* ---------------- Milestones Actions ---------------- */
  const addGameMilestone = useCallback(
    (gameId: string, label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const item: GameMilestone = {
        id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: trimmed,
        completed: false,
      };
      setVaultData((prev) => ({
        ...prev,
        milestones: {
          ...prev.milestones,
          [gameId]: [...(prev.milestones[gameId] || []), item],
        },
      }));
      showToast("Milestone added.");
    },
    [showToast]
  );

  const toggleGameMilestone = useCallback((gameId: string, milestoneId: string) => {
    setVaultData((prev) => {
      const current = prev.milestones[gameId] || [];
      return {
        ...prev,
        milestones: {
          ...prev.milestones,
          [gameId]: current.map((m) =>
            m.id === milestoneId ? { ...m, completed: !m.completed } : m
          ),
        },
      };
    });
  }, []);

  const deleteGameMilestone = useCallback((gameId: string, milestoneId: string) => {
    setVaultData((prev) => {
      const nextList = (prev.milestones[gameId] || []).filter((m) => m.id !== milestoneId);
      const nextMap = { ...prev.milestones };
      if (nextList.length === 0) {
        delete nextMap[gameId];
      } else {
        nextMap[gameId] = nextList;
      }
      return { ...prev, milestones: nextMap };
    });
  }, []);

  const applyDefaultMilestones = useCallback(
    (gameId: string) => {
      const stamp = Date.now();
      const presets: GameMilestone[] = [
        { id: `ms-${stamp}-1`, label: "Complete opening chapter / prologue", completed: false },
        { id: `ms-${stamp}-2`, label: "Finish main story campaign", completed: false },
        { id: `ms-${stamp}-3`, label: "Complete major side quests", completed: false },
        { id: `ms-${stamp}-4`, label: "Explore DLC or post-game content", completed: false },
        { id: `ms-${stamp}-5`, label: "100% completion / achievements", completed: false },
      ];
      setVaultData((prev) => ({
        ...prev,
        milestones: {
          ...prev.milestones,
          [gameId]: [...(prev.milestones[gameId] || []), ...presets],
        },
      }));
      showToast("Standard milestone template added.");
    },
    [showToast]
  );

  const syncProgressFromMilestones = useCallback(
    (gameId: string) => {
      const list = vaultData.milestones[gameId] || [];
      if (list.length === 0) return;
      const done = list.filter((m) => m.completed).length;
      const pct = Math.round((done / list.length) * 100);
      const nextStatus: Exclude<GameStatus, "catalog"> =
        pct >= 100 ? "completed" : pct > 0 ? "playing" : "backlog";

      updateGameRecord(gameId, { progress: pct, status: nextStatus }, true);
      showToast(`Progress synced to ${pct}% from milestones.`);
    },
    [vaultData.milestones, updateGameRecord, showToast]
  );

  /* ---------------- Yearly Goal Action ---------------- */
  const setYearlyGoalTarget = useCallback(
    (target: number) => {
      const clamped = Math.min(365, Math.max(1, Math.round(target || 1)));
      setVaultData((prev) => ({
        ...prev,
        yearlyGoal: {
          year: new Date().getFullYear(),
          target: clamped,
        },
      }));
      showToast(`Yearly challenge target set to ${clamped} games.`);
    },
    [showToast]
  );

  const getSnapshot = useCallback((): GameVaultBackupSnapshot => {
    return {
      schemaVersion: GAMEVAULT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      app: "GameVault",
      data: vaultData,
    };
  }, [vaultData]);

  const importBackupData = useCallback(
    (incoming: GameVaultDataPayload, mode: "merge" | "replace") => {
      if (mode === "replace") {
        const backup = getSnapshot();
        saveReplaceSafetyBackup(backup);
        setSafetyBackup(backup);
        setVaultData(incoming);
        showToast("Data replaced. A safety backup was created first.");
      } else {
        setVaultData((prev) => mergeVaultData(prev, incoming));
        showToast("Backup merged. Existing records were preserved on conflict.");
      }
    },
    [getSnapshot, showToast]
  );

  const restoreSafetyBackup = useCallback(() => {
    if (!safetyBackup) return;
    setVaultData(safetyBackup.data);
    showToast("Restored data from your last safety backup.");
  }, [safetyBackup, showToast]);

  const value = useMemo<VaultContextValue>(
    () => ({
      page,
      selectedGameId,
      previousPage,
      collectionFilter,
      setCollectionFilter,
      navigate,
      openCollectionWithFilter,
      openGameDetails,
      openJournalForGame,
      draftJournalGameId,
      clearDraftJournalGameId,
      discoverTab,
      setDiscoverTab,
      comparePair,
      setComparePair,
      openCompareWithGame,
      wrappedOpen,
      setWrappedOpen,
      sidebarOpen,
      setSidebarOpen,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar,
      addGameOpen,
      setAddGameOpen,
      commandOpen,
      setCommandOpen,
      overviewSearch,
      setOverviewSearch,
      theme,
      setTheme,
      toggleTheme,
      vaultData,
      catalogReady,
      ensureCatalogLoaded,
      allGames,
      gamesById,
      searchIndex,
      collectionGames,
      favoriteIds: favoriteSet,
      notesByGame: vaultData.notes,
      journalEntries: vaultData.journalEntries,
      tierList: vaultData.tierList,
      shelves: vaultData.shelves,
      milestonesByGame: vaultData.milestones,
      yearlyGoal: vaultData.yearlyGoal,
      safetyBackup,
      toast,
      showToast,
      addToCollection,
      removeFromCollection,
      toggleCollection,
      toggleFavorite,
      updateGameRecord,
      logSessionProgress,
      addCustomGame,
      saveJournalEntry,
      deleteJournalEntry,
      assignGameToTier,
      resetTierList,
      createShelf,
      updateShelf,
      deleteShelf,
      toggleGameInShelf,
      addGameMilestone,
      toggleGameMilestone,
      deleteGameMilestone,
      applyDefaultMilestones,
      syncProgressFromMilestones,
      setYearlyGoalTarget,
      getSnapshot,
      importBackupData,
      restoreSafetyBackup,
    }),
    [
      page,
      selectedGameId,
      previousPage,
      collectionFilter,
      navigate,
      openCollectionWithFilter,
      openGameDetails,
      openJournalForGame,
      draftJournalGameId,
      clearDraftJournalGameId,
      discoverTab,
      comparePair,
      openCompareWithGame,
      wrappedOpen,
      sidebarOpen,
      sidebarCollapsed,
      toggleSidebar,
      addGameOpen,
      commandOpen,
      overviewSearch,
      theme,
      setTheme,
      toggleTheme,
      vaultData,
      catalogReady,
      ensureCatalogLoaded,
      allGames,
      gamesById,
      searchIndex,
      collectionGames,
      favoriteSet,
      safetyBackup,
      toast,
      showToast,
      addToCollection,
      removeFromCollection,
      toggleCollection,
      toggleFavorite,
      updateGameRecord,
      logSessionProgress,
      addCustomGame,
      saveJournalEntry,
      deleteJournalEntry,
      assignGameToTier,
      resetTierList,
      createShelf,
      updateShelf,
      deleteShelf,
      toggleGameInShelf,
      addGameMilestone,
      toggleGameMilestone,
      deleteGameMilestone,
      applyDefaultMilestones,
      syncProgressFromMilestones,
      setYearlyGoalTarget,
      getSnapshot,
      importBackupData,
      restoreSafetyBackup,
    ]
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return context;
}
