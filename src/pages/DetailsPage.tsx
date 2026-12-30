import { ArrowLeft, ArrowRight } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { AmbientBackdrop } from "../components/AmbientBackdrop";
import { useVault } from "../context/VaultContext";
import { getMediaForGame } from "../data/gameMedia";
import { fetchGameScreenshots } from "../utils/gameImages";
import { relatedGames as findRelatedGames } from "../utils/recommendations";
import type { ScreenshotItem } from "../types/gamevault";
import type { ActivePage, GameStatus } from "../types/gamevault";
import { DetailHero } from "./details/DetailHero";
import { GallerySection } from "./details/GallerySection";
import { GameInfoSection } from "./details/GameInfoSection";
import { LightboxModal } from "./details/LightboxModal";
import { MilestonesSection } from "./details/MilestonesSection";
import { PriceEstimateSection } from "./details/PriceEstimateSection";
import { ProgressPanel } from "./details/ProgressPanel";
import { RelatedGamesSection } from "./details/RelatedGamesSection";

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
  profile: "profile",
};

export function DetailsPage() {
  const {
    vaultData,
    deleteCustomGame,
    renameCustomGame,
    allGames,
    catalogReady,
    ensureCatalogLoaded,
    gamesById,
    selectedGameId,
    previousPage,
    favoriteIds,
    notesByGame,
    shelves,
    personalRatings,
    startedAt,
    finishedAt,
    ownedPlatform,
    tagsByGame,
    setPersonalRating,
    setStartedAt,
    setFinishedAt,
    setOwnedPlatform,
    setGameTags,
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
  const [renameDraft, setRenameDraft] = useState("");

  useEffect(() => {
    if (game) {
      setNotesDraft(notesByGame[game.id] || "");
      setHoursDraft(String(game.hoursPlayed || 0));
      setSavedLabel("Saved");
      setLightboxIndex(null);
      setNewMilestoneText("");
      setRenameDraft(game.title);
    }
    // Only reset draft when switching to a different game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);

  // A deep-linked game may live in the lazy catalog chunk: load it on demand
  // instead of reporting the game as not found while the catalog is pending.
  useEffect(() => {
    if (selectedGameId && !game && !catalogReady) {
      void ensureCatalogLoaded().catch(() => []);
    }
  }, [selectedGameId, game, catalogReady, ensureCatalogLoaded]);

  const media = useMemo(() => (game ? getMediaForGame(game) : null), [game]);
  const artworkScreenshots = media?.screenshots || [];

  // Real per-game Steam screenshots (1920x1080) via /api/screenshots;
  // artwork variants stay as fallback while loading / when unavailable.
  const [realScreenshots, setRealScreenshots] = useState<ScreenshotItem[]>([]);
  const [screenshotsLoading, setScreenshotsLoading] = useState(false);
  const steamAppId = game?.steamAppId;
  const gameTitle = game?.title;
  useEffect(() => {
    setRealScreenshots([]);
    if (!steamAppId) {
      setScreenshotsLoading(false);
      return;
    }
    let cancelled = false;
    setScreenshotsLoading(true);
    void fetchGameScreenshots(steamAppId).then((shots) => {
      if (cancelled) return;
      setRealScreenshots(
        shots.map((shot, i) => ({
          src: shot.full,
          thumb: shot.thumb,
          alt: `${gameTitle} screenshot ${i + 1}`,
        }))
      );
      setScreenshotsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [steamAppId, gameTitle]);

  const screenshots =
    realScreenshots.length > 0 ? realScreenshots : artworkScreenshots;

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

  // Related by genre + same real developer + era + rating, so a
  // FromSoftware action game can surface next to an RPG from the
  // same studio instead of only same-genre titles.
  const relatedGames = useMemo(() => {
    if (!game) return [];
    return findRelatedGames(allGames, game, 4);
  }, [allGames, game]);

  if (!game) {
    if (!catalogReady) {
      return (
        <section className="page-content">
          <div className="empty-panel empty-panel-spaced">
            <h3>Loading game…</h3>
            <p>The full catalog is still loading. This game will appear in a moment.</p>
          </div>
        </section>
      );
    }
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
          <button
            type="button"
            className="outline-button"
            onClick={() => navigate("overview")}
          >
            Return to overview <ArrowRight size={15} />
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

  const handleAddMilestone = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newMilestoneText.trim()) return;
    addGameMilestone(game.id, newMilestoneText);
    setNewMilestoneText("");
  };

  const handleStatusChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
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
  };

  const handleProgressChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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
  };

  const handleHoursChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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
  };

  const handleHoursBlur = () => {
    const normalized = Math.max(0, Number(hoursDraft) || 0);
    setHoursDraft(String(normalized));
    updateGameRecord(game.id, { hoursPlayed: normalized }, true);
    setSavedLabel("Saved");
  };

  const handleNotesChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNotesDraft(event.target.value);
    setSavedLabel("Unsaved");
  };

  const handleSaveNotes = () => {
    updateGameRecord(game.id, { notes: notesDraft }, true);
    setSavedLabel("Saved");
    showToast("Personal notes saved.");
  };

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
      <DetailHero
        game={game}
        heroArtSrc={heroArtSrc}
        isFavorite={isFavorite}
        onToggleCollection={toggleCollection}
        onToggleFavorite={toggleFavorite}
        onOpenJournal={openJournalForGame}
        onOpenCompare={openCompareWithGame}
      />

      {/* Details Main + Sticky Progress Sidebar */}
      <div className="details-layout">
        <div className="details-main">
          <GameInfoSection game={game} />
          <PriceEstimateSection game={game} />

          {/* Per-Game Milestone Checklist */}
          <MilestonesSection
            gameId={game.id}
            items={milestonesByGame[game.id] || []}
            newMilestoneText={newMilestoneText}
            onNewMilestoneTextChange={setNewMilestoneText}
            onAddMilestone={handleAddMilestone}
            onToggleMilestone={toggleGameMilestone}
            onDeleteMilestone={deleteGameMilestone}
            onApplyDefaultMilestones={applyDefaultMilestones}
            onSyncProgress={syncProgressFromMilestones}
          />

          <GallerySection
            game={game}
            screenshots={screenshots}
            loading={screenshotsLoading && realScreenshots.length === 0}
            isArtworkFallback={
              !screenshotsLoading && realScreenshots.length === 0
            }
            onOpenScreenshot={setLightboxIndex}
          />

          <RelatedGamesSection
            relatedGames={relatedGames}
            onOpenGame={openGameDetails}
          />

          {vaultData.customGames.some((g) => g.id === game.id) && (
            <section
              className="details-section"
              aria-labelledby="custom-game-title"
            >
              <p className="section-kicker">Your entry</p>
              <h2 id="custom-game-title" className="details-section-heading">
                Manage this game
              </h2>
              <p className="phasef-note">
                This game was added by you or registered from Steam search,
                so it can be renamed or deleted. Deleting also removes it
                from your collection, favorites, tier list, shelves, and
                journal.
              </p>
              <div className="detail-actions phasef-actions">
                {game.id.startsWith("custom-") && (
                  <>
                    <input
                      type="text"
                      value={renameDraft}
                      onChange={(event) => setRenameDraft(event.target.value)}
                      aria-label="Game title"
                      maxLength={120}
                    />
                    <button
                      type="button"
                      className="outline-button"
                      disabled={
                        !renameDraft.trim() || renameDraft.trim() === game.title
                      }
                      onClick={() => renameCustomGame(game.id, renameDraft)}
                    >
                      Rename
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete ${game.title}? This removes the game and its journal entries, tier/shelf placements, and records. This cannot be undone.`
                      )
                    ) {
                      deleteCustomGame(game.id);
                      navigate("collection");
                    }
                  }}
                >
                  Delete game
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Sticky Personal Progress Panel */}
        <ProgressPanel
          game={game}
          savedLabel={savedLabel}
          selectStatusValue={selectStatusValue}
          hoursDraft={hoursDraft}
          notesDraft={notesDraft}
          shelves={shelves}
          personalRating={personalRatings[game.id] ?? null}
          startedAt={startedAt[game.id] ?? ""}
          finishedAt={finishedAt[game.id] ?? ""}
          ownedPlatform={ownedPlatform[game.id] ?? ""}
          tags={tagsByGame[game.id] ?? []}
          onPersonalRatingChange={(rating) => setPersonalRating(game.id, rating)}
          onStartedAtChange={(date) => setStartedAt(game.id, date)}
          onFinishedAtChange={(date) => setFinishedAt(game.id, date)}
          onOwnedPlatformChange={(platform) => setOwnedPlatform(game.id, platform)}
          onTagsChange={(tags) => setGameTags(game.id, tags)}
          onStatusChange={handleStatusChange}
          onProgressChange={handleProgressChange}
          onHoursChange={handleHoursChange}
          onHoursBlur={handleHoursBlur}
          onNotesChange={handleNotesChange}
          onSaveNotes={handleSaveNotes}
          onManageShelves={() => navigate("tierlist")}
          onToggleShelf={toggleGameInShelf}
        />
      </div>

      <footer className="page-footer">
        <span>GameVault · {game.title}</span>
        <span>Saved on this device</span>
      </footer>

      {/* Animated Screenshot Lightbox */}
      <LightboxModal
        game={game}
        screenshots={screenshots}
        lightboxIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onPrevious={() =>
          setLightboxIndex((prev) =>
            prev === null ? null : (prev - 1 + screenshots.length) % screenshots.length
          )
        }
        onNext={() =>
          setLightboxIndex((prev) =>
            prev === null ? null : (prev + 1) % screenshots.length
          )
        }
      />
    </section>
  );
}
