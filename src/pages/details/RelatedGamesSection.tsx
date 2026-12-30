// "Top rated in genre" related-games section (moved verbatim from DetailsPage).
import { motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";

interface RelatedGamesSectionProps {
  genre: string;
  relatedGames: Game[];
  onOpenGame: (gameId: string) => void;
}

export function RelatedGamesSection({
  genre,
  relatedGames,
  onOpenGame,
}: RelatedGamesSectionProps) {
  if (relatedGames.length === 0) return null;

  return (
    <section className="details-section">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Keep exploring</p>
          <h2>Top rated in {genre}</h2>
        </div>
      </div>

      <div className="related-grid">
        {relatedGames.map((related) => (
          <motion.button
            key={related.id}
            type="button"
            whileHover={{ y: -3 }}
            transition={{ duration: 0.16, ease: PREMIUM_EASE }}
            className="related-card"
            onClick={() => onOpenGame(related.id)}
          >
            <GameCover
              src={related.cover}
              fallbackSrc={related.headerImage}
              alt={`${related.title} artwork`}
              title={related.title}
              genre={related.genre}
            />
            <div className="related-card-copy">
              <span>{related.genre}</span>
              <h3>{related.title}</h3>
              <strong>★ {related.rating.toFixed(1)}</strong>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
