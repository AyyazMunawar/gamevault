// Manage-game modal (status / progress / hours / notes). Edit state and the
// status<->progress coupling stay in CollectionPage via the change handlers.
import { ArrowRight, X } from "lucide-react";
import type React from "react";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game, GameStatus } from "../../types/gamevault";

interface ManageGameModalProps {
  game: Game | null;
  status: Exclude<GameStatus, "catalog">;
  onStatusChange: (status: Exclude<GameStatus, "catalog">) => void;
  progress: number;
  onProgressChange: (value: number) => void;
  hours: string;
  onHoursChange: (value: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  onRemove: (gameId: string) => void;
}

export function ManageGameModal({
  game,
  status,
  onStatusChange,
  progress,
  onProgressChange,
  hours,
  onHoursChange,
  notes,
  onNotesChange,
  onClose,
  onSubmit,
  onRemove,
}: ManageGameModalProps) {
  return (
    <ModalShell
      open={Boolean(game)}
      onClose={onClose}
      labelledBy="manageGameTitle"
    >
      {game && (
        <>
          <div className="modal-heading">
            <div>
              <p className="section-kicker">Collection update</p>
              <h2 id="manageGameTitle">{game.title}</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close game management"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={onSubmit}>
            <label className="form-field">
              Status
              <select
                value={status}
                                  onChange={(event) =>
                    onStatusChange(event.target.value as Exclude<GameStatus, "catalog">)
                  }
              >
                <option value="playing">Currently playing</option>
                <option value="completed">Completed</option>
                <option value="backlog">Want to play</option>
                <option value="on-hold">On hold</option>
                <option value="dropped">Dropped</option>
              </select>
            </label>

            <label className="form-field">
              <div className="form-field-header">
                <span>Completion</span>
                <output className="mono-num">{progress}%</output>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={progress}
                                  onChange={(event) => onProgressChange(Number(event.target.value))}
              />
            </label>

            <label className="form-field">
              Hours played
              <input
                type="number"
                min={0}
                step={1}
                value={hours}
                onChange={(event) => onHoursChange(event.target.value)}
              />
            </label>

            <label className="form-field">
              Personal notes
              <textarea
                rows={5}
                value={notes}
                onChange={(event) => onNotesChange(event.target.value)}
                placeholder="Leave a note for your future self..."
              />
            </label>

            <div className="modal-actions modal-actions-split">
              <button
                type="button"
                className="danger-button"
                                  onClick={() => onRemove(game.id)}
              >
                Remove game
              </button>
              <div className="modal-actions-group">
                <button
                  type="button"
                  className="text-button"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save changes <ArrowRight size={15} className="accent-icon" />
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </ModalShell>
  );
}
