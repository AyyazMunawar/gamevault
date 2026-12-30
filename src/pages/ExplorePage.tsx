import {
  ArrowDown,
  ArrowRight,
  Check,
  Heart,
  Plus,
  Search,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { GameCover } from "../components/GameCover";
import { ModalShell, PREMIUM_EASE } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import { FEATURED_GAME_IDS, GENRE_OPTIONS } from "../data/games";
import type { Game } from "../types/gamevault";
import { formatReviewLabel } from "../utils/analytics";

type SortKey =
  | "popular"
  | "rating-desc"
  | "rating-asc"
  | "newest"
  | "oldest"
  | "az"
  | "za";

const PAGE_STEP = 24;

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
        <section
          className="explore-spotlight"
          aria-label="Featured game spotlight"
          onMouseEnter={() => setSpotlightPaused(true)}
          onMouseLeave={() => setSpotlightPaused(false)}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={spotlightGame.id}
              className="explore-spotlight-layer"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
            >
              <GameCover
                src={
                  spotlightGame.steamAppId
                    ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${spotlightGame.steamAppId}/library_hero.jpg`
                    : spotlightGame.headerImage || spotlightGame.cover
                }
                fallbackSrc={spotlightGame.headerImage || spotlightGame.cover}
                alt={`${spotlightGame.title} spotlight banner`}
                title={spotlightGame.title}
                genre={spotlightGame.genre}
                className="explore-spotlight-bg"
                loading="eager"
              />
            </motion.div>
          </AnimatePresence>

          <div className="explore-spotlight-inner">
            <AnimatePresence mode="wait">
              <motion.div
                key={spotlightGame.id}
                className="explore-spotlight-copy"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: PREMIUM_EASE }}
              >
                <p className="explore-spotlight-kicker">
                  Featured spotlight · {spotlightGame.genre} · {spotlightGame.releaseYear} · ★{" "}
                  {spotlightGame.rating.toFixed(1)}
                  {spotlightGame.reviewCount
                    ? ` (${formatReviewLabel(spotlightGame.reviewCount)})`
                    : ""}
                </p>
                <h2>{spotlightGame.title}</h2>
                <p>{spotlightGame.description}</p>
                <div className="explore-spotlight-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => openGameDetails(spotlightGame.id)}
                  >
                    Explore details <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => toggleCollection(spotlightGame.id)}
                  >
                    {spotlightGame.inCollection ? (
                      <>
                        <Check size={15} /> In collection
                      </>
                    ) : (
                      <>
                        <Plus size={15} /> Add to collection
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="spotlight-switcher" role="tablist" aria-label="Spotlight slides">
              {featuredGames.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === spotlightIndex}
                  aria-label={`Show ${item.title}`}
                  className={`spotlight-dot ${idx === spotlightIndex ? "active" : ""}`}
                  onClick={() => setSpotlightIndex(idx)}
                />
              ))}
            </div>
          </div>
        </section>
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
      <section className="section-block" aria-labelledby="catalog-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">The full library</p>
            <h2 id="catalog-title">
              {genre === "All Games" ? "Complete Game Catalog" : `${genre} Games`}
            </h2>
          </div>
          <span className="section-meta">
            {filteredGames.length.toLocaleString("en-US")}{" "}
            {filteredGames.length === 1 ? "game" : "games"}
          </span>
        </div>

        {!catalogReady && (
          <>
            <div className="catalog-loading" role="status">
              <span className="catalog-loading-spinner" aria-hidden="true" />
              Loading the full 5,300+ game catalog…
            </div>
            <div className="catalog-skeleton-grid" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, index) => (
                <div key={index} className="catalog-skeleton-card" />
              ))}
            </div>
          </>
        )}

        {visibleGames.length > 0 ? (
          <>
            <div className="explore-grid">
              {visibleGames.map((game) => {
                const isFavorite = favoriteIds.has(game.id);
                return (
                  <motion.article
                    key={game.id}
                    className="explore-card"
                    tabIndex={0}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                    onClick={() => openGameDetails(game.id)}
                    onKeyDown={(event) => handleCardKeyDown(event, game.id)}
                  >
                    <div className="explore-cover">
                      <GameCover
                        src={game.cover}
                        fallbackSrc={game.headerImage}
                        alt={`${game.title} artwork`}
                        title={game.title}
                        genre={game.genre}
                      />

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
                        aria-pressed={isFavorite}
                      >
                        <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
                      </motion.button>

                      <button
                        type="button"
                        className="quick-view-trigger"
                        onClick={(event) => {
                          event.stopPropagation();
                          setQuickViewGameId(game.id);
                        }}
                      >
                        Quick view ↗
                      </button>
                    </div>

                    <div className="explore-card-info">
                      <div className="explore-card-text">
                        <h3 title={game.title}>{game.title}</h3>
                        <div className="explore-meta">
                          <span>{game.releaseYear}</span>
                          <span aria-hidden="true">·</span>
                          <span>{game.genre}</span>
                          <span aria-hidden="true">·</span>
                          <strong>
                            <span className="star">★</span> {game.rating.toFixed(1)}
                          </strong>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        className={`collection-toggle-btn ${game.inCollection ? "is-collected" : ""}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleCollection(game.id);
                        }}
                        aria-label={
                          game.inCollection
                            ? `Remove ${game.title} from collection`
                            : `Add ${game.title} to collection`
                        }
                        title={game.inCollection ? "In your collection" : "Add to collection"}
                      >
                        {game.inCollection ? <Check size={15} /> : <Plus size={15} />}
                      </motion.button>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {filteredGames.length > visibleCount && (
              <div className="catalog-pagination">
                <span className="section-meta">
                  Displaying {visibleGames.length.toLocaleString("en-US")} of{" "}
                  {filteredGames.length.toLocaleString("en-US")} titles
                </span>
                <div className="catalog-pagination-actions">
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                  >
                    Load 24 more <ArrowDown size={15} />
                  </button>
                  {filteredGames.length - visibleCount > PAGE_STEP && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setVisibleCount((prev) => prev + 100)}
                    >
                      +100 titles
                    </button>
                  )}
                  {visibleCount > PAGE_STEP && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    >
                      Back to top ↑
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-panel">
            <h3>No games found</h3>
            <p>Try another title, studio name, or reset your genre filters.</p>
            <button type="button" className="outline-button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        )}
      </section>

      <footer className="page-footer">
        <span>GameVault · Curiosity belongs in your collection.</span>
        <span>{filteredGames.length.toLocaleString("en-US")} games matching view</span>
      </footer>

      {/* Animated Quick View Modal */}
      <ModalShell
        open={Boolean(activeQuickView)}
        onClose={() => setQuickViewGameId(null)}
        labelledBy="quickViewTitle"
        cardClassName="modal-card quick-view-card"
      >
        {activeQuickView && (
          <div className="quick-view-layout">
            <div className="quick-view-art">
              <GameCover
                src={activeQuickView.cover}
                fallbackSrc={activeQuickView.headerImage}
                alt={`${activeQuickView.title} cover artwork`}
                title={activeQuickView.title}
                genre={activeQuickView.genre}
              />
            </div>

            <div className="quick-view-details">
              <button
                type="button"
                className="icon-button quick-view-close"
                onClick={() => setQuickViewGameId(null)}
                aria-label="Close quick view"
              >
                <X size={18} />
              </button>

              <p className="section-kicker">Game overview</p>
              <h2 id="quickViewTitle">{activeQuickView.title}</h2>
              <p className="quick-view-description">{activeQuickView.description}</p>

              <div className="quick-view-meta">
                <div className="quick-view-meta-item">
                  <span>Release year</span>
                  <strong className="tabular-nums">{activeQuickView.releaseYear}</strong>
                </div>
                <div className="quick-view-meta-item">
                  <span>Genre</span>
                  <strong>{activeQuickView.genre}</strong>
                </div>
                <div className="quick-view-meta-item">
                  <span>Rating</span>
                  <strong className="mono-num">
                    ★ {activeQuickView.rating.toFixed(1)}
                    {activeQuickView.reviewCount
                      ? ` · ${formatReviewLabel(activeQuickView.reviewCount)}`
                      : ""}
                  </strong>
                </div>
                <div className="quick-view-meta-item">
                  <span>Developer</span>
                  <strong>{activeQuickView.developer}</strong>
                </div>
              </div>

              <div className="quick-view-actions">
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => toggleFavorite(activeQuickView.id)}
                >
                  <Heart
                    size={15}
                    fill={favoriteIds.has(activeQuickView.id) ? "currentColor" : "none"}
                  />
                  {favoriteIds.has(activeQuickView.id) ? "Favorited" : "Favorite"}
                </button>

                <button
                  type="button"
                  className="primary-button"
                  onClick={() => toggleCollection(activeQuickView.id)}
                >
                  {activeQuickView.inCollection ? (
                    <>
                      <Check size={15} className="accent-icon" /> In collection
                    </>
                  ) : (
                    <>
                      Add to collection <ArrowRight size={15} className="accent-icon" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    const id = activeQuickView.id;
                    setQuickViewGameId(null);
                    openGameDetails(id);
                  }}
                >
                  Full details <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>
    </section>
  );
}
