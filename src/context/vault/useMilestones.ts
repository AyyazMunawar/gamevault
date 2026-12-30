// Progress-tracking actions: per-game milestone checklists (add, toggle,
// delete, apply the standard template, sync game progress from them)
// and the yearly completion-goal target.
import { useCallback } from "react";
import type { GameMilestone, GameStatus } from "../../types/gamevault";
import type { SetVaultData, ShowToast, VaultContextValue } from "./types";

interface UseMilestonesOptions {
  milestones: Record<string, GameMilestone[]>;
  setVaultData: SetVaultData;
  updateGameRecord: VaultContextValue["updateGameRecord"];
  showToast: ShowToast;
}

export function useMilestones({
  milestones,
  setVaultData,
  updateGameRecord,
  showToast,
}: UseMilestonesOptions) {
  const addGameMilestone = useCallback(
    (gameId: string, label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const item: GameMilestone = {
        id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: trimmed,
        completed: false,
      };
      setVaultData((prev) => ({
        ...prev,
        milestones: {
          ...prev.milestones,
          [gameId]: [...(prev.milestones[gameId] || []), item],
        },
      }));
      showToast("Milestone added.");
    },
    [showToast, setVaultData]
  );

  const toggleGameMilestone = useCallback(
    (gameId: string, milestoneId: string) => {
      setVaultData((prev) => {
        const current = prev.milestones[gameId] || [];
        return {
          ...prev,
          milestones: {
            ...prev.milestones,
            [gameId]: current.map((m) =>
              m.id === milestoneId ? { ...m, completed: !m.completed } : m
            ),
          },
        };
      });
    },
    [setVaultData]
  );

  const deleteGameMilestone = useCallback(
    (gameId: string, milestoneId: string) => {
      setVaultData((prev) => {
        const nextList = (prev.milestones[gameId] || []).filter((m) => m.id !== milestoneId);
        const nextMap = { ...prev.milestones };
        if (nextList.length === 0) {
          delete nextMap[gameId];
        } else {
          nextMap[gameId] = nextList;
        }
        return { ...prev, milestones: nextMap };
      });
    },
    [setVaultData]
  );

  const applyDefaultMilestones = useCallback(
    (gameId: string) => {
      const stamp = Date.now();
      const presets: GameMilestone[] = [
        { id: `ms-${stamp}-1`, label: "Complete opening chapter / prologue", completed: false },
        { id: `ms-${stamp}-2`, label: "Finish main story campaign", completed: false },
        { id: `ms-${stamp}-3`, label: "Complete major side quests", completed: false },
        { id: `ms-${stamp}-4`, label: "Explore DLC or post-game content", completed: false },
        { id: `ms-${stamp}-5`, label: "100% completion / achievements", completed: false },
      ];
      setVaultData((prev) => ({
        ...prev,
        milestones: {
          ...prev.milestones,
          [gameId]: [...(prev.milestones[gameId] || []), ...presets],
        },
      }));
      showToast("Standard milestone template added.");
    },
    [showToast, setVaultData]
  );

  const syncProgressFromMilestones = useCallback(
    (gameId: string) => {
      const list = milestones[gameId] || [];
      if (list.length === 0) return;
      const done = list.filter((m) => m.completed).length;
      const pct = Math.round((done / list.length) * 100);
      const nextStatus: Exclude<GameStatus, "catalog"> =
        pct >= 100 ? "completed" : pct > 0 ? "playing" : "backlog";

      updateGameRecord(gameId, { progress: pct, status: nextStatus }, true);
      showToast(`Progress synced to ${pct}% from milestones.`);
    },
    [milestones, updateGameRecord, showToast]
  );

  const setYearlyGoalTarget = useCallback(
    (target: number) => {
      const clamped = Math.min(365, Math.max(1, Math.round(target || 1)));
      setVaultData((prev) => ({
        ...prev,
        yearlyGoal: {
          year: new Date().getFullYear(),
          target: clamped,
        },
      }));
      showToast(`Yearly challenge target set to ${clamped} games.`);
    },
    [showToast, setVaultData]
  );

  return {
    addGameMilestone,
    toggleGameMilestone,
    deleteGameMilestone,
    applyDefaultMilestones,
    syncProgressFromMilestones,
    setYearlyGoalTarget,
  };
}
