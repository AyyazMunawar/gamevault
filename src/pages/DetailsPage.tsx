import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListChecks,
  Minus,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useEffect, useMemo, useState } from "react";
import { AmbientBackdrop } from "../components/AmbientBackdrop";
import { GameCover } from "../components/GameCover";
import { ModalShell, PREMIUM_EASE } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import { getMediaForGame } from "../data/gameMedia";
import type { ActivePage, GameStatus } from "../types/gamevault";
import { formatReviewLabel } from "../utils/analytics";

const BACK_LABELS: Record<ActivePage, string> = {
  overview: "overview",
  explore: "explore",
  collection: "collection",
  tierlist: "tier list",
  discover: "play next & compare",
  details: "explore",
  journal: "journal",
  statistics: "statistics",
  data: "settings",
};

export function DetailsPage() {
  const {
    allGames,
    gamesById,
    selectedGameId,
    previousPage,
    favoriteIds,
    notesByGame,
    shelves,
    milestonesByGame,
    navigate,
    openGameDetails,
    openJournalForGame,
    openCompareWithGame,
    toggleCollection,
    toggleFavorite,
    toggleGameInShelf,
    updateGameRecord,
    addGameMilestone,
    toggleGameMilestone,
    deleteGameMilestone,
    applyDefaultMilestones,
    syncProgressFromMilestones,
    showToast,
  } = useVault();

  const game = selectedGameId ? gamesById.get(selectedGameId) || null : null;

  const [notesDraft, setNotesDraft] = useState("");
  const [hoursDraft, setHoursDraft] = useState("0");
  const [savedLabel, setSavedLabel] = useState("Saved");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [newMilestoneText, setNewMilestoneText] = useState("");

  useEffect(() => {
    if (game) {
      setNotesDraft(notesByGame[game.id] || "");
      setHoursDraft(String(game.hoursPlayed || 0));
      setSavedLabel("Saved");
      setLightboxIndex(null);
      setNewMilestoneText("");
    }
    // Only reset draft when switching to a different game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);

  const media = useMemo(() => (game ? getMediaForGame(game) : null), [game]);
  const screenshots = media?.screenshots || [];

  useEffect(() => {
    if (lightboxIndex === null || screenshots.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + screenshots.length) % screenshots.length
        );
      } else if (event.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % screenshots.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, screenshots.length]);

  const relatedGames = useMemo(() => {
    if (!game) return [];
    return allGames
      .filter((candidate) => candidate.id !== game.id && candidate.genre === game.genre)
      .sort((a, b) => b.rating - a.rating || (b.reviewCount || 0) - (a.reviewCount || 0))
      .slice(0, 4);
  }, [allGames, game]);

  if (!game) {
    return (
      <section className="page-content">
        <div className="empty-panel empty-panel-spaced">
          <h3>That game could not be found.</h3>
          <p>The link may be outdated, or the game is not present in your catalog.</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => navigate("explore")}
          >
            Return to explore <ArrowRight size={15} className="accent-icon" />
          </button>
        </div>
      </section>
    );
  }

  const isFavorite = favoriteIds.has(game.id);
  const selectStatusValue: GameStatus = game.inCollection ? game.status : "catalog";
  const backTarget = previousPage === "details" ? "explore" : previousPage;

  const heroArtSrc = game.steamAppId
    ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.steamAppId}/library_hero.jpg`
    : screenshots[0]?.src || game.cover;

  return (
    <section className="page-content ps-ambient-stage" aria-labelledby="detail-title">
      <AmbientBackdrop imageUrl={heroArtSrc} />
      <button
        type="button"
        className="back-link"
        onClick={() => navigate(backTarget)}
      >
        <ArrowLeft size={16} /> Back to {BACK_LABELS[backTarget]}
      </button>

      {/* Hero Banner */}
      <motion.section
        className="detail-hero"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: PREMIUM_EASE }}
      >
        <GameCover
          src={heroArtSrc}
          fallbackSrc={game.headerImage || game.cover}
          alt={`${game.title} backdrop`}
          title={game.title}
          genre={game.genre}
          className="detail-hero-bg"
          loading="eager"
        />

        <div className="detail-hero-content">
          <p className="detail-hero-eyebrow">
            {game.genre} · {game.releaseYear} ·{" "}
            {formatReviewLabel(game.reviewCount, "Curated pick")}
          </p>
          <h1 id="detail-title">{game.title}</h1>
          <p className="detail-hero-description">{game.description}</p>
          <div className="detail-hero-meta">
            <span>Released {game.releaseYear}</span>
            <span aria-hidden="true">·</span>
            <span>Developed by {game.developer}</span>
            <span aria-hidden="true">·</span>
            <span className="hero-rating">★ {game.rating.toFixed(1)} rating</span>
          </div>

          <div className="detail-actions">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              className={`primary-button ${game.inCollection ? "is-collected" : ""}`}
              onClick={() => toggleCollection(game.id)}
            >
              {game.inCollection ? (
                <>
                  Remove from collection <Minus size={15} />
                </>
              ) : (
                <>
                  Add to collection <ArrowRight size={15} />
                </>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              className={`outline-button ${isFavorite ? "is-favorite" : ""}`}
              onClick={() => toggleFavorite(game.id)}
            >
              <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
              {isFavorite ? "Favorited" : "Favorite"}
            </motion.button>

            <button
              type="button"
              className="outline-button"
              onClick={() => openJournalForGame(game.id)}
            >
              <BookOpen size={15} /> Log journal entry
            </button>

            <button
              type="button"
              className="outline-button"
              onClick={() => openCompareWithGame(game.id)}
            >
              <Scale size={15} /> Compare
            </button>
          </div>
        </div>
      </motion.section>

      {/* Details Main + Sticky Progress Sidebar */}
      <div className="details-layout">
        <div className="details-main">
          <section className="details-section">
            <p className="section-kicker">The story</p>
            <h2 className="details-section-heading">About the game</h2>
            <p className="details-about-text">{game.description}</p>
          </section>

          <section className="details-section">
            <div className="section-heading">
              <div>
                <p className="section-kicker">A closer look</p>
                <h2>Game information</h2>
              </div>
            </div>

            <div className="info-grid">
              <div className="info-cell">
                <span>Developer</span>
                <strong>{game.developer}</strong>
              </div>
              <div className="info-cell">
                <span>Publisher</span>
                <strong>{game.publisher || game.developer}</strong>
              </div>
              <div className="info-cell">
                <span>Release year</span>
                <strong className="tabular-nums">{game.releaseYear}</strong>
              </div>
              <div className="info-cell">
                <span>Available platforms</span>
                <strong>{(game.platforms || ["PC"]).join(" · ")}</strong>
              </div>
              <div className="info-cell">
                <span>Genre</span>
                <strong>{game.genre}</strong>
              </div>
              <div className="info-cell">
                <span>Community rating</span>
                <strong className="mono-num">★ {game.rating.toFixed(1)} / 5.0</strong>
              </div>
            </div>
          </section>

          {/* Per-Game Milestone Checklist */}
          <section className="details-section" aria-labelledby="milestones-heading">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Completion checklist</p>
                <h2 id="milestones-heading">Milestones &amp; objectives</h2>
              </div>
              {(() => {
                const items = milestonesByGame[game.id] || [];
                const doneCount = items.filter((m) => m.completed).length;
                const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
                return items.length > 0 ? (
                  <button
                    type="button"
                    className="outline-button milestone-sync-btn"
                    onClick={() => syncProgressFromMilestones(game.id)}
                  >
                    <RefreshCw size={13} /> Sync progress ({pct}%)
                  </button>
                ) : (
                  <button
                    type="button"
                    className="outline-button milestone-sync-btn"
                    onClick={() => applyDefaultMilestones(game.id)}
                  >
                    <ListChecks size={14} /> Load standard template
                  </button>
                );
              })()}
            </div>

            {(() => {
              const items = milestonesByGame[game.id] || [];
              const doneCount = items.filter((m) => m.completed).length;
              const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

              const handleAddMilestone = (event: React.FormEvent) => {
                event.preventDefault();
                if (!newMilestoneText.trim()) return;
                addGameMilestone(game.id, newMilestoneText);
                setNewMilestoneText("");
              };

              return (
                <div className="milestones-card">
                  {items.length > 0 && (
                    <>
                      <div className="milestone-summary-row">
                        <span>
                          {doneCount} of {items.length} objectives completed
                        </span>
                        <strong className="mono-num">{pct}%</strong>
                      </div>
                      <div className="progress-track">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <ul className="milestone-list">
                        {items.map((item) => (
                          <li
                            key={item.id}
                            className={`milestone-item ${item.completed ? "is-done" : ""}`}
                          >
                            <button
                              type="button"
                              className="milestone-check-btn"
                              onClick={() => toggleGameMilestone(game.id, item.id)}
                              aria-pressed={item.completed}
                            >
                              <span className="milestone-box" aria-hidden="true">
                                {item.completed && <Check size={12} />}
                              </span>
                              <span className="milestone-label">{item.label}</span>
                            </button>
                            <button
                              type="button"
                              className="milestone-delete-btn"
                              onClick={() => deleteGameMilestone(game.id, item.id)}
                              aria-label={`Remove milestone ${item.label}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <form className="milestone-add-form" onSubmit={handleAddMilestone}>
                    <input
                      type="text"
                      value={newMilestoneText}
                      onChange={(event) => setNewMilestoneText(event.target.value)}
                      placeholder="Add a custom milestone (e.g., Defeat final boss, 100% Platinum)..."
                      aria-label="New milestone objective"
                    />
                    <button type="submit" className="outline-button">
                      <Plus size={14} /> Add
                    </button>
                  </form>
                </div>
              );
            })()}
          </section>

          <section className="details-section">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Inside the world</p>
                <h2>Artwork &amp; Media</h2>
              </div>
              <span className="section-meta">Select an image to enlarge</span>
            </div>

            <div className="detail-gallery">
              {screenshots.map((shot, idx) => (
                <motion.button
                  key={`${shot.src}-${idx}`}
                  type="button"
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.16, ease: PREMIUM_EASE }}
                  className="gallery-item"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Open screenshot ${idx + 1}`}
                >
                  <GameCover
                    src={shot.src}
                    fallbackSrc={game.headerImage || game.cover}
                    alt={shot.alt}
                    title={game.title}
                    genre={game.genre}
                  />
                </motion.button>
              ))}
            </div>
          </section>

          {relatedGames.length > 0 && (
            <section className="details-section">
              <div className="section-heading">
                <div>
                  <p className="section-kicker">Keep exploring</p>
                  <h2>Top rated in {game.genre}</h2>
                </div>
              </div>

              <div className="related-grid">
                {relatedGames.map((related) => (
                  <motion.button
                    key={related.id}
                    type="button"
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.16, ease: PREMIUM_EASE }}
                    className="related-card"
                    onClick={() => openGameDetails(related.id)}
                  >
                    <GameCover
                      src={related.cover}
                      fallbackSrc={related.headerImage}
                      alt={`${related.title} artwork`}
                      title={related.title}
                      genre={related.genre}
                    />
                    <div className="related-card-copy">
                      <span>{related.genre}</span>
                      <h3>{related.title}</h3>
                      <strong>★ {related.rating.toFixed(1)}</strong>
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Personal Progress Panel */}
        <aside className="management-panel" aria-labelledby="progress-panel-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Your library</p>
              <h2 id="progress-panel-title">Personal progress</h2>
            </div>
            <span className="saved-indicator">{savedLabel}</span>
          </div>

          <label className="form-field">
            Status
            <select
              value={selectStatusValue}
              onChange={(event) => {
                const next = event.target.value as Exclude<GameStatus, "catalog">;
                updateGameRecord(
                  game.id,
                  {
                    status: next,
                    ...(next === "completed" ? { progress: 100 } : {}),
                  },
                  true
                );
                setSavedLabel("Saved");
                showToast("Game status saved.");
              }}
            >
              {!game.inCollection && (
                <option value="catalog" disabled>
                  Not in collection — choose status
                </option>
              )}
              <option value="backlog">Want to Play</option>
              <option value="playing">Currently Playing</option>
              <option value="completed">Completed</option>
              <option value="on-hold">On Hold</option>
              <option value="dropped">Dropped</option>
            </select>
          </label>

          <label className="form-field">
            <div className="form-field-header">
              <span>Completion</span>
              <output className="mono-num">{game.progress || 0}%</output>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={game.progress || 0}
              onChange={(event) => {
                const val = Number(event.target.value);
                updateGameRecord(
                  game.id,
                  {
                    progress: val,
                    ...(val === 100 ? { status: "completed" } : {}),
                  },
                  true
                );
                setSavedLabel("Saved");
              }}
            />
          </label>

          <label className="form-field">
            Hours played
            <input
              type="number"
              min={0}
              step={1}
              value={hoursDraft}
              onChange={(event) => {
                const raw = event.target.value;
                setHoursDraft(raw);
                if (raw !== "") {
                  updateGameRecord(
                    game.id,
                    { hoursPlayed: Math.max(0, Number(raw) || 0) },
                    true
                  );
                  setSavedLabel("Saved");
                }
              }}
              onBlur={() => {
                const normalized = Math.max(0, Number(hoursDraft) || 0);
                setHoursDraft(String(normalized));
                updateGameRecord(game.id, { hoursPlayed: normalized }, true);
                setSavedLabel("Saved");
              }}
            />
          </label>

          <label className="form-field">
            Personal notes
            <textarea
              rows={6}
              value={notesDraft}
              onChange={(event) => {
                setNotesDraft(event.target.value);
                setSavedLabel("Unsaved");
              }}
              placeholder="Leave a note for your future self..."
            />
          </label>

          <button
            type="button"
            className="outline-button save-notes-button"
            onClick={() => {
              updateGameRecord(game.id, { notes: notesDraft }, true);
              setSavedLabel("Saved");
              showToast("Personal notes saved.");
            }}
          >
            Save notes
          </button>

          {shelves.length > 0 && (
            <div className="detail-shelves-box">
              <div className="detail-shelves-head">
                <span>Custom shelves</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => navigate("tierlist")}
                >
                  Manage
                </button>
              </div>
              <div className="detail-shelves-list">
                {shelves.map((shelf) => {
                  const inShelf = shelf.gameIds.includes(game.id);
                  return (
                    <button
                      key={shelf.id}
                      type="button"
                      className={`detail-shelf-toggle ${inShelf ? "is-active" : ""}`}
                      onClick={() => toggleGameInShelf(shelf.id, game.id)}
                      aria-pressed={inShelf}
                    >
                      <span>{shelf.name}</span>
                      <span className="detail-shelf-check" aria-hidden="true">
                        {inShelf ? <Check size={13} /> : <Plus size={13} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      <footer className="page-footer">
        <span>GameVault · {game.title}</span>
        <span>Synced locally</span>
      </footer>

      {/* Animated Screenshot Lightbox */}
      <ModalShell
        open={lightboxIndex !== null && Boolean(screenshots[lightboxIndex])}
        onClose={() => setLightboxIndex(null)}
        ariaLabel="Screenshot viewer"
        cardClassName="lightbox-card"
      >
        {lightboxIndex !== null && screenshots[lightboxIndex] && (
          <>
            <button
              type="button"
              className="icon-button lightbox-close"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close screenshot viewer"
            >
              <X size={20} />
            </button>

            {screenshots.length > 1 && (
              <>
                <button
                  type="button"
                  className="lightbox-control previous"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + screenshots.length) % screenshots.length
                    )
                  }
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  className="lightbox-control next"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % screenshots.length)}
                  aria-label="Next screenshot"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}

            <figure>
              <GameCover
                src={screenshots[lightboxIndex].src}
                fallbackSrc={game.headerImage || game.cover}
                alt={screenshots[lightboxIndex].alt}
                title={game.title}
                genre={game.genre}
                loading="eager"
              />
              <figcaption className="tabular-nums">
                {lightboxIndex + 1} / {screenshots.length} · {game.title}
              </figcaption>
            </figure>
          </>
        )}
      </ModalShell>
    </section>
  );
}
