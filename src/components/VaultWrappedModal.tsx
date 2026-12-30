import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Trophy,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import {
  countFinishedInYear,
  getAveragePersonalRating,
  getCollectionAnalytics,
  getJournalAnalytics,
} from "../utils/analytics";
import { exportWrappedCardPng, type WrappedSummaryData } from "../utils/canvasExport";
import { GameCover } from "./GameCover";
import { ModalShell, PREMIUM_EASE } from "./MotionPrimitives";

function deriveArchetype(
  analytics: ReturnType<typeof getCollectionAnalytics>,
  journalCount: number
): { title: string; tagline: string } {
  const completionRate = analytics.total
    ? Math.round((analytics.completed / analytics.total) * 100)
    : 0;
  const topGenre = analytics.favoriteGenres[0]?.[0] || "Adventure";

  if (analytics.completed >= 5 && completionRate >= 55) {
    return {
      title: "The Completionist",
      tagline: `You finish what you start — ${completionRate}% of your vault is cleared, led by ${topGenre} journeys.`,
    };
  }
  if (analytics.totalHours >= 250) {
    return {
      title: "The Deep Diver",
      tagline: `With ${analytics.totalHours.toLocaleString("en-US")} hours logged, you commit fully to unforgettable worlds.`,
    };
  }
  if (journalCount >= 4) {
    return {
      title: "The Archivist",
      tagline: `You treat games as stories worth remembering — ${journalCount} journal reflections recorded in your vault.`,
    };
  }
  if (analytics.favoriteGenres.length >= 5) {
    return {
      title: "The Genre Explorer",
      tagline: `Curious across ${analytics.favoriteGenres.length} distinct genres, with ${topGenre} leading your rotation.`,
    };
  }
  if (analytics.backlog > analytics.completed) {
    return {
      title: "The Curator",
      tagline: `Always building the ultimate queue — ${analytics.backlog} hand-picked worlds waiting for the right evening.`,
    };
  }
  return {
    title: "The Story Seeker",
    tagline: `A focused library built around high-craft ${topGenre} adventures and memorable campaigns.`,
  };
}

const SLIDE_LABELS = ["Archetype", "Top Played", "Genre DNA", "Share Card"];

