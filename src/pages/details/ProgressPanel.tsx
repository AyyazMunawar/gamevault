// Sticky personal-progress sidebar (markup moved verbatim from DetailsPage;
// draft state and change handlers stay in DetailsPage and arrive as props).
import { Check, Plus } from "lucide-react";
import type React from "react";
import type { CustomShelf, Game, GameStatus } from "../../types/gamevault";

interface ProgressPanelProps {
  game: Game;
  savedLabel: string;
  selectStatusValue: GameStatus;
  hoursDraft: string;
  notesDraft: string;
  shelves: CustomShelf[];
  onStatusChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onProgressChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onHoursChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onHoursBlur: () => void;
  onNotesChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSaveNotes: () => void;
  onManageShelves: () => void;
  onToggleShelf: (shelfId: string, gameId: string) => void;
}

export function ProgressPanel({
  game,
  savedLabel,
  selectStatusValue,
  hoursDraft,
  notesDraft,
  shelves,
  onStatusChange,
  onProgressChange,
  onHoursChange,
  onHoursBlur,
  onNotesChange,
  onSaveNotes,
  onManageShelves,
  onToggleShelf,
}: ProgressPanelProps) {
  return (
    <aside className="management-panel" aria-labelledby="progress-panel-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Your library</p>
          <h2 id="progress-panel-title">Personal progress</h2>
        </div>
        <span className="saved-indicator">{savedLabel}</span>
      </div>

      <label className="form-field">
        Status
        <select value={selectStatusValue} onChange={onStatusChange}>
          {!game.inCollection && (
            <option value="catalog" disabled>
              Not in collection — choose status
            </option>
          )}
          <option value="backlog">Want to Play</option>
          <option value="playing">Currently Playing</option>
          <option value="completed">Completed</option>
          <option value="on-hold">On Hold</option>
          <option value="dropped">Dropped</option>
        </select>
      </label>

      <label className="form-field">
        <div className="form-field-header">
          <span>Completion</span>
          <output className="mono-num">{game.progress || 0}%</output>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={game.progress || 0}
          onChange={onProgressChange}
        />
      </label>

      <label className="form-field">
        Hours played
        <input
          type="number"
          min={0}
          step={1}
          value={hoursDraft}
          onChange={onHoursChange}
          onBlur={onHoursBlur}
        />
      </label>

      <label className="form-field">
        Personal notes
        <textarea
          rows={6}
          value={notesDraft}
          onChange={onNotesChange}
          placeholder="Leave a note for your future self..."
        />
      </label>

      <button
        type="button"
        className="outline-button save-notes-button"
        onClick={onSaveNotes}
      >
        Save notes
      </button>

      {shelves.length > 0 && (
        <div className="detail-shelves-box">
          <div className="detail-shelves-head">
            <span>Custom shelves</span>
            <button type="button" className="text-button" onClick={onManageShelves}>
              Manage
            </button>
          </div>
          <div className="detail-shelves-list">
            {shelves.map((shelf) => {
              const inShelf = shelf.gameIds.includes(game.id);
              return (
                <button
                  key={shelf.id}
                  type="button"
                  className={`detail-shelf-toggle ${inShelf ? "is-active" : ""}`}
                  onClick={() => onToggleShelf(shelf.id, game.id)}
                  aria-pressed={inShelf}
                >
                  <span>{shelf.name}</span>
                  <span className="detail-shelf-check" aria-hidden="true">
                    {inShelf ? <Check size={13} /> : <Plus size={13} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
