// Journal entry reader modal (entry resolved by ID in JournalPage).
import { X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game, JournalEntry } from "../../types/gamevault";
import { formatDisplayDate } from "../../utils/analytics";

interface JournalReaderModalProps {
  entry: JournalEntry | null;
  game: Game | null;
  onClose: () => void;
  onDelete: (entryId: string) => void;
  onEdit: (entry: JournalEntry) => void;
}

export function JournalReaderModal({ entry, game, onClose, onDelete, onEdit }: JournalReaderModalProps) {
  return (
    <ModalShell
      open={Boolean(entry)}
      onClose={onClose}
      labelledBy="readerModalTitle"
      cardClassName="modal-card reader-card"
    >
      {entry && (
        <>
          <div className="reader-cover">
            <GameCover
              src={game?.headerImage || game?.cover || ""}
              fallbackSrc={game?.cover}
              alt={`${game?.title || "Game"} artwork`}
              title={game?.title || "Journal"}
              genre={game?.genre}
            />
            <button
              type="button"
              className="icon-button reader-close"
              onClick={onClose}
              aria-label="Close journal reader"
            >
              <X size={18} />
            </button>
          </div>

          <div className="reader-body">
            <p className="section-kicker">
              {game?.title || "Unknown game"} ·{" "}
              {entry.entryType === "review" ? "Personal review" : "Journal entry"}
            </p>
            <h2 id="readerModalTitle">{entry.title}</h2>
            <div className="reader-meta">
              <span>
                ★ <strong>{entry.personalRating}/10</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDisplayDate(entry.date)}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.hoursPlayed}h recorded</span>
            </div>

            <p className="reader-content">{entry.content}</p>

            {entry.memorableMoment && (
              <div className="reader-moment">
                <strong>Memorable moment:</strong> {entry.memorableMoment}
              </div>
            )}

            {entry.tags.length > 0 && (
              <p className="reader-tags">Tags: {entry.tags.join(" · ")}</p>
            )}

            <div className="modal-actions modal-actions-split">
              <button
                type="button"
                className="danger-button"
                                  onClick={() => onDelete(entry.id)}
              >
                Delete entry
              </button>
              <button
                type="button"
                className="outline-button"
                                  onClick={() => onEdit(entry)}
              >
                Edit entry
              </button>
            </div>
          </div>
        </>
      )}
    </ModalShell>
  );
}
