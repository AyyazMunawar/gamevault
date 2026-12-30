// "Add from catalog" picker modal for the tier board.
import { Search, X } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game, TierRank } from "../../types/gamevault";
import { TIER_RANKS } from "../../utils/storage";
import { TIER_META } from "./tierMeta";
import { formatRatingLabel } from "../../utils/analytics";

interface CatalogTierModalProps {
  open: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  targetRank: TierRank;
  onTargetRankChange: (rank: TierRank) => void;
  matches: Game[];
  getRankForGame: (gameId: string) => TierRank | "unranked";
  onToggleGame: (gameId: string, isInTarget: boolean) => void;
  onClose: () => void;
}

export function CatalogTierModal({
  open,
  query,
  onQueryChange,
  targetRank,
  onTargetRankChange,
  matches,
  getRankForGame,
  onToggleGame,
  onClose,
}: CatalogTierModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      labelledBy="tierCatalogTitle"
      cardClassName="modal-card modal-card-wide"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker">Full catalog search</p>
          <h2 id="tierCatalogTitle">Add any game to Tier {targetRank}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close catalog picker"
        >
          <X size={18} />
        </button>
      </div>

      <div className="tier-picker-controls">
        <div className="tier-picker-search">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search games..."
            aria-label="Search catalog games to add to a tier"
          />
        </div>

        <div className="tier-target-pills" role="group" aria-label="Target tier">
          {TIER_RANKS.map((rank) => (
            <button
              key={rank}
              type="button"
              className={`quick-rank-btn ${TIER_META[rank].toneClass} ${targetRank === rank ? "is-selected" : ""}`}
              aria-label={`Target Tier ${rank}`}
              aria-pressed={targetRank === rank}
              onClick={() => onTargetRankChange(rank)}
            >
              {rank}
            </button>
          ))}
        </div>
      </div>

      <div className="picker-results-list">
        {matches.map((game) => {
          const currentRank = getRankForGame(game.id);
          const isInTarget = currentRank === targetRank;
          return (
            <button
              key={game.id}
              type="button"
              className="picker-result-row"
                              onClick={() => onToggleGame(game.id, isInTarget)}
            >
              <span className="picker-result-thumb">
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={game.title}
                  title={game.title}
                  genre={game.genre}
                />
              </span>
              <span className="picker-result-copy">
                <strong>{game.title}</strong>
                <span>
                  {game.genre} · {game.releaseYear} · {formatRatingLabel(game.rating)}
                </span>
              </span>
              <span className={`picker-result-badge ${currentRank !== "unranked" ? "is-assigned" : ""}`}>
                {currentRank === "unranked" ? `Add to ${targetRank}` : `Tier ${currentRank}`}
              </span>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}
