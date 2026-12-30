// "For you" recommendations on the Discover page. Picks come from
// utils/recommendations (genre affinity from favorites, personal
// ratings, completions, and hours). With no taste data yet the
// section shows popular catalog games and labels them as such.
import { Check, Plus } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import type { ForYouResult } from "../../utils/recommendations";
import { formatRatingLabel } from "../../utils/analytics";

interface ForYouSectionProps {
  result: ForYouResult;
  onOpenGame: (gameId: string) => void;
  onToggleCollection: (gameId: string) => void;
}

export function ForYouSection({
  result,
  onOpenGame,
  onToggleCollection,
}: ForYouSectionProps) {
  if (result.picks.length === 0) return null;
  const { personalized, topGenres, picks } = result;

  return (
    <section className="section-block for-you" aria-labelledby="for-you-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">
            {personalized
              ? topGenres.length > 0
                ? `Based on your ${topGenres.join(", ")} games`
                : "Based on your library"
              : "No taste data yet"}
          </p>
          <h2 id="for-you-title">
            {personalized ? "For you" : "Popular right now"}
          </h2>
        </div>
        <span className="section-meta">
          {personalized
            ? "From your favorites, ratings, completions & hours"
            : "Favorite or rate games and this becomes personal"}
        </span>
      </div>

      <div className="for-you-grid">
        {picks.map(({ game, reasons }) => (
          <article key={game.id} className="for-you-card">
            <div
              className="for-you-art"
              role="button"
              tabIndex={0}
              onClick={() => onOpenGame(game.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenGame(game.id);
                }
              }}
              aria-label={`Open ${game.title}`}
            >
              <GameCover
                src={game.cover}
                fallbackSrc={game.headerImage}
                alt={`${game.title} artwork`}
                title={game.title}
                genre={game.genre}
              />
            </div>
            <div className="for-you-copy">
              <h3 title={game.title}>{game.title}</h3>
              <div className="game-meta">
                <span>{game.releaseYear}</span>
                <span aria-hidden="true">·</span>
                <span>{game.genre}</span>
                <strong>
                  {formatRatingLabel(game.rating)}
                </strong>
              </div>
              <p className="for-you-reason">{reasons[0]}</p>
              <button
                type="button"
                className="text-button"
                onClick={() => onToggleCollection(game.id)}
              >
                {game.inCollection ? (
                  <>
                    <Check size={13} /> In collection
                  </>
                ) : (
                  <>
                    <Plus size={13} /> Add to collection
                  </>
                )}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
