import { ArrowRight, Minus, Plus, Target, Trophy } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import {
  AnimatedCounter,
  PREMIUM_EASE,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import {
  countFinishedInYear,
  formatShortStatus,
  getCollectionAnalytics,
  getJournalAnalytics,
} from "../utils/analytics";
import { backlogEstimate } from "../utils/estimates";

export function StatisticsPage() {
  const {
    gamesById,
    collectionGames,
    journalEntries,
    yearlyGoal,
    finishedAt,
    estimatedHours,
    setYearlyGoalTarget,
    setWrappedOpen,
    navigate,
    openGameDetails,
  } = useVault();

  const analytics = useMemo(
    () => getCollectionAnalytics(collectionGames),
    [collectionGames]
  );
  // Same numerator as Overview: games finished in the goal year,
  // not all-time completions.
  const finishedThisYear = useMemo(
    () => countFinishedInYear(finishedAt, yearlyGoal.year),
    [finishedAt, yearlyGoal.year]
  );
  const goalPct = Math.min(
    100,
    Math.round((finishedThisYear / Math.max(1, yearlyGoal.target)) * 100)
  );
  const journalStats = useMemo(
    () => getJournalAnalytics(journalEntries, gamesById),
    [journalEntries, gamesById]
  );

  const statusRows = [
    { label: "Currently Playing", count: analytics.playing, tone: "amber" },
    { label: "Completed", count: analytics.completed, tone: "teal" },
    { label: "Want to Play", count: analytics.backlog, tone: "lime" },
    { label: "On Hold", count: analytics.onHold, tone: "violet" },
    { label: "Dropped", count: analytics.dropped, tone: "crimson" },
  ];

  const [hoursPerDay, setHoursPerDay] = useState(2);
  const backlog = useMemo(
    () => backlogEstimate(collectionGames, estimatedHours, hoursPerDay),
    [collectionGames, estimatedHours, hoursPerDay]
  );
  const maxGenreHours = Math.max(1, ...analytics.hoursByGenre.map(([, hrs]) => hrs));
  const maxGenreCount = Math.max(1, ...analytics.favoriteGenres.map(([, cnt]) => cnt));

  return (
    <section className="page-content" aria-labelledby="stats-page-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>Library insights</span>
          </p>
          <h1 id="stats-page-title" className="page-title">
            Collection <em>Statistics.</em>
          </h1>
          <p className="page-intro">
            See how your hours, completion pace, and favorite genres take shape across your
            library.
          </p>
        </div>

        <div className="stats-header-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => setWrappedOpen(true)}
          >
            <Trophy size={15} className="accent-icon" /> Vault Wrapped
          </button>
          <button
            type="button"
            className="outline-button"
            onClick={() => navigate("collection")}
          >
            Manage collection <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* Yearly Challenge Progress Strip */}
      <article className="stats-goal-strip" aria-label="Yearly gaming challenge">
        <div className="stats-goal-copy">
          <span className="stats-goal-kicker">
            <Target size={14} aria-hidden="true" /> {yearlyGoal.year} Gaming Challenge
          </span>
          <strong className="tabular-nums">
            {finishedThisYear} / {yearlyGoal.target} finished ({goalPct}%)
          </strong>
        </div>

        <div className="stats-goal-bar-wrap">
          <div className="progress-track">
            <motion.span
              initial={false}
              animate={{ width: `${goalPct}%` }}
              transition={{ duration: 0.45, ease: PREMIUM_EASE }}
            />
          </div>
        </div>

        <div className="goal-stepper" role="group" aria-label="Edit annual goal target">
          <button
            type="button"
            className="subtle-icon-btn"
            onClick={() => setYearlyGoalTarget(Math.max(1, yearlyGoal.target - 1))}
            aria-label="Decrease yearly goal"
          >
            <Minus size={13} />
          </button>
          <span className="mono-num goal-target-val">{yearlyGoal.target}</span>
          <button
            type="button"
            className="subtle-icon-btn"
            onClick={() => setYearlyGoalTarget(Math.min(365, yearlyGoal.target + 1))}
            aria-label="Increase yearly goal"
          >
            <Plus size={13} />
          </button>
        </div>
      </article>

      {/* Top KPI Row */}
      <StaggerGroup className="analytics-kpi-grid">
        <StaggerItem>
          <article className="analytics-kpi">
            <span>Total playtime</span>
            <strong>
              <AnimatedCounter value={analytics.totalHours} suffix="h" />
            </strong>
            <small>Across {analytics.total} collected games</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="analytics-kpi">
            <span>Average completion</span>
            <strong>
              <AnimatedCounter value={analytics.averageProgress} suffix="%" />
            </strong>
            <small>{analytics.completed} games at 100%</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="analytics-kpi">
            <span>Library rating average</span>
            <strong>
              {analytics.ratedCount > 0 ? `★ ${analytics.averageRating}` : "Not rated"}
            </strong>
            <small>
              {analytics.ratedCount > 0
                ? `Catalog score average (${analytics.ratedCount} rated)`
                : "No catalog scores in your library yet"}
            </small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="analytics-kpi">
            <span>Journal score average</span>
            <strong>{journalStats.averageRating}/10</strong>
            <small>From {journalStats.total} journal entries</small>
          </article>
        </StaggerItem>
      </StaggerGroup>

      {/* Backlog time estimate (rough genre averages, not measured data) */}
      <article className="analytics-panel" aria-label="Backlog time estimate">
        <h3>Backlog time estimate</h3>
        <p className="analytics-panel-sub">
          Rough genre-average estimates (not HowLongToBeat data) — override any
          game on its details page.
        </p>
        {backlog.gameCount > 0 ? (
          <>
            <p>
              <strong>~{backlog.totalHours}h</strong> across {backlog.gameCount}{" "}
              backlog / on-hold {backlog.gameCount === 1 ? "game" : "games"}
              {backlog.playingCount > 0
                ? ` · plus ~${backlog.playingHours}h left in ${backlog.playingCount} currently playing`
                : ""}
              .
            </p>
            <div className="phasef-backlog-controls">
              <label>
                At{" "}
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Math.max(0.5, Number(e.target.value) || 0.5))}
                  aria-label="Hours played per day"
                />{" "}
                hrs/day
              </label>
              <span>
                ≈ {backlog.daysToFinish} days
                {backlog.finishDate ? ` — done around ${backlog.finishDate}` : ""}
              </span>
            </div>
          </>
        ) : (
          <p className="empty-small">No backlog games — nothing to estimate. Nice.</p>
        )}
      </article>

      {/* Visual Breakdown Panels */}
      <div className="analytics-grid">
        {/* Status Distribution */}
        <article className="analytics-panel">
          <h3>Status distribution</h3>
          <p className="analytics-panel-sub">
            Share of your {analytics.total} collected titles by play status
          </p>

          {analytics.total > 0 ? (
            <>
              <div className="segmented-bar" aria-hidden="true">
                {statusRows
                  .filter((row) => row.count > 0)
                  .map((row) => (
                    <motion.span
                      key={row.label}
                      className={`segmented-slice bar-fill ${row.tone}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${(row.count / analytics.total) * 100}%` }}
                      transition={{ duration: 0.55, ease: PREMIUM_EASE }}
                    />
                  ))}
              </div>

              <div className="bar-list">
                {statusRows.map((row, idx) => {
                  const pct = analytics.total
                    ? Math.round((row.count / analytics.total) * 100)
                    : 0;
                  return (
                    <div key={row.label}>
                      <div className="bar-row-head">
                        <span>{row.label}</span>
                        <strong>
                          {row.count} ({pct}%)
                        </strong>
                      </div>
                      <div className="bar-track">
                        <motion.div
                          className={`bar-fill ${row.tone}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{
                            duration: 0.5,
                            delay: idx * 0.05,
                            ease: PREMIUM_EASE,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="empty-small">Add games to your collection to see distribution.</p>
          )}
        </article>

        {/* Playtime by Genre */}
        <article className="analytics-panel">
          <h3>Playtime by genre</h3>
          <p className="analytics-panel-sub">Total hours logged per genre across your library</p>

          {analytics.hoursByGenre.length > 0 ? (
            <div className="bar-list">
              {analytics.hoursByGenre.slice(0, 6).map(([genreName, hours], idx) => (
                <div key={genreName}>
                  <div className="bar-row-head">
                    <span>{genreName}</span>
                    <strong>{hours}h</strong>
                  </div>
                  <div className="bar-track">
                    <motion.div
                      className="bar-fill"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.round((hours / maxGenreHours) * 100)}%`,
                      }}
                      transition={{
                        duration: 0.5,
                        delay: idx * 0.05,
                        ease: PREMIUM_EASE,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-small">No playtime recorded yet.</p>
          )}
        </article>

        {/* Top Genres by Title Count */}
        <article className="analytics-panel">
          <h3>Most collected genres</h3>
          <p className="analytics-panel-sub">Genres represented most often in your library</p>

          {analytics.favoriteGenres.length > 0 ? (
            <div className="bar-list">
              {analytics.favoriteGenres.slice(0, 6).map(([genreName, count], idx) => (
                <div key={genreName}>
                  <div className="bar-row-head">
                    <span>{genreName}</span>
                    <strong>
                      {count} {count === 1 ? "title" : "titles"}
                    </strong>
                  </div>
                  <div className="bar-track">
                    <motion.div
                      className="bar-fill teal"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.round((count / maxGenreCount) * 100)}%`,
                      }}
                      transition={{
                        duration: 0.5,
                        delay: idx * 0.05,
                        ease: PREMIUM_EASE,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-small">No games in your collection yet.</p>
          )}
        </article>

        {/* Most Played Leaderboard */}
        <article className="analytics-panel">
          <h3>Most played games</h3>
          <p className="analytics-panel-sub">Select any game to open its detail view</p>

          {analytics.mostPlayed.length > 0 ? (
            <table className="top-played-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Status</th>
                  <th className="num">Progress</th>
                  <th className="num">Hours</th>
                </tr>
              </thead>
              <tbody>
                {analytics.mostPlayed.slice(0, 6).map((game) => (
                  <tr
                    key={game.id}
                    tabIndex={0}
                    onClick={() => openGameDetails(game.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openGameDetails(game.id);
                      }
                    }}
                  >
                    <td>{game.title}</td>
                    <td>{formatShortStatus(game.status)}</td>
                    <td className="num">{game.progress}%</td>
                    <td className="num">{game.hoursPlayed}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty-small">No play history available yet.</p>
          )}
        </article>
      </div>

      <footer className="page-footer">
        <span>GameVault · Library statistics</span>
      </footer>
    </section>
  );
}
