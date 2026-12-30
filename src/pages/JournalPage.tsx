import { Plus } from "lucide-react";
import { motion } from "motion/react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import type { Game, JournalEntry } from "../types/gamevault";
import { getJournalAnalytics } from "../utils/analytics";
import { JournalEditorModal } from "./journal/JournalEditorModal";
import { JournalEntryCard } from "./journal/JournalEntryCard";
import { JournalReaderModal } from "./journal/JournalReaderModal";
import { JournalSidebar } from "./journal/JournalSidebar";
import { JournalStats } from "./journal/JournalStats";
import { JournalTimeline } from "./journal/JournalTimeline";
import { JournalToolbar } from "./journal/JournalToolbar";

const todayIso = () => new Date().toISOString().slice(0, 10);

export function JournalPage() {
  const {
    allGames,
    gamesById,
    collectionGames,
    journalEntries,
    startedAt,
    finishedAt,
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

    // Only real dates belong on the timeline: the started/finished
    // maps (or a custom game's real added date). Catalog games have
    // no added date, so undated milestones are omitted, not faked.
    const milestoneItems = collectionGames
      .filter((g) => g.status === "completed" || g.status === "playing")
      .map((g) => ({
        id: `milestone-${g.id}`,
        date:
          (g.status === "completed" ? finishedAt[g.id] : startedAt[g.id]) ||
          (g.id.startsWith("custom-") ? g.dateAdded : ""),
        title: g.status === "completed" ? `${g.title} completed` : `${g.title} in progress`,
        detail: g.status === "completed" ? "Collection milestone" : "Active playthrough",
        entryId: null as string | null,
        gameId: g.id,
      }))
      .filter((item) => item.date);

    return [...entryItems, ...milestoneItems].sort((a, b) =>
      timelineOldestFirst
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date)
    );
  }, [journalEntries, collectionGames, gamesById, startedAt, finishedAt, timelineOldestFirst]);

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
      <JournalStats stats={stats} />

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

            <JournalToolbar
              query={query}
              onQueryChange={setQuery}
              gameFilter={gameFilter}
              onGameFilterChange={setGameFilter}
              selectableGames={selectableGames}
              minRating={minRating}
              onMinRatingChange={setMinRating}
              dateRange={dateRange}
              onDateRangeChange={setDateRange}
              sortOrder={sortOrder}
              onSortOrderChange={setSortOrder}
            />

            {filteredEntries.length > 0 ? (
              <div className="journal-entries">
                {filteredEntries.map((entry) => (
                  <JournalEntryCard
                    key={entry.id}
                    entry={entry}
                    game={gamesById.get(entry.gameId)}
                    onOpen={setReaderEntryId}
                    onEdit={openEditor}
                    onDelete={deleteJournalEntry}
                  />
                ))}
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
          <JournalTimeline
            items={timeline}
            oldestFirst={timelineOldestFirst}
            onToggleOrder={() => setTimelineOldestFirst((prev) => !prev)}
            onOpenEntry={setReaderEntryId}
            onOpenGame={openGameDetails}
          />
        </div>

        {/* Sidebar: Personal Reviews + Writing Prompt */}
        <JournalSidebar
          reviews={reviews}
          gamesById={gamesById}
          onOpenEntry={setReaderEntryId}
          onNewEntry={() => openEditor()}
        />
      </div>

      <footer className="page-footer">
        <span>GameVault · Your collection, your story.</span>
        <span>
          {stats.total ? `Last entry ${stats.recentDate}` : "Saved locally"}
        </span>
      </footer>

      {/* Animated Journal Editor Modal */}
      <JournalEditorModal
        open={editorOpen}
        editingId={editingId}
        selectableGames={selectableGames}
        gameId={entryGameId}
        onGameIdChange={setEntryGameId}
        type={entryType}
        onTypeChange={setEntryType}
        date={entryDate}
        onDateChange={setEntryDate}
        title={entryTitle}
        onTitleChange={setEntryTitle}
        content={entryContent}
        onContentChange={setEntryContent}
        rating={entryRating}
        onRatingChange={setEntryRating}
        hours={entryHours}
        onHoursChange={setEntryHours}
        moment={entryMoment}
        onMomentChange={setEntryMoment}
        tags={entryTags}
        onTagsChange={setEntryTags}
        onClose={() => setEditorOpen(false)}
        onSubmit={handleSaveEntry}
        onDelete={() => {
          if (editingId) deleteJournalEntry(editingId);
          setEditorOpen(false);
        }}
      />

      {/* Animated Journal Reader Modal */}
      <JournalReaderModal
        entry={readerEntry}
        game={activeReaderGame}
        onClose={() => setReaderEntryId(null)}
        onDelete={(entryId) => {
          deleteJournalEntry(entryId);
          setReaderEntryId(null);
        }}
        onEdit={(entry) => {
          setReaderEntryId(null);
          openEditor(entry);
        }}
      />
    </section>
  );
}
