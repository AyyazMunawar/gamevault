// Create / edit custom shelf form modal.
import { X } from "lucide-react";
import type React from "react";
import { ModalShell } from "../../components/MotionPrimitives";
import type { CustomShelf } from "../../types/gamevault";

interface ShelfFormModalProps {
  open: boolean;
  editingShelf: CustomShelf | null;
  name: string;
  description: string;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function ShelfFormModal({
  open,
  editingShelf,
  name,
  description,
  onNameChange,
  onDescriptionChange,
  onClose,
  onSubmit,
}: ShelfFormModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="shelfModalTitle"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker">Custom shelf</p>
          <h2 id="shelfModalTitle">{editingShelf ? "Edit shelf" : "Create a new shelf"}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close shelf form"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={onSubmit}>
        <label className="form-field">
          Shelf name
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="e.g., Cozy Rainy Day, Best Boss Fights"
          />
        </label>

        <label className="form-field">
          Description (optional)
          <textarea
            rows={3}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="What ties these games together?"
          />
        </label>

        <div className="modal-actions">
          <button
            type="button"
            className="text-button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="primary-button">
            {editingShelf ? "Save shelf" : "Create shelf"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
