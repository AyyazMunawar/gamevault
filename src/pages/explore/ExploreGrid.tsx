// Full catalog grid with loading skeleton, pagination, and empty state
// (markup moved verbatim from ExplorePage; state/handlers stay in ExplorePage).
import { ArrowDown, Check, Heart, Plus } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { PAGE_STEP } from "./exploreFilters";

interface ExploreGridProps {
  genre: string;
  catalogReady: boolean;
  visibleGames: Game[];
  filteredCount: number;
  visibleCount: number;
  /** Index of the first rendered card in the filtered list. */
  windowStart: number;
  favoriteIds: Set<string>;
  onOpenGame: (gameId: string) => void;
  onCardKeyDown: (event: React.KeyboardEvent, gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleCollection: (gameId: string) => void;
  onQuickView: (gameId: string) => void;
  onLoadMore: () => void;
  onLoadMore100: () => void;
  onBackToTop: () => void;
  onClearFilters: () => void;
}

export function ExploreGrid({
  genre,
  catalogReady,
  visibleGames,
  filteredCount,
  visibleCount,
  windowStart,
  favoriteIds,
  onOpenGame,
  onCardKeyDown,
  onToggleFavorite,
  onToggleCollection,
  onQuickView,
  onLoadMore,
  onLoadMore100,
  onBackToTop,
  onClearFilters,
}: ExploreGridProps) {
  return (
    <section className="section-block" aria-labelledby="catalog-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">The full library</p>
          <h2 id="catalog-title">
            {genre === "All Games" ? "Complete Game Catalog" : `${genre} Games`}
          </h2>
        </div>
        <span className="section-meta">
          {filteredCount.toLocaleString("en-US")}{" "}
          {filteredCount === 1 ? "game" : "games"}
        </span>
      </div>

      {!catalogReady && (
        <>
          <div className="catalog-loading" role="status">
            <span className="catalog-loading-spinner" aria-hidden="true" />
            Loading the game catalog…
          </div>
          <div className="catalog-skeleton-grid" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="catalog-skeleton-card" />
            ))}
          </div>
        </>
      )}

      {visibleGames.length > 0 ? (
        <>
          <div className="explore-grid">
            {visibleGames.map((game) => {
              const isFavorite = favoriteIds.has(game.id);
              return (
                <motion.article
                  key={game.id}
                  className="explore-card"
                  tabIndex={0}
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                  onClick={() => onOpenGame(game.id)}
                  onKeyDown={(event) => onCardKeyDown(event, game.id)}
                >
                  <div className="explore-cover">
                    <GameCover
                      src={game.cover}
                      fallbackSrc={game.headerImage}
                      alt={`${game.title} artwork`}
                      title={game.title}
                      genre={game.genre}
                    />

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      className={`favorite-button ${isFavorite ? "is-favorite" : ""}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleFavorite(game.id);
                      }}
                      aria-label={
                        isFavorite
                          ? `Remove ${game.title} from favorites`
                          : `Add ${game.title} to favorites`
                      }
                      aria-pressed={isFavorite}
                    >
                      <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
                    </motion.button>

                    <button
                      type="button"
                      className="quick-view-trigger"
                      onClick={(event) => {
                        event.stopPropagation();
                        onQuickView(game.id);
                      }}
                    >
                      Quick view ↗
                    </button>
                  </div>

                  <div className="explore-card-info">
                    <div className="explore-card-text">
                      <h3 title={game.title}>{game.title}</h3>
                      <div className="explore-meta">
                        <span>{game.releaseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.genre}</span>
                        <span aria-hidden="true">·</span>
                        <strong>
                          <span className="star">★</span> {game.rating.toFixed(1)}
                        </strong>
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      className={`collection-toggle-btn ${game.inCollection ? "is-collected" : ""}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleCollection(game.id);
                      }}
                      aria-label={
                        game.inCollection
                          ? `Remove ${game.title} from collection`
                          : `Add ${game.title} to collection`
                      }
                      title={game.inCollection ? "In your collection" : "Add to collection"}
                    >
                      {game.inCollection ? <Check size={15} /> : <Plus size={15} />}
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {(filteredCount > visibleCount || windowStart > 0) && (
            <div className="catalog-pagination">
              <span className="section-meta">
                {windowStart > 0
                  ? `Showing ${(windowStart + 1).toLocaleString("en-US")}–${Math.min(
                      visibleCount,
                      filteredCount
                    ).toLocaleString("en-US")} of ${filteredCount.toLocaleString(
                      "en-US"
                    )} games`
                  : `Displaying ${visibleGames.length.toLocaleString("en-US")} games`}
              </span>
              <div className="catalog-pagination-actions">
                {filteredCount > visibleCount && (
                  <button type="button" className="outline-button" onClick={onLoadMore}>
                    Load 24 more <ArrowDown size={15} />
                  </button>
                )}
                {filteredCount - visibleCount > PAGE_STEP && (
                  <button type="button" className="text-button" onClick={onLoadMore100}>
                    +100 titles
                  </button>
                )}
                {visibleCount > PAGE_STEP && (
                  <button type="button" className="text-button" onClick={onBackToTop}>
                    Back to top ↑
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="empty-panel">
          <h3>No games found</h3>
          <p>Try another title, studio name, or reset your genre filters.</p>
          <button type="button" className="outline-button" onClick={onClearFilters}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
