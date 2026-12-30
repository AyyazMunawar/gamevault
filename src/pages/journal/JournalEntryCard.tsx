// One journal entry card in the entries list (click opens the reader modal).
import { motion } from "motion/react";
import { GameCover } from "../../components/GameCover";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { Game, JournalEntry } from "../../types/gamevault";
import { formatDisplayDate } from "../../utils/analytics";

interface JournalEntryCardProps {
  entry: JournalEntry;
  game: Game | undefined;
  onOpen: (entryId: string) => void;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (entryId: string) => void;
}

export function JournalEntryCard({ entry, game, onOpen, onEdit, onDelete }: JournalEntryCardProps) {
  return (
    <motion.article
      
      layout
      className="journal-entry-card"
      tabIndex={0}
      role="button"
      aria-label={`Open journal entry ${entry.title}`}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: PREMIUM_EASE }}
      onClick={() => onOpen(entry.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(entry.id);
        }
      }}
    >
      <div className="journal-cover">
        <GameCover
          src={game?.cover || ""}
          fallbackSrc={game?.headerImage}
          alt={`${game?.title || "Game"} artwork`}
          title={game?.title || "Journal"}
          genre={game?.genre}
        />
      </div>

      <div className="journal-card-body">
        <div className="journal-card-kicker">
          <span>{game?.title || "Unknown game"}</span>
          <span aria-hidden="true">·</span>
          <span>
            {entry.entryType === "review"
              ? "Personal review"
              : formatDisplayDate(entry.date)}
          </span>
        </div>
        <h3>{entry.title}</h3>
        <p>{entry.content}</p>
        <div className="journal-card-footer">
          <strong className="journal-rating">
            ★ {entry.personalRating}/10
          </strong>
          <span aria-hidden="true">·</span>
          <span>{formatDisplayDate(entry.date)}</span>
          <span aria-hidden="true">·</span>
          <span>{entry.hoursPlayed}h logged</span>
          {entry.tags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{entry.tags.slice(0, 3).join(", ")}</span>
            </>
          )}
        </div>
      </div>

      <div className="journal-card-actions">
        <button
          type="button"
          className="text-button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit(entry);
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          Edit
        </button>
        <button
          type="button"
          className="danger-button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete(entry.id);
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          Delete
        </button>
      </div>
    </motion.article>
  );
}
