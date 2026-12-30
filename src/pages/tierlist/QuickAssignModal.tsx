// Quick-assign tier modal (accessible click/tap alternative to drag-and-drop).
import { ArrowRight, X } from "lucide-react";
import { ModalShell } from "../../components/MotionPrimitives";
import type { Game, TierRank } from "../../types/gamevault";
import { TIER_RANKS } from "../../utils/storage";
import { TIER_META } from "./tierMeta";

interface QuickAssignModalProps {
  game: Game | null;
  getRankForGame: (gameId: string) => TierRank | "unranked";
  onClose: () => void;
  onAssign: (gameId: string, rank: TierRank | "unranked") => void;
  onOpenDetails: (gameId: string) => void;
}

export function QuickAssignModal({
  game,
  getRankForGame,
  onClose,
  onAssign,
  onOpenDetails,
}: QuickAssignModalProps) {
  return (
    <ModalShell
      open={Boolean(game)}
      onClose={onClose}
      labelledBy="quickAssignTitle"
    >
      {game && (
        <>
          <div className="modal-heading">
            <div>
              <p className="section-kicker">Assign tier</p>
              <h2 id="quickAssignTitle">{game.title}</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close tier assignment"
            >
              <X size={18} />
            </button>
          </div>

          <div className="quick-assign-grid">
            {TIER_RANKS.map((rank) => {
              const current = getRankForGame(game.id) === rank;
              return (
                <button
                  key={rank}
                  type="button"
                  className={`quick-assign-option ${TIER_META[rank].toneClass} ${current ? "is-current" : ""}`}
                                      onClick={() => onAssign(game.id, rank)}
                >
                  <strong>Tier {rank}</strong>
                  <span>{TIER_META[rank].subtitle}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="quick-assign-option quick-assign-unrank"
                              onClick={() => onAssign(game.id, "unranked")}
            >
              <strong>Unranked</strong>
              <span>Remove from board</span>
            </button>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="outline-button"
                              onClick={() => onOpenDetails(game.id)}
            >
              Open game details <ArrowRight size={14} />
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}
