// Unranked collection pool under the tier board: search filter + draggable
// cards with quick-rank buttons. State/handlers stay in TierListPage (props).
import { Search, X } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { GameCover } from "../../components/GameCover";
import type { Game, TierRank } from "../../types/gamevault";
import { TIER_RANKS } from "../../utils/storage";
import { TIER_META } from "./tierMeta";

interface UnrankedPoolProps {
  draggedGameId: string | null;
  games: Game[];
  collectionCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  isDropActive: boolean;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent) => void;
  onCardDragStart: (event: React.DragEvent, gameId: string) => void;
  onCardDragEnd: () => void;
  onCardClick: (game: Game) => void;
  onAssignRank: (gameId: string, rank: TierRank) => void;
}

export function UnrankedPool({
  draggedGameId,
  games,
  collectionCount,
  query,
  onQueryChange,
  isDropActive,
  onDragOver,
  onDragLeave,
  onDrop,
  onCardDragStart,
  onCardDragEnd,
  onCardClick,
  onAssignRank,
}: UnrankedPoolProps) {
  // Render in pages so a huge collection does not build a wall of cards.
  const PAGE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE);
  useEffect(() => {
    setVisibleCount(PAGE);
  }, [query]);
  const visibleGames = games.slice(0, visibleCount);

  return (
    <section
      className={`unranked-pool ${isDropActive ? "is-drop-active" : ""}`}
      aria-labelledby="unranked-pool-title"
            onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="unranked-head">
        <div>
          <p className="section-kicker">Ready to rank</p>
          <h2 id="unranked-pool-title">
            Unranked collection ({games.length})
          </h2>
        </div>

        <div className="unranked-search">
          <Search className="search-icon" size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Filter unranked games..."
            aria-label="Filter unranked games"
          />
          {query && (
            <button
              type="button"
              className="clear-input-btn"
              onClick={() => onQueryChange("")}
              aria-label="Clear filter"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {games.length > 0 ? (
        <>
        <div className="unranked-grid">
          {visibleGames.map((game) => (
            <div
              key={game.id}
              className={`unranked-card ${draggedGameId === game.id ? "is-dragging" : ""}`}
              draggable
              onDragStart={(event) => onCardDragStart(event, game.id)}
              onDragEnd={onCardDragEnd}
            >
              <button
                type="button"
                className="unranked-cover-btn"
                aria-label={`${game.title}. Tap to assign a tier`}
                onClick={() => onCardClick(game)}
              >
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={game.title}
                  title={game.title}
                  genre={game.genre}
                />
              </button>
              <div className="unranked-card-meta">
                <strong>{game.title}</strong>
                <div className="quick-rank-row" role="group" aria-label={`Assign tier to ${game.title}`}>
                  {TIER_RANKS.map((rank) => (
                    <button
                      key={rank}
                      type="button"
                      className={`quick-rank-btn ${TIER_META[rank].toneClass}`}
                      onClick={() => onAssignRank(game.id, rank)}
                      aria-label={`Assign ${game.title} to Tier ${rank}`}
                      title={`Move ${game.title} to Tier ${rank}`}
                    >
                      {rank}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        {games.length > visibleCount && (
          <button
            type="button"
            className="outline-button unranked-show-more"
            onClick={() => setVisibleCount((count) => count + PAGE)}
          >
            Show more ({games.length - visibleCount} remaining)
          </button>
        )}
        </>
      ) : (
        <p className="empty-small">
          {query
            ? "No unranked collection games match that search."
            : collectionCount === 0
              ? "Your collection is empty. Add games from Explore, then rank them here."
              : "Every game in your collection is ranked! Add more titles from the catalog above."}
        </p>
      )}
    </section>
  );
}
