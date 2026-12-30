// Play Next picker controls panel (source / mood / rating / era + shuffle).
// Filter state stays in DiscoverToolsPage; changes also clear the pinned pick there.
import { Shuffle } from "lucide-react";
import { motion } from "motion/react";
import { MOOD_OPTIONS, type PickerEra, type PickerMood, type PickerSource } from "./pickerOptions";

interface PickerControlsProps {
  source: PickerSource;
  onSourceChange: (source: PickerSource) => void;
  mood: PickerMood;
  onMoodChange: (mood: PickerMood) => void;
  minRating: number;
  onMinRatingChange: (value: number) => void;
  era: PickerEra;
  onEraChange: (era: PickerEra) => void;
  poolCount: number;
  onShuffle: () => void;
}

export function PickerControls({
  source,
  onSourceChange,
  mood,
  onMoodChange,
  minRating,
  onMinRatingChange,
  era,
  onEraChange,
  poolCount,
  onShuffle,
}: PickerControlsProps) {
  return (
    <div className="picker-controls-panel">
      <div className="picker-control-group">
        <span className="picker-control-label">Pick from</span>
        <div className="picker-choice-row" role="group" aria-label="Recommendation source">
          {(
            [
              { key: "backlog", label: "My Backlog" },
              { key: "collection", label: "My Collection" },
              { key: "catalog", label: "All Games" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`picker-choice-btn ${source === opt.key ? "active" : ""}`}
              aria-pressed={source === opt.key}
              onClick={() => onSourceChange(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="picker-control-group">
        <span className="picker-control-label">Mood &amp; vibe</span>
        <div className="picker-choice-row" role="group" aria-label="Mood filter">
          {MOOD_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`picker-choice-btn ${mood === opt.key ? "active" : ""}`}
              aria-pressed={mood === opt.key}
              onClick={() => onMoodChange(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="picker-selects-row">
        <label className="picker-inline-field">
          <span>Rating floor</span>
          <select
            aria-label="Minimum rating"
            value={minRating}
                              onChange={(event) => onMinRatingChange(Number(event.target.value))}
          >
            <option value={0}>Any rating</option>
            <option value={4.2}>4.2+ Well-reviewed</option>
            <option value={4.6}>4.6+ Essential classics</option>
          </select>
        </label>

        <label className="picker-inline-field">
          <span>Release era</span>
          <select
            aria-label="Release era"
            value={era}
                              onChange={(event) => onEraChange(event.target.value as PickerEra)}
          >
            <option value="any">Any era</option>
            <option value="modern">Modern (2020+)</option>
            <option value="2010s">2010s Classics</option>
            <option value="retro">Retro (Pre-2010)</option>
          </select>
        </label>

        <div className="picker-roll-wrap">
          <span className="picker-pool-count mono-num">
            {poolCount.toLocaleString("en-US")}{" "}
            {poolCount === 1 ? "match" : "matches"}
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            className="primary-button"
            disabled={poolCount === 0}
            onClick={onShuffle}
          >
            <Shuffle size={15} className="accent-icon" /> Shuffle pick
          </motion.button>
        </div>
      </div>
    </div>
  );
}
