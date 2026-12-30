// Backlog-progress ring panel (markup moved verbatim from OverviewPage).
import { ArrowRight } from "lucide-react";
import type React from "react";
import { AnimatedCounter } from "../../components/MotionPrimitives";
import type { getDashboardStats } from "../../utils/analytics";

interface BacklogPanelProps {
  stats: ReturnType<typeof getDashboardStats>;
  recentMode: "recent" | "backlog";
  onToggleBacklogMode: () => void;
}

export function BacklogPanel({
  stats,
  recentMode,
  onToggleBacklogMode,
}: BacklogPanelProps) {
  return (
    <aside className="backlog-panel" aria-labelledby="backlog-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Completion pace</p>
          <h2 id="backlog-title">Backlog progress</h2>
        </div>
      </div>

      <div
        className="backlog-ring"
        style={{ "--progress": `${stats.backlogProgress}%` } as React.CSSProperties}
      >
        <div className="backlog-ring-copy">
          <strong>
            <AnimatedCounter value={stats.backlogProgress} suffix="%" />
          </strong>
          <span>completed</span>
        </div>
      </div>

      <p className="backlog-copy">
        You have finished {stats.completed} out of {stats.completed + stats.backlog} queued
        titles. Pick your next adventure when ready.
      </p>

      <div className="backlog-stats">
        <span>
          Completed <b>{stats.completed}</b>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Backlog <b>{stats.backlog}</b>
        </span>
      </div>

      <button
        type="button"
        className="outline-button full-width-btn"
        onClick={onToggleBacklogMode}
      >
        {recentMode === "backlog" ? "Show recently added" : "Filter backlog queue"}{" "}
        <ArrowRight size={15} />
      </button>
    </aside>
  );
}
