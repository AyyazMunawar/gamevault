// Related-games section: scored by genre + developer + era + rating
// in utils/recommendations; each card shows why it is related.
import { motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { RelatedPick } from "../../utils/recommendations";
import { formatRatingLabel } from "../../utils/analytics";

interface RelatedGamesSectionProps {
  relatedGames: RelatedPick[];
  onOpenGame: (gameId: string) => void;
}

export function RelatedGamesSection({
  relatedGames,
  onOpenGame,
}: RelatedGamesSectionProps) {
  if (relatedGames.length === 0) return null;

  return (
    <section className="details-section details-related-section">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Keep exploring</p>
          <h2>Related games</h2>
        </div>
      </div>

      <div className="related-grid">
        {relatedGames.map(({ game: related, reason }) => (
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
              <span>
                {reason} · {related.releaseYear}
              </span>
              <h3>{related.title}</h3>
              <strong>{formatRatingLabel(related.rating)}</strong>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
