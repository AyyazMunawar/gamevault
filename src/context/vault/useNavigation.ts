// Navigation and shell UI state: current/previous page, selected game,
// collection filter, discover tab + compare pair, sidebar, modals
// (add-game, command palette, wrapped), overview search, and the global
// Escape / Cmd+K keyboard shortcuts. None of this is persisted.
import { useCallback, useEffect, useState } from "react";
import { CURATED_GAMES_LIST } from "../../data/games";
import type { ActivePage, GameStatus } from "../../types/gamevault";

const DEFAULT_COMPARE_PAIR: [string, string] = [
  CURATED_GAMES_LIST[0]?.id || "elden-ring",
  CURATED_GAMES_LIST[1]?.id || "baldurs-gate-3",
];

export function useNavigation() {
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

  return {
    page,
    previousPage,
    collectionFilter,
    setCollectionFilter,
    selectedGameId,
    draftJournalGameId,
    clearDraftJournalGameId,
    discoverTab,
    setDiscoverTab,
    comparePair,
    setComparePair,
    wrappedOpen,
    setWrappedOpen,
    sidebarOpen,
    setSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    addGameOpen,
    setAddGameOpen,
    commandOpen,
    setCommandOpen,
    overviewSearch,
    setOverviewSearch,
    toggleSidebar,
    navigate,
    openCollectionWithFilter,
    openGameDetails,
    openJournalForGame,
    openCompareWithGame,
  };
}
