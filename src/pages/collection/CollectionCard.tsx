// One collection game card (grid and list layouts share this markup).
import { Check, Pencil } from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { GameCover } from "../../components/GameCover";
import { FavoriteHeart, PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatRatingLabel, formatShortStatus } from "../../utils/analytics";

interface CollectionCardProps {
  game: Game;
  isFavorite: boolean;
  viewMode: "grid" | "list";
  onOpen: (gameId: string) => void;
  onKeyDown: (event: React.KeyboardEvent, gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onManage: (game: Game) => void;
  estimatedRemainingHours?: number | null;
  isWishlist?: boolean;
  hasPriceDrop?: boolean;
  selectMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (gameId: string) => void;
}

export function CollectionCard({
  game,
  isFavorite,
  viewMode,
  onOpen,
  onKeyDown,
  onToggleFavorite,
  onManage,
  estimatedRemainingHours = null,
  isWishlist = false,
  hasPriceDrop = false,
  selectMode = false,
  isSelected = false,
  onToggleSelect,
}: CollectionCardProps) {
  return (
  <motion.article

    layout
    className={`collection-card ${selectMode ? "is-select-mode" : ""} ${
      isSelected ? "is-selected" : ""
    }`}
    tabIndex={0}
    role={selectMode ? "checkbox" : "button"}
    aria-checked={selectMode ? isSelected : undefined}
    aria-label={
      selectMode
        ? `${isSelected ? "Deselect" : "Select"} ${game.title}`
        : `Open ${game.title} details`
    }
    whileHover={{ y: viewMode === "grid" ? -3 : -1 }}
    transition={{ duration: 0.18, ease: PREMIUM_EASE }}
    onClick={() =>
      selectMode && onToggleSelect ? onToggleSelect(game.id) : onOpen(game.id)
    }
    onKeyDown={(event) => {
      if (selectMode && onToggleSelect && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        onToggleSelect(game.id);
        return;
      }
      onKeyDown(event, game.id);
    }}
  >
    <div className="collection-cover">
      <GameCover
        src={game.cover}
        fallbackSrc={game.headerImage}
        alt={`${game.title} artwork`}
        title={game.title}
        genre={game.genre}
      />
      <span className="collection-status-label">
        {formatShortStatus(game.status)}
      </span>
      {selectMode && (
        <span
          className={`collection-select-check ${isSelected ? "is-checked" : ""}`}
          aria-hidden="true"
        >
          {isSelected && <Check size={14} strokeWidth={3} />}
        </span>
      )}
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
        onKeyDown={(event) => event.stopPropagation()}
      >
        <FavoriteHeart active={isFavorite} size={14} />
      </motion.button>
    </div>

    <div className="collection-info">
      <div className="collection-info-text">
        <h3>{game.title}</h3>
        <div className="collection-meta">
          <span>{game.releaseYear}</span>
          <span aria-hidden="true">·</span>
          <span>{game.genre}</span>
          <span aria-hidden="true">·</span>
          <strong>{formatRatingLabel(game.rating)}</strong>
          {estimatedRemainingHours !== null && estimatedRemainingHours > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span title="Rough genre-average estimate">~{estimatedRemainingHours}h est.</span>
            </>
          )}
          {isWishlist && <span className="phasef-drop-badge">Wishlist</span>}
          {hasPriceDrop && <span className="phasef-drop-badge">Price drop</span>}
        </div>
        {viewMode === "grid" && (
          <div className="collection-progress">
            <span style={{ width: `${game.progress || 0}%` }} />
          </div>
        )}
      </div>

      {viewMode === "grid" && (
        <button
          type="button"
          className="subtle-icon-btn"
          onClick={(event) => {
            event.stopPropagation();
            onManage(game);
          }}
          aria-label={`Manage ${game.title}`}
          title="Edit progress & notes"
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Pencil size={14} />
        </button>
      )}
    </div>

    {viewMode === "list" && (
      <>
        <div className="list-detail">
          <span>Status</span>
          <strong>{formatShortStatus(game.status)}</strong>
        </div>
        <div className="list-detail list-detail-secondary">
          <span>Progress</span>
          <strong>
            {game.progress || 0}% · {game.hoursPlayed || 0}h
          </strong>
          <div className="collection-progress">
            <span style={{ width: `${game.progress || 0}%` }} />
          </div>
        </div>
        <button
          type="button"
          className="subtle-icon-btn"
          onClick={(event) => {
            event.stopPropagation();
            onManage(game);
          }}
          aria-label={`Manage ${game.title}`}
          title="Edit progress & notes"
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Pencil size={14} />
        </button>
      </>
    )}
  </motion.article>
  );
}
