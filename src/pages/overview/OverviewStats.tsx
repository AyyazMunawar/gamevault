// KPI stat strip (markup moved verbatim from OverviewPage).
import { Bookmark, CheckCircle2, Gamepad2, Library } from "lucide-react";
import {
  AnimatedCounter,
  StaggerGroup,
  StaggerItem,
} from "../../components/MotionPrimitives";
import type { GameStatus } from "../../types/gamevault";
import type { getDashboardStats } from "../../utils/analytics";

interface OverviewStatsProps {
  stats: ReturnType<typeof getDashboardStats>;
  onOpenCollectionWithFilter: (
    filter: "all" | Exclude<GameStatus, "catalog">
  ) => void;
}

export function OverviewStats({
  stats,
  onOpenCollectionWithFilter,
}: OverviewStatsProps) {
  return (
    <StaggerGroup className="stats-grid">
      <StaggerItem>
        <button
          type="button"
          className="stat-card"
          onClick={() => onOpenCollectionWithFilter("all")}
        >
          <div className="stat-icon lime" aria-hidden="true">
            <Library size={19} />
          </div>
          <div>
            <span className="stat-card-label">Total games</span>
            <strong className="stat-card-value">
              <AnimatedCounter value={stats.total} />
            </strong>
            <small className="stat-card-note">Across all statuses</small>
          </div>
        </button>
      </StaggerItem>

      <StaggerItem>
        <button
          type="button"
          className="stat-card"
          onClick={() => onOpenCollectionWithFilter("playing")}
        >
          <div className="stat-icon amber" aria-hidden="true">
            <Gamepad2 size={19} />
          </div>
          <div>
            <span className="stat-card-label">Currently playing</span>
            <strong className="stat-card-value">
              <AnimatedCounter value={stats.playing} />
            </strong>
            <small className="stat-card-note">Active sessions</small>
          </div>
        </button>
      </StaggerItem>

      <StaggerItem>
        <button
          type="button"
          className="stat-card"
          onClick={() => onOpenCollectionWithFilter("completed")}
        >
          <div className="stat-icon teal" aria-hidden="true">
            <CheckCircle2 size={19} />
          </div>
          <div>
            <span className="stat-card-label">Completed</span>
            <strong className="stat-card-value">
              <AnimatedCounter value={stats.completed} />
            </strong>
            <small className="stat-card-note">Finished stories</small>
          </div>
        </button>
      </StaggerItem>

      <StaggerItem>
        <button
          type="button"
          className="stat-card"
          onClick={() => onOpenCollectionWithFilter("backlog")}
        >
          <div className="stat-icon violet" aria-hidden="true">
            <Bookmark size={19} />
          </div>
          <div>
            <span className="stat-card-label">Backlog</span>
            <strong className="stat-card-value">
              <AnimatedCounter value={stats.backlog} />
            </strong>
            <small className="stat-card-note">Waiting in queue</small>
          </div>
        </button>
      </StaggerItem>
    </StaggerGroup>
  );
}
