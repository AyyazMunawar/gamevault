// Journal sidebar: personal reviews list + writing prompt panel.
import { ArrowRight } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import type { Game, JournalEntry } from "../../types/gamevault";

interface JournalSidebarProps {
  reviews: JournalEntry[];
  gamesById: Map<string, Game>;
  onOpenEntry: (entryId: string) => void;
  onNewEntry: () => void;
}

export function JournalSidebar({ reviews, gamesById, onOpenEntry, onNewEntry }: JournalSidebarProps) {
  return (
    <aside className="journal-sidebar">
      <section className="journal-side-panel">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Personal reviews</p>
            <h2>Reviews</h2>
          </div>
          <span className="section-meta">{reviews.length}</span>
        </div>

        {reviews.length > 0 ? (
          <div>
            {reviews.slice(0, 5).map((entry) => {
              const game = gamesById.get(entry.gameId);
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="review-item"
                  onClick={() => onOpenEntry(entry.id)}
                >
                  <span className="review-thumb">
                    <GameCover
                      src={game?.cover || ""}
                      fallbackSrc={game?.headerImage}
                      alt={`${game?.title || "Game"} artwork`}
                      title={game?.title || "Game"}
                      genre={game?.genre}
                    />
                  </span>
                  <div className="review-item-copy">
                    <strong>{game?.title || "Unknown game"}</strong>
                    <span>★ {entry.personalRating}/10</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="empty-small">Your first review is still waiting.</p>
        )}
      </section>

      <section className="journal-side-panel journal-prompt">
        <p className="section-kicker">A small ritual</p>
        <h3>Leave a note for your future self.</h3>
        <p>Some sessions deserve more than a completion percentage.</p>
        <button
          type="button"
          className="text-button"
          onClick={onNewEntry}
        >
          Open journal editor <ArrowRight size={14} />
        </button>
      </section>
    </aside>
  );
}
