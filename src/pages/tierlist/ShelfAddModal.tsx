// "Add games to shelf" picker modal (collection or full catalog scope).
import { Check, Search, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell, SegmentedPill } from "../../components/MotionPrimitives";
import type { CustomShelf, Game } from "../../types/gamevault";
import { formatRatingLabel } from "../../utils/analytics";

interface ShelfAddModalProps {
  open: boolean;
  activeShelf: CustomShelf | null;
  query: string;
  onQueryChange: (value: string) => void;
  source: "collection" | "catalog";
  onSourceChange: (source: "collection" | "catalog") => void;
  matches: Game[];
  onToggleGame: (shelfId: string, gameId: string) => void;
  onClose: () => void;
}

export function ShelfAddModal({
  open,
  activeShelf,
  query,
  onQueryChange,
  source,
  onSourceChange,
  matches,
  onToggleGame,
  onClose,
}: ShelfAddModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="shelfAddTitle"
      cardClassName="modal-card modal-card-wide"
    >
      {activeShelf && (
        <>
          <div className="modal-heading">
            <div>
              <p className="section-kicker">Curate shelf</p>
              <h2 id="shelfAddTitle">Add games to &ldquo;{activeShelf.name}&rdquo;</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close shelf picker"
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
                placeholder="Search games to toggle..."
                aria-label={`Search games to add to ${activeShelf.name}`}
              />
            </div>

            <div className="segmented-control" role="group" aria-label="Search scope">
              <button
                type="button"
                className={`segmented-btn ${source === "collection" ? "active" : ""}`}
                aria-pressed={source === "collection"}
                onClick={() => onSourceChange("collection")}
              >
                {source === "collection" && <SegmentedPill layoutId="shelfSourcePill" />}
                <span>My Collection</span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${source === "catalog" ? "active" : ""}`}
                aria-pressed={source === "catalog"}
                onClick={() => onSourceChange("catalog")}
              >
                {source === "catalog" && <SegmentedPill layoutId="shelfSourcePill" />}
                <span>All games</span>
              </button>
            </div>
          </div>

          <div className="picker-results-list">
            {matches.map((game) => {
              const isAdded = activeShelf.gameIds.includes(game.id);
              return (
                <button
                  key={game.id}
                  type="button"
                  className="picker-result-row"
                  onClick={() => onToggleGame(activeShelf.id, game.id)}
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
                      {game.genre} · {game.releaseYear} · {formatRatingLabel(game.rating)}
                    </span>
                  </span>
                  <span className={`picker-result-badge ${isAdded ? "is-assigned" : ""}`}>
                    {isAdded ? (
                      <>
                        <Check size={12} /> In shelf
                      </>
                    ) : (
                      "Add"
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </ModalShell>
  );
}
