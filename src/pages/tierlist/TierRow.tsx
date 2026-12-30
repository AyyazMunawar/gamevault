// One S/A/B/C/D row of the tier board. Drag-and-drop state/handlers stay in
// TierListPage and arrive as props; this is the presentational row only.
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { useEffect, useState } from "react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game, TierRank } from "../../types/gamevault";
import { TIER_META } from "./tierMeta";

export type TierDensity = "comfortable" | "compact";

/** Tiles shown before a tier collapses behind a "+X more" tile. */
export const TIER_VISIBLE_CAP: Record<TierDensity, number> = {
  comfortable: 18,
  compact: 32,
};

interface TierRowProps {
  rank: TierRank;
  games: Game[];
  density: TierDensity;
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
  density,
  isDropActive,
  draggedGameId,
  onDragOver,
  onDragLeave,
  onDrop,
  onTileDragStart,
  onTileDragEnd,
  onTileClick,
}: TierRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia("(max-width: 640px)");
    const onChange = () => setIsNarrow(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  });
  const cap = isNarrow
    ? density === "compact"
      ? 18
      : 12
    : TIER_VISIBLE_CAP[density];
  const hiddenCount = Math.max(0, games.length - cap);
  const visibleGames = expanded ? games : games.slice(0, cap);

  return (
    <div
      className={`tier-row ${isDropActive ? "is-drop-active" : ""} ${
        games.length === 0 ? "is-empty" : ""
      }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className={`tier-label-cell ${TIER_META[rank].toneClass}`}>
        <strong>{rank}</strong>
        <span>{TIER_META[rank].subtitle}</span>
        <span className="tier-count-badge" aria-label={`${games.length} games in tier ${rank}`}>
          {games.length}
        </span>
      </div>

      <div className={`tier-dropzone ${expanded && hiddenCount > 0 ? "is-expanded" : ""}`}>
        {games.length > 0 ? (
          <>
          {visibleGames.map((game) => (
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
                aria-label={`${game.title}, Tier ${rank}. Tap to assign a different rank`}
                title={`${game.title} — Tap to assign a rank`}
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
          ))}
          {hiddenCount > 0 && (
            <button
              type="button"
              className="tier-more-tile"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              title={
                expanded
                  ? `Show fewer Tier ${rank} games`
                  : `Show all ${games.length} Tier ${rank} games`
              }
            >
              {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              <strong>{expanded ? "Show less" : `+${hiddenCount} more`}</strong>
              <span>{games.length} games</span>
            </button>
          )}
          </>
        ) : (
          <span className="tier-empty-hint">
            <span className="tier-copy-pointer">Drop games here for Tier {rank}</span>
            <span className="tier-copy-touch">Tap a cover below to assign Tier {rank}</span>
          </span>
        )}
      </div>
    </div>
  );
}
