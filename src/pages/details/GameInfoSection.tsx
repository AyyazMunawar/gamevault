// "About the game" and "Game information" sections (moved from DetailsPage).
import type { Game } from "../../types/gamevault";
import {
  displayDeveloper,
  displayPublisher,
} from "../../utils/catalogDisplay";
import { formatRatingLabel } from "../../utils/analytics";

interface GameInfoSectionProps {
  game: Game;
}

export function GameInfoSection({ game }: GameInfoSectionProps) {
  return (
    <>
      <section className="details-section">
        <p className="section-kicker">The story</p>
        <h2 className="details-section-heading">About the game</h2>
        <p className="details-about-text">{game.description}</p>
      </section>

      <section className="details-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">A closer look</p>
            <h2>Game information</h2>
          </div>
        </div>

        <div className="info-grid">
          {displayDeveloper(game.developer) && (
            <div className="info-cell">
              <span>Developer</span>
              <strong>{displayDeveloper(game.developer)}</strong>
            </div>
          )}
          {displayPublisher(game.publisher) && (
            <div className="info-cell">
              <span>Publisher</span>
              <strong>{displayPublisher(game.publisher)}</strong>
            </div>
          )}
          <div className="info-cell">
            <span>Release year</span>
            <strong className="tabular-nums">{game.releaseYear}</strong>
          </div>
          <div className="info-cell">
            <span>Available platforms</span>
            <strong>{(game.platforms || ["PC"]).join(" · ")}</strong>
          </div>
          <div className="info-cell">
            <span>Genre</span>
            <strong>{game.genre}</strong>
          </div>
          <div className="info-cell">
            <span>Community rating</span>
            <strong className="mono-num">
              {game.rating > 0 ? `${formatRatingLabel(game.rating)} / 5.0` : "Not rated"}
            </strong>
          </div>
        </div>
      </section>
    </>
  );
}
