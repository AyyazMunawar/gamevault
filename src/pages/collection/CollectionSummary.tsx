// Collection snapshot section: totals, favorite genres, most played.
import { ArrowRight } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { AnimatedCounter } from "../../components/MotionPrimitives";
import type { getCollectionAnalytics } from "../../utils/analytics";

interface CollectionSummaryProps {
  analytics: ReturnType<typeof getCollectionAnalytics>;
  onNavigateStatistics: () => void;
  onGenreClick: (genre: string) => void;
  onOpenGame: (gameId: string) => void;
}

export function CollectionSummary({
  analytics,
  onNavigateStatistics,
  onGenreClick,
  onOpenGame,
}: CollectionSummaryProps) {
  return (
    <section className="collection-summary-section" aria-labelledby="collection-stats-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">A little perspective</p>
          <h2 id="collection-stats-title">Collection snapshot</h2>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={onNavigateStatistics}
        >
          Full statistics <ArrowRight size={15} />
        </button>
      </div>

      <div className="statistics-layout">
        <div className="stat-breakdown">
          <div className="breakdown-item">
            <span>Total hours</span>
            <strong>
              <AnimatedCounter value={analytics.totalHours} suffix="h" />
            </strong>
            <small>Across your library</small>
          </div>
          <div className="breakdown-item">
            <span>Completion</span>
            <strong>
              <AnimatedCounter value={analytics.averageProgress} suffix="%" />
            </strong>
            <small>Average progress</small>
          </div>
          <div className="breakdown-item">
            <span>Remaining</span>
            <strong>
              <AnimatedCounter value={analytics.remaining} />
            </strong>
            <small>Games to revisit</small>
          </div>
        </div>

        <div className="favorite-genres">
          <p className="mini-label">Favorite genres</p>
          {analytics.favoriteGenres.length > 0 ? (
            analytics.favoriteGenres.slice(0, 3).map(([itemGenre, count]) => (
              <button
                key={itemGenre}
                type="button"
                className="genre-stat genre-stat-btn"
                                onClick={() => onGenreClick(itemGenre)}
              >
                <span>{itemGenre}</span>
                <b>{count}</b>
              </button>
            ))
          ) : (
            <p className="empty-small">No genre data yet.</p>
          )}
        </div>

        <div className="most-played">
          <p className="mini-label">Most played</p>
          {analytics.mostPlayed.length > 0 ? (
            analytics.mostPlayed.slice(0, 3).map((game) => (
              <button
                key={game.id}
                type="button"
                className="played-stat"
                onClick={() => onOpenGame(game.id)}
              >
                <span className="played-stat-thumb">
                  <GameCover
                    src={game.cover}
                    fallbackSrc={game.headerImage}
                    alt={`${game.title} artwork`}
                    title={game.title}
                    genre={game.genre}
                  />
                </span>
                <span>{game.title}</span>
                <strong>{game.hoursPlayed}h</strong>
              </button>
            ))
          ) : (
            <p className="empty-small">No play history yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
