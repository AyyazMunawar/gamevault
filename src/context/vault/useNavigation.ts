// Navigation and shell UI state: current/previous page, selected game,
// collection filter, discover tab + compare pair, sidebar, modals
// (add-game, command palette, wrapped), overview search, and the global
// Escape / Cmd+K keyboard shortcuts. None of this is persisted.
//
// URL routing: the browser URL is the source of truth for page +
// selected game (see routes.ts). Internal navigation pushState()s the
// matching path; popstate (back/forward) and the initial load parse
// the URL back into state, so refresh and shared links land correctly.
import { useCallback, useEffect, useRef, useState } from "react";
import { CURATED_GAMES_LIST } from "../../data/games";
import type { ActivePage, GameStatus } from "../../types/gamevault";
import { currentRoute, pathForPage, type CollectionFilter } from "./routes";

function scrollTop() {
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

/** Push a path unless we are already on it (avoids duplicate entries). */
function pushPath(path: string) {
  const current = window.location.pathname + window.location.search;
  if (current !== path) {
    window.history.pushState(null, "", path);
  }
}

const DEFAULT_COMPARE_PAIR: [string, string] = [
  CURATED_GAMES_LIST[0]?.id || "elden-ring",
  CURATED_GAMES_LIST[1]?.id || "baldurs-gate-3",
];

export function useNavigation() {
  const [initialRoute] = useState(currentRoute);
  const [page, setPage] = useState<ActivePage>(initialRoute.page);
  const [previousPage, setPreviousPage] = useState<ActivePage>(
    initialRoute.page === "details" ? "explore" : initialRoute.page
  );
  const [collectionFilter, setCollectionFilterState] =
    useState<CollectionFilter>(initialRoute.collectionFilter);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(
    initialRoute.gameId
  );
  const [profileUid, setProfileUid] = useState<string | null>(
    initialRoute.profileUid
  );
  const pageRef = useRef(page);
  pageRef.current = page;
  const selectedGameIdRef = useRef(selectedGameId);
  selectedGameIdRef.current = selectedGameId;
  const [draftJournalGameId, setDraftJournalGameId] = useState<string | null>(null);
  const [discoverTab, setDiscoverTab] = useState<"picker" | "compare" | "releases">("picker");
  const [exploreWishlistOnly, setExploreWishlistOnly] = useState(false);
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

  // Unknown paths fall back to overview; normalize the URL once.
  useEffect(() => {
    if (initialRoute.unknown) {
      window.history.replaceState(null, "", "/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back / forward buttons: URL drives page state.
  useEffect(() => {
    const onPopState = () => {
      const route = currentRoute();
      if (route.unknown) {
        window.history.replaceState(null, "", "/");
      }
      if (route.page !== "details") {
        setPreviousPage(route.page);
        setCollectionFilterState(route.collectionFilter);
      }
      setSelectedGameId(route.gameId);
      setProfileUid(route.profileUid);
      setPage(route.page);
      setSidebarOpen(false);
      scrollTop();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const setCollectionFilter = useCallback((filter: CollectionFilter) => {
    setCollectionFilterState(filter);
    if (window.location.pathname === "/collection") {
      window.history.replaceState(
        null,
        "",
        pathForPage("collection", null, filter)
      );
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  }, []);

  const navigate = useCallback(
    (nextPage: ActivePage, gameId?: string) => {
      if (nextPage !== "details") {
        setPreviousPage(nextPage);
      }
      if (gameId !== undefined) {
        if (nextPage === "profile") setProfileUid(gameId);
        else setSelectedGameId(gameId);
      }
      setPage(nextPage);
      setSidebarOpen(false);
      pushPath(
        pathForPage(
          nextPage,
          gameId !== undefined ? gameId : selectedGameIdRef.current
        )
      );
      scrollTop();
    },
    []
  );

  const openCollectionWithFilter = useCallback(
    (filter: "all" | Exclude<GameStatus, "catalog">) => {
      setCollectionFilterState(filter);
      setPreviousPage("collection");
      setPage("collection");
      setSidebarOpen(false);
      pushPath(pathForPage("collection", null, filter));
      scrollTop();
    },
    []
  );

  const openGameDetails = useCallback(
    (gameId: string) => {
      if (pageRef.current !== "details") {
        setPreviousPage(pageRef.current);
      }
      setSelectedGameId(gameId);
      setPage("details");
      setSidebarOpen(false);
      pushPath(pathForPage("details", gameId));
      scrollTop();
    },
    []
  );

  const openJournalForGame = useCallback((gameId: string) => {
    setDraftJournalGameId(gameId);
    setPreviousPage("journal");
    setPage("journal");
    setSidebarOpen(false);
    pushPath(pathForPage("journal"));
    scrollTop();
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
    pushPath(pathForPage("discover"));
    scrollTop();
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
    profileUid,
    draftJournalGameId,
    clearDraftJournalGameId,
    discoverTab,
    setDiscoverTab,
    exploreWishlistOnly,
    setExploreWishlistOnly,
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
