// Compare contender slot picker modal (search the full catalog).
import { Search, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";
import { displayDeveloper } from "../../utils/catalogDisplay";
import { formatRatingLabel } from "../../utils/analytics";

interface CompareSlotModalProps {
  selectingSlot: 0 | 1 | null;
  query: string;
  onQueryChange: (value: string) => void;
  matches: Game[];
  onSelect: (gameId: string) => void;
  onClose: () => void;
}

export function CompareSlotModal({
  selectingSlot,
  query,
  onQueryChange,
  matches,
  onSelect,
  onClose,
}: CompareSlotModalProps) {
  return (
    <ModalShell
      open={selectingSlot !== null}
      onClose={onClose}
      labelledBy="compareSlotTitle"
      cardClassName="modal-card modal-card-wide"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker">Select game</p>
          <h2 id="compareSlotTitle">
            Choose Contender {selectingSlot === 0 ? "A" : "B"}
          </h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close game selector"
        >
          <X size={18} />
        </button>
      </div>

      <div className="tier-picker-controls">
        <div className="tier-picker-search">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search games..."
            aria-label={`Search games for Contender ${selectingSlot === 0 ? "A" : "B"}`}
          />
        </div>
      </div>

      <div className="picker-results-list">
        {matches.map((game) => (
          <button
            key={game.id}
            type="button"
            className="picker-result-row"
                          onClick={() => onSelect(game.id)}
          >
            <span className="picker-result-thumb">
              <GameCover
                src={game.cover}
                fallbackSrc={game.headerImage}
                alt={game.title}
                title={game.title}
                genre={game.genre}
              />
            </span>
            <span className="picker-result-copy">
              <strong>{game.title}</strong>
              <span>
                {[game.genre, game.releaseYear, displayDeveloper(game.developer)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="picker-result-badge mono-num">
              {formatRatingLabel(game.rating)}
            </span>
          </button>
        ))}
      </div>
    </ModalShell>
  );
}
