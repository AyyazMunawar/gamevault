// Backup import/export: snapshot the current payload, import incoming
// data by merging or replacing (replace first stores a safety backup of
// the current data), and restore that safety backup.
import { useCallback, useState } from "react";
import type {
  GameVaultBackupSnapshot,
  GameVaultDataPayload,
} from "../../types/gamevault";
import {
  GAMEVAULT_SCHEMA_VERSION,
  STORAGE_KEYS,
  createEmptyVaultData,
  getReplaceSafetyBackup,
  mergeVaultData,
  saveReplaceSafetyBackup,
} from "../../utils/storage";
import type { SetVaultData, ShowToast } from "./types";

interface UseBackupOptions {
  vaultData: GameVaultDataPayload;
  setVaultData: SetVaultData;
  showToast: ShowToast;
}

export function useBackup({ vaultData, setVaultData, showToast }: UseBackupOptions) {
  const [safetyBackup, setSafetyBackup] = useState<GameVaultBackupSnapshot | null>(() =>
    getReplaceSafetyBackup()
  );

  const getSnapshot = useCallback((): GameVaultBackupSnapshot => {
    return {
      schemaVersion: GAMEVAULT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      app: "GameVault",
      data: vaultData,
    };
  }, [vaultData]);

  const importBackupData = useCallback(
    (incoming: GameVaultDataPayload, mode: "merge" | "replace") => {
      if (mode === "replace") {
        const backup = getSnapshot();
        saveReplaceSafetyBackup(backup);
        setSafetyBackup(backup);
        setVaultData(incoming);
        showToast("Data replaced. A safety backup was created first.");
      } else {
        setVaultData((prev) => mergeVaultData(prev, incoming));
        showToast("Backup merged. Existing records were preserved on conflict.");
      }
    },
    [getSnapshot, showToast, setVaultData]
  );

  /**
   * Reset the library to empty. The current data is first saved into
   * the safety-backup slot so it can be restored from this device.
   * Returns the empty payload so the caller can also clear the cloud
   * copy when signed in.
   */
  const resetLibraryLocal = useCallback((): GameVaultDataPayload => {
    const backup = getSnapshot();
    saveReplaceSafetyBackup(backup);
    setSafetyBackup(backup);
    const empty = createEmptyVaultData();
    setVaultData(empty);
    return empty;
  }, [getSnapshot, setVaultData]);

  /**
   * Erase the on-device safety copy. Used when the local library is
   * deliberately cleared for a different account / account deletion,
   * so the previous library is not left restorable on this device.
   */
  const clearSafetyBackup = useCallback(() => {
    setSafetyBackup(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.replaceBackup);
    } catch {
      // Best-effort only.
    }
  }, []);

  const restoreSafetyBackup = useCallback(() => {
    if (!safetyBackup) return;
    setVaultData(safetyBackup.data);
    showToast("Restored data from your last safety backup.");
  }, [safetyBackup, showToast, setVaultData]);

  return {
    safetyBackup,
    getSnapshot,
    importBackupData,
    restoreSafetyBackup,
    clearSafetyBackup,
    resetLibraryLocal,
  };
}
