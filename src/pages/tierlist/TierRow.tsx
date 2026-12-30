// One S/A/B/C/D row of the tier board. Drag-and-drop state/handlers stay in
// TierListPage and arrive as props; this is the presentational row only.
import { GripVertical } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game, TierRank } from "../../types/gamevault";
import { TIER_META } from "./tierMeta";

interface TierRowProps {
  rank: TierRank;
  games: Game[];
  isDropActive: boolean;
  draggedGameId: string | null;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent) => void;
  onTileDragStart: (event: React.DragEvent, gameId: string) => void;
  onTileDragEnd: () => void;
  onTileClick: (game: Game) => void;
}

export function TierRow({
  rank,
  games,
  isDropActive,
  draggedGameId,
  onDragOver,
  onDragLeave,
  onDrop,
  onTileDragStart,
  onTileDragEnd,
  onTileClick,
}: TierRowProps) {
  return (
    <div
      
      className={`tier-row ${isDropActive ? "is-drop-active" : ""}`}
            onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className={`tier-label-cell ${TIER_META[rank].toneClass}`}>
        <strong>{rank}</strong>
        <span>{TIER_META[rank].subtitle}</span>
      </div>

      <div className="tier-dropzone">
        {games.length > 0 ? (
          games.map((game) => (
            <motion.div
              key={game.id}
              layout
              transition={{ duration: 0.18, ease: PREMIUM_EASE }}
              className={`tier-game-tile ${draggedGameId === game.id ? "is-dragging" : ""}`}
              draggable
              onDragStart={(event) =>
                onTileDragStart(event as unknown as React.DragEvent, game.id)
              }
              onDragEnd={onTileDragEnd}
            >
              <button
                type="button"
                className="tier-tile-trigger"
                onClick={() => onTileClick(game)}
                title={`${game.title} — Click to move or inspect`}
              >
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={game.title}
                  title={game.title}
                  genre={game.genre}
                />
                <span className="tier-tile-title">{game.title}</span>
              </button>
              <span className="tier-drag-grip" aria-hidden="true">
                <GripVertical size={12} />
              </span>
            </motion.div>
          ))
        ) : (
          <span className="tier-empty-hint">
            Drop games here for Tier {rank}
          </span>
        )}
      </div>
    </div>
  );
}
