import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  Clock,
  Gamepad2,
  Library,
  Minus,
  Plus,
  Target,
  Trophy,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useMemo, useState } from "react";
import { AmbientBackdrop } from "../components/AmbientBackdrop";
import { GameCover } from "../components/GameCover";
import {
  AnimatedCounter,
  PREMIUM_EASE,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import { FEATURED_GAME_IDS } from "../data/games";
import type { Game } from "../types/gamevault";
import { getDashboardStats } from "../utils/analytics";

export function OverviewPage() {
  const {
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
    milestonesByGame,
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
  } = useVault();

  const [recentMode, setRecentMode] = useState<"recent" | "backlog">("recent");
  const [sortAsc, setSortAsc] = useState(false);
  const [spotlightGameId, setSpotlightGameId] = useState<string | null>(null);

  const stats = useMemo(() => getDashboardStats(collectionGames), [collectionGames]);
  const goalPct = Math.min(
    100,
    Math.round((stats.completed / Math.max(1, yearlyGoal.target)) * 100)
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

    const sorted = [...source].sort((a, b) => {
      const diff = new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      return sortAsc ? -diff : diff;
    });

    return query || recentMode === "backlog" ? sorted : sorted.slice(0, 6);
  }, [collectionGames, searchIndex, overviewSearch, recentMode, sortAsc]);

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
            <span>{allGames.length.toLocaleString("en-US")} games in catalog</span>
          </p>
          <h1 id="overview-title" className="page-title">
            Your Gaming <em>Universe.</em>
          </h1>
          <p className="page-intro">
            Everything you play, finish, and save for later—organized in one calm workspace.
          </p>
        </div>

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
      </div>

      {/* KPI Strip */}
      <StaggerGroup className="stats-grid">
        <StaggerItem>
          <button
            type="button"
            className="stat-card"
            onClick={() => openCollectionWithFilter("all")}
          >
            <div className="stat-icon lime" aria-hidden="true">
              <Library size={19} />
            </div>
            <div>
              <span className="stat-card-label">Total games</span>
              <strong className="stat-card-value">
                <AnimatedCounter value={stats.total} />
              </strong>
              <small className="stat-card-note">Across all statuses</small>
            </div>
          </button>
        </StaggerItem>

        <StaggerItem>
          <button
            type="button"
            className="stat-card"
            onClick={() => openCollectionWithFilter("playing")}
          >
            <div className="stat-icon amber" aria-hidden="true">
              <Gamepad2 size={19} />
            </div>
            <div>
              <span className="stat-card-label">Currently playing</span>
              <strong className="stat-card-value">
                <AnimatedCounter value={stats.playing} />
              </strong>
              <small className="stat-card-note">Active sessions</small>
            </div>
          </button>
        </StaggerItem>

        <StaggerItem>
          <button
            type="button"
            className="stat-card"
            onClick={() => openCollectionWithFilter("completed")}
          >
            <div className="stat-icon teal" aria-hidden="true">
              <CheckCircle2 size={19} />
            </div>
            <div>
              <span className="stat-card-label">Completed</span>
              <strong className="stat-card-value">
                <AnimatedCounter value={stats.completed} />
              </strong>
              <small className="stat-card-note">Finished stories</small>
            </div>
          </button>
        </StaggerItem>

        <StaggerItem>
          <button
            type="button"
            className="stat-card"
            onClick={() => openCollectionWithFilter("backlog")}
          >
            <div className="stat-icon violet" aria-hidden="true">
              <Bookmark size={19} />
            </div>
            <div>
              <span className="stat-card-label">Backlog</span>
              <strong className="stat-card-value">
                <AnimatedCounter value={stats.backlog} />
              </strong>
              <small className="stat-card-note">Waiting in queue</small>
            </div>
          </button>
        </StaggerItem>
      </StaggerGroup>

      {/* Currently Playing */}
      <section className="section-block" aria-labelledby="playing-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">In progress</p>
            <h2 id="playing-title">Currently Playing</h2>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => navigate("collection")}
          >
            View collection <ArrowRight size={15} />
          </button>
        </div>

        {currentlyPlaying.length > 0 ? (
          <div className="playing-grid">
            {currentlyPlaying.map((game) => (
              <motion.article
                key={game.id}
                className={`playing-feature ${spotlightGame?.id === game.id ? "is-spotlight" : ""}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: PREMIUM_EASE }}
                onMouseEnter={() => setSpotlightGameId(game.id)}
                onFocus={() => setSpotlightGameId(game.id)}
              >
                <div
                  className="playing-art"
                  onClick={() => openGameDetails(game.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => handleCardKeyDown(event, game.id)}
                >
                  <GameCover
                    src={game.headerImage || game.cover}
                    fallbackSrc={game.cover}
                    alt={`${game.title} cover artwork`}
                    title={game.title}
                    genre={game.genre}
                  />
                </div>

                <div className="playing-info">
                  <div className="playing-title-line">
                    <div>
                      <div className="playing-kicker">
                        <span>{game.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{game.releaseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>Playing now</span>
                      </div>
                      <h3
                        role="button"
                        tabIndex={0}
                        onClick={() => openGameDetails(game.id)}
                        onKeyDown={(event) => handleCardKeyDown(event, game.id)}
                      >
                        {game.title}
                      </h3>
                    </div>
                    <span className="playing-rating">
                      <span>★</span> {game.rating.toFixed(1)}
                    </span>
                  </div>

                  <p className="playing-description">{game.description}</p>

                  <div className="progress-meta">
                    <span>
                      {game.hoursPlayed} hours played
                      {(milestonesByGame[game.id]?.length || 0) > 0 && (
                        <>
                          {" · "}
                          {milestonesByGame[game.id].filter((m) => m.completed).length}/
                          {milestonesByGame[game.id].length} milestones
                        </>
                      )}
                    </span>
                    <strong>{game.progress}% complete</strong>
                  </div>
                  <div className="progress-track">
                    <motion.span
                      initial={false}
                      animate={{ width: `${game.progress}%` }}
                      transition={{ duration: 0.45, ease: PREMIUM_EASE }}
                    />
                  </div>

                  <div className="playing-footer">
                    <span className="section-meta">{game.developer}</span>
                    <div className="playing-actions">
                      <button
                        type="button"
                        className="outline-button"
                        onClick={() => openGameDetails(game.id)}
                      >
                        Details
                      </button>
                      <motion.button
                        type="button"
                        className="continue-button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => logSessionProgress(game.id)}
                      >
                        <Clock size={14} /> Log +1h session
                      </motion.button>
                    </div>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        ) : (
          <div className="empty-panel">
            <h3>No active sessions</h3>
            <p>Mark a game from your collection as Currently Playing to track it here.</p>
            <button
              type="button"
              className="outline-button"
              onClick={() => navigate("collection")}
            >
              Browse collection <ArrowRight size={15} />
            </button>
          </div>
        )}
      </section>

      {/* Recently Added + Backlog Ring */}
      <div className="overview-split">
        <section className="section-block" aria-labelledby="recent-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Your library</p>
              <h2 id="recent-title">
                {overviewSearch.trim()
                  ? "Search results"
                  : recentMode === "backlog"
                    ? "Backlog queue"
                    : "Recently Added"}
              </h2>
            </div>

            <div className="section-controls">
              {(recentMode === "backlog" || overviewSearch.trim()) && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setRecentMode("recent");
                    setOverviewSearch("");
                  }}
                >
                  Show recent
                </button>
              )}
              <button
                type="button"
                className="subtle-icon-btn"
                onClick={() => setSortAsc((prev) => !prev)}
                aria-label="Toggle date sort order"
                title={sortAsc ? "Oldest added first" : "Newest added first"}
              >
                <ArrowUpDown size={15} />
              </button>
            </div>
          </div>

          {recentGames.length > 0 ? (
            <div className="game-grid">
              {recentGames.map((game) => (
                <motion.article
                  key={game.id}
                  className="game-card"
                  tabIndex={0}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                  onMouseEnter={() => setSpotlightGameId(game.id)}
                  onFocus={() => setSpotlightGameId(game.id)}
                  onClick={() => openGameDetails(game.id)}
                  onKeyDown={(event) => handleCardKeyDown(event, game.id)}
                >
                  <div className="game-cover">
                    <GameCover
                      src={game.cover}
                      fallbackSrc={game.headerImage}
                      alt={`${game.title} artwork`}
                      title={game.title}
                      genre={game.genre}
                    />
                  </div>
                  <div className="game-card-info">
                    <h3>{game.title}</h3>
                    <div className="game-meta">
                      <span>{game.releaseYear}</span>
                      <span aria-hidden="true">·</span>
                      <span>{game.genre}</span>
                      <strong>
                        <span className="star">★</span> {game.rating.toFixed(1)}
                      </strong>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          ) : (
            <div className="empty-panel">
              <h3>No matching games</h3>
              <p>
                Try searching another title or explore all{" "}
                {allGames.length.toLocaleString("en-US")} catalog games.
              </p>
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setOverviewSearch("");
                  setRecentMode("recent");
                }}
              >
                Reset view
              </button>
            </div>
          )}
        </section>

        <div className="overview-aside-stack">
          <aside className="backlog-panel" aria-labelledby="backlog-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Completion pace</p>
                <h2 id="backlog-title">Backlog progress</h2>
              </div>
            </div>

            <div
              className="backlog-ring"
              style={{ "--progress": `${stats.backlogProgress}%` } as React.CSSProperties}
            >
              <div className="backlog-ring-copy">
                <strong>
                  <AnimatedCounter value={stats.backlogProgress} suffix="%" />
                </strong>
                <span>completed</span>
              </div>
            </div>

            <p className="backlog-copy">
              You have finished {stats.completed} out of {stats.completed + stats.backlog} queued
              titles. Pick your next adventure when ready.
            </p>

            <div className="backlog-stats">
              <span>
                Completed <b>{stats.completed}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Backlog <b>{stats.backlog}</b>
              </span>
            </div>

            <button
              type="button"
              className="outline-button full-width-btn"
              onClick={() => {
                setOverviewSearch("");
                setRecentMode(recentMode === "backlog" ? "recent" : "backlog");
              }}
            >
              {recentMode === "backlog" ? "Show recently added" : "Filter backlog queue"}{" "}
              <ArrowRight size={15} />
            </button>
          </aside>

          {/* Yearly Gaming Challenge Card */}
          <aside className="goal-panel" aria-labelledby="yearly-goal-title">
            <div className="goal-panel-head">
              <div>
                <p className="section-kicker">{yearlyGoal.year} challenge</p>
                <h2 id="yearly-goal-title">Yearly goal</h2>
              </div>
              <div className="goal-stepper" role="group" aria-label="Adjust yearly target">
                <button
                  type="button"
                  className="subtle-icon-btn"
                  onClick={() => setYearlyGoalTarget(Math.max(1, yearlyGoal.target - 1))}
                  aria-label="Decrease yearly target"
                >
                  <Minus size={13} />
                </button>
                <span className="mono-num goal-target-val">{yearlyGoal.target}</span>
                <button
                  type="button"
                  className="subtle-icon-btn"
                  onClick={() => setYearlyGoalTarget(Math.min(365, yearlyGoal.target + 1))}
                  aria-label="Increase yearly target"
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>

            <div className="goal-metric-row">
              <strong className="tabular-nums">
                <Target size={16} aria-hidden="true" />
                {stats.completed} / {yearlyGoal.target} finished
              </strong>
              <span className="mono-num">{goalPct}%</span>
            </div>

            <div className="progress-track">
              <motion.span
                initial={false}
                animate={{ width: `${goalPct}%` }}
                transition={{ duration: 0.45, ease: PREMIUM_EASE }}
              />
            </div>

            <p className="goal-panel-note">
              {stats.completed >= yearlyGoal.target
                ? "Target reached! Raise your challenge or celebrate in Wrapped."
                : `${yearlyGoal.target - stats.completed} more ${
                    yearlyGoal.target - stats.completed === 1 ? "game" : "games"
                  } to hit your ${yearlyGoal.year} milestone.`}
            </p>

            <button
              type="button"
              className="outline-button full-width-btn"
              onClick={() => setWrappedOpen(true)}
            >
              <Trophy size={14} /> Open Vault Wrapped
            </button>
          </aside>
        </div>
      </div>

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
            Explore all {allGames.length.toLocaleString("en-US")} <ArrowRight size={15} />
          </button>
        </div>

        <div className="featured-grid">
          {featuredGames.map((game) => (
            <motion.article
              key={game.id}
              className="featured-card"
              tabIndex={0}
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
                  <strong>★ {game.rating.toFixed(1)}</strong>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>{allGames.length.toLocaleString("en-US")} real games indexed locally</span>
      </footer>
    </section>
  );
}
