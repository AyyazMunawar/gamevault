import { useDeferredValue, useMemo, useState } from "react";
import { SegmentedPill } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import type { Game } from "../types/gamevault";
import {
  buildTasteProfile,
  playNextReason,
  recommendForYou,
  scoreRecommendation,
  weightedPickOrder,
} from "../utils/recommendations";
import { CompareSlotModal } from "./discover/CompareSlotModal";
import { ForYouSection } from "./discover/ForYouSection";
import { CompareWorkspace } from "./discover/CompareWorkspace";
import { PickerControls } from "./discover/PickerControls";
import { PickerSpotlight } from "./discover/PickerSpotlight";
import { ReleaseCalendar } from "./discover/ReleaseCalendar";
import {
  matchesEra,
  MOOD_OPTIONS,
  type PickerEra,
  type PickerMood,
  type PickerSource,
} from "./discover/pickerOptions";

export function DiscoverToolsPage() {
  const {
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
    favoriteIds,
    personalRatings,
    milestonesByGame,
    discoverTab,
    setDiscoverTab,
    comparePair,
    setComparePair,
    openGameDetails,
    openCompareWithGame,
    toggleCollection,
    updateGameRecord,
    showToast,
  } = useVault();

  // Picker state
  const [source, setSource] = useState<PickerSource>("backlog");
  const [mood, setMood] = useState<PickerMood>("any");
  const [minRating, setMinRating] = useState<number>(0);
  const [era, setEra] = useState<PickerEra>("any");
  const [rollSeed, setRollSeed] = useState<number>(1);
  const [pinnedPickId, setPinnedPickId] = useState<string | null>(null);

  // Compare selector modal state
  const [selectingSlot, setSelectingSlot] = useState<0 | 1 | null>(null);
  const [slotSearch, setSlotSearch] = useState("");
  const deferredSlotSearch = useDeferredValue(slotSearch);

  // Taste profile from the user's own library drives both the
  // "For you" picks and the Play Next weighting.
  const tasteProfile = useMemo(
    () =>
      buildTasteProfile(collectionGames, {
        favoriteIds,
        personalRatings,
      }),
    [collectionGames, favoriteIds, personalRatings]
  );

  const forYou = useMemo(
    () =>
      recommendForYou(allGames, collectionGames, {
        favoriteIds,
        personalRatings,
      }),
    [allGames, collectionGames, favoriteIds, personalRatings]
  );

  const pickerPool = useMemo(() => {
    const moodDef = MOOD_OPTIONS.find((m) => m.key === mood);
    const moodSet = moodDef && moodDef.genres.length > 0 ? new Set(moodDef.genres) : null;

    let base: Game[];
    if (source === "backlog") {
      base = collectionGames.filter((g) => g.status === "backlog" || g.status === "on-hold");
    } else if (source === "collection") {
      base = collectionGames;
    } else {
      base = allGames;
    }

    return base.filter((game) => {
      if (moodSet && !moodSet.has(game.genre)) return false;
      if (Number(game.rating) < minRating) return false;
      if (!matchesEra(game.releaseYear, era)) return false;
      return true;
    });
  }, [allGames, collectionGames, source, mood, minRating, era]);

  const { spotlightGame, runnerUps } = useMemo(() => {
    if (pickerPool.length === 0) {
      return { spotlightGame: null as Game | null, runnerUps: [] as Game[] };
    }

    // When the catalog pool is huge, keep the strongest candidates by
    // recommendation score (taste affinity + rating + recency), then
    // order them by taste-weighted sampling: rerolls vary, but games
    // matching the user's genres surface more often than pure chance.
    const candidateSlice =
      pickerPool.length > 80
        ? [...pickerPool]
            .sort(
              (a, b) =>
                scoreRecommendation(b, tasteProfile) -
                  scoreRecommendation(a, tasteProfile) ||
                (b.reviewCount || 0) - (a.reviewCount || 0)
            )
            .slice(0, 80)
        : pickerPool;

    const ordered = weightedPickOrder(candidateSlice, tasteProfile, rollSeed);

    const pinned = pinnedPickId
      ? ordered.find((g) => g.id === pinnedPickId) || gamesById.get(pinnedPickId) || null
      : null;

    const spotlight = pinned && pickerPool.some((g) => g.id === pinned.id)
      ? pinned
      : ordered[0];

    const runners = ordered.filter((g) => g.id !== spotlight.id).slice(0, 3);
    return { spotlightGame: spotlight, runnerUps: runners };
  }, [pickerPool, tasteProfile, rollSeed, pinnedPickId, gamesById]);

  const handleShuffle = () => {
    setPinnedPickId(null);
    setRollSeed((prev) => prev + 1);
  };

  const handleStartPlaying = (game: Game) => {
    updateGameRecord(game.id, { status: "playing" }, true);
    showToast(`${game.title} moved to Currently Playing!`);
  };

  // Compare resolved games
  const gameA = gamesById.get(comparePair[0]) || allGames[0] || null;
  const gameB = gamesById.get(comparePair[1]) || allGames[1] || allGames[0] || null;

  const slotMatches = useMemo(() => {
    if (selectingSlot === null) return [];
    const q = deferredSlotSearch.trim().toLowerCase();
    const out: Game[] = [];
    for (const game of allGames) {
      if (!q || (searchIndex.get(game.id) || "").includes(q)) {
        out.push(game);
        if (out.length >= 28) break;
      }
    }
    return out;
  }, [selectingSlot, deferredSlotSearch, allGames, searchIndex]);

  const handleRandomMatchup = () => {
    const pool = allGames.slice(0, Math.min(200, allGames.length));
    if (pool.length < 2) return;
    const idxA = Math.floor(Math.random() * pool.length);
    let idxB = Math.floor(Math.random() * pool.length);
    if (idxB === idxA) idxB = (idxA + 1) % pool.length;
    setComparePair([pool[idxA].id, pool[idxB].id]);
  };

  const handleSwapCompare = () => {
    setComparePair(([a, b]) => [b, a]);
  };

  const milestonesSummary = (gameId: string) => {
    const list = milestonesByGame[gameId] || [];
    if (list.length === 0) return "None set";
    const done = list.filter((m) => m.completed).length;
    return `${done} / ${list.length} completed`;
  };

  return (
    <section className="page-content" aria-labelledby="discover-tools-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>Decision studio</span>
            <span aria-hidden="true">·</span>
            <span>Find your next game</span>
          </p>
          <h1 id="discover-tools-title" className="page-title">
            Play Next &amp; <em>Compare.</em>
          </h1>
          <p className="page-intro">
            Beat backlog fatigue with a tailored recommendation, or put any two games head-to-head.
          </p>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Discovery tool mode">
          <button
            type="button"
            role="tab"
            aria-selected={discoverTab === "picker"}
            className={`segmented-btn ${discoverTab === "picker" ? "active" : ""}`}
            onClick={() => setDiscoverTab("picker")}
          >
            {discoverTab === "picker" && <SegmentedPill layoutId="discoverTabPill" />}
            <span>Play Next Picker</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={discoverTab === "releases"}
            className={`segmented-btn ${discoverTab === "releases" ? "active" : ""}`}
            onClick={() => setDiscoverTab("releases")}
          >
            {discoverTab === "releases" && <SegmentedPill layoutId="discoverTabPill" />}
            <span>Release Calendar</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={discoverTab === "compare"}
            className={`segmented-btn ${discoverTab === "compare" ? "active" : ""}`}
            onClick={() => setDiscoverTab("compare")}
          >
            {discoverTab === "compare" && <SegmentedPill layoutId="discoverTabPill" />}
            <span>Compare Games</span>
          </button>
        </div>
      </div>
      {discoverTab === "picker" && (
        <ForYouSection
          result={forYou}
          onOpenGame={openGameDetails}
          onToggleCollection={toggleCollection}
        />
      )}
      {discoverTab === "releases" ? (
        <ReleaseCalendar />
      ) : discoverTab === "picker" ? (
        <div className="picker-workspace">
          {/* Controls Panel */}
          <PickerControls
            source={source}
            onSourceChange={(next) => {
              setSource(next);
              setPinnedPickId(null);
            }}
            mood={mood}
            onMoodChange={(next) => {
              setMood(next);
              setPinnedPickId(null);
            }}
            minRating={minRating}
            onMinRatingChange={(value) => {
              setMinRating(value);
              setPinnedPickId(null);
            }}
            era={era}
            onEraChange={(next) => {
              setEra(next);
              setPinnedPickId(null);
            }}
            poolCount={pickerPool.length}
            onShuffle={handleShuffle}
          />

          {/* Spotlight Result */}
          <PickerSpotlight
            spotlightGame={spotlightGame}
            spotlightReason={
              spotlightGame ? playNextReason(spotlightGame, tasteProfile) : null
            }
            runnerUps={runnerUps}
            rollSeed={rollSeed}
            source={source}
            onOpenGame={openGameDetails}
            onStartPlaying={handleStartPlaying}
            onCompare={openCompareWithGame}
            onPromotePick={setPinnedPickId}
            onResetFilters={() => {
              setSource("catalog");
              setMood("any");
              setMinRating(0);
              setEra("any");
            }}
          />
        </div>
      ) : (
        /* ---------------- Side-by-Side Game Compare ---------------- */
        <CompareWorkspace
          gameA={gameA}
          gameB={gameB}
          milestonesSummary={milestonesSummary}
          onSwap={handleSwapCompare}
          onRandomMatchup={handleRandomMatchup}
          onChangeSlot={(slot) => {
            setSlotSearch("");
            setSelectingSlot(slot);
          }}
          onOpenGame={openGameDetails}
          onToggleCollection={toggleCollection}
        />
      )}

      <footer className="page-footer">
        <span>GameVault · Smart Picker &amp; Head-to-Head Compare</span>
        <span>Pick, compare, play</span>
      </footer>

      {/* Compare Slot Game Picker Modal */}
      <CompareSlotModal
        selectingSlot={selectingSlot}
        query={slotSearch}
        onQueryChange={setSlotSearch}
        matches={slotMatches}
        onSelect={(gameId) => {
          if (selectingSlot === 0) {
            setComparePair(([, b]) => [gameId, b]);
          } else if (selectingSlot === 1) {
            setComparePair(([a]) => [a, gameId]);
          }
          setSelectingSlot(null);
        }}
        onClose={() => setSelectingSlot(null)}
      />
    </section>
  );
}
