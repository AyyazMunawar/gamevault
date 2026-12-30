import { ArrowRight, Search, X } from "lucide-react";
import { motion } from "motion/react";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import { FEATURED_GAME_IDS, GENRE_OPTIONS } from "../data/games";
import type { Game } from "../types/gamevault";
import { ExploreGrid } from "./explore/ExploreGrid";
import { ExploreSpotlight } from "./explore/ExploreSpotlight";
import {
  DECADE_OPTIONS,
  MIN_RATING_OPTIONS,
  PAGE_STEP,
  matchesExploreFilters,
  visibleWindow,
  type DecadeFilter,
  type SortKey,
} from "./explore/exploreFilters";
import { QuickViewModal } from "./explore/QuickViewModal";
import { matchesSearch } from "../utils/search";
import {
  buildSteamGame,
  fetchSteamGameInfo,
  fetchSteamSearch,
  type SteamSearchItem,
} from "../utils/steamSearch";
import { GameCover } from "../components/GameCover";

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
    registerSteamGame,
    wantToBuyIds,
    lastSeenPrices,
  } = useVault();

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [genre, setGenre] = useState("All Games");
  const [decade, setDecade] = useState<DecadeFilter>("all");
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<SortKey>("popular");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
  const [quickViewGameId, setQuickViewGameId] = useState<string | null>(null);
  const [wishlistOnly, setWishlistOnly] = useState(false);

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


  const filteredGames = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const list = allGames.filter((game) => {
      if (wishlistOnly && !wantToBuyIds.has(game.id)) return false;
      if (genre !== "All Games" && game.genre !== genre) return false;
      if (!matchesExploreFilters(game, { decade, minRating })) return false;
      if (!q) return true;
      return matchesSearch(searchIndex.get(game.id) || "", q);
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
  }, [allGames, searchIndex, deferredQuery, genre, decade, minRating, sort, wishlistOnly, wantToBuyIds]);

  // DOM cap: at most MAX_RENDERED_CARDS cards render at once;
  // load-more slides the window forward through the filtered list.
  const windowed = visibleWindow(filteredGames, visibleCount);
  const visibleGames = windowed.games;

  // Live Steam search fallback: when the built-in catalog has few/no
  // matches, ask Steam directly so missing games still show up.
  const [steamResults, setSteamResults] = useState<SteamSearchItem[]>([]);
  const [steamLoading, setSteamLoading] = useState(false);
  const [openingSteamId, setOpeningSteamId] = useState<number | null>(null);
  const trimmedQuery = deferredQuery.trim();
  useEffect(() => {
    if (trimmedQuery.length < 3 || filteredGames.length >= 8) {
      setSteamResults([]);
      setSteamLoading(false);
      return;
    }
    let cancelled = false;
    setSteamLoading(true);
    const timer = window.setTimeout(() => {
      void fetchSteamSearch(trimmedQuery).then((items) => {
        if (cancelled) return;
        const knownAppIds = new Set(
          allGames.map((g) => g.steamAppId).filter(Boolean)
        );
        setSteamResults(items.filter((item) => !knownAppIds.has(item.id)));
        setSteamLoading(false);
      });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedQuery, filteredGames.length, catalogReady]);

  const openSteamResult = async (item: SteamSearchItem, collect = false) => {
    setOpeningSteamId(item.id);
    const info = await fetchSteamGameInfo(item.id);
    const game = buildSteamGame(item, info);
    registerSteamGame(game, collect);
    setOpeningSteamId(null);
    if (!collect) openGameDetails(game.id);
  };
  const spotlightGame = featuredGames[spotlightIndex] || featuredGames[0];
  const activeQuickView = quickViewGameId ? gamesById.get(quickViewGameId) || null : null;

  const clearFilters = () => {
    setQuery("");
    setGenre("All Games");
    setDecade("all");
    setMinRating(0);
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
              Official artwork, ready to explore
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
            placeholder="Search games by title, developer, or publisher..."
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
          <span>Decade</span>
          <select
            value={decade}
            aria-label="Filter by decade"
            onChange={(event) => {
              setDecade(event.target.value as DecadeFilter);
              setVisibleCount(PAGE_STEP);
            }}
          >
            {DECADE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="sort-control">
          <span>Rating</span>
          <select
            value={minRating}
            aria-label="Filter by minimum rating"
            onChange={(event) => {
              setMinRating(Number(event.target.value));
              setVisibleCount(PAGE_STEP);
            }}
          >
            {MIN_RATING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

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
            Showing {windowed.end.toLocaleString("en-US")} of{" "}
            {filteredGames.length.toLocaleString("en-US")} games
          </span>
        </div>

        <div className="detail-actions phasef-actions">
          <button
            type="button"
            className={`outline-button ${wishlistOnly ? "is-favorite" : ""}`}
            onClick={() => { setWishlistOnly((v) => !v); setVisibleCount(PAGE_STEP); }}
            aria-pressed={wishlistOnly}
          >
            Wishlist only ({wantToBuyIds.size})
          </button>
          {wishlistOnly && wantToBuyIds.size > 0 && (
            <span className="phasef-note">
              Last seen: {[...wantToBuyIds].map((id) => lastSeenPrices[id]?.formatted).filter(Boolean).join(" · ") || "open a game to check its price"}
            </span>
          )}
        </div>
        <div className="filter-tab-bar" role="group" aria-label="Filter by genre">
          {GENRE_OPTIONS.map((option) => {
            const isActive = genre === option;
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
                  {option}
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
        windowStart={windowed.start}
        favoriteIds={favoriteIds}
        onOpenGame={openGameDetails}
        onCardKeyDown={handleCardKeyDown}
        onToggleFavorite={toggleFavorite}
        onToggleCollection={toggleCollection}
        onQuickView={setQuickViewGameId}
        onLoadMore={() => setVisibleCount((prev) => prev + PAGE_STEP)}
        onLoadMore100={() => setVisibleCount((prev) => prev + 100)}
        onBackToTop={() => {
          setVisibleCount(PAGE_STEP);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onClearFilters={clearFilters}
      />

      {(steamLoading || steamResults.length > 0) && trimmedQuery.length >= 3 && (
        <section className="section-block steam-results" aria-labelledby="steam-results-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Not in the catalog?</p>
              <h2 id="steam-results-title">More from Steam</h2>
            </div>
            <span className="section-meta">
              {steamLoading ? "Searching Steam…" : "Live results from the Steam store"}
            </span>
          </div>
          <div className="steam-results-grid">
            {steamResults.map((item) => (
              <article key={item.id} className="steam-result-card">
                <button
                  type="button"
                  className="steam-result-open"
                  onClick={() => void openSteamResult(item)}
                  disabled={openingSteamId === item.id}
                  aria-label={`Open ${item.name}`}
                >
                  <GameCover
                    src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/library_600x900_2x.jpg`}
                    fallbackSrc={item.tinyImage || undefined}
                    alt={`${item.name} cover`}
                    title={item.name}
                    genre="Steam"
                  />
                  <span className="steam-result-title">{item.name}</span>
                  <span className="steam-result-meta">
                    {openingSteamId === item.id
                      ? "Loading…"
                      : item.price
                        ? item.price.final === 0
                          ? "Free"
                          : `${item.price.currency} ${(item.price.final / 100).toFixed(2)}`
                        : "Steam"}
                  </span>
                </button>
                <button
                  type="button"
                  className="outline-button steam-result-add"
                  onClick={() => void openSteamResult(item, true)}
                  disabled={openingSteamId === item.id}
                >
                  Add to collection
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <footer className="page-footer">
        <span>GameVault · Curiosity belongs in your collection.</span>
        <span>Find your next favorite</span>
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
