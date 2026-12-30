// Bulk-edit bar shown in Collection select mode: set status,
// favorite/unfavorite, add a tag, or remove the selected games
// (with an inline two-step confirm for removal).
import { CheckSquare, Heart, HeartOff, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { GameStatus } from "../../types/gamevault";
import type { BulkAction } from "../../utils/bulkEdit";

interface BulkActionBarProps {
  selectedCount: number;
  visibleCount: number;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onExitSelectMode: () => void;
  onApply: (action: BulkAction) => void;
}

const STATUS_OPTIONS: { value: Exclude<GameStatus, "catalog">; label: string }[] =
  [
    { value: "playing", label: "Currently Playing" },
    { value: "completed", label: "Completed" },
    { value: "backlog", label: "Want to Play" },
    { value: "on-hold", label: "On Hold" },
    { value: "dropped", label: "Dropped" },
  ];

export function BulkActionBar({
  selectedCount,
  visibleCount,
  onSelectAllVisible,
  onClearSelection,
  onExitSelectMode,
  onApply,
}: BulkActionBarProps) {
  const [tag, setTag] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const hasSelection = selectedCount > 0;

  const applyTag = () => {
    const clean = tag.trim();
    if (!clean || !hasSelection) return;
    onApply({ type: "add-tag", tag: clean });
    setTag("");
  };

  return (
    <div className="bulk-action-bar" role="region" aria-label="Bulk edit">
      <div className="bulk-action-summary">
        <strong>
          {selectedCount} selected
        </strong>
        <button
          type="button"
          className="bulk-link-button"
          onClick={onSelectAllVisible}
          disabled={visibleCount === 0}
        >
          <CheckSquare size={14} /> Select all visible ({visibleCount})
        </button>
        {hasSelection && (
          <button
            type="button"
            className="bulk-link-button"
            onClick={() => {
              onClearSelection();
              setConfirmRemove(false);
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div className="bulk-action-controls">
        <select
          value=""
          disabled={!hasSelection}
          aria-label="Set status for selected games"
          onChange={(event) => {
            const status = event.target.value as Exclude<
              GameStatus,
              "catalog"
            >;
            if (status) onApply({ type: "set-status", status });
          }}
        >
          <option value="">Set status…</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="outline-button bulk-button"
          disabled={!hasSelection}
          onClick={() => onApply({ type: "favorite" })}
        >
          <Heart size={14} /> Favorite
        </button>
        <button
          type="button"
          className="outline-button bulk-button"
          disabled={!hasSelection}
          onClick={() => onApply({ type: "unfavorite" })}
        >
          <HeartOff size={14} /> Unfavorite
        </button>

        <span className="bulk-tag-control">
          <input
            type="text"
            value={tag}
            maxLength={30}
            disabled={!hasSelection}
            placeholder="Add tag…"
            aria-label="Tag to add to selected games"
            onChange={(event) => setTag(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyTag();
              }
            }}
          />
          <button
            type="button"
            className="outline-button bulk-button"
            disabled={!hasSelection || !tag.trim()}
            onClick={applyTag}
          >
            <Tag size={14} /> Add
          </button>
        </span>

        {confirmRemove ? (
          <span className="bulk-confirm-remove">
            <span>
              Remove {selectedCount}{" "}
              {selectedCount === 1 ? "game" : "games"}?
            </span>
            <button
              type="button"
              className="bulk-danger-button"
              onClick={() => {
                onApply({ type: "remove" });
                setConfirmRemove(false);
              }}
            >
              Yes, remove
            </button>
            <button
              type="button"
              className="outline-button bulk-button"
              onClick={() => setConfirmRemove(false)}
            >
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="outline-button bulk-button bulk-remove-button"
            disabled={!hasSelection}
            onClick={() => setConfirmRemove(true)}
          >
            <Trash2 size={14} /> Remove
          </button>
        )}

        <button
          type="button"
          className="outline-button bulk-button"
          onClick={onExitSelectMode}
        >
          <X size={14} /> Done
        </button>
      </div>
    </div>
  );
}
