import { ArrowRight, Plus } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import type { Game, GameStatus } from "../types/gamevault";
import { getCollectionAnalytics } from "../utils/analytics";
import {
  collectionOrderIndex,
  compareRecentlyAdded,
} from "../utils/catalogDisplay";
import { remainingEstimatedHours } from "../utils/estimates";
import { BulkActionBar } from "./collection/BulkActionBar";
import { CollectionCard } from "./collection/CollectionCard";
import type { SortKey } from "./collection/collectionFilters";
import { CollectionStats } from "./collection/CollectionStats";
import { CollectionSummary } from "./collection/CollectionSummary";
import { CollectionToolbar } from "./collection/CollectionToolbar";
import { ManageGameModal } from "./collection/ManageGameModal";

export function CollectionPage() {
  const {
    vaultData,
    allGames,
    collectionGames,
    favoriteIds,
    notesByGame,
    shelves,
    tagsByGame,
    ownedPlatform,
    collectionFilter: category,
    setCollectionFilter: setCategory,
    navigate,
    openGameDetails,
    toggleFavorite,
    updateGameRecord,
    removeFromCollection,
    bulkEditCollection,
    estimatedHours,
    wantToBuyIds,
    priceDrops,
  } = useVault();

  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [shelfFilter, setShelfFilter] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [tagFilter, setTagFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  const availableTags = useMemo(
    () =>
      [
        ...new Set(
          collectionGames.flatMap((g) => tagsByGame[g.id] ?? [])
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [collectionGames, tagsByGame]
  );

  const availablePlatforms = useMemo(
    () =>
      [
        ...new Set(
          collectionGames
            .map((g) => ownedPlatform[g.id])
            .filter((platform): platform is NonNullable<typeof platform> =>
              Boolean(platform)
            )
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [collectionGames, ownedPlatform]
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

  useEffect(() => {
    if (tagFilter !== "all" && !availableTags.includes(tagFilter)) {
      setTagFilter("all");
    }
  }, [tagFilter, availableTags]);

  useEffect(() => {
    if (platformFilter !== "all" && !availablePlatforms.includes(platformFilter as never)) {
      setPlatformFilter("all");
    }
  }, [platformFilter, availablePlatforms]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeShelfObj =
      shelfFilter !== "all" ? shelves.find((s) => s.id === shelfFilter) || null : null;
    const shelfSet = activeShelfObj ? new Set(activeShelfObj.gameIds) : null;

    // Favorites view shows every favorited game, including catalog
    // games hearted from Explore that were never added to the
    // collection; other views stay collection-only.
    const source = favoritesOnly
      ? allGames.filter((game) => favoriteIds.has(game.id))
      : collectionGames;
    const list = source.filter((game) => {
      const matchesCat = category === "all" || game.status === category;
      const matchesQ = !q || game.title.toLowerCase().includes(q);
      const matchesGenre = genre === "all" || game.genre === genre;
      const matchesShelf = !shelfSet || shelfSet.has(game.id);
      const matchesRating = Number(game.rating) >= minRating;
      const matchesTag =
        tagFilter === "all" || (tagsByGame[game.id] ?? []).includes(tagFilter);
      const matchesPlatform =
        platformFilter === "all" || ownedPlatform[game.id] === platformFilter;
      const matchesFavorite = !favoritesOnly || favoriteIds.has(game.id);
      return (
        matchesCat &&
        matchesQ &&
        matchesGenre &&
        matchesShelf &&
        matchesRating &&
        matchesTag &&
        matchesPlatform &&
        matchesFavorite
      );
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
          // "Recently added" = real insertion order in the
          // collection, not a catalog-fabricated dateAdded.
          return compareRecentlyAdded(
            a,
            b,
            collectionOrderIndex(vaultData.collectionIds)
          );
      }
    });
  }, [allGames, collectionGames, vaultData.collectionIds, category, query, genre, shelfFilter, shelves, minRating, tagFilter, platformFilter, tagsByGame, ownedPlatform, favoritesOnly, favoriteIds, sort]);

  const toggleSelectMode = () => {
    setSelectMode((prev) => !prev);
    setSelectedIds(new Set());
  };

  const toggleSelected = (gameId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  };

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
      <CollectionStats analytics={analytics} />

      {/* Browse Collection */}
      <section className="section-block" aria-labelledby="browse-collection-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Your library</p>
            <h2 id="browse-collection-title">Browse My Collection</h2>
          </div>
          <span className="section-meta">
            {filteredGames.length} {filteredGames.length === 1 ? "game" : "games"}
          </span>
        </div>

        <CollectionToolbar
          category={category}
          onCategoryChange={setCategory}
          query={query}
          onQueryChange={setQuery}
          genre={genre}
          onGenreChange={setGenre}
          availableGenres={availableGenres}
          shelves={shelves}
          shelfFilter={shelfFilter}
          onShelfFilterChange={setShelfFilter}
          minRating={minRating}
          onMinRatingChange={setMinRating}
          availableTags={availableTags}
          tagFilter={tagFilter}
          onTagFilterChange={setTagFilter}
          availablePlatforms={availablePlatforms}
          platformFilter={platformFilter}
          onPlatformFilterChange={setPlatformFilter}
          sort={sort}
          onSortChange={setSort}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          favoritesOnly={favoritesOnly}
          onFavoritesOnlyChange={setFavoritesOnly}
          selectMode={selectMode}
          onToggleSelectMode={toggleSelectMode}
        />

        {selectMode && (
          <BulkActionBar
            selectedCount={selectedIds.size}
            visibleCount={filteredGames.length}
            onSelectAllVisible={() =>
              setSelectedIds(new Set(filteredGames.map((game) => game.id)))
            }
            onClearSelection={() => setSelectedIds(new Set())}
            onExitSelectMode={toggleSelectMode}
            onApply={(action) => {
              bulkEditCollection([...selectedIds], action);
              if (action.type === "remove") setSelectedIds(new Set());
            }}
          />
        )}

        {filteredGames.length > 0 ? (
          <div className={`collection-grid ${viewMode === "list" ? "collection-list" : ""}`}>
            {filteredGames.map((game) => (
              <CollectionCard
                key={game.id}
                game={game}
                isFavorite={favoriteIds.has(game.id)}
                viewMode={viewMode}
                onOpen={openGameDetails}
                onKeyDown={handleCardKeyDown}
                onToggleFavorite={toggleFavorite}
                onManage={openManage}
                estimatedRemainingHours={
                  game.status === "backlog" || game.status === "on-hold" || game.status === "playing"
                    ? remainingEstimatedHours(game, estimatedHours)
                    : null
                }
                isWishlist={wantToBuyIds.has(game.id)}
                hasPriceDrop={priceDrops.some((d) => d.gameId === game.id)}
                selectMode={selectMode}
                isSelected={selectedIds.has(game.id)}
                onToggleSelect={toggleSelected}
              />
            ))}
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
                  setTagFilter("all");
                  setPlatformFilter("all");
                  setFavoritesOnly(false);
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
      <CollectionSummary
        analytics={analytics}
        onNavigateStatistics={() => navigate("statistics")}
        onGenreClick={(itemGenre) => {
          setCategory("all");
          setGenre(itemGenre);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenGame={openGameDetails}
      />

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>Saved on this device</span>
      </footer>

      {/* Animated Manage Game Modal */}
      <ManageGameModal
        game={managedGame}
        status={editStatus}
        onStatusChange={(nextStatus) => {
          setEditStatus(nextStatus);
          if (nextStatus === "completed") setEditProgress(100);
        }}
        progress={editProgress}
        onProgressChange={(val) => {
          setEditProgress(val);
          if (val === 100 && editStatus !== "completed") {
            setEditStatus("completed");
          }
        }}
        hours={editHours}
        onHoursChange={setEditHours}
        notes={editNotes}
        onNotesChange={setEditNotes}
        onClose={() => setManagedGame(null)}
        onSubmit={handleSaveManage}
        onRemove={(gameId) => {
          removeFromCollection(gameId);
          setManagedGame(null);
        }}
      />
    </section>
  );
}
