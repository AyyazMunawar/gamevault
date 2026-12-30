// Artwork & media gallery section (markup moved verbatim from DetailsPage).
import { motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game, ScreenshotItem } from "../../types/gamevault";

interface GallerySectionProps {
  game: Game;
  screenshots: ScreenshotItem[];
  loading?: boolean;
  /** True when only cover/header artwork variants are available. */
  isArtworkFallback?: boolean;
  onOpenScreenshot: (index: number) => void;
}

export function GallerySection({
  game,
  screenshots,
  loading = false,
  isArtworkFallback = false,
  onOpenScreenshot,
}: GallerySectionProps) {
  const heading = isArtworkFallback ? "Artwork" : "Screenshots";
  return (
    <section className="details-section details-gallery-section">
      <div className="section-heading">
        <div>
          <p className="section-kicker">
            {isArtworkFallback ? "Cover & header art" : "Inside the world"}
          </p>
          <h2>{heading}</h2>
        </div>
        <span className="section-meta">Select an image to enlarge</span>
      </div>

      <div className="detail-gallery" aria-busy={loading}>
        {loading &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={`skeleton-${i}`} className="gallery-skeleton" aria-hidden="true" />
          ))}
        {!loading &&
          screenshots.map((shot, idx) => (
          <motion.button
            key={`${shot.src}-${idx}`}
            type="button"
            whileHover={{ y: -2 }}
            transition={{ duration: 0.16, ease: PREMIUM_EASE }}
            className="gallery-item"
            onClick={() => onOpenScreenshot(idx)}
            aria-label={`Open ${isArtworkFallback ? "artwork" : "screenshot"} ${idx + 1}`}
          >
            <GameCover
              src={shot.thumb || shot.src}
              fallbackSrc={game.headerImage || game.cover}
              alt={shot.alt}
              title={game.title}
              genre={game.genre}
            />
            </motion.button>
          ))}
      </div>
    </section>
  );
}
