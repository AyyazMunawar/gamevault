// URL routing table: the single source of truth mapping app pages to
// browser paths. Kept dependency-free (History API) so the PWA bundle
// stays small; useNavigation syncs page state with these routes.
import type { ActivePage, GameStatus } from "../../types/gamevault";

export type CollectionFilter = "all" | Exclude<GameStatus, "catalog">;

const PAGE_PATHS: Record<Exclude<ActivePage, "details">, string> = {
  overview: "/",
  explore: "/explore",
  collection: "/collection",
  tierlist: "/tierlist",
  discover: "/discover",
  journal: "/journal",
  statistics: "/statistics",
  data: "/data",
};

const PATH_PAGES = new Map<string, Exclude<ActivePage, "details">>(
  Object.entries(PAGE_PATHS).map(([page, path]) => [
    path,
    page as Exclude<ActivePage, "details">,
  ])
);

const COLLECTION_FILTERS: CollectionFilter[] = [
  "all",
  "playing",
  "completed",
  "backlog",
  "on-hold",
  "dropped",
];

export interface RouteState {
  page: ActivePage;
  gameId: string | null;
  collectionFilter: CollectionFilter;
  /** True when the path did not match any known route. */
  unknown: boolean;
}

export function pathForPage(
  page: ActivePage,
  gameId?: string | null,
  collectionFilter?: CollectionFilter
): string {
  if (page === "details") {
    return gameId ? `/game/${encodeURIComponent(gameId)}` : "/explore";
  }
  const base = PAGE_PATHS[page];
  if (page === "collection" && collectionFilter && collectionFilter !== "all") {
    return `${base}?filter=${collectionFilter}`;
  }
  return base;
}

export function parseRoute(pathname: string, search: string): RouteState {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  const gameMatch = path.match(/^\/game\/(.+)$/);
  if (gameMatch) {
    let gameId = gameMatch[1];
    try {
      gameId = decodeURIComponent(gameId);
    } catch {
      // Keep the raw segment; details page will show not-found.
    }
    return { page: "details", gameId, collectionFilter: "all", unknown: false };
  }

  const page = PATH_PAGES.get(path);
  if (page) {
    let collectionFilter: CollectionFilter = "all";
    if (page === "collection") {
      const raw = new URLSearchParams(search).get("filter");
      if (raw && COLLECTION_FILTERS.includes(raw as CollectionFilter)) {
        collectionFilter = raw as CollectionFilter;
      }
    }
    return { page, gameId: null, collectionFilter, unknown: false };
  }

  return { page: "overview", gameId: null, collectionFilter: "all", unknown: true };
}

const PAGE_TITLES: Record<Exclude<ActivePage, "details">, string> = {
  overview: "GameVault — Your Gaming Universe",
  explore: "Explore Games · GameVault",
  collection: "My Collection · GameVault",
  tierlist: "Tier List & Shelves · GameVault",
  discover: "Play Next & Compare · GameVault",
  journal: "Gaming Journal · GameVault",
  statistics: "Statistics · GameVault",
  data: "Data & Settings · GameVault",
};

/** Browser tab title for a page; game details use the game's title. */
export function titleForPage(page: ActivePage, gameTitle?: string | null): string {
  if (page === "details") {
    return gameTitle ? `${gameTitle} · GameVault` : "Game Details · GameVault";
  }
  return PAGE_TITLES[page];
}

export function currentRoute(): RouteState {
  if (typeof window === "undefined") {
    return { page: "overview", gameId: null, collectionFilter: "all", unknown: false };
  }
  return parseRoute(window.location.pathname, window.location.search);
}
