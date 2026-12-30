// Yearly gaming challenge card (markup moved verbatim from OverviewPage;
// goal state and handlers stay in OverviewPage and arrive as props).
import { Minus, Plus, Target, Trophy } from "lucide-react";
import { motion } from "motion/react";
import { PREMIUM_EASE } from "../../components/MotionPrimitives";
import type { YearlyGoal } from "../../types/gamevault";
import type { getDashboardStats } from "../../utils/analytics";

interface YearlyGoalPanelProps {
  stats: ReturnType<typeof getDashboardStats>;
  yearlyGoal: YearlyGoal;
  goalPct: number;
  onDecreaseTarget: () => void;
  onIncreaseTarget: () => void;
  onOpenWrapped: () => void;
}

export function YearlyGoalPanel({
  stats,
  yearlyGoal,
  goalPct,
  onDecreaseTarget,
  onIncreaseTarget,
  onOpenWrapped,
}: YearlyGoalPanelProps) {
  return (
    <aside className="goal-panel" aria-labelledby="yearly-goal-title">
      <div className="goal-panel-head">
        <div>
          <p className="section-kicker">{yearlyGoal.year} challenge</p>
          <h2 id="yearly-goal-title">Yearly goal</h2>
        </div>
        <div className="goal-stepper" role="group" aria-label="Adjust yearly target">
          <button
            type="button"
            className="subtle-icon-btn"
            onClick={onDecreaseTarget}
            aria-label="Decrease yearly target"
          >
            <Minus size={13} />
          </button>
          <span className="mono-num goal-target-val">{yearlyGoal.target}</span>
          <button
            type="button"
            className="subtle-icon-btn"
            onClick={onIncreaseTarget}
            aria-label="Increase yearly target"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      <div className="goal-metric-row">
        <strong className="tabular-nums">
          <Target size={16} aria-hidden="true" />
          {stats.completed} / {yearlyGoal.target} finished
        </strong>
        <span className="mono-num">{goalPct}%</span>
      </div>

      <div className="progress-track">
        <motion.span
          initial={false}
          animate={{ width: `${goalPct}%` }}
          transition={{ duration: 0.45, ease: PREMIUM_EASE }}
        />
      </div>

      <p className="goal-panel-note">
        {stats.completed >= yearlyGoal.target
          ? "Target reached! Raise your challenge or celebrate in Wrapped."
          : `${yearlyGoal.target - stats.completed} more ${
              yearlyGoal.target - stats.completed === 1 ? "game" : "games"
            } to hit your ${yearlyGoal.year} milestone.`}
      </p>

      <button
        type="button"
        className="outline-button full-width-btn"
        onClick={onOpenWrapped}
      >
        <Trophy size={14} /> Open Vault Wrapped
      </button>
    </aside>
  );
}
