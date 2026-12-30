// "Currently Playing" section (markup moved verbatim from OverviewPage;
// state and handlers stay in OverviewPage and arrive as props).
import { ArrowRight, Clock } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game, GameMilestone } from "../../types/gamevault";
import { displayDeveloper } from "../../utils/catalogDisplay";
import { formatRatingLabel } from "../../utils/analytics";

interface CurrentlyPlayingProps {
  currentlyPlaying: Game[];
  milestonesByGame: Record<string, GameMilestone[]>;
  spotlightGameId: string | null;
  onSpotlightGame: (gameId: string) => void;
  onOpenGame: (gameId: string) => void;
  onCardKeyDown: (event: React.KeyboardEvent, gameId: string) => void;
  onLogSession: (gameId: string) => void;
  onViewCollection: () => void;
}

export function CurrentlyPlaying({
  currentlyPlaying,
  milestonesByGame,
  spotlightGameId,
  onSpotlightGame,
  onOpenGame,
  onCardKeyDown,
  onLogSession,
  onViewCollection,
}: CurrentlyPlayingProps) {
  return (
    <section className="section-block" aria-labelledby="playing-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">In progress</p>
          <h2 id="playing-title">Currently Playing</h2>
        </div>
        <button type="button" className="text-button" onClick={onViewCollection}>
          View My Collection <ArrowRight size={15} />
        </button>
      </div>

      {currentlyPlaying.length > 0 ? (
        <div className="playing-grid">
          {currentlyPlaying.map((game) => (
            <motion.article
              key={game.id}
              className={`playing-feature ${spotlightGameId === game.id ? "is-spotlight" : ""}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: PREMIUM_EASE }}
              onMouseEnter={() => onSpotlightGame(game.id)}
              onFocus={() => onSpotlightGame(game.id)}
            >
              <div
                className="playing-art"
                onClick={() => onOpenGame(game.id)}
                role="button"
                tabIndex={0}
                aria-label={`Open ${game.title} details`}
                onKeyDown={(event) => onCardKeyDown(event, game.id)}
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
                      aria-label={`Open ${game.title} details`}
                      onClick={() => onOpenGame(game.id)}
                      onKeyDown={(event) => onCardKeyDown(event, game.id)}
                    >
                      {game.title}
                    </h3>
                  </div>
                  <span className="playing-rating">
                    {formatRatingLabel(game.rating)}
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
                  <span className="section-meta">
                    {displayDeveloper(game.developer) ?? game.genre}
                  </span>
                  <div className="playing-actions">
                    <button
                      type="button"
                      className="outline-button"
                      onClick={() => onOpenGame(game.id)}
                    >
                      Details
                    </button>
                    <motion.button
                      type="button"
                      className="continue-button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => onLogSession(game.id)}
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
          <button type="button" className="outline-button" onClick={onViewCollection}>
            View My Collection <ArrowRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}
