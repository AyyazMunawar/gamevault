// Animated quick-view modal (markup moved verbatim from ExplorePage;
// quick-view state stays in ExplorePage).
import { ArrowRight, Check, Heart, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { formatReviewLabel } from "../../utils/analytics";
import { displayDeveloper } from "../../utils/catalogDisplay";

interface QuickViewModalProps {
  game: Game | null;
  favoriteIds: Set<string>;
  onClose: () => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleCollection: (gameId: string) => void;
  onOpenFullDetails: (gameId: string) => void;
}

export function QuickViewModal({
  game: activeQuickView,
  favoriteIds,
  onClose,
  onToggleFavorite,
  onToggleCollection,
  onOpenFullDetails,
}: QuickViewModalProps) {
  return (
    <ModalShell
      open={Boolean(activeQuickView)}
      onClose={onClose}
      labelledBy="quickViewTitle"
      cardClassName="modal-card quick-view-card"
    >
      {activeQuickView && (
        <div className="quick-view-layout">
          <div className="quick-view-art">
            <GameCover
              src={activeQuickView.cover}
              fallbackSrc={activeQuickView.headerImage}
              alt={`${activeQuickView.title} cover artwork`}
              title={activeQuickView.title}
              genre={activeQuickView.genre}
            />
          </div>

          <div className="quick-view-details">
            <button
              type="button"
              className="icon-button quick-view-close"
              onClick={onClose}
              aria-label="Close quick view"
            >
              <X size={18} />
            </button>

            <p className="section-kicker">Game overview</p>
            <h2 id="quickViewTitle">{activeQuickView.title}</h2>
            <p className="quick-view-description">{activeQuickView.description}</p>

            <div className="quick-view-meta">
              <div className="quick-view-meta-item">
                <span>Release year</span>
                <strong className="tabular-nums">{activeQuickView.releaseYear}</strong>
              </div>
              <div className="quick-view-meta-item">
                <span>Genre</span>
                <strong>{activeQuickView.genre}</strong>
              </div>
              <div className="quick-view-meta-item">
                <span>Rating</span>
                <strong className="mono-num">
                  ★ {activeQuickView.rating.toFixed(1)}
                  {activeQuickView.reviewCount
                    ? ` · ${formatReviewLabel(activeQuickView.reviewCount)}`
                    : ""}
                </strong>
              </div>
              {displayDeveloper(activeQuickView.developer) && (
                <div className="quick-view-meta-item">
                  <span>Developer</span>
                  <strong>{displayDeveloper(activeQuickView.developer)}</strong>
                </div>
              )}
            </div>

            <div className="quick-view-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => onToggleFavorite(activeQuickView.id)}
              >
                <Heart
                  size={15}
                  fill={favoriteIds.has(activeQuickView.id) ? "currentColor" : "none"}
                />
                {favoriteIds.has(activeQuickView.id) ? "Favorited" : "Favorite"}
              </button>

              <button
                type="button"
                className="primary-button"
                onClick={() => onToggleCollection(activeQuickView.id)}
              >
                {activeQuickView.inCollection ? (
                  <>
                    <Check size={15} className="accent-icon" /> In collection
                  </>
                ) : (
                  <>
                    Add to collection <ArrowRight size={15} className="accent-icon" />
                  </>
                )}
              </button>

              <button
                type="button"
                className="text-button"
                onClick={() => onOpenFullDetails(activeQuickView.id)}
              >
                Full details <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
