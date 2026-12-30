// Journal entry editor modal. Form state lives in JournalPage; every field
// is controlled via props so save/delete behavior is unchanged.
import { ArrowRight, X } from "lucide-react";
import type React from "react";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game } from "../../types/gamevault";

interface JournalEditorModalProps {
  open: boolean;
  editingId: string | null;
  selectableGames: Game[];
  gameId: string;
  onGameIdChange: (value: string) => void;
  type: "journal" | "review";
  onTypeChange: (value: "journal" | "review") => void;
  date: string;
  onDateChange: (value: string) => void;
  title: string;
  onTitleChange: (value: string) => void;
  content: string;
  onContentChange: (value: string) => void;
  rating: number;
  onRatingChange: (value: number) => void;
  hours: string;
  onHoursChange: (value: string) => void;
  moment: string;
  onMomentChange: (value: string) => void;
  tags: string;
  onTagsChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  onDelete: () => void;
}

export function JournalEditorModal({
  open,
  editingId,
  selectableGames,
  gameId,
  onGameIdChange,
  type,
  onTypeChange,
  date,
  onDateChange,
  title,
  onTitleChange,
  content,
  onContentChange,
  rating,
  onRatingChange,
  hours,
  onHoursChange,
  moment,
  onMomentChange,
  tags,
  onTagsChange,
  onClose,
  onSubmit,
  onDelete,
}: JournalEditorModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="editorModalTitle"
      cardClassName="modal-card modal-card-wide"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker">Personal archive</p>
          <h2 id="editorModalTitle">
            {editingId ? "Edit journal entry" : "New journal entry"}
          </h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close journal editor"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={onSubmit}>
        <label className="form-field">
          Game
          <select
            required
            value={gameId}
            onChange={(event) => onGameIdChange(event.target.value)}
          >
            {selectableGames.map((game) => (
              <option key={game.id} value={game.id}>
                {game.title}
              </option>
            ))}
          </select>
        </label>

        <div className="form-row">
          <label className="form-field">
            Entry type
            <select
              value={type}
              onChange={(event) =>
                onTypeChange(event.target.value as "journal" | "review")
              }
            >
              <option value="journal">Journal entry</option>
              <option value="review">Personal review</option>
            </select>
          </label>

          <label className="form-field">
            Entry date
            <input
              type="date"
              required
              value={date}
              onChange={(event) => onDateChange(event.target.value)}
            />
          </label>
        </div>

        <label className="form-field">
          Entry title
          <input
            type="text"
            required
            maxLength={80}
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="What stayed with you?"
          />
        </label>

        <label className="form-field">
          Your experience
          <textarea
            rows={6}
            required
            value={content}
            onChange={(event) => onContentChange(event.target.value)}
            placeholder="Write about the session, the feeling, the details..."
          />
        </label>

        <div className="form-row">
          <label className="form-field">
            <div className="form-field-header">
              <span>Personal rating</span>
              <output className="mono-num">{rating} / 10</output>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={rating}
              onChange={(event) => onRatingChange(Number(event.target.value))}
            />
          </label>

          <label className="form-field">
            Hours played
            <input
              type="number"
              min={0}
              step={0.5}
              value={hours}
              onChange={(event) => onHoursChange(event.target.value)}
            />
          </label>
        </div>

        <label className="form-field">
          <span>
            Memorable moment <span className="field-optional">(optional)</span>
          </span>
          <input
            type="text"
            maxLength={160}
            value={moment}
            onChange={(event) => onMomentChange(event.target.value)}
            placeholder="A scene, line, or discovery..."
          />
        </label>

        <label className="form-field">
          <span>
            Tags <span className="field-optional">(comma separated)</span>
          </span>
          <input
            type="text"
            value={tags}
            onChange={(event) => onTagsChange(event.target.value)}
            placeholder="story, atmosphere, exploration"
          />
        </label>

        <div className={`modal-actions ${editingId ? "modal-actions-split" : ""}`}>
          {editingId && (
            <button
              type="button"
              className="danger-button"
                              onClick={onDelete}
            >
              Delete entry
            </button>
          )}

          <div className="modal-actions-group">
            <button
              type="button"
              className="text-button"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="primary-button">
              Save entry <ArrowRight size={15} className="accent-icon" />
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
