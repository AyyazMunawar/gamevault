// Journal actions: save (create, update, or fold into the existing
// personal review for a game) and delete journal entries.
import { useCallback } from "react";
import type { JournalEntry } from "../../types/gamevault";
import type { SetVaultData, ShowToast } from "./types";

interface UseJournalOptions {
  journalEntries: JournalEntry[];
  setVaultData: SetVaultData;
  showToast: ShowToast;
}

export function useJournal({ journalEntries, setVaultData, showToast }: UseJournalOptions) {
  const saveJournalEntry = useCallback(
    (entry: Omit<JournalEntry, "id">, existingId?: string | null) => {
      const duplicateReview =
        entry.entryType === "review"
          ? journalEntries.find(
              (item) =>
                item.entryType === "review" &&
                item.gameId === entry.gameId &&
                item.id !== existingId
            )
          : undefined;

      if (duplicateReview) {
        setVaultData((prev) => ({
          ...prev,
          journalEntries: prev.journalEntries.map((item) =>
            item.id === duplicateReview.id ? { ...entry, id: duplicateReview.id } : item
          ),
        }));
        showToast("Existing personal review updated.");
        return;
      }

      if (existingId) {
        setVaultData((prev) => ({
          ...prev,
          journalEntries: prev.journalEntries.map((item) =>
            item.id === existingId ? { ...entry, id: existingId } : item
          ),
        }));
        showToast("Journal entry updated.");
        return;
      }

      setVaultData((prev) => ({
        ...prev,
        journalEntries: [{ ...entry, id: `journal-${Date.now()}` }, ...prev.journalEntries],
      }));
      showToast("Journal entry saved.");
    },
    [journalEntries, showToast, setVaultData]
  );

  const deleteJournalEntry = useCallback(
    (entryId: string) => {
      setVaultData((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.filter((entry) => entry.id !== entryId),
      }));
      showToast("Journal entry deleted.");
    },
    [showToast, setVaultData]
  );

  return { saveJournalEntry, deleteJournalEntry };
}
