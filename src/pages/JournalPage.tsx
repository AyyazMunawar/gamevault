import { ArrowRight, ArrowUpDown, Plus, Search, X } from "lucide-react";
import { motion } from "motion/react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { GameCover } from "../components/GameCover";
import {
  AnimatedCounter,
  ModalShell,
  PREMIUM_EASE,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import type { Game, JournalEntry } from "../types/gamevault";
import { formatDisplayDate, getJournalAnalytics } from "../utils/analytics";

const todayIso = () => new Date().toISOString().slice(0, 10);

export function JournalPage() {
  const {
    allGames,
    gamesById,
    collectionGames,
    journalEntries,
    draftJournalGameId,
    clearDraftJournalGameId,
    openGameDetails,
    saveJournalEntry,
    deleteJournalEntry,
  } = useVault();

  const [query, setQuery] = useState("");
  const [gameFilter, setGameFilter] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [dateRange, setDateRange] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [timelineOldestFirst, setTimelineOldestFirst] = useState(false);

  // Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryGameId, setEntryGameId] = useState("");
  const [entryType, setEntryType] = useState<"journal" | "review">("journal");
  const [entryDate, setEntryDate] = useState(todayIso());
  const [entryTitle, setEntryTitle] = useState("");
  const [entryContent, setEntryContent] = useState("");
  const [entryRating, setEntryRating] = useState(8);
  const [entryHours, setEntryHours] = useState("1");
  const [entryMoment, setEntryMoment] = useState("");
  const [entryTags, setEntryTags] = useState("");

  // Reader Modal State (track by ID so edits/deletes never leave stale data)
  const [readerEntryId, setReaderEntryId] = useState<string | null>(null);

  const selectableGames = useMemo(() => {
    const map = new Map<string, Game>();
    for (const game of collectionGames) {
      map.set(game.id, game);
    }
    for (const entry of journalEntries) {
      const target = gamesById.get(entry.gameId);
      if (target) map.set(target.id, target);
    }
    if (draftJournalGameId) {
      const target = gamesById.get(draftJournalGameId);
      if (target) map.set(target.id, target);
    }
    if (entryGameId) {
      const target = gamesById.get(entryGameId);
      if (target) map.set(target.id, target);
    }
    return map.size > 0 ? [...map.values()] : allGames.slice(0, 30);
  }, [allGames, gamesById, collectionGames, journalEntries, draftJournalGameId, entryGameId]);

  useEffect(() => {
    if (gameFilter !== "all" && !selectableGames.some((g) => g.id === gameFilter)) {
      setGameFilter("all");
    }
  }, [gameFilter, selectableGames]);

  const openEditor = useCallback(
    (entry?: JournalEntry, preselectedGameId?: string) => {
      setEditingId(entry?.id || null);
      setEntryGameId(entry?.gameId || preselectedGameId || selectableGames[0]?.id || "");
      setEntryType(entry?.entryType || "journal");
      setEntryDate(entry?.date || todayIso());
      setEntryTitle(entry?.title || "");
      setEntryContent(entry?.content || "");
      setEntryRating(entry?.personalRating || 8);
      setEntryHours(String(entry?.hoursPlayed ?? 1));
      setEntryMoment(entry?.memorableMoment || "");
      setEntryTags((entry?.tags || []).join(", "));
      setEditorOpen(true);
    },
    [selectableGames]
  );

  // Auto-open editor when navigated from Game Details "Log journal entry"
  useEffect(() => {
    if (!draftJournalGameId) return;
    openEditor(undefined, draftJournalGameId);
    clearDraftJournalGameId();
  }, [draftJournalGameId, openEditor, clearDraftJournalGameId]);

  const stats = useMemo(
    () => getJournalAnalytics(journalEntries, gamesById),
    [journalEntries, gamesById]
  );

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const maxAgeMs = dateRange === "all" ? Infinity : Number(dateRange) * 86400000;

    return [...journalEntries]
      .filter((entry) => {
        const game = gamesById.get(entry.gameId);
        const haystack = `${entry.title} ${entry.content} ${entry.memorableMoment || ""} ${entry.tags.join(" ")} ${game?.title || ""}`.toLowerCase();
        const matchesQuery = !q || haystack.includes(q);
        const matchesGame = gameFilter === "all" || entry.gameId === gameFilter;
        const matchesRating = Number(entry.personalRating) >= minRating;
        const entryTs = new Date(`${entry.date}T12:00:00`).getTime();
        const withinDate =
          dateRange === "all" || (Number.isFinite(entryTs) && now - entryTs <= maxAgeMs);
        return matchesQuery && matchesGame && matchesRating && withinDate;
      })
      .sort((a, b) =>
        sortOrder === "newest"
          ? b.date.localeCompare(a.date)
          : a.date.localeCompare(b.date)
      );
  }, [journalEntries, gamesById, query, gameFilter, minRating, dateRange, sortOrder]);

  const reviews = useMemo(
    () =>
      journalEntries
        .filter((entry) => entry.entryType === "review")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [journalEntries]
  );

  const timeline = useMemo(() => {
    const entryItems = journalEntries.map((entry) => ({
      id: `entry-${entry.id}`,
      date: entry.date,
      title: entry.title,
      detail: `${gamesById.get(entry.gameId)?.title || "Unknown game"} · ${
        entry.entryType === "review" ? "Personal review" : "Journal entry"
      }`,
      entryId: entry.id as string | null,
      gameId: entry.gameId,
    }));

    const milestoneItems = collectionGames
      .filter((g) => g.status === "completed" || g.status === "playing")
      .map((g) => ({
        id: `milestone-${g.id}`,
        date: g.dateAdded,
        title: g.status === "completed" ? `${g.title} completed` : `${g.title} in progress`,
        detail: g.status === "completed" ? "Collection milestone" : "Active playthrough",
        entryId: null as string | null,
        gameId: g.id,
      }));

    return [...entryItems, ...milestoneItems].sort((a, b) =>
      timelineOldestFirst
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)
    );
  }, [journalEntries, collectionGames, gamesById, timelineOldestFirst]);

  const handleSaveEntry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!entryGameId || !entryTitle.trim() || !entryContent.trim()) return;

    saveJournalEntry(
      {
        gameId: entryGameId,
        entryType,
        title: entryTitle.trim(),
        content: entryContent.trim(),
        personalRating: Number(entryRating),
        hoursPlayed: Math.max(0, Number(entryHours) || 0),
        date: entryDate,
        memorableMoment: entryMoment.trim(),
        tags: entryTags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      },
      editingId
    );
    setEditorOpen(false);
  };

  const readerEntry = useMemo(
    () =>
      readerEntryId
        ? journalEntries.find((entry) => entry.id === readerEntryId) || null
        : null,
    [journalEntries, readerEntryId]
  );
  const activeReaderGame = readerEntry ? gamesById.get(readerEntry.gameId) || null : null;

  return (
    <section className="page-content" aria-labelledby="journal-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>A record of the journey</span>
            <span aria-hidden="true">·</span>
            <span>Personal archive</span>
          </p>
          <h1 id="journal-title" className="page-title">
            Gaming <em>Journal.</em>
          </h1>
          <p className="page-intro">
            Keep the moments, reviews, and small discoveries that make every playthrough yours.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          className="primary-button"
          onClick={() => openEditor()}
        >
          <Plus size={16} className="accent-icon" /> New entry
        </motion.button>
      </div>

      {/* 6 Journal KPI Stats */}
      <StaggerGroup className="journal-stats">
        <StaggerItem>
          <article className="journal-stat accent">
            <span>Journal entries</span>
            <strong>
              <AnimatedCounter value={stats.total} />
            </strong>
            <small>Moments captured</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="journal-stat">
            <span>Hours recorded</span>
            <strong>
              <AnimatedCounter
                value={stats.totalHours}
                decimals={Number.isInteger(stats.totalHours) ? 0 : 1}
                suffix="h"
              />
            </strong>
            <small>Logged across entries</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="journal-stat">
            <span>Average rating</span>
            <strong>{stats.averageRating}/10</strong>
            <small>Your personal score</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="journal-stat">
            <span>Games reviewed</span>
            <strong>
              <AnimatedCounter value={stats.reviewedGames} />
            </strong>
            <small>Unique titles reviewed</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="journal-stat">
            <span>Most mentioned</span>
            <strong title={stats.mostMentioned}>{stats.mostMentioned}</strong>
            <small>Top game in notes</small>
          </article>
        </StaggerItem>
        <StaggerItem>
          <article className="journal-stat">
            <span>Recent activity</span>
            <strong>{stats.recentDate}</strong>
            <small>Last journal entry</small>
          </article>
        </StaggerItem>
      </StaggerGroup>

      <div className="journal-layout">
        <div className="journal-main">
          <section aria-labelledby="entries-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Your voice</p>
                <h2 id="entries-title">Recent entries</h2>
              </div>
              <span className="section-meta">
                {filteredEntries.length} {filteredEntries.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            <div className="journal-toolbar">
              <div className="journal-search">
                <Search className="search-icon" size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search entries, games, or tags..."
                  aria-label="Search your journal"
                />
                {query && (
                  <button
                    type="button"
                    className="clear-input-btn"
                    onClick={() => setQuery("")}
                    aria-label="Clear journal search"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <select
                value={gameFilter}
                onChange={(event) => setGameFilter(event.target.value)}
                aria-label="Filter by game"
              >
                <option value="all">All games</option>
                {selectableGames.map((game) => (
                  <option key={game.id} value={game.id}>
                    {game.title}
                  </option>
                ))}
              </select>

              <select
                value={minRating}
                onChange={(event) => setMinRating(Number(event.target.value))}
                aria-label="Filter by rating"
              >
                <option value={0}>Any rating</option>
                <option value={8}>8+ rating</option>
                <option value={9}>9+ rating</option>
                <option value={10}>10 rating</option>
              </select>

              <select
                value={dateRange}
                onChange={(event) => setDateRange(event.target.value)}
                aria-label="Filter by date"
              >
                <option value="all">Any date</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="365">Last year</option>
              </select>

              <select
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value as "newest" | "oldest")}
                aria-label="Sort entries"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>

            {filteredEntries.length > 0 ? (
              <div className="journal-entries">
                {filteredEntries.map((entry) => {
                  const game = gamesById.get(entry.gameId);
                  return (
                    <motion.article
                      key={entry.id}
                      layout
                      className="journal-entry-card"
                      tabIndex={0}
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.16, ease: PREMIUM_EASE }}
                      onClick={() => setReaderEntryId(entry.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setReaderEntryId(entry.id);
                        }
                      }}
                    >
                      <div className="journal-cover">
                        <GameCover
                          src={game?.cover || ""}
                          fallbackSrc={game?.headerImage}
                          alt={`${game?.title || "Game"} artwork`}
                          title={game?.title || "Journal"}
                          genre={game?.genre}
                        />
                      </div>

                      <div className="journal-card-body">
                        <div className="journal-card-kicker">
                          <span>{game?.title || "Unknown game"}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {entry.entryType === "review"
                              ? "Personal review"
                              : formatDisplayDate(entry.date)}
                          </span>
                        </div>
                        <h3>{entry.title}</h3>
                        <p>{entry.content}</p>
                        <div className="journal-card-footer">
                          <strong className="journal-rating">
                            ★ {entry.personalRating}/10
                          </strong>
                          <span aria-hidden="true">·</span>
                          <span>{formatDisplayDate(entry.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.hoursPlayed}h logged</span>
                          {entry.tags.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{entry.tags.slice(0, 3).join(", ")}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="journal-card-actions">
                        <button
                          type="button"
                          className="text-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditor(entry);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="danger-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            deleteJournalEntry(entry.id);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-panel">
                <h3>
                  {journalEntries.length
                    ? "No entries match those filters."
                    : "Your story is waiting."}
                </h3>
                <p>
                  {journalEntries.length
                    ? "Try a different search, game, rating, or date range."
                    : "Write down your next gaming session while it is still fresh."}
                </p>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    if (journalEntries.length) {
                      setQuery("");
                      setGameFilter("all");
                      setMinRating(0);
                      setDateRange("all");
                    } else {
                      openEditor();
                    }
                  }}
                >
                  {journalEntries.length ? "Clear filters" : "Write an entry →"}
                </button>
              </div>
            )}
          </section>

          {/* Gaming Timeline */}
          <section className="section-block" aria-labelledby="timeline-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">The long view</p>
                <h2 id="timeline-title">Gaming timeline</h2>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => setTimelineOldestFirst((prev) => !prev)}
              >
                {timelineOldestFirst ? "Newest first" : "Oldest first"}{" "}
                <ArrowUpDown size={14} />
              </button>
            </div>

            {timeline.length > 0 ? (
              <div className="journal-timeline">
                {timeline.map((item) => (
                  <div key={item.id} className="timeline-item">
                    <time className="timeline-date">{formatDisplayDate(item.date)}</time>
                    <div className="timeline-content">
                      <strong>
                        <button
                          type="button"
                          className="timeline-entry-link"
                          onClick={() =>
                            item.entryId
                              ? setReaderEntryId(item.entryId)
                              : openGameDetails(item.gameId)
                          }
                        >
                          {item.title}
                        </button>
                      </strong>
                      <span>{item.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-small">
                Your timeline will appear as you play and write entries.
              </p>
            )}
          </section>
        </div>

        {/* Sidebar: Personal Reviews + Writing Prompt */}
        <aside className="journal-sidebar">
          <section className="journal-side-panel">
            <div className="section-heading">
              <div>
                <p className="section-kicker">Personal reviews</p>
                <h2>Reviews</h2>
              </div>
              <span className="section-meta">{reviews.length}</span>
            </div>

            {reviews.length > 0 ? (
              <div>
                {reviews.slice(0, 5).map((entry) => {
                  const game = gamesById.get(entry.gameId);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className="review-item"
                      onClick={() => setReaderEntryId(entry.id)}
                    >
                      <span className="review-thumb">
                        <GameCover
                          src={game?.cover || ""}
                          fallbackSrc={game?.headerImage}
                          alt={`${game?.title || "Game"} artwork`}
                          title={game?.title || "Game"}
                          genre={game?.genre}
                        />
                      </span>
                      <div className="review-item-copy">
                        <strong>{game?.title || "Unknown game"}</strong>
                        <span>★ {entry.personalRating}/10</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="empty-small">Your first review is still waiting.</p>
            )}
          </section>

          <section className="journal-side-panel journal-prompt">
            <p className="section-kicker">A small ritual</p>
            <h3>Leave a note for your future self.</h3>
            <p>Some sessions deserve more than a completion percentage.</p>
            <button
              type="button"
              className="text-button"
              onClick={() => openEditor()}
            >
              Open journal editor <ArrowRight size={14} />
            </button>
          </section>
        </aside>
      </div>

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>
          {stats.total ? `Last entry ${stats.recentDate}` : "Saved locally"}
        </span>
      </footer>

      {/* Animated Journal Editor Modal */}
      <ModalShell
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        labelledBy="editorModalTitle"
        cardClassName="modal-card modal-card-wide"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker">Personal archive</p>
            <h2 id="editorModalTitle">
              {editingId ? "Edit journal entry" : "New journal entry"}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setEditorOpen(false)}
            aria-label="Close journal editor"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveEntry}>
          <label className="form-field">
            Game
            <select
              required
              value={entryGameId}
              onChange={(event) => setEntryGameId(event.target.value)}
            >
              {selectableGames.map((game) => (
                <option key={game.id} value={game.id}>
                  {game.title}
                </option>
              ))}
            </select>
          </label>

          <div className="form-row">
            <label className="form-field">
              Entry type
              <select
                value={entryType}
                onChange={(event) =>
                  setEntryType(event.target.value as "journal" | "review")
                }
              >
                <option value="journal">Journal entry</option>
                <option value="review">Personal review</option>
              </select>
            </label>

            <label className="form-field">
              Entry date
              <input
                type="date"
                required
                value={entryDate}
                onChange={(event) => setEntryDate(event.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            Entry title
            <input
              type="text"
              required
              maxLength={80}
              value={entryTitle}
              onChange={(event) => setEntryTitle(event.target.value)}
              placeholder="What stayed with you?"
            />
          </label>

          <label className="form-field">
            Your experience
            <textarea
              rows={6}
              required
              value={entryContent}
              onChange={(event) => setEntryContent(event.target.value)}
              placeholder="Write about the session, the feeling, the details..."
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              <div className="form-field-header">
                <span>Personal rating</span>
                <output className="mono-num">{entryRating} / 10</output>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={entryRating}
                onChange={(event) => setEntryRating(Number(event.target.value))}
              />
            </label>

            <label className="form-field">
              Hours played
              <input
                type="number"
                min={0}
                step={0.5}
                value={entryHours}
                onChange={(event) => setEntryHours(event.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span>
              Memorable moment <span className="field-optional">(optional)</span>
            </span>
            <input
              type="text"
              maxLength={160}
              value={entryMoment}
              onChange={(event) => setEntryMoment(event.target.value)}
              placeholder="A scene, line, or discovery..."
            />
          </label>

          <label className="form-field">
            <span>
              Tags <span className="field-optional">(comma separated)</span>
            </span>
            <input
              type="text"
              value={entryTags}
              onChange={(event) => setEntryTags(event.target.value)}
              placeholder="story, atmosphere, exploration"
            />
          </label>

          <div className={`modal-actions ${editingId ? "modal-actions-split" : ""}`}>
            {editingId && (
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  deleteJournalEntry(editingId);
                  setEditorOpen(false);
                }}
              >
                Delete entry
              </button>
            )}

            <div className="modal-actions-group">
              <button
                type="button"
                className="text-button"
                onClick={() => setEditorOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                Save entry <ArrowRight size={15} className="accent-icon" />
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      {/* Animated Journal Reader Modal */}
      <ModalShell
        open={Boolean(readerEntry)}
        onClose={() => setReaderEntryId(null)}
        labelledBy="readerModalTitle"
        cardClassName="modal-card reader-card"
      >
        {readerEntry && (
          <>
            <div className="reader-cover">
              <GameCover
                src={activeReaderGame?.headerImage || activeReaderGame?.cover || ""}
                fallbackSrc={activeReaderGame?.cover}
                alt={`${activeReaderGame?.title || "Game"} artwork`}
                title={activeReaderGame?.title || "Journal"}
                genre={activeReaderGame?.genre}
              />
              <button
                type="button"
                className="icon-button reader-close"
                onClick={() => setReaderEntryId(null)}
                aria-label="Close journal reader"
              >
                <X size={18} />
              </button>
            </div>

            <div className="reader-body">
              <p className="section-kicker">
                {activeReaderGame?.title || "Unknown game"} ·{" "}
                {readerEntry.entryType === "review" ? "Personal review" : "Journal entry"}
              </p>
              <h2 id="readerModalTitle">{readerEntry.title}</h2>
              <div className="reader-meta">
                <span>
                  ★ <strong>{readerEntry.personalRating}/10</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatDisplayDate(readerEntry.date)}</span>
                <span aria-hidden="true">·</span>
                <span>{readerEntry.hoursPlayed}h recorded</span>
              </div>

              <p className="reader-content">{readerEntry.content}</p>

              {readerEntry.memorableMoment && (
                <div className="reader-moment">
                  <strong>Memorable moment:</strong> {readerEntry.memorableMoment}
                </div>
              )}

              {readerEntry.tags.length > 0 && (
                <p className="reader-tags">Tags: {readerEntry.tags.join(" · ")}</p>
              )}

              <div className="modal-actions modal-actions-split">
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => {
                    deleteJournalEntry(readerEntry.id);
                    setReaderEntryId(null);
                  }}
                >
                  Delete entry
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    const target = readerEntry;
                    setReaderEntryId(null);
                    openEditor(target);
                  }}
                >
                  Edit entry
                </button>
              </div>
            </div>
          </>
        )}
      </ModalShell>
    </section>
  );
}
