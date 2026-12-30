// Per-game milestone checklist section (markup moved verbatim from DetailsPage;
// state and handlers stay in DetailsPage and arrive as props).
import { Check, ListChecks, Plus, RefreshCw, Trash2 } from "lucide-react";
import type React from "react";
import type { GameMilestone } from "../../types/gamevault";

interface MilestonesSectionProps {
  gameId: string;
  items: GameMilestone[];
  newMilestoneText: string;
  onNewMilestoneTextChange: (text: string) => void;
  onAddMilestone: (event: React.FormEvent) => void;
  onToggleMilestone: (gameId: string, milestoneId: string) => void;
  onDeleteMilestone: (gameId: string, milestoneId: string) => void;
  onApplyDefaultMilestones: (gameId: string) => void;
  onSyncProgress: (gameId: string) => void;
}

export function MilestonesSection({
  gameId,
  items,
  newMilestoneText,
  onNewMilestoneTextChange,
  onAddMilestone,
  onToggleMilestone,
  onDeleteMilestone,
  onApplyDefaultMilestones,
  onSyncProgress,
}: MilestonesSectionProps) {
  const doneCount = items.filter((m) => m.completed).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <section className="details-section" aria-labelledby="milestones-heading">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Completion checklist</p>
          <h2 id="milestones-heading">Milestones &amp; objectives</h2>
        </div>
        {items.length > 0 ? (
          <button
            type="button"
            className="outline-button milestone-sync-btn"
            onClick={() => onSyncProgress(gameId)}
          >
            <RefreshCw size={13} /> Sync progress ({pct}%)
          </button>
        ) : (
          <button
            type="button"
            className="outline-button milestone-sync-btn"
            onClick={() => onApplyDefaultMilestones(gameId)}
          >
            <ListChecks size={14} /> Load standard template
          </button>
        )}
      </div>

      <div className="milestones-card">
        {items.length > 0 && (
          <>
            <div className="milestone-summary-row">
              <span>
                {doneCount} of {items.length} objectives completed
              </span>
              <strong className="mono-num">{pct}%</strong>
            </div>
            <div className="progress-track">
              <span style={{ width: `${pct}%` }} />
            </div>
            <ul className="milestone-list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`milestone-item ${item.completed ? "is-done" : ""}`}
                >
                  <button
                    type="button"
                    className="milestone-check-btn"
                    onClick={() => onToggleMilestone(gameId, item.id)}
                    aria-pressed={item.completed}
                  >
                    <span className="milestone-box" aria-hidden="true">
                      {item.completed && <Check size={12} />}
                    </span>
                    <span className="milestone-label">{item.label}</span>
                  </button>
                  <button
                    type="button"
                    className="milestone-delete-btn"
                    onClick={() => onDeleteMilestone(gameId, item.id)}
                    aria-label={`Remove milestone ${item.label}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <form className="milestone-add-form" onSubmit={onAddMilestone}>
          <input
            type="text"
            value={newMilestoneText}
            onChange={(event) => onNewMilestoneTextChange(event.target.value)}
            placeholder="Add a custom milestone (e.g., Defeat final boss, 100% Platinum)..."
            aria-label="New milestone objective"
          />
          <button type="submit" className="outline-button">
            <Plus size={14} /> Add
          </button>
        </form>
      </div>
    </section>
  );
}
