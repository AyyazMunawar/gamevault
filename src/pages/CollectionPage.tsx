import {
  ArrowRight,
  Heart,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useEffect, useMemo, useState } from "react";
import { GameCover } from "../components/GameCover";
import {
  AnimatedCounter,
  ModalShell,
  PREMIUM_EASE,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import type { Game, GameStatus } from "../types/gamevault";
import { formatShortStatus, getCollectionAnalytics } from "../utils/analytics";

type CategoryFilter = "all" | Exclude<GameStatus, "catalog">;
type SortKey = "recent" | "az" | "za" | "rating" | "release";

const STATUS_TABS: { key: CategoryFilter; label: string }[] = [
  { key: "all", label: "All Games" },
  { key: "playing", label: "Currently Playing" },
  { key: "completed", label: "Completed" },
  { key: "backlog", label: "Want to Play" },
  { key: "on-hold", label: "On Hold" },
  { key: "dropped", label: "Dropped" },
];

export function CollectionPage() {
  const {
    collectionGames,
    favoriteIds,
    notesByGame,
    shelves,
    collectionFilter: category,
    setCollectionFilter: setCategory,
    navigate,
    openGameDetails,
    toggleFavorite,
    updateGameRecord,
    removeFromCollection,
  } = useVault();

  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [shelfFilter, setShelfFilter] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<SortKey>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Manage Game Modal State
  const [managedGame, setManagedGame] = useState<Game | null>(null);
  const [editStatus, setEditStatus] = useState<Exclude<GameStatus, "catalog">>("backlog");
  const [editProgress, setEditProgress] = useState(0);
  const [editHours, setEditHours] = useState("0");
  const [editNotes, setEditNotes] = useState("");

  const analytics = useMemo(
    () => getCollectionAnalytics(collectionGames),
    [collectionGames]
  );

  const availableGenres = useMemo(
    () => [...new Set(collectionGames.map((g) => g.genre))].sort(),
    [collectionGames]
  );

  // Reset stale genre selection if its last game was removed
  useEffect(() => {
    if (genre !== "all" && !availableGenres.includes(genre)) {
      setGenre("all");
    }
  }, [genre, availableGenres]);

  useEffect(() => {
    if (shelfFilter !== "all" && !shelves.some((s) => s.id === shelfFilter)) {
      setShelfFilter("all");
    }
  }, [shelfFilter, shelves]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeShelfObj =
      shelfFilter !== "all" ? shelves.find((s) => s.id === shelfFilter) || null : null;
    const shelfSet = activeShelfObj ? new Set(activeShelfObj.gameIds) : null;

    const list = collectionGames.filter((game) => {
      const matchesCat = category === "all" || game.status === category;
      const matchesQ = !q || game.title.toLowerCase().includes(q);
      const matchesGenre = genre === "all" || game.genre === genre;
      const matchesShelf = !shelfSet || shelfSet.has(game.id);
      const matchesRating = Number(game.rating) >= minRating;
      return matchesCat && matchesQ && matchesGenre && matchesShelf && matchesRating;
    });

    return [...list].sort((a, b) => {
      switch (sort) {
        case "az":
          return a.title.localeCompare(b.title);
        case "za":
          return b.title.localeCompare(a.title);
        case "rating":
          return b.rating - a.rating;
        case "release":
          return b.releaseYear - a.releaseYear;
        default:
          return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      }
    });
  }, [collectionGames, category, query, genre, shelfFilter, shelves, minRating, sort]);

  const openManage = (game: Game) => {
    setManagedGame(game);
    setEditStatus(game.status === "catalog" ? "backlog" : game.status);
    setEditProgress(game.progress || 0);
    setEditHours(String(game.hoursPlayed || 0));
    setEditNotes(notesByGame[game.id] || "");
  };

  const handleSaveManage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!managedGame) return;
    updateGameRecord(managedGame.id, {
      status: editStatus,
      progress: editProgress,
      hoursPlayed: Math.max(0, Number(editHours) || 0),
      notes: editNotes,
    });
    setManagedGame(null);
  };

  const handleCardKeyDown = (event: React.KeyboardEvent, gameId: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openGameDetails(gameId);
    }
  };

  const statCards: {
    key: CategoryFilter;
    label: string;
    value: number;
    note: string;
    tone: string;
  }[] = [
    { key: "all", label: "Total Games", value: analytics.total, note: "In your library", tone: "" },
    {
      key: "playing",
      label: "Currently Playing",
      value: analytics.playing,
      note: "Active sessions",
      tone: "playing",
    },
    {
      key: "completed",
      label: "Completed",
      value: analytics.completed,
      note: "Finished games",
      tone: "completed",
    },
    {
      key: "backlog",
      label: "Want to Play",
      value: analytics.backlog,
      note: "Waiting for you",
      tone: "backlog",
    },
    {
      key: "on-hold",
      label: "On Hold",
      value: analytics.onHold,
      note: "Paused for later",
      tone: "hold",
    },
    {
      key: "dropped",
      label: "Dropped",
      value: analytics.dropped,
      note: "Not continuing",
      tone: "dropped",
    },
  ];

  return (
    <section className="page-content" aria-labelledby="collection-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>Your personal library</span>
            <span aria-hidden="true">·</span>
            <span>Curated by you</span>
          </p>
          <h1 id="collection-title" className="page-title">
            My <em>Collection.</em>
          </h1>
          <p className="page-intro">
            Every game has a place in your story. Track what you are playing, finishing, and saving
            for later.
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          onClick={() => navigate("explore")}
        >
          <Plus size={16} className="accent-icon" /> Explore games
        </button>
      </div>

      {/* 6 Status KPI Cards */}
      <StaggerGroup className="collection-stats-grid">
        {statCards.map((card) => (
          <StaggerItem key={card.key}>
            <button
              type="button"
              className={`collection-stat full-width-btn ${card.tone} ${category === card.key ? "is-active" : ""}`}
              onClick={() => setCategory(card.key)}
            >
              <span>{card.label}</span>
              <strong>
                <AnimatedCounter value={card.value} />
              </strong>
              <small>{card.note}</small>
            </button>
          </StaggerItem>
        ))}
      </StaggerGroup>

      {/* Browse Collection */}
      <section className="section-block" aria-labelledby="browse-collection-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Your library</p>
            <h2 id="browse-collection-title">Browse collection</h2>
          </div>
          <span className="section-meta">
            {filteredGames.length} {filteredGames.length === 1 ? "game" : "games"}
          </span>
        </div>

        <div className="filter-tab-bar" role="tablist" aria-label="Filter by status">
          {STATUS_TABS.map((tab) => {
            const isActive = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`filter-tab ${isActive ? "active" : ""}`}
                onClick={() => setCategory(tab.key)}
              >
                {isActive && (
                  <motion.span
                    layoutId="collectionStatusPill"
                    className="filter-tab-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="collection-toolbar">
          <div className="collection-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your collection..."
              aria-label="Search your collection"
            />
            {query && (
              <button
                type="button"
                className="clear-input-btn"
                onClick={() => setQuery("")}
                aria-label="Clear collection search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="collection-filters">
            <select
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
              aria-label="Filter by genre"
            >
              <option value="all">All genres</option>
              {availableGenres.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {shelves.length > 0 && (
              <select
                value={shelfFilter}
                onChange={(event) => setShelfFilter(event.target.value)}
                aria-label="Filter by custom shelf"
              >
                <option value="all">All shelves</option>
                {shelves.map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={minRating}
              onChange={(event) => setMinRating(Number(event.target.value))}
              aria-label="Filter by rating"
            >
              <option value={0}>Any rating</option>
              <option value={4}>4.0+ rating</option>
              <option value={4.5}>4.5+ rating</option>
              <option value={4.8}>4.8+ rating</option>
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Sort collection"
            >
              <option value="recent">Recently added</option>
              <option value="az">Alphabetical A–Z</option>
              <option value="za">Alphabetical Z–A</option>
              <option value="rating">Highest rated</option>
              <option value="release">Newest release</option>
            </select>

            <div className="view-toggle" role="group" aria-label="Display mode">
              <button
                type="button"
                className={`view-button ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                className={`view-button ${viewMode === "list" ? "active" : ""}`}
                onClick={() => setViewMode("list")}
                aria-label="List view"
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {filteredGames.length > 0 ? (
          <div className={`collection-grid ${viewMode === "list" ? "collection-list" : ""}`}>
            {filteredGames.map((game) => {
              const isFavorite = favoriteIds.has(game.id);
              return (
                <motion.article
                  key={game.id}
                  layout
                  className="collection-card"
                  tabIndex={0}
                  whileHover={{ y: viewMode === "grid" ? -3 : -1 }}
                  transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                  onClick={() => openGameDetails(game.id)}
                  onKeyDown={(event) => handleCardKeyDown(event, game.id)}
                >
                  <div className="collection-cover">
                    <GameCover
                      src={game.cover}
                      fallbackSrc={game.headerImage}
                      alt={`${game.title} artwork`}
                      title={game.title}
                      genre={game.genre}
                    />
                    <span className="collection-status-label">
                      {formatShortStatus(game.status)}
                    </span>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      className={`favorite-button ${isFavorite ? "is-favorite" : ""}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleFavorite(game.id);
                      }}
                      aria-label={
                        isFavorite
                          ? `Remove ${game.title} from favorites`
                          : `Add ${game.title} to favorites`
                      }
                    >
                      <Heart size={14} fill={isFavorite ? "currentColor" : "none"} />
                    </motion.button>
                  </div>

                  <div className="collection-info">
                    <div className="collection-info-text">
                      <h3>{game.title}</h3>
                      <div className="collection-meta">
                        <span>{game.releaseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.genre}</span>
                        <span aria-hidden="true">·</span>
                        <strong>★ {game.rating.toFixed(1)}</strong>
                      </div>
                      {viewMode === "grid" && (
                        <div className="collection-progress">
                          <span style={{ width: `${game.progress || 0}%` }} />
                        </div>
                      )}
                    </div>

                    {viewMode === "grid" && (
                      <button
                        type="button"
                        className="subtle-icon-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          openManage(game);
                        }}
                        aria-label={`Manage ${game.title}`}
                        title="Edit progress & notes"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </div>

                  {viewMode === "list" && (
                    <>
                      <div className="list-detail">
                        <span>Status</span>
                        <strong>{formatShortStatus(game.status)}</strong>
                      </div>
                      <div className="list-detail list-detail-secondary">
                        <span>Progress</span>
                        <strong>
                          {game.progress || 0}% · {game.hoursPlayed || 0}h
                        </strong>
                        <div className="collection-progress">
                          <span style={{ width: `${game.progress || 0}%` }} />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="subtle-icon-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          openManage(game);
                        }}
                        aria-label={`Manage ${game.title}`}
                        title="Edit progress & notes"
                      >
                        <Pencil size={14} />
                      </button>
                    </>
                  )}
                </motion.article>
              );
            })}
          </div>
        ) : (
          <div className="empty-panel">
            <h3>
              {collectionGames.length === 0
                ? "Your collection is waiting."
                : "No games match these filters."}
            </h3>
            <p>
              {collectionGames.length === 0
                ? "Explore the catalog and add a game to begin building your library."
                : "Try adjusting your status tab, genre, rating, or search query."}
            </p>
            <button
              type="button"
              className="outline-button"
              onClick={() => {
                if (collectionGames.length === 0) {
                  navigate("explore");
                } else {
                  setCategory("all");
                  setQuery("");
                  setGenre("all");
                  setShelfFilter("all");
                  setMinRating(0);
                }
              }}
            >
              {collectionGames.length === 0 ? (
                <>
                  Explore games <ArrowRight size={15} />
                </>
              ) : (
                "Reset filters"
              )}
            </button>
          </div>
        )}
      </section>

      {/* Collection Statistics Summary */}
      <section className="collection-summary-section" aria-labelledby="collection-stats-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">A little perspective</p>
            <h2 id="collection-stats-title">Collection snapshot</h2>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => navigate("statistics")}
          >
            Full statistics <ArrowRight size={15} />
          </button>
        </div>

        <div className="statistics-layout">
          <div className="stat-breakdown">
            <div className="breakdown-item">
              <span>Total hours</span>
              <strong>
                <AnimatedCounter value={analytics.totalHours} suffix="h" />
              </strong>
              <small>Across your library</small>
            </div>
            <div className="breakdown-item">
              <span>Completion</span>
              <strong>
                <AnimatedCounter value={analytics.averageProgress} suffix="%" />
              </strong>
              <small>Average progress</small>
            </div>
            <div className="breakdown-item">
              <span>Remaining</span>
              <strong>
                <AnimatedCounter value={analytics.remaining} />
              </strong>
              <small>Games to revisit</small>
            </div>
          </div>

          <div className="favorite-genres">
            <p className="mini-label">Favorite genres</p>
            {analytics.favoriteGenres.length > 0 ? (
              analytics.favoriteGenres.slice(0, 3).map(([itemGenre, count]) => (
                <button
                  key={itemGenre}
                  type="button"
                  className="genre-stat genre-stat-btn"
                  onClick={() => {
                    setCategory("all");
                    setGenre(itemGenre);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <span>{itemGenre}</span>
                  <b>{count}</b>
                </button>
              ))
            ) : (
              <p className="empty-small">No genre data yet.</p>
            )}
          </div>

          <div className="most-played">
            <p className="mini-label">Most played</p>
            {analytics.mostPlayed.length > 0 ? (
              analytics.mostPlayed.slice(0, 3).map((game) => (
                <button
                  key={game.id}
                  type="button"
                  className="played-stat"
                  onClick={() => openGameDetails(game.id)}
                >
                  <span className="played-stat-thumb">
                    <GameCover
                      src={game.cover}
                      fallbackSrc={game.headerImage}
                      alt={`${game.title} artwork`}
                      title={game.title}
                      genre={game.genre}
                    />
                  </span>
                  <span>{game.title}</span>
                  <strong>{game.hoursPlayed}h</strong>
                </button>
              ))
            ) : (
              <p className="empty-small">No play history yet.</p>
            )}
          </div>
        </div>
      </section>

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>Synced locally</span>
      </footer>

      {/* Animated Manage Game Modal */}
      <ModalShell
        open={Boolean(managedGame)}
        onClose={() => setManagedGame(null)}
        labelledBy="manageGameTitle"
      >
        {managedGame && (
          <>
            <div className="modal-heading">
              <div>
                <p className="section-kicker">Collection update</p>
                <h2 id="manageGameTitle">{managedGame.title}</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setManagedGame(null)}
                aria-label="Close game management"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveManage}>
              <label className="form-field">
                Status
                <select
                  value={editStatus}
                  onChange={(event) => {
                    const nextStatus = event.target.value as Exclude<GameStatus, "catalog">;
                    setEditStatus(nextStatus);
                    if (nextStatus === "completed") setEditProgress(100);
                  }}
                >
                  <option value="playing">Currently playing</option>
                  <option value="completed">Completed</option>
                  <option value="backlog">Want to play</option>
                  <option value="on-hold">On hold</option>
                  <option value="dropped">Dropped</option>
                </select>
              </label>

              <label className="form-field">
                <div className="form-field-header">
                  <span>Completion</span>
                  <output className="mono-num">{editProgress}%</output>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={editProgress}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    setEditProgress(val);
                    if (val === 100 && editStatus !== "completed") {
                      setEditStatus("completed");
                    }
                  }}
                />
              </label>

              <label className="form-field">
                Hours played
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={editHours}
                  onChange={(event) => setEditHours(event.target.value)}
                />
              </label>

              <label className="form-field">
                Personal notes
                <textarea
                  rows={5}
                  value={editNotes}
                  onChange={(event) => setEditNotes(event.target.value)}
                  placeholder="Leave a note for your future self..."
                />
              </label>

              <div className="modal-actions modal-actions-split">
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => {
                    removeFromCollection(managedGame.id);
                    setManagedGame(null);
                  }}
                >
                  Remove game
                </button>
                <div className="modal-actions-group">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setManagedGame(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="primary-button">
                    Save changes <ArrowRight size={15} className="accent-icon" />
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </ModalShell>
    </section>
  );
}
