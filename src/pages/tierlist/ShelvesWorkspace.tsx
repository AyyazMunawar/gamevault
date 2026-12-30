// Custom Shelves tab: shelf list sidebar + active shelf detail grid.
// Shelf state and mutations stay in TierListPage and arrive as props.
import { ArrowRight, BookmarkPlus, FolderPlus, Pencil, Trash2, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import type { CustomShelf, Game } from "../../types/gamevault";
import { formatRatingLabel } from "../../utils/analytics";

interface ShelvesWorkspaceProps {
  shelves: CustomShelf[];
  activeShelf: CustomShelf | null;
  activeShelfGames: Game[];
  confirmDeleteShelfId: string | null;
  onCreateShelf: () => void;
  onSelectShelf: (shelfId: string) => void;
  onAddGames: () => void;
  onEditShelf: (shelf: CustomShelf) => void;
  onRequestDeleteShelf: (shelfId: string) => void;
  onConfirmDeleteShelf: (shelfId: string) => void;
  onOpenGame: (gameId: string) => void;
  onRemoveFromShelf: (shelfId: string, gameId: string) => void;
}

export function ShelvesWorkspace({
  shelves,
  activeShelf,
  activeShelfGames,
  confirmDeleteShelfId,
  onCreateShelf,
  onSelectShelf,
  onAddGames,
  onEditShelf,
  onRequestDeleteShelf,
  onConfirmDeleteShelf,
  onOpenGame,
  onRemoveFromShelf,
}: ShelvesWorkspaceProps) {
  return (
    <div className="shelves-workspace">
      <div className="shelves-sidebar">
        <div className="shelves-sidebar-head">
          <h2>Your Shelves</h2>
          <button
            type="button"
            className="primary-button shelf-create-btn"
            onClick={onCreateShelf}
          >
            <FolderPlus size={15} className="accent-icon" /> New shelf
          </button>
        </div>

        {shelves.length > 0 ? (
          <div className="shelf-list" role="listbox" aria-label="Custom shelves">
            {shelves.map((shelf) => {
              const isSelected = activeShelf?.id === shelf.id;
              return (
                <button
                  key={shelf.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`shelf-list-item ${isSelected ? "active" : ""}`}
                                  onClick={() => onSelectShelf(shelf.id)}
                >
                  <div className="shelf-list-copy">
                    <strong>{shelf.name}</strong>
                    <span>
                      {shelf.description || "Custom curated list"}
                    </span>
                  </div>
                  <span className="shelf-list-count mono-num">{shelf.gameIds.length}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="empty-panel">
            <h3>No custom shelves yet</h3>
            <p>Group games by mood, genre, series, or weekend goals.</p>
            <button
              type="button"
              className="outline-button"
              onClick={onCreateShelf}
            >
              Create your first shelf
            </button>
          </div>
        )}
      </div>

      <div className="shelf-detail-panel">
        {activeShelf ? (
          <>
            <div className="shelf-detail-head">
              <div>
                <p className="section-kicker">
                  Custom shelf · {activeShelfGames.length}{" "}
                  {activeShelfGames.length === 1 ? "title" : "titles"}
                </p>
                <h2>{activeShelf.name}</h2>
                {activeShelf.description && (
                  <p className="shelf-detail-desc">{activeShelf.description}</p>
                )}
              </div>

              <div className="shelf-detail-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={onAddGames}
                >
                  <BookmarkPlus size={15} className="accent-icon" /> Add games
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => onEditShelf(activeShelf)}
                >
                  <Pencil size={14} /> Edit
                </button>
                {confirmDeleteShelfId === activeShelf.id ? (
                  <button
                    type="button"
                    className="danger-button"
                                          onClick={() => onConfirmDeleteShelf(activeShelf.id)}
                  >
                    Confirm delete
                  </button>
                ) : (
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => onRequestDeleteShelf(activeShelf.id)}
                    aria-label={`Delete shelf ${activeShelf.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {activeShelfGames.length > 0 ? (
              <div className="shelf-games-grid">
                {activeShelfGames.map((game) => (
                  <article key={game.id} className="shelf-game-card">
                    <div
                      className="shelf-game-cover"
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${game.title} details`}
                      onClick={() => onOpenGame(game.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpenGame(game.id);
                        }
                      }}
                    >
                      <GameCover
                        src={game.cover}
                        fallbackSrc={game.headerImage}
                        alt={game.title}
                        title={game.title}
                        genre={game.genre}
                      />
                      <button
                        type="button"
                        className="shelf-remove-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRemoveFromShelf(activeShelf.id, game.id);
                        }}
                        aria-label={`Remove ${game.title} from ${activeShelf.name}`}
                        title="Remove from shelf"
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div className="shelf-game-info">
                      <h3 onClick={() => onOpenGame(game.id)}>{game.title}</h3>
                      <div className="game-meta">
                        <span>{game.releaseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>{game.genre}</span>
                        <strong>
                          {formatRatingLabel(game.rating)}
                        </strong>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-panel">
                <h3>This shelf is empty</h3>
                <p>Add games from your personal collection or the full catalog.</p>
                <button
                  type="button"
                  className="outline-button"
                  onClick={onAddGames}
                >
                  Add games to shelf <ArrowRight size={15} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-panel">
            <h3>Select or create a shelf</h3>
            <p>Organize custom playlists like &ldquo;Cozy Rainy Day&rdquo; or &ldquo;Best Boss Fights&rdquo;.</p>
          </div>
        )}
      </div>
    </div>
  );
}
