import { ArrowRight, Search, X } from "lucide-react";
import { motion } from "motion/react";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import { FEATURED_GAME_IDS, GENRE_OPTIONS } from "../data/games";
import type { Game } from "../types/gamevault";
import { ExploreGrid } from "./explore/ExploreGrid";
import { ExploreSpotlight } from "./explore/ExploreSpotlight";
import { PAGE_STEP, type SortKey } from "./explore/exploreFilters";
import { QuickViewModal } from "./explore/QuickViewModal";

export function ExplorePage() {
  const {
    allGames,
    catalogReady,
    gamesById,
    searchIndex,
    favoriteIds,
    navigate,
    openGameDetails,
    toggleCollection,
    toggleFavorite,
  } = useVault();

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [genre, setGenre] = useState("All Games");
  const [sort, setSort] = useState<SortKey>("popular");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
  const [quickViewGameId, setQuickViewGameId] = useState<string | null>(null);

  const featuredGames = useMemo(
    () =>
      FEATURED_GAME_IDS.map((id) => gamesById.get(id)).filter((g): g is Game => Boolean(g)),
    [gamesById]
  );

  // Subtle auto-rotate spotlight every 7s; pause when hovered or Quick View is open
  useEffect(() => {
    if (featuredGames.length <= 1 || spotlightPaused || quickViewGameId) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % featuredGames.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [featuredGames.length, spotlightPaused, quickViewGameId]);

  const genreCounts = useMemo(() => {
    const counts: Record<string, number> = { "All Games": allGames.length };
    for (const game of allGames) {
      counts[game.genre] = (counts[game.genre] || 0) + 1;
    }
    return counts;
  }, [allGames]);

  const filteredGames = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const list = allGames.filter((game) => {
      if (genre !== "All Games" && game.genre !== genre) return false;
      if (!q) return true;
      return (searchIndex.get(game.id) || "").includes(q);
    });

    if (sort === "popular") return list;

    return [...list].sort((a, b) => {
      switch (sort) {
        case "rating-desc":
          return b.rating - a.rating || (b.reviewCount || 0) - (a.reviewCount || 0);
        case "rating-asc":
          return a.rating - b.rating;
        case "newest":
          return b.releaseYear - a.releaseYear || (b.reviewCount || 0) - (a.reviewCount || 0);
        case "oldest":
          return a.releaseYear - b.releaseYear;
        case "az":
          return a.title.localeCompare(b.title);
        case "za":
          return b.title.localeCompare(a.title);
        default:
          return 0;
      }
    });
  }, [allGames, searchIndex, deferredQuery, genre, sort]);

  const visibleGames = filteredGames.slice(0, visibleCount);
  const spotlightGame = featuredGames[spotlightIndex] || featuredGames[0];
  const activeQuickView = quickViewGameId ? gamesById.get(quickViewGameId) || null : null;

  const clearFilters = () => {
    setQuery("");
    setGenre("All Games");
    setSort("popular");
    setVisibleCount(PAGE_STEP);
  };

  const handleCardKeyDown = (event: React.KeyboardEvent, gameId: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openGameDetails(gameId);
    }
  };

  const handleOpenFullDetails = (gameId: string) => {
    setQuickViewGameId(null);
    openGameDetails(gameId);
  };

  return (
    <section className="page-content" aria-labelledby="explore-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>The GameVault catalog</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {allGames.length.toLocaleString("en-US")} real games with official artwork
            </span>
          </p>
          <h1 id="explore-title" className="page-title">
            Find your next <em>favorite.</em>
          </h1>
          <p className="page-intro">
            Browse over five thousand critically acclaimed PC &amp; console titles, filter by genre,
            and curate your personal shelf.
          </p>
        </div>

        <button
          type="button"
          className="outline-button"
          onClick={() => navigate("collection")}
        >
          View collection <ArrowRight size={15} />
        </button>
      </div>

      {/* Cinematic Rotating Spotlight Banner */}
      {spotlightGame && (
        <ExploreSpotlight
          spotlightGame={spotlightGame}
          featuredGames={featuredGames}
          spotlightIndex={spotlightIndex}
          onPauseChange={setSpotlightPaused}
          onSelectSpotlight={setSpotlightIndex}
          onOpenGame={openGameDetails}
          onToggleCollection={toggleCollection}
        />
      )}

      {/* Search & Sort Toolbar */}
      <div className="explore-search-row">
        <div className="explore-search">
          <Search className="search-icon" size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisibleCount(PAGE_STEP);
            }}
            placeholder={`Search ${allGames.length.toLocaleString("en-US")} games by title, developer, or publisher...`}
            aria-label="Search games catalog"
          />
          {query && (
            <button
              type="button"
              className="clear-input-btn"
              onClick={() => {
                setQuery("");
                setVisibleCount(PAGE_STEP);
              }}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <label className="sort-control">
          <span>Sort by</span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortKey);
              setVisibleCount(PAGE_STEP);
            }}
          >
            <option value="popular">Most popular</option>
            <option value="rating-desc">Highest rated</option>
            <option value="rating-asc">Lowest rated</option>
            <option value="newest">Newest releases</option>
            <option value="oldest">Oldest releases</option>
            <option value="az">Alphabetical A–Z</option>
            <option value="za">Alphabetical Z–A</option>
          </select>
        </label>
      </div>

      {/* Genre Filters with Spring Active Pill */}
      <section className="section-block" aria-labelledby="genre-filter-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Browse by genre</p>
            <h2 id="genre-filter-title">Filter catalog</h2>
          </div>
          <span className="section-meta">
            Showing {visibleGames.length.toLocaleString("en-US")} of{" "}
            {filteredGames.length.toLocaleString("en-US")}
          </span>
        </div>

        <div className="filter-tab-bar" role="group" aria-label="Filter by genre">
          {GENRE_OPTIONS.map((option) => {
            const isActive = genre === option;
            const count = genreCounts[option] || 0;
            return (
              <button
                key={option}
                type="button"
                className={`filter-tab ${isActive ? "active" : ""}`}
                onClick={() => {
                  setGenre(option);
                  setVisibleCount(PAGE_STEP);
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="exploreGenrePill"
                    className="filter-tab-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  />
                )}
                <span>
                  {option} <small className="filter-tab-count">({count})</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Full Catalog Grid */}
      <ExploreGrid
        genre={genre}
        catalogReady={catalogReady}
        visibleGames={visibleGames}
        filteredCount={filteredGames.length}
        visibleCount={visibleCount}
        favoriteIds={favoriteIds}
        onOpenGame={openGameDetails}
        onCardKeyDown={handleCardKeyDown}
        onToggleFavorite={toggleFavorite}
        onToggleCollection={toggleCollection}
        onQuickView={setQuickViewGameId}
        onLoadMore={() => setVisibleCount((prev) => prev + PAGE_STEP)}
        onLoadMore100={() => setVisibleCount((prev) => prev + 100)}
        onBackToTop={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onClearFilters={clearFilters}
      />

      <footer className="page-footer">
        <span>GameVault · Curiosity belongs in your collection.</span>
        <span>{filteredGames.length.toLocaleString("en-US")} games matching view</span>
      </footer>

      {/* Animated Quick View Modal */}
      <QuickViewModal
        game={activeQuickView}
        favoriteIds={favoriteIds}
        onClose={() => setQuickViewGameId(null)}
        onToggleFavorite={toggleFavorite}
        onToggleCollection={toggleCollection}
        onOpenFullDetails={handleOpenFullDetails}
      />
    </section>
  );
}
