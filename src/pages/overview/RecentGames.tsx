// "Recently Added" / search-results / backlog-queue section (markup moved
// verbatim from OverviewPage; state and handlers stay in OverviewPage).
import { ArrowUpDown } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatRatingLabel } from "../../utils/analytics";

interface RecentGamesProps {
  recentGames: Game[];
  recentMode: "recent" | "backlog";
  overviewSearch: string;
  sortAsc: boolean;
  collectionCount: number;
  onExplore: () => void;
  onShowRecent: () => void;
  onToggleSort: () => void;
  onResetView: () => void;
  onSpotlightGame: (gameId: string) => void;
  onOpenGame: (gameId: string) => void;
  onCardKeyDown: (event: React.KeyboardEvent, gameId: string) => void;
}

export function RecentGames({
  recentGames,
  recentMode,
  overviewSearch,
  sortAsc,
  collectionCount,
  onExplore,
  onShowRecent,
  onToggleSort,
  onResetView,
  onSpotlightGame,
  onOpenGame,
  onCardKeyDown,
}: RecentGamesProps) {
  return (
    <section className="section-block" aria-labelledby="recent-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Your library</p>
          <h2 id="recent-title">
            {overviewSearch.trim()
              ? "Search results"
              : recentMode === "backlog"
                ? "Backlog queue"
                : "Recently Added"}
          </h2>
        </div>

        <div className="section-controls">
          {(recentMode === "backlog" || overviewSearch.trim()) && (
            <button type="button" className="text-button" onClick={onShowRecent}>
              Show recent
            </button>
          )}
          <button
            type="button"
            className="subtle-icon-btn"
            onClick={onToggleSort}
            aria-label="Toggle date sort order"
            title={sortAsc ? "Oldest added first" : "Newest added first"}
          >
            <ArrowUpDown size={15} />
          </button>
        </div>
      </div>

      {recentGames.length > 0 ? (
        <div className="game-grid">
          {recentGames.map((game) => (
            <motion.article
              key={game.id}
              className="game-card"
              tabIndex={0}
              role="button"
              aria-label={`Open ${game.title} details`}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.18, ease: PREMIUM_EASE }}
              onMouseEnter={() => onSpotlightGame(game.id)}
              onFocus={() => onSpotlightGame(game.id)}
              onClick={() => onOpenGame(game.id)}
              onKeyDown={(event) => onCardKeyDown(event, game.id)}
            >
              <div className="game-cover">
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={`${game.title} artwork`}
                  title={game.title}
                  genre={game.genre}
                />
              </div>
              <div className="game-card-info">
                <h3>{game.title}</h3>
                <div className="game-meta">
                  <span>{game.releaseYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.genre}</span>
                  <strong>
                    {formatRatingLabel(game.rating)}
                  </strong>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="empty-panel">
          <h3>{collectionCount === 0 ? "Your collection is empty" : "No matching games"}</h3>
          <p>
            {collectionCount === 0
              ? "Explore the catalog and add your first title."
              : "Try searching another title or explore the catalog."}
          </p>
          <button
            type="button"
            className="outline-button"
            onClick={collectionCount === 0 ? onExplore : onResetView}
          >
            {collectionCount === 0 ? "Explore games" : "Reset view"}
          </button>
        </div>
      )}
    </section>
  );
}
