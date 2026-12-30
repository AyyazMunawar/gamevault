// Gaming timeline section (journal entries + collection milestones, merged
// and sorted in JournalPage; this renders the list and order toggle).
import { ArrowUpDown } from "lucide-react";
import { formatDisplayDate } from "../../utils/analytics";

export interface TimelineItem {
  id: string;
  date: string;
  title: string;
  detail: string;
  entryId: string | null;
  gameId: string;
}

interface JournalTimelineProps {
  items: TimelineItem[];
  oldestFirst: boolean;
  onToggleOrder: () => void;
  onOpenEntry: (entryId: string) => void;
  onOpenGame: (gameId: string) => void;
}

export function JournalTimeline({
  items,
  oldestFirst,
  onToggleOrder,
  onOpenEntry,
  onOpenGame,
}: JournalTimelineProps) {
  return (
    <section className="section-block" aria-labelledby="timeline-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">The long view</p>
          <h2 id="timeline-title">Gaming timeline</h2>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={onToggleOrder}
        >
          {oldestFirst ? "Newest first" : "Oldest first"}{" "}
          <ArrowUpDown size={14} />
        </button>
      </div>

      {items.length > 0 ? (
        <div className="journal-timeline">
          {items.map((item) => (
            <div key={item.id} className="timeline-item">
              <time className="timeline-date">{formatDisplayDate(item.date)}</time>
              <div className="timeline-content">
                <strong>
                  <button
                    type="button"
                    className="timeline-entry-link"
                    onClick={() =>
                      item.entryId
                        ? onOpenEntry(item.entryId)
                        : onOpenGame(item.gameId)
                    }
                  >
                    {item.title}
                  </button>
                </strong>
                <span>{item.detail}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty-small">
          Your timeline will appear as you play and write entries.
        </p>
      )}
    </section>
  );
}
