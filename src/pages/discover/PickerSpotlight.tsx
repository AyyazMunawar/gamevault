// Play Next spotlight result + runner-up picks (or the no-matches panel).
// Pick selection/shuffle logic stays in DiscoverToolsPage.
import { ArrowRight, Play, Scale } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatReviewLabel, formatShortStatus, formatRatingLabel } from "../../utils/analytics";
import { displayDeveloper } from "../../utils/catalogDisplay";
import { IMAGE_SIZES } from "../../utils/gameImages";
import type { PickerSource } from "./pickerOptions";

interface PickerSpotlightProps {
  spotlightGame: Game | null;
  /** Taste-based "why this pick" line, when there is taste data. */
  spotlightReason?: string | null;
  runnerUps: Game[];
  rollSeed: number;
  source: PickerSource;
  onOpenGame: (gameId: string) => void;
  onStartPlaying: (game: Game) => void;
  onCompare: (gameId: string) => void;
  onPromotePick: (gameId: string) => void;
  onResetFilters: () => void;
}

export function PickerSpotlight({
  spotlightGame,
  spotlightReason,
  runnerUps,
  rollSeed,
  source,
  onOpenGame,
  onStartPlaying,
  onCompare,
  onPromotePick,
  onResetFilters,
}: PickerSpotlightProps) {
  return (
    <>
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
              aria-label={`Open ${spotlightGame.title} details`}
              onClick={() => onOpenGame(spotlightGame.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenGame(spotlightGame.id);
                }
              }}
            >
              <GameCover
                src={spotlightGame.headerImage || spotlightGame.cover}
                fallbackSrc={spotlightGame.cover}
                alt={spotlightGame.title}
                title={spotlightGame.title}
                genre={spotlightGame.genre}
                sizes={IMAGE_SIZES.hero}
              />
            </div>

            <div className="picker-spotlight-body">
              <p className="picker-match-kicker">
                {spotlightReason ?? "Recommended next"} · {spotlightGame.genre} ·{" "}
                <span className="tabular-nums">{spotlightGame.releaseYear}</span> ·{" "}
                {formatRatingLabel(spotlightGame.rating)}
              </p>
              <h2>{spotlightGame.title}</h2>
              <p className="picker-spotlight-desc">{spotlightGame.description}</p>

              <div className="picker-spotlight-meta">
                {displayDeveloper(spotlightGame.developer) && (
                  <>
                    <span>Developer: {displayDeveloper(spotlightGame.developer)}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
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
                  onClick={() => onStartPlaying(spotlightGame)}
                >
                  <Play size={14} className="accent-icon" /> Start playing now
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => onOpenGame(spotlightGame.id)}
                >
                  Open details <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => onCompare(spotlightGame.id)}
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
                    aria-label={`Promote ${game.title} as your pick`}
                    onClick={() => onPromotePick(game.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onPromotePick(game.id);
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
                        {formatRatingLabel(game.rating)}
                      </strong>
                    </div>
                    <div className="runner-up-actions">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onPromotePick(game.id)}
                      >
                        Promote pick
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onOpenGame(game.id)}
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
            ? "Your backlog has no titles matching this mood/era — try switching to the full catalog."
            : "Try broadening your mood, era, or minimum rating."}
        </p>
        <button
          type="button"
          className="outline-button"
          onClick={onResetFilters}
        >
          Search full catalog
        </button>
      </div>
      )}
    </>
  );
}
