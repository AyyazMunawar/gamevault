// Animated screenshot lightbox (markup moved verbatim from DetailsPage;
// lightbox index state stays in DetailsPage).
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game, ScreenshotItem } from "../../types/gamevault";

interface LightboxModalProps {
  game: Game;
  screenshots: ScreenshotItem[];
  lightboxIndex: number | null;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

export function LightboxModal({
  game,
  screenshots,
  lightboxIndex,
  onClose,
  onPrevious,
  onNext,
}: LightboxModalProps) {
  return (
    <ModalShell
      open={lightboxIndex !== null && Boolean(screenshots[lightboxIndex])}
      onClose={onClose}
      ariaLabel="Screenshot viewer"
      cardClassName="lightbox-card"
    >
      {lightboxIndex !== null && screenshots[lightboxIndex] && (
        <>
          <button
            type="button"
            className="icon-button lightbox-close"
            onClick={onClose}
            aria-label="Close screenshot viewer"
          >
            <X size={20} />
          </button>

          {screenshots.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-control previous"
                onClick={onPrevious}
                aria-label="Previous screenshot"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                className="lightbox-control next"
                onClick={onNext}
                aria-label="Next screenshot"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}

          <figure>
            <GameCover
              src={screenshots[lightboxIndex].src}
              fallbackSrc={game.headerImage || game.cover}
              alt={screenshots[lightboxIndex].alt}
              title={game.title}
              genre={game.genre}
              loading="eager"
            />
            <figcaption className="tabular-nums">
              {lightboxIndex + 1} / {screenshots.length} · {game.title}
            </figcaption>
          </figure>
        </>
      )}
    </ModalShell>
  );
}