export function VaultWrappedModal() {
  const {
    wrappedOpen,
    setWrappedOpen,
    collectionGames,
    journalEntries,
    gamesById,
    yearlyGoal,
    personalRatings,
    finishedAt,
    cloudUser,
    theme,
    openGameDetails,
    showToast,
  } = useVault();

  const [slide, setSlide] = useState(0);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (wrappedOpen) {
      setSlide(0);
    }
  }, [wrappedOpen]);

  useEffect(() => {
    if (!wrappedOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        setSlide((prev) => Math.min(SLIDE_LABELS.length - 1, prev + 1));
      } else if (event.key === "ArrowLeft") {
        setSlide((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wrappedOpen]);

  const summary = useMemo<WrappedSummaryData>(() => {
    const analytics = getCollectionAnalytics(collectionGames);
    const journalStats = getJournalAnalytics(journalEntries, gamesById);
    const archetype = deriveArchetype(analytics, journalEntries.length);
    const completionRate = analytics.total
      ? Math.round((analytics.completed / analytics.total) * 100)
      : 0;

    const personal = getAveragePersonalRating(personalRatings);
    return {
      ownerName: cloudUser?.displayName?.trim() || "Your Vault",
      year: yearlyGoal.year || new Date().getFullYear(),
      archetypeTitle: archetype.title,
      archetypeTagline: archetype.tagline,
      totalGames: analytics.total,
      completedGames: analytics.completed,
      completionRate,
      totalHours: analytics.totalHours,
      topGenre: analytics.favoriteGenres[0]?.[0] || "Action",
      topGenres: analytics.favoriteGenres.slice(0, 4),
      topGames: analytics.mostPlayed.slice(0, 5),
      averageRating: analytics.averageRating,
      averagePersonalRating: personal.average,
      personalRatedCount: personal.ratedCount,
      journalCount: journalStats.total,
      journalAverage: journalStats.averageRating,
      goalCompleted: countFinishedInYear(finishedAt, yearlyGoal.year),
      goalTarget: yearlyGoal.target,
    };
  }, [collectionGames, journalEntries, gamesById, yearlyGoal, personalRatings, finishedAt, cloudUser]);

  const maxGenreCount = Math.max(1, ...summary.topGenres.map(([, cnt]) => cnt));
  const maxTopHours = Math.max(1, ...summary.topGames.map((g) => g.hoursPlayed || 0));
  const goalPct = Math.min(
    100,
    Math.round((summary.goalCompleted / Math.max(1, summary.goalTarget)) * 100)
  );

  const handleDownloadPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const ok = await exportWrappedCardPng(summary, theme);
      if (ok) {
        showToast("Vault Wrapped card downloaded as PNG.");
      } else {
        showToast("Unable to download card image.", true);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopySummary = async () => {
    const topTitles = summary.topGames
      .slice(0, 3)
      .map((g, i) => `${i + 1}. ${g.title} (${g.hoursPlayed}h)`)
      .join("\n");
    const text = [
      `GameVault Wrapped ${summary.year} — ${summary.ownerName}`,
      `Archetype: ${summary.archetypeTitle}`,
      `Playtime: ${summary.totalHours}h across ${summary.totalGames} games (${summary.completionRate}% completed)`,
      `Top Genre: ${summary.topGenre} | Yearly Goal: ${summary.goalCompleted}/${summary.goalTarget}`,
      summary.personalRatedCount > 0
        ? `Your average rating: ★ ${summary.averagePersonalRating}/5 (${summary.personalRatedCount} rated)`
        : "",
      topTitles ? `\nMost Played:\n${topTitles}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      showToast("Vault Wrapped summary copied to clipboard.");
    } catch {
      showToast("Clipboard unavailable in this browser context.", true);
    }
  };

  return (
    <ModalShell
      open={wrappedOpen}
      onClose={() => setWrappedOpen(false)}
      labelledBy="wrappedModalTitle"
      cardClassName="wrapped-modal-card"
    >
      {/* Top Story Progress Bar */}
      <div className="wrapped-top-bar">
        <div className="wrapped-progress-segs" role="tablist" aria-label="Wrapped slides">
          {SLIDE_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={slide === idx}
              aria-label={`Slide ${idx + 1}: ${label}`}
              className={`wrapped-seg ${idx <= slide ? "is-filled" : ""} ${idx === slide ? "is-current" : ""}`}
              onClick={() => setSlide(idx)}
            >
              <span />
            </button>
          ))}
        </div>

        <div className="wrapped-header-row">
          <div className="wrapped-brand-meta">
            <Trophy size={15} aria-hidden="true" />
            <span id="wrappedModalTitle">
              GameVault Wrapped · {summary.year}
            </span>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={() => setWrappedOpen(false)}
            aria-label="Close Vault Wrapped"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Animated Slide Viewport */}
      <div className="wrapped-stage">
        <AnimatePresence mode="wait" initial={false}>
          {slide === 0 && (
            <motion.div
              key="slide-0"
              className="wrapped-slide"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            >
              <p className="wrapped-kicker">Your gamer archetype</p>
              <h2 className="wrapped-hero-title">{summary.archetypeTitle}</h2>
              <p className="wrapped-hero-copy">{summary.archetypeTagline}</p>

              <div className="wrapped-kpi-grid">
                <div className="wrapped-kpi">
                  <span>Total playtime</span>
                  <strong className="tabular-nums">
                    {summary.totalHours.toLocaleString("en-US")}h
                  </strong>
                  <small>Logged in vault</small>
                </div>
                <div className="wrapped-kpi">
                  <span>Collected</span>
                  <strong className="tabular-nums">{summary.totalGames}</strong>
                  <small>{summary.completedGames} finished</small>
                </div>
                <div className="wrapped-kpi">
                  <span>Completion rate</span>
                  <strong className="tabular-nums">{summary.completionRate}%</strong>
                  <small>Finished vs total</small>
                </div>
                <div className="wrapped-kpi">
                  <span>{summary.year} challenge</span>
                  <strong className="tabular-nums">
                    {summary.goalCompleted}/{summary.goalTarget}
                  </strong>
                  <small>{goalPct}% of annual target</small>
                </div>
              </div>
            </motion.div>
          )}

          {slide === 1 && (
            <motion.div
              key="slide-1"
              className="wrapped-slide"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            >
              <p className="wrapped-kicker">Hall of fame</p>
              <h2 className="wrapped-slide-title">Your Most Played Worlds</h2>

              {summary.topGames.length > 0 ? (
                <div className="wrapped-top-list">
                  {summary.topGames.map((game, idx) => (
                    <button
                      key={game.id}
                      type="button"
                      className="wrapped-top-row"
                      onClick={() => {
                        setWrappedOpen(false);
                        openGameDetails(game.id);
                      }}
                    >
                      <span className="wrapped-rank-num mono-num">0{idx + 1}</span>
                      <span className="wrapped-top-cover">
                        <GameCover
                          src={game.cover}
                          fallbackSrc={game.headerImage}
                          alt={game.title}
                          title={game.title}
                          genre={game.genre}
                        />
                      </span>
                      <span className="wrapped-top-info">
                        <strong>{game.title}</strong>
                        <span className="wrapped-top-bar-track">
                          <span
                            style={{
                              width: `${Math.max(8, Math.round(((game.hoursPlayed || 0) / maxTopHours) * 100))}%`,
                            }}
                          />
                        </span>
                      </span>
                      <span className="wrapped-top-hours mono-num">
                        {game.hoursPlayed}h
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-small">
                  Add games and log hours to populate your Hall of Fame.
                </p>
              )}
            </motion.div>
          )}

          {slide === 2 && (
            <motion.div
              key="slide-2"
              className="wrapped-slide"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            >
              <p className="wrapped-kicker">Taste profile</p>
              <h2 className="wrapped-slide-title">Genre DNA &amp; Critique</h2>

              <div className="wrapped-genre-list">
                {summary.topGenres.length > 0 ? (
                  summary.topGenres.map(([genreName, count]) => (
                    <div key={genreName} className="wrapped-genre-item">
                      <div className="wrapped-genre-head">
                        <span>{genreName}</span>
                        <strong className="mono-num">
                          {count} {count === 1 ? "title" : "titles"}
                        </strong>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${Math.round((count / maxGenreCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="empty-small">Collect games to map your genre DNA.</p>
                )}
              </div>

              <div className="wrapped-critique-row">
                <div>
                  <span>Your rating avg</span>
                  <strong className="mono-num">
                    {summary.personalRatedCount > 0
                      ? `★ ${summary.averagePersonalRating} / 5.0 (${summary.personalRatedCount} rated)`
                      : "No ratings yet"}
                  </strong>
                </div>
                <div>
                  <span>Catalog rating avg</span>
                  <strong className="mono-num">★ {summary.averageRating} / 5.0</strong>
                </div>
                <div>
                  <span>Journal reviews</span>
                  <strong className="mono-num">
                    {summary.journalCount} entries · {summary.journalAverage}/10 avg
                  </strong>
                </div>
              </div>
            </motion.div>
          )}

          {slide === 3 && (
            <motion.div
              key="slide-3"
              className="wrapped-slide"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            >
              <p className="wrapped-kicker">Ready to share</p>
              <h2 className="wrapped-slide-title">Your Shareable Vault Card</h2>

              <div className="wrapped-poster-preview">
                <div className="poster-head">
                  <div>
                    <span className="poster-eyebrow">GAMEVAULT WRAPPED {summary.year}</span>
                    <h3>{summary.archetypeTitle}</h3>
                  </div>
                  <span className="poster-owner">{summary.ownerName}</span>
                </div>

                <div className="poster-stats-strip">
                  <div>
                    <span>Hours</span>
                    <strong className="mono-num">{summary.totalHours}h</strong>
                  </div>
                  <div>
                    <span>Completed</span>
                    <strong className="mono-num">{summary.completedGames}</strong>
                  </div>
                  <div>
                    <span>Top genre</span>
                    <strong>{summary.topGenre}</strong>
                  </div>
                  <div>
                    <span>Goal</span>
                    <strong className="mono-num">
                      {summary.goalCompleted}/{summary.goalTarget}
                    </strong>
                  </div>
                </div>

                {summary.topGames.length > 0 && (
                  <div className="poster-top-three">
                    <span>Top titles</span>
                    <p>
                      {summary.topGames
                        .slice(0, 3)
                        .map((g) => `${g.title} (${g.hoursPlayed}h)`)
                        .join(" · ")}
                    </p>
                  </div>
                )}
              </div>

              <div className="wrapped-share-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={exporting}
                  onClick={() => {
                    void handleDownloadPng();
                  }}
                >
                  <Download size={15} className="accent-icon" />
                  {exporting ? "Rendering PNG..." : "Download high-res PNG"}
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    void handleCopySummary();
                  }}
                >
                  <Copy size={15} /> Copy text summary
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="wrapped-footer">
        <button
          type="button"
          className="outline-button"
          disabled={slide === 0}
          onClick={() => setSlide((prev) => Math.max(0, prev - 1))}
        >
          <ChevronLeft size={15} /> Previous
        </button>

        <span className="wrapped-step-label mono-num">
          {slide + 1} / {SLIDE_LABELS.length} · {SLIDE_LABELS[slide]}
        </span>

        {slide < SLIDE_LABELS.length - 1 ? (
          <button
            type="button"
            className="primary-button"
            onClick={() => setSlide((prev) => Math.min(SLIDE_LABELS.length - 1, prev + 1))}
          >
            Next <ChevronRight size={15} className="accent-icon" />
          </button>
        ) : (
          <button
            type="button"
            className="outline-button"
            onClick={() => setWrappedOpen(false)}
          >
            Done
          </button>
        )}
      </div>
    </ModalShell>
  );
}
