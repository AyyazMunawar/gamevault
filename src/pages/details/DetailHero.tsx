// Hero banner for the details page (markup moved verbatim from DetailsPage).
import { ArrowRight, BookOpen, Minus, Scale } from "lucide-react";
import { motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { FavoriteHeart, PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatRatingLabel, formatReviewLabel } from "../../utils/analytics";
import { displayDeveloper } from "../../utils/catalogDisplay";
import { IMAGE_SIZES } from "../../utils/gameImages";

interface DetailHeroProps {
  game: Game;
  heroArtSrc: string;
  isFavorite: boolean;
  onToggleCollection: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onOpenJournal: (gameId: string) => void;
  onOpenCompare: (gameId: string) => void;
}

export function DetailHero({
  game,
  heroArtSrc,
  isFavorite,
  onToggleCollection,
  onToggleFavorite,
  onOpenJournal,
  onOpenCompare,
}: DetailHeroProps) {
  return (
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
        sizes={IMAGE_SIZES.hero}
      />

      <div className="detail-hero-content">
        <p className="detail-hero-eyebrow">
          {game.genre} · {game.releaseYear} ·{" "}
          {formatReviewLabel(game.reviewCount, "No review data")}
        </p>
        <h1 id="detail-title">{game.title}</h1>
        <p className="detail-hero-description">{game.description}</p>
        <div className="detail-hero-meta">
          <span>Released {game.releaseYear}</span>
          {displayDeveloper(game.developer) && (
            <>
              <span aria-hidden="true">·</span>
              <span>Developed by {displayDeveloper(game.developer)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="hero-rating">
            {game.rating > 0 ? `${formatRatingLabel(game.rating)} rating` : "Not rated"}
          </span>
        </div>

        <div className="detail-actions">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            className={`primary-button ${game.inCollection ? "is-collected" : ""}`}
            onClick={() => onToggleCollection(game.id)}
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
            onClick={() => onToggleFavorite(game.id)}
          >
            <FavoriteHeart active={isFavorite} size={15} />
            {isFavorite ? "Favorited" : "Favorite"}
          </motion.button>

          <button
            type="button"
            className="outline-button"
            onClick={() => onOpenJournal(game.id)}
          >
            <BookOpen size={15} /> Log journal entry
          </button>

          <button
            type="button"
            className="outline-button"
            onClick={() => onOpenCompare(game.id)}
          >
            <Scale size={15} /> Compare
          </button>
        </div>
      </div>
    </motion.section>
  );
}
