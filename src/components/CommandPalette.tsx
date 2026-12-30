import {
  BarChart3,
  BookOpen,
  Compass,
  Database,
  Layers,
  LayoutGrid,
  Library,
  Moon,
  Plus,
  Search,
  Shuffle,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useVault } from "../context/VaultContext";
import { GameCover } from "./GameCover";
import { matchesSearch } from "../utils/search";
import { comparePopularity, displayDeveloper } from "../utils/catalogDisplay";
import { formatRatingLabel } from "../utils/analytics";
import { ModalShell } from "./MotionPrimitives";

interface PaletteItem {
  id: string;
  group: "games" | "navigation" | "actions";
  label: string;
  sublabel: string;
  meta?: string;
  cover?: string;
  fallbackCover?: string;
  genre?: string;
  icon?: typeof Search;
  onSelect: () => void;
}

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    allGames,
    searchIndex,
    openGameDetails,
    navigate,
    setAddGameOpen,
    setWrappedOpen,
    theme,
    toggleTheme,
  } = useVault();

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery("");
      setSelectedIndex(0);
    }
  }, [commandOpen]);

  const { items, gameGroup, navGroup, actionGroup, indexById } = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();

    // No query: "Popular in catalog" really is the most-reviewed
    // games first, not whatever order the catalog chunk arrived in.
    const pool = q ? allGames : [...allGames].sort(comparePopularity);
    const matchedGames = [];
    const limit = q ? 12 : 6;
    for (const game of pool) {
      if (!q || matchesSearch(searchIndex.get(game.id) || "", q)) {
        matchedGames.push(game);
        if (matchedGames.length >= limit) break;
      }
    }

    const games: PaletteItem[] = matchedGames.map((game) => ({
      id: `game-${game.id}`,
      group: "games",
      label: game.title,
      sublabel: [game.genre, game.releaseYear, displayDeveloper(game.developer)]
        .filter(Boolean)
        .join(" · "),
      meta: formatRatingLabel(game.rating),
      cover: game.cover,
      fallbackCover: game.headerImage,
      genre: game.genre,
      onSelect: () => {
        setCommandOpen(false);
        openGameDetails(game.id);
      },
    }));

    const navCandidates: PaletteItem[] = [
      {
        id: "nav-overview",
        group: "navigation",
        label: "Overview Dashboard",
        sublabel: "Your active sessions and backlog pace",
        icon: LayoutGrid,
        onSelect: () => {
          setCommandOpen(false);
          navigate("overview");
        },
      },
      {
        id: "nav-explore",
        group: "navigation",
        label: "Explore Catalog",
        sublabel: "Search, filter by genre, and discover titles",
        icon: Compass,
        onSelect: () => {
          setCommandOpen(false);
          navigate("explore");
        },
      },
      {
        id: "nav-collection",
        group: "navigation",
        label: "My Collection",
        sublabel: "Manage status, hours, and personal notes",
        icon: Library,
        onSelect: () => {
          setCommandOpen(false);
          navigate("collection");
        },
      },
      {
        id: "nav-tierlist",
        group: "navigation",
        label: "Tier List & Shelves",
        sublabel: "Drag-and-drop S–D rankings, PNG export, and custom shelves",
        icon: Layers,
        onSelect: () => {
          setCommandOpen(false);
          navigate("tierlist");
        },
      },
      {
        id: "nav-discover",
        group: "navigation",
        label: "Play Next Picker & Compare",
        sublabel: "Smart backlog recommender and head-to-head game comparison",
        icon: Shuffle,
        onSelect: () => {
          setCommandOpen(false);
          navigate("discover");
        },
      },
      {
        id: "nav-journal",
        group: "navigation",
        label: "Gaming Journal",
        sublabel: "Session logs, reviews, and timeline",
        icon: BookOpen,
        onSelect: () => {
          setCommandOpen(false);
          navigate("journal");
        },
      },
      {
        id: "nav-stats",
        group: "navigation",
        label: "Collection Statistics",
        sublabel: "Playtime by genre and completion metrics",
        icon: BarChart3,
        onSelect: () => {
          setCommandOpen(false);
          navigate("statistics");
        },
      },
      {
        id: "nav-data",
        group: "navigation",
        label: "Data & Settings",
        sublabel: "Export JSON backups and appearance",
        icon: Database,
        onSelect: () => {
          setCommandOpen(false);
          navigate("data");
        },
      },
    ];

    const actionCandidates: PaletteItem[] = [
      {
        id: "act-wrapped",
        group: "actions",
        label: "Open Vault Wrapped",
        sublabel: "View your gamer archetype and download shareable PNG card",
        icon: Trophy,
        onSelect: () => {
          setCommandOpen(false);
          setWrappedOpen(true);
        },
      },
      {
        id: "act-add",
        group: "actions",
        label: "Add a custom game",
        sublabel: "Record a game manually into your library",
        icon: Plus,
        onSelect: () => {
          setCommandOpen(false);
          setAddGameOpen(true);
        },
      },
      {
        id: "act-theme",
        group: "actions",
        label:
          theme === "playstation"
            ? "Switch to Charcoal Studio theme"
            : theme === "dark"
              ? "Switch to Warm Paper theme"
              : "Switch to PlayStation OLED theme",
        sublabel: "Cycle GameVault appearance theme",
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          setCommandOpen(false);
        },
      },
    ];

    const nav = q
      ? navCandidates.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.sublabel.toLowerCase().includes(q)
        )
      : navCandidates;

    const actions = q
      ? actionCandidates.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.sublabel.toLowerCase().includes(q)
        )
      : actionCandidates;

    const all = [...games, ...nav, ...actions];
    const map = new Map<string, number>();
    all.forEach((item, idx) => map.set(item.id, idx));

    return {
      items: all,
      gameGroup: games,
      navGroup: nav,
      actionGroup: actions,
      indexById: map,
    };
  }, [
    deferredQuery,
    allGames,
    searchIndex,
    theme,
    setCommandOpen,
    openGameDetails,
    navigate,
    setAddGameOpen,
    setWrappedOpen,
    toggleTheme,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (event.key === "Enter" && items[selectedIndex]) {
        event.preventDefault();
        items[selectedIndex].onSelect();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, items, selectedIndex]);

  useEffect(() => {
    if (!commandOpen) return;
    const activeEl = resultsRef.current?.querySelector<HTMLElement>(
      `[data-palette-index="${selectedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, commandOpen]);

  const renderGroup = (title: string, groupItems: PaletteItem[]) => {
    if (groupItems.length === 0) return null;
    return (
      <div>
        <div className="command-group-label">{title}</div>
        {groupItems.map((item) => {
          const flatIdx = indexById.get(item.id) ?? -1;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-palette-index={flatIdx}
              className={`command-item ${flatIdx === selectedIndex ? "is-selected" : ""}`}
              onMouseEnter={() => setSelectedIndex(flatIdx)}
              onClick={item.onSelect}
            >
              {item.cover ? (
                <span className="command-thumb">
                  <GameCover
                    src={item.cover}
                    fallbackSrc={item.fallbackCover}
                    alt={item.label}
                    title={item.label}
                    genre={item.genre}
                  />
                </span>
              ) : Icon ? (
                <span className="command-icon-box" aria-hidden="true">
                  <Icon size={16} />
                </span>
              ) : null}

              <span className="command-item-copy">
                <strong>{item.label}</strong>
                <span>{item.sublabel}</span>
              </span>

              {item.meta && <span className="command-item-meta">{item.meta}</span>}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <ModalShell
      open={commandOpen}
      onClose={() => setCommandOpen(false)}
      ariaLabel="Quick search across GameVault"
      cardClassName="command-card"
    >
      <div className="command-input-row">
        <Search size={18} className="command-search-icon" aria-hidden="true" />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search games, pages, or actions..."
          aria-label="Search games, pages, or actions"
        />
        <button
          type="button"
          className="icon-button"
          onClick={() => setCommandOpen(false)}
          aria-label="Close quick search"
        >
          <X size={16} />
        </button>
      </div>

      <div className="command-results" ref={resultsRef}>
        {items.length > 0 ? (
          <>
            {renderGroup(
              query.trim() ? "Matching games" : "Popular in catalog",
              gameGroup
            )}
            {renderGroup("Pages", navGroup)}
            {renderGroup("Quick actions", actionGroup)}
          </>
        ) : (
          <div className="command-empty">
            <p className="empty-small">No games or commands match &ldquo;{query}&rdquo;.</p>
          </div>
        )}
      </div>

      <div className="command-footer">
        <span className="command-keyboard-hints">↑↓ Navigate · Enter Open · Esc Close</span>
        <span className="mono-num">GameVault</span>
      </div>
    </ModalShell>
  );
}
