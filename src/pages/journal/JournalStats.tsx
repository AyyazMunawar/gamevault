// Six journal KPI stat cards (values computed in JournalPage via analytics).
import { AnimatedCounter, StaggerGroup, StaggerItem } from "../../components/MotionPrimitives";
import type { getJournalAnalytics } from "../../utils/analytics";

interface JournalStatsProps {
  stats: ReturnType<typeof getJournalAnalytics>;
}

export function JournalStats({ stats }: JournalStatsProps) {
  return (
    <StaggerGroup className="journal-stats">
      <StaggerItem>
        <article className="journal-stat accent">
          <span>Journal entries</span>
          <strong>
            <AnimatedCounter value={stats.total} />
          </strong>
          <small>Moments captured</small>
        </article>
      </StaggerItem>
      <StaggerItem>
        <article className="journal-stat">
          <span>Hours recorded</span>
          <strong>
            <AnimatedCounter
              value={stats.totalHours}
              decimals={Number.isInteger(stats.totalHours) ? 0 : 1}
              suffix="h"
            />
          </strong>
          <small>Logged across entries</small>
        </article>
      </StaggerItem>
      <StaggerItem>
        <article className="journal-stat">
          <span>Average rating</span>
          <strong>{stats.averageRating}/10</strong>
          <small>Your personal score</small>
        </article>
      </StaggerItem>
      <StaggerItem>
        <article className="journal-stat">
          <span>Games reviewed</span>
          <strong>
            <AnimatedCounter value={stats.reviewedGames} />
          </strong>
          <small>Unique titles reviewed</small>
        </article>
      </StaggerItem>
      <StaggerItem>
        <article className="journal-stat">
          <span>Most mentioned</span>
          <strong title={stats.mostMentioned}>{stats.mostMentioned}</strong>
          <small>Top game in notes</small>
        </article>
      </StaggerItem>
      <StaggerItem>
        <article className="journal-stat">
          <span>Recent activity</span>
          <strong>{stats.recentDate}</strong>
          <small>Last journal entry</small>
        </article>
      </StaggerItem>
    </StaggerGroup>
  );
}
