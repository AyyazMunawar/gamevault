// Cinematic rotating spotlight banner (markup moved verbatim from
// ExplorePage; rotation state and handlers stay in ExplorePage).
import { ArrowRight, Check, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatReviewLabel, formatRatingLabel } from "../../utils/analytics";
import { IMAGE_SIZES } from "../../utils/gameImages";

interface ExploreSpotlightProps {
  spotlightGame: Game;
  featuredGames: Game[];
  spotlightIndex: number;
  onPauseChange: (paused: boolean) => void;
  onSelectSpotlight: (index: number) => void;
  onOpenGame: (gameId: string) => void;
  onToggleCollection: (gameId: string) => void;
}

export function ExploreSpotlight({
  spotlightGame,
  featuredGames,
  spotlightIndex,
  onPauseChange,
  onSelectSpotlight,
  onOpenGame,
  onToggleCollection,
}: ExploreSpotlightProps) {
  return (
    <section
      className="explore-spotlight"
      aria-label="Featured game spotlight"
      onMouseEnter={() => onPauseChange(true)}
      onMouseLeave={() => onPauseChange(false)}
      onFocus={() => onPauseChange(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onPauseChange(false);
        }
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={spotlightGame.id}
          className="explore-spotlight-layer"
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: PREMIUM_EASE }}
        >
          <GameCover
            src={
              spotlightGame.steamAppId
                ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${spotlightGame.steamAppId}/library_hero.jpg`
                : spotlightGame.headerImage || spotlightGame.cover
            }
            fallbackSrc={spotlightGame.headerImage || spotlightGame.cover}
            alt={`${spotlightGame.title} spotlight banner`}
            title={spotlightGame.title}
            genre={spotlightGame.genre}
            sizes={IMAGE_SIZES.hero}
            className="explore-spotlight-bg"
            loading="eager"
          />
        </motion.div>
      </AnimatePresence>

      <div className="explore-spotlight-inner">
        <AnimatePresence mode="wait">
          <motion.div
            key={spotlightGame.id}
            className="explore-spotlight-copy"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: PREMIUM_EASE }}
          >
            <p className="explore-spotlight-kicker">
              Featured spotlight · {spotlightGame.genre} · {spotlightGame.releaseYear} ·{" "}
              {formatRatingLabel(spotlightGame.rating)}
              {spotlightGame.reviewCount
                ? ` (${formatReviewLabel(spotlightGame.reviewCount)})`
                : ""}
            </p>
            <h2>{spotlightGame.title}</h2>
            <p>{spotlightGame.description}</p>
            <div className="explore-spotlight-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => onOpenGame(spotlightGame.id)}
              >
                Explore details <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={() => onToggleCollection(spotlightGame.id)}
              >
                {spotlightGame.inCollection ? (
                  <>
                    <Check size={15} /> In collection
                  </>
                ) : (
                  <>
                    <Plus size={15} /> Add to collection
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="spotlight-switcher" role="tablist" aria-label="Spotlight slides">
          {featuredGames.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === spotlightIndex}
              aria-label={`Show ${item.title}`}
              className={`spotlight-dot ${idx === spotlightIndex ? "active" : ""}`}
              onClick={() => onSelectSpotlight(idx)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
