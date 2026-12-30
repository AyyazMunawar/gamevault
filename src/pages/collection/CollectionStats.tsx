// Six collection status KPI cards (display only; the toolbar tabs filter).
import { AnimatedCounter, StaggerGroup, StaggerItem } from "../../components/MotionPrimitives";
import type { getCollectionAnalytics } from "../../utils/analytics";
import type { CategoryFilter } from "./collectionFilters";

interface CollectionStatsProps {
  analytics: ReturnType<typeof getCollectionAnalytics>;
}

export function CollectionStats({ analytics }: CollectionStatsProps) {
const statCards: {
  key: CategoryFilter;
  label: string;
  value: number;
  note: string;
  tone: string;
}[] = [
  { key: "all", label: "Total Games", value: analytics.total, note: "In your library", tone: "" },
  {
    key: "playing",
    label: "Currently Playing",
    value: analytics.playing,
    note: "Active sessions",
    tone: "playing",
  },
  {
    key: "completed",
    label: "Completed",
    value: analytics.completed,
    note: "Finished games",
    tone: "completed",
  },
  {
    key: "backlog",
    label: "Want to Play",
    value: analytics.backlog,
    note: "Waiting for you",
    tone: "backlog",
  },
  {
    key: "on-hold",
    label: "On Hold",
    value: analytics.onHold,
    note: "Paused for later",
    tone: "hold",
  },
  {
    key: "dropped",
    label: "Dropped",
    value: analytics.dropped,
    note: "Not continuing",
    tone: "dropped",
  },
];

  return (
    <StaggerGroup className="collection-stats-grid">
      {statCards.map((card) => (
        <StaggerItem key={card.key}>
          <article className={`collection-stat ${card.tone}`}>
            <span>{card.label}</span>
            <strong>
              <AnimatedCounter value={card.value} />
            </strong>
            <small>{card.note}</small>
          </article>
        </StaggerItem>
      ))}
    </StaggerGroup>
  );
}
