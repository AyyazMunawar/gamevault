import { ArrowRight, Compass, Layers, Library, Plus } from "lucide-react";
import { motion } from "motion/react";
import React, { useMemo, useState } from "react";
import { AmbientBackdrop } from "../components/AmbientBackdrop";
import { GameCover } from "../components/GameCover";
import { PREMIUM_EASE } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import { FEATURED_GAME_IDS } from "../data/games";
import type { Game } from "../types/gamevault";
import {
  countFinishedInYear,
  formatRatingLabel,
  getDashboardStats,
} from "../utils/analytics";
import {
  collectionOrderIndex,
  compareRecentlyAdded,
} from "../utils/catalogDisplay";
import { BacklogPanel } from "./overview/BacklogPanel";
import { CurrentlyPlaying } from "./overview/CurrentlyPlaying";
import { OverviewStats } from "./overview/OverviewStats";
import { RecentGames } from "./overview/RecentGames";
import { YearlyGoalPanel } from "./overview/YearlyGoalPanel";

export function OverviewPage() {
  const {
    vaultData,
    gamesById,
    searchIndex,
    collectionGames,
    milestonesByGame,
    finishedAt,
    yearlyGoal,
    setYearlyGoalTarget,
    setWrappedOpen,
    overviewSearch,
    setOverviewSearch,
    navigate,
    openCollectionWithFilter,
    openGameDetails,
    setAddGameOpen,
    logSessionProgress,
    priceDrops,
    dismissPriceDrops,
    setExploreWishlistOnly,
  } = useVault();

  const [recentMode, setRecentMode] = useState<"recent" | "backlog">("recent");
  const [sortAsc, setSortAsc] = useState(false);
  const [spotlightGameId, setSpotlightGameId] = useState<string | null>(null);

  const stats = useMemo(() => getDashboardStats(collectionGames), [collectionGames]);
  const isEmptyLibrary = collectionGames.length === 0;
  const finishedThisYear = useMemo(
    () => countFinishedInYear(finishedAt, yearlyGoal.year),
    [finishedAt, yearlyGoal.year]
  );
  const goalPct = Math.min(
    100,
    Math.round((finishedThisYear / Math.max(1, yearlyGoal.target)) * 100)
  );

  const currentlyPlaying = useMemo(
    () =>
      collectionGames
        .filter((game) => game.status === "playing")
        .sort((a, b) => b.progress - a.progress),
    [collectionGames]
  );

  const recentGames = useMemo(() => {
    const query = overviewSearch.trim().toLowerCase();
    const source = query
      ? collectionGames.filter((game) => (searchIndex.get(game.id) || "").includes(query))
      : recentMode === "backlog"
        ? collectionGames.filter((game) => game.status === "backlog")
        : collectionGames;

    // Real insertion order, not catalog-fabricated dateAdded values.
    const order = collectionOrderIndex(vaultData.collectionIds);
    const sorted = [...source].sort((a, b) =>
      compareRecentlyAdded(a, b, order, !sortAsc)
    );

    return query || recentMode === "backlog" ? sorted : sorted.slice(0, 6);
  }, [collectionGames, vaultData.collectionIds, searchIndex, overviewSearch, recentMode, sortAsc]);

  const featuredGames = useMemo(() => {
    const picks: Game[] = [];
    for (const id of FEATURED_GAME_IDS) {
      const found = gamesById.get(id);
      if (found) picks.push(found);
      if (picks.length === 3) break;
    }
    return picks;
  }, [gamesById]);

  const formattedToday = useMemo(
    () =>
      new Intl.DateTimeFormat("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(new Date()),
    []
  );

  const handleCardKeyDown = (event: React.KeyboardEvent, gameId: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openGameDetails(gameId);
    }
  };

  const handleShowRecent = () => {
    setRecentMode("recent");
    setOverviewSearch("");
  };

  const handleToggleBacklogMode = () => {
    setOverviewSearch("");
    setRecentMode(recentMode === "backlog" ? "recent" : "backlog");
  };

  const spotlightGame = useMemo(() => {
    if (spotlightGameId) {
      const hovered = gamesById.get(spotlightGameId);
      if (hovered) return hovered;
    }
    return currentlyPlaying[0] || featuredGames[0] || recentGames[0] || null;
  }, [spotlightGameId, gamesById, currentlyPlaying, featuredGames, recentGames]);

  const spotlightArtUrl = spotlightGame
    ? spotlightGame.steamAppId
      ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${spotlightGame.steamAppId}/library_hero.jpg`
      : spotlightGame.headerImage || spotlightGame.cover
    : null;

  return (
    <section className="page-content ps-ambient-stage" aria-labelledby="overview-title">
      <AmbientBackdrop imageUrl={spotlightArtUrl} />
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>{formattedToday}</span>
            <span aria-hidden="true">·</span>
            <span>Your gaming universe</span>
          </p>
          <h1 id="overview-title" className="page-title">
            Your Gaming <em>Universe.</em>
          </h1>
          <p className="page-intro">
            Everything you play, finish, and save for later—organized in one calm workspace.
          </p>
        </div>

        {isEmptyLibrary ? (
          <motion.button
            type="button"
            className="primary-button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate("explore")}
          >
            <Compass size={16} className="accent-icon" />
            Explore games
          </motion.button>
        ) : (
          <motion.button
            type="button"
            className="primary-button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setAddGameOpen(true)}
          >
            <Plus size={16} className="accent-icon" />
            Add a game
          </motion.button>
        )}
      </div>

      {priceDrops.length > 0 && (
        <div className="phasef-drop-banner" role="status">
          <span>
            <strong>Price drop{priceDrops.length > 1 ? "s" : ""}:</strong>{" "}
            {priceDrops.map((d) => `${d.title} now ${d.current.finalFormatted || d.current.final / 100} (was ${d.previous.formatted})`).join(" · ")}
          </span>
          <span className="phasef-actions">
            <button
              type="button"
              className="outline-button"
              onClick={() => {
                setExploreWishlistOnly(true);
                navigate("explore");
              }}
            >
              View wishlist
            </button>
            <button type="button" className="outline-button" onClick={dismissPriceDrops}>Dismiss</button>
          </span>
        </div>
      )}
      {isEmptyLibrary ? (
        <section className="welcome-hero" aria-labelledby="welcome-title">
          <p className="section-kicker">Welcome to GameVault</p>
          <h2 id="welcome-title">Start your collection in a minute.</h2>
          <p className="welcome-hero-copy">
            Browse {gamesById.size.toLocaleString("en-US")} catalog games, add the
            ones you own or want to play, then track your progress, rank your
            favorites, and journal the journey — all in one place.
          </p>
          <div className="welcome-hero-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => navigate("explore")}
            >
              <Compass size={16} className="accent-icon" />
              Explore games <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="outline-button"
              onClick={() => setAddGameOpen(true)}
            >
              <Plus size={15} /> Add a game manually
            </button>
          </div>
          <ol className="welcome-steps">
            <li>
              <Compass size={18} aria-hidden="true" />
              <div>
                <strong>1. Explore &amp; add</strong>
                <span>Find a game in the catalog and add it to My Collection.</span>
              </div>
            </li>
            <li>
              <Library size={18} aria-hidden="true" />
              <div>
                <strong>2. Track your play</strong>
                <span>Mark games playing, completed, or backlog and log your hours.</span>
              </div>
            </li>
            <li>
              <Layers size={18} aria-hidden="true" />
              <div>
                <strong>3. Rank &amp; journal</strong>
                <span>Build your Tier List &amp; Shelves and write up finished games.</span>
              </div>
            </li>
          </ol>
          <p className="welcome-hint">
            Tip: press <kbd>⌘K</kbd> anywhere for quick search across the whole
            catalog.
          </p>
        </section>
      ) : (
        <>
      {/* KPI Strip */}
      <OverviewStats
        stats={stats}
        onOpenCollectionWithFilter={openCollectionWithFilter}
      />

      {/* Currently Playing */}
      <CurrentlyPlaying
        currentlyPlaying={currentlyPlaying}
        milestonesByGame={milestonesByGame}
        spotlightGameId={spotlightGame?.id ?? null}
        onSpotlightGame={setSpotlightGameId}
        onOpenGame={openGameDetails}
        onCardKeyDown={handleCardKeyDown}
        onLogSession={logSessionProgress}
        onViewCollection={() => navigate("collection")}
      />

      {/* Recently Added + Backlog Ring */}
      <div className="overview-split">
        <RecentGames
          recentGames={recentGames}
          recentMode={recentMode}
          overviewSearch={overviewSearch}
          sortAsc={sortAsc}
          collectionCount={collectionGames.length}
          onExplore={() => navigate("explore")}
          onShowRecent={handleShowRecent}
          onToggleSort={() => setSortAsc((prev) => !prev)}
          onResetView={handleShowRecent}
          onSpotlightGame={setSpotlightGameId}
          onOpenGame={openGameDetails}
          onCardKeyDown={handleCardKeyDown}
        />

        <div className="overview-aside-stack">
          <BacklogPanel
            stats={stats}
            recentMode={recentMode}
            onToggleBacklogMode={handleToggleBacklogMode}
          />

          {/* Yearly Gaming Challenge Card */}
          <YearlyGoalPanel
            finishedCount={finishedThisYear}
            yearlyGoal={yearlyGoal}
            goalPct={goalPct}
            onDecreaseTarget={() =>
              setYearlyGoalTarget(Math.max(1, yearlyGoal.target - 1))
            }
            onIncreaseTarget={() =>
              setYearlyGoalTarget(Math.min(365, yearlyGoal.target + 1))
            }
            onOpenWrapped={() => setWrappedOpen(true)}
          />
        </div>
      </div>

        </>
      )}

      {/* Featured Games */}
      <section className="section-block" aria-labelledby="featured-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Curated picks</p>
            <h2 id="featured-title">Featured Games</h2>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => navigate("explore")}
          >
            Explore games <ArrowRight size={15} />
          </button>
        </div>

        <div className="featured-grid">
          {featuredGames.map((game) => (
            <motion.article
              key={game.id}
              className="featured-card"
              tabIndex={0}
              role="button"
              aria-label={`Open ${game.title} details`}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.18, ease: PREMIUM_EASE }}
              onMouseEnter={() => setSpotlightGameId(game.id)}
              onFocus={() => setSpotlightGameId(game.id)}
              onClick={() => openGameDetails(game.id)}
              onKeyDown={(event) => handleCardKeyDown(event, game.id)}
            >
              <GameCover
                src={game.headerImage || game.cover}
                fallbackSrc={game.cover}
                alt={`${game.title} artwork`}
                title={game.title}
                genre={game.genre}
              />
              <div className="featured-copy">
                <span className="featured-label">Featured pick</span>
                <h3>{game.title}</h3>
                <div className="featured-meta">
                  <span>{game.releaseYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.genre}</span>
                  <strong>{formatRatingLabel(game.rating)}</strong>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>Featured picks from the catalog</span>
      </footer>
    </section>
  );
}
