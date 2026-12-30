import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Dices,
  Play,
  Plus,
  Scale,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useMemo, useState } from "react";
import { GameCover } from "../components/GameCover";
import { ModalShell, PREMIUM_EASE } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import type { Game } from "../types/gamevault";
import { formatReviewLabel, formatShortStatus } from "../utils/analytics";

type PickerSource = "backlog" | "collection" | "catalog";
type PickerMood = "any" | "story" | "adrenaline" | "strategy" | "horror" | "indie";
type PickerEra = "any" | "modern" | "2010s" | "retro";

const MOOD_OPTIONS: { key: PickerMood; label: string; genres: string[] }[] = [
  { key: "any", label: "Any mood", genres: [] },
  { key: "story", label: "Story & Worlds", genres: ["RPG", "Adventure"] },
  { key: "adrenaline", label: "High-Adrenaline", genres: ["Action", "Shooter", "Racing"] },
  { key: "strategy", label: "Tactical & Deep", genres: ["Strategy", "Simulation"] },
  { key: "horror", label: "Late-Night Chills", genres: ["Horror"] },
  { key: "indie", label: "Indie & Platform", genres: ["Indie", "Platformer", "Sports"] },
];

function matchesEra(year: number, era: PickerEra): boolean {
  if (era === "modern") return year >= 2020;
  if (era === "2010s") return year >= 2010 && year <= 2019;
  if (era === "retro") return year < 2010;
  return true;
}

