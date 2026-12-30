// Tier list actions: assign a game to a rank (or unrank it) at an
// optional position, and clear the whole tier list.
import { useCallback } from "react";
import type { TierListState, TierRank } from "../../types/gamevault";
import { TIER_RANKS, createEmptyTierList } from "../../utils/storage";
import type { SetVaultData, ShowToast } from "./types";

interface UseTierListOptions {
  setVaultData: SetVaultData;
  showToast: ShowToast;
}

export function useTierList({ setVaultData, showToast }: UseTierListOptions) {
  const assignGameToTier = useCallback(
    (gameId: string, targetTier: TierRank | "unranked", targetIndex?: number) => {
      setVaultData((prev) => {
        const next: TierListState = createEmptyTierList();
        for (const rank of TIER_RANKS) {
          next[rank] = prev.tierList[rank].filter((id) => id !== gameId);
        }
        if (targetTier !== "unranked") {
          const list = [...next[targetTier]];
          if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= list.length) {
            list.splice(targetIndex, 0, gameId);
          } else {
            list.push(gameId);
          }
          next[targetTier] = list;
        }
        return { ...prev, tierList: next };
      });
    },
    [setVaultData]
  );

  const resetTierList = useCallback(() => {
    setVaultData((prev) => ({
      ...prev,
      tierList: createEmptyTierList(),
    }));
    showToast("Tier list cleared.");
  }, [showToast, setVaultData]);

  return { assignGameToTier, resetTierList };
}
