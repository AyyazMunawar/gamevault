// Sticky personal-progress sidebar (markup moved verbatim from DetailsPage;
// draft state and change handlers stay in DetailsPage and arrive as props).
import { Check, Plus, Star, X } from "lucide-react";
import { useState } from "react";
import type React from "react";
import type {
  CustomShelf,
  Game,
  GameStatus,
  OwnedPlatform,
} from "../../types/gamevault";
import { OWNED_PLATFORMS } from "../../utils/storage";

interface ProgressPanelProps {
  game: Game;
  savedLabel: string;
  selectStatusValue: GameStatus;
  hoursDraft: string;
  notesDraft: string;
  shelves: CustomShelf[];
  personalRating: number | null;
  startedAt: string;
  finishedAt: string;
  ownedPlatform: OwnedPlatform | "";
  tags: string[];
  onPersonalRatingChange: (rating: number | null) => void;
  onStartedAtChange: (date: string | null) => void;
  onFinishedAtChange: (date: string | null) => void;
  onOwnedPlatformChange: (platform: OwnedPlatform | null) => void;
  onTagsChange: (tags: string[]) => void;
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
  personalRating,
  startedAt,
  finishedAt,
  ownedPlatform,
  tags,
  onPersonalRatingChange,
  onStartedAtChange,
  onFinishedAtChange,
  onOwnedPlatformChange,
  onTagsChange,
  onStatusChange,
  onProgressChange,
  onHoursChange,
  onHoursBlur,
  onNotesChange,
  onSaveNotes,
  onManageShelves,
  onToggleShelf,
}: ProgressPanelProps) {
  const [tagDraft, setTagDraft] = useState("");

  const addTag = () => {
    const tag = tagDraft.trim();
    if (!tag) return;
    onTagsChange([...tags, tag]);
    setTagDraft("");
  };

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


      <div className="form-field">
        <span>Your rating</span>
        <div className="star-rating" role="radiogroup" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = (personalRating ?? 0) >= star;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={personalRating === star}
                aria-label={`${star} star${star === 1 ? "" : "s"}`}
                className={`star-rating-btn ${active ? "is-active" : ""}`}
                onClick={() =>
                  onPersonalRatingChange(personalRating === star ? null : star)
                }
              >
                <Star size={20} fill={active ? "currentColor" : "none"} />
              </button>
            );
          })}
          <span className="star-rating-label">
            {personalRating ? `${personalRating} / 5` : "Not rated"}
          </span>
        </div>
      </div>

      <label className="form-field">
        Owned on
        <select
          value={ownedPlatform}
          onChange={(event) =>
            onOwnedPlatformChange(
              event.target.value === ""
                ? null
                : (event.target.value as OwnedPlatform)
            )
          }
        >
          <option value="">Not set</option>
          {OWNED_PLATFORMS.map((platform) => (
            <option key={platform} value={platform}>
              {platform}
            </option>
          ))}
        </select>
      </label>

      <div className="date-fields-row">
        <label className="form-field">
          Started
          <input
            type="date"
            value={startedAt}
            max={finishedAt || undefined}
            onChange={(event) => onStartedAtChange(event.target.value || null)}
          />
        </label>
        <label className="form-field">
          Finished
          <input
            type="date"
            value={finishedAt}
            min={startedAt || undefined}
            onChange={(event) => onFinishedAtChange(event.target.value || null)}
          />
        </label>
      </div>

      <div className="form-field">
        <span>Tags</span>
        {tags.length > 0 && (
          <div className="tag-chips">
            {tags.map((tag) => (
              <span key={tag} className="tag-chip">
                {tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => onTagsChange(tags.filter((t) => t !== tag))}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="tag-add-row">
          <input
            type="text"
            value={tagDraft}
            maxLength={30}
            placeholder="Add a tag, e.g. co-op"
            aria-label="Add a tag"
            onChange={(event) => setTagDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                addTag();
              }
            }}
          />
          <button type="button" className="outline-button" onClick={addTag}>
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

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