export function DiscoverToolsPage() {
  const {
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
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

    // Deterministic seeded shuffle so rerolling gives fresh picks without flickering
    const pool = [...pickerPool];
    let seed = rollSeed * 2654435761;
    const nextRand = () => {
      seed = (seed ^ (seed >>> 15)) * 2246822519;
      seed = (seed ^ (seed >>> 13)) * 3266489917;
      return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
    };

    // Prioritize top 40 highest-rated when catalog pool is huge so recommendations stay strong
    const candidateSlice =
      pool.length > 80
        ? pool
            .sort((a, b) => b.rating - a.rating || (b.reviewCount || 0) - (a.reviewCount || 0))
            .slice(0, 80)
        : pool;

    for (let i = candidateSlice.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      [candidateSlice[i], candidateSlice[j]] = [candidateSlice[j], candidateSlice[i]];
    }

    const pinned = pinnedPickId
      ? candidateSlice.find((g) => g.id === pinnedPickId) || gamesById.get(pinnedPickId) || null
      : null;

    const spotlight = pinned && pickerPool.some((g) => g.id === pinned.id)
      ? pinned
      : candidateSlice[0];

    const runners = candidateSlice.filter((g) => g.id !== spotlight.id).slice(0, 3);
    return { spotlightGame: spotlight, runnerUps: runners };
  }, [pickerPool, rollSeed, pinnedPickId, gamesById]);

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
            <span>Across {allGames.length.toLocaleString("en-US")} titles</span>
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
            Play Next Picker
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={discoverTab === "compare"}
            className={`segmented-btn ${discoverTab === "compare" ? "active" : ""}`}
            onClick={() => setDiscoverTab("compare")}
          >
            Compare Games
          </button>
        </div>
      </div>

      {discoverTab === "picker" ? (
        <div className="picker-workspace">
          {/* Controls Panel */}
          <div className="picker-controls-panel">
            <div className="picker-control-group">
              <span className="picker-control-label">Pick from</span>
              <div className="picker-choice-row" role="group" aria-label="Recommendation source">
                {(
                  [
                    { key: "backlog", label: "My Backlog" },
                    { key: "collection", label: "My Collection" },
                    { key: "catalog", label: `All ${allGames.length.toLocaleString("en-US")} Games` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`picker-choice-btn ${source === opt.key ? "active" : ""}`}
                    onClick={() => {
                      setSource(opt.key);
                      setPinnedPickId(null);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="picker-control-group">
              <span className="picker-control-label">Mood &amp; vibe</span>
              <div className="picker-choice-row" role="group" aria-label="Mood filter">
                {MOOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`picker-choice-btn ${mood === opt.key ? "active" : ""}`}
                    onClick={() => {
                      setMood(opt.key);
                      setPinnedPickId(null);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="picker-selects-row">
              <label className="picker-inline-field">
                <span>Rating floor</span>
                <select
                  value={minRating}
                  onChange={(event) => {
                    setMinRating(Number(event.target.value));
                    setPinnedPickId(null);
                  }}
                >
                  <option value={0}>Any rating</option>
                  <option value={4.2}>4.2+ Well-reviewed</option>
                  <option value={4.6}>4.6+ Essential classics</option>
                </select>
              </label>

              <label className="picker-inline-field">
                <span>Release era</span>
                <select
                  value={era}
                  onChange={(event) => {
                    setEra(event.target.value as PickerEra);
                    setPinnedPickId(null);
                  }}
                >
                  <option value="any">Any era</option>
                  <option value="modern">Modern (2020+)</option>
                  <option value="2010s">2010s Classics</option>
                  <option value="retro">Retro (Pre-2010)</option>
                </select>
              </label>

              <div className="picker-roll-wrap">
                <span className="picker-pool-count mono-num">
                  {pickerPool.length.toLocaleString("en-US")}{" "}
                  {pickerPool.length === 1 ? "match" : "matches"}
                </span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  className="primary-button"
                  disabled={pickerPool.length === 0}
                  onClick={handleShuffle}
                >
                  <Shuffle size={15} className="accent-icon" /> Shuffle pick
                </motion.button>
              </div>
            </div>
          </div>

          {/* Spotlight Result */}
          {spotlightGame ? (
            <>
              <AnimatePresence mode="wait">
                <motion.article
                  key={`${spotlightGame.id}-${rollSeed}`}
                  className="picker-spotlight"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: PREMIUM_EASE }}
                >
                  <div
                    className="picker-spotlight-art"
                    role="button"
                    tabIndex={0}
                    onClick={() => openGameDetails(spotlightGame.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openGameDetails(spotlightGame.id);
                      }
                    }}
                  >
                    <GameCover
                      src={spotlightGame.headerImage || spotlightGame.cover}
                      fallbackSrc={spotlightGame.cover}
                      alt={spotlightGame.title}
                      title={spotlightGame.title}
                      genre={spotlightGame.genre}
                    />
                  </div>

                  <div className="picker-spotlight-body">
                    <p className="picker-match-kicker">
                      Recommended next · {spotlightGame.genre} ·{" "}
                      <span className="tabular-nums">{spotlightGame.releaseYear}</span> · ★{" "}
                      {spotlightGame.rating.toFixed(1)}
                    </p>
                    <h2>{spotlightGame.title}</h2>
                    <p className="picker-spotlight-desc">{spotlightGame.description}</p>

                    <div className="picker-spotlight-meta">
                      <span>Developer: {spotlightGame.developer}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatReviewLabel(spotlightGame.reviewCount, "Curated selection")}
                      </span>
                      {spotlightGame.inCollection && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>In library ({formatShortStatus(spotlightGame.status)})</span>
                        </>
                      )}
                    </div>

                    <div className="picker-spotlight-actions">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => handleStartPlaying(spotlightGame)}
                      >
                        <Play size={14} className="accent-icon" /> Start playing now
                      </button>
                      <button
                        type="button"
                        className="outline-button"
                        onClick={() => openGameDetails(spotlightGame.id)}
                      >
                        Open details <ArrowRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="outline-button"
                        onClick={() => openCompareWithGame(spotlightGame.id)}
                      >
                        <Scale size={14} /> Compare
                      </button>
                    </div>
                  </div>
                </motion.article>
              </AnimatePresence>

              {runnerUps.length > 0 && (
                <section className="section-block" aria-labelledby="runner-ups-title">
                  <div className="section-heading">
                    <div>
                      <p className="section-kicker">Strong alternatives</p>
                      <h2 id="runner-ups-title">Runner-up picks</h2>
                    </div>
                  </div>

                  <div className="runner-ups-grid">
                    {runnerUps.map((game) => (
                      <article key={game.id} className="runner-up-card">
                        <div
                          className="runner-up-art"
                          role="button"
                          tabIndex={0}
                          onClick={() => setPinnedPickId(game.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setPinnedPickId(game.id);
                            }
                          }}
                        >
                          <GameCover
                            src={game.headerImage || game.cover}
                            fallbackSrc={game.cover}
                            alt={game.title}
                            title={game.title}
                            genre={game.genre}
                          />
                        </div>
                        <div className="runner-up-copy">
                          <h3>{game.title}</h3>
                          <div className="game-meta">
                            <span>{game.releaseYear}</span>
                            <span aria-hidden="true">·</span>
                            <span>{game.genre}</span>
                            <strong>
                              <span className="star">★</span> {game.rating.toFixed(1)}
                            </strong>
                          </div>
                          <div className="runner-up-actions">
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => setPinnedPickId(game.id)}
                            >
                              Promote pick
                            </button>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => openGameDetails(game.id)}
                            >
                              Details →
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <div className="empty-panel">
              <h3>No games match those filters</h3>
              <p>
                {source === "backlog"
                  ? "Your backlog has no titles matching this mood/era — try switching to the full 5,346-game catalog."
                  : "Try broadening your mood, era, or minimum rating."}
              </p>
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setSource("catalog");
                  setMood("any");
                  setMinRating(0);
                  setEra("any");
                }}
              >
                Search full catalog
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ---------------- Side-by-Side Game Compare ---------------- */
        <div className="compare-workspace">
          <div className="compare-toolbar">
            <span className="tier-toolbar-copy">
              <Scale size={16} aria-hidden="true" />
              Compare any two titles from your library or the 5,346-game catalog.
            </span>

            <div className="tier-toolbar-actions">
              <button
                type="button"
                className="outline-button"
                onClick={handleSwapCompare}
              >
                <ArrowLeftRight size={15} /> Swap sides
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={handleRandomMatchup}
              >
                <Dices size={15} /> Random matchup
              </button>
            </div>
          </div>

          {gameA && gameB && (
            <>
              <div className="compare-cards-grid">
                {[
                  { game: gameA, slot: 0 as const, label: "Contender A" },
                  { game: gameB, slot: 1 as const, label: "Contender B" },
                ].map(({ game, slot, label }) => (
                  <article key={`${slot}-${game.id}`} className="compare-hero-card">
                    <div className="compare-hero-head">
                      <span className="section-kicker">{label}</span>
                      <button
                        type="button"
                        className="outline-button compare-change-btn"
                        onClick={() => {
                          setSlotSearch("");
                          setSelectingSlot(slot);
                        }}
                      >
                        Change game
                      </button>
                    </div>

                    <div
                      className="compare-hero-art"
                      role="button"
                      tabIndex={0}
                      onClick={() => openGameDetails(game.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openGameDetails(game.id);
                        }
                      }}
                    >
                      <GameCover
                        src={game.headerImage || game.cover}
                        fallbackSrc={game.cover}
                        alt={game.title}
                        title={game.title}
                        genre={game.genre}
                      />
                    </div>

                    <div className="compare-hero-info">
                      <h3>{game.title}</h3>
                      <p>{game.description}</p>
                      <div className="compare-hero-actions">
                        <button
                          type="button"
                          className={`outline-button ${game.inCollection ? "is-collected-btn" : ""}`}
                          onClick={() => toggleCollection(game.id)}
                        >
                          {game.inCollection ? (
                            <>
                              <Check size={14} /> In collection
                            </>
                          ) : (
                            <>
                              <Plus size={14} /> Add to library
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => openGameDetails(game.id)}
                        >
                          Details <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Structured Comparison Matrix */}
              <div className="compare-table-panel">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      <th>{gameA.title}</th>
                      <th>{gameB.title}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Community rating</td>
                      <td
                        className={`mono-num ${gameA.rating > gameB.rating ? "compare-edge" : ""}`}
                      >
                        ★ {gameA.rating.toFixed(1)} / 5.0
                        {gameA.rating > gameB.rating && <span className="edge-tag">Higher</span>}
                      </td>
                      <td
                        className={`mono-num ${gameB.rating > gameA.rating ? "compare-edge" : ""}`}
                      >
                        ★ {gameB.rating.toFixed(1)} / 5.0
                        {gameB.rating > gameA.rating && <span className="edge-tag">Higher</span>}
                      </td>
                    </tr>
                    <tr>
                      <td>Reviews</td>
                      <td
                        className={`mono-num ${(gameA.reviewCount || 0) > (gameB.reviewCount || 0) ? "compare-edge" : ""}`}
                      >
                        {formatReviewLabel(gameA.reviewCount, "Curated")}
                        {(gameA.reviewCount || 0) > (gameB.reviewCount || 0) && (
                          <span className="edge-tag">More reviews</span>
                        )}
                      </td>
                      <td
                        className={`mono-num ${(gameB.reviewCount || 0) > (gameA.reviewCount || 0) ? "compare-edge" : ""}`}
                      >
                        {formatReviewLabel(gameB.reviewCount, "Curated")}
                        {(gameB.reviewCount || 0) > (gameA.reviewCount || 0) && (
                          <span className="edge-tag">More reviews</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>Release year</td>
                      <td className="mono-num">{gameA.releaseYear}</td>
                      <td className="mono-num">{gameB.releaseYear}</td>
                    </tr>
                    <tr>
                      <td>Genre</td>
                      <td>{gameA.genre}</td>
                      <td>{gameB.genre}</td>
                    </tr>
                    <tr>
                      <td>Developer</td>
                      <td>{gameA.developer}</td>
                      <td>{gameB.developer}</td>
                    </tr>
                    <tr>
                      <td>Platforms</td>
                      <td>{(gameA.platforms || ["PC"]).join(" · ")}</td>
                      <td>{(gameB.platforms || ["PC"]).join(" · ")}</td>
                    </tr>
                    <tr>
                      <td>Your status</td>
                      <td>{gameA.inCollection ? formatShortStatus(gameA.status) : "Not in library"}</td>
                      <td>{gameB.inCollection ? formatShortStatus(gameB.status) : "Not in library"}</td>
                    </tr>
                    <tr>
                      <td>Hours &amp; progress</td>
                      <td className="mono-num">
                        {gameA.inCollection
                          ? `${gameA.hoursPlayed}h · ${gameA.progress}%`
                          : "—"}
                      </td>
                      <td className="mono-num">
                        {gameB.inCollection
                          ? `${gameB.hoursPlayed}h · ${gameB.progress}%`
                          : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td>Milestones</td>
                      <td className="mono-num">{milestonesSummary(gameA.id)}</td>
                      <td className="mono-num">{milestonesSummary(gameB.id)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      <footer className="page-footer">
        <span>GameVault · Smart Picker &amp; Head-to-Head Compare</span>
        <span>{allGames.length.toLocaleString("en-US")} titles indexed</span>
      </footer>

      {/* Compare Slot Game Picker Modal */}
      <ModalShell
        open={selectingSlot !== null}
        onClose={() => setSelectingSlot(null)}
        labelledBy="compareSlotTitle"
        cardClassName="modal-card modal-card-wide"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker">Select game</p>
            <h2 id="compareSlotTitle">
              Choose Contender {selectingSlot === 0 ? "A" : "B"}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setSelectingSlot(null)}
            aria-label="Close game selector"
          >
            <X size={18} />
          </button>
        </div>

        <div className="tier-picker-controls">
          <div className="tier-picker-search">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={slotSearch}
              onChange={(event) => setSlotSearch(event.target.value)}
              placeholder={`Search all ${allGames.length.toLocaleString("en-US")} games...`}
            />
          </div>
        </div>

        <div className="picker-results-list">
          {slotMatches.map((game) => (
            <button
              key={game.id}
              type="button"
              className="picker-result-row"
              onClick={() => {
                if (selectingSlot === 0) {
                  setComparePair(([, b]) => [game.id, b]);
                } else if (selectingSlot === 1) {
                  setComparePair(([a]) => [a, game.id]);
                }
                setSelectingSlot(null);
              }}
            >
              <span className="picker-result-thumb">
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={game.title}
                  title={game.title}
                  genre={game.genre}
                />
              </span>
              <span className="picker-result-copy">
                <strong>{game.title}</strong>
                <span>
                  {game.genre} · {game.releaseYear} · {game.developer}
                </span>
              </span>
              <span className="picker-result-badge mono-num">
                ★ {game.rating.toFixed(1)}
              </span>
            </button>
          ))}
        </div>
      </ModalShell>
    </section>
  );
}
