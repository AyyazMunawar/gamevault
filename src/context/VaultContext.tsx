// VaultProvider: owns the single persisted vault payload (loaded once
// from storage, written back on every change) and composes the focused
// hooks under ./vault/ into the public useVault() value. The hook call
// order below preserves the original effect registration order: theme,
// persist, toast cleanup, sidebar Escape, Cmd+K, catalog idle load.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { GameVaultDataPayload } from "../types/gamevault";
import { loadVaultSnapshot, persistVaultData } from "../utils/storage";
import type { VaultContextValue } from "./vault/types";
import { useBackup } from "./vault/useBackup";
import { useCatalog } from "./vault/useCatalog";
import { useCloudSync } from "./vault/useCloudSync";
import { useCollection } from "./vault/useCollection";
import { useJournal } from "./vault/useJournal";
import { useMilestones } from "./vault/useMilestones";
import { useNavigation } from "./vault/useNavigation";
import { usePreferences } from "./vault/usePreferences";
import { useShelves } from "./vault/useShelves";
import { useTierList } from "./vault/useTierList";
import { useToast } from "./vault/useToast";

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [vaultData, setVaultData] = useState<GameVaultDataPayload>(
    () => loadVaultSnapshot().data
  );

  const { theme, setTheme, toggleTheme } = usePreferences({ vaultData, setVaultData });

  useEffect(() => {
    persistVaultData(vaultData);
  }, [vaultData]);

  const { toast, showToast } = useToast();

  const {
    page,
    previousPage,
    collectionFilter,
    setCollectionFilter,
    selectedGameId,
    draftJournalGameId,
    clearDraftJournalGameId,
    discoverTab,
    setDiscoverTab,
    comparePair,
    setComparePair,
    wrappedOpen,
    setWrappedOpen,
    sidebarOpen,
    setSidebarOpen,
    sidebarCollapsed,
    setSidebarCollapsed,
    addGameOpen,
    setAddGameOpen,
    commandOpen,
    setCommandOpen,
    overviewSearch,
    setOverviewSearch,
    toggleSidebar,
    navigate,
    openCollectionWithFilter,
    openGameDetails,
    openJournalForGame,
    openCompareWithGame,
  } = useNavigation();

  const {
    catalogReady,
    ensureCatalogLoaded,
    collectionSet,
    favoriteSet,
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
  } = useCatalog({ vaultData, showToast });

  const {
    addToCollection,
    removeFromCollection,
    toggleCollection,
    toggleFavorite,
    updateGameRecord,
    logSessionProgress,
    setPersonalRating,
    setStartedAt,
    setFinishedAt,
    setOwnedPlatform,
    setGameTags,
    addCustomGame,
    registerSteamGame,
    importSteamLibrary,
    bulkEditCollection,
  } = useCollection({
    vaultData,
    setVaultData,
    gamesById,
    collectionSet,
    favoriteSet,
    showToast,
  });

  const { saveJournalEntry, deleteJournalEntry } = useJournal({
    journalEntries: vaultData.journalEntries,
    setVaultData,
    showToast,
  });

  const { assignGameToTier, resetTierList } = useTierList({ setVaultData, showToast });

  const { createShelf, updateShelf, deleteShelf, toggleGameInShelf } = useShelves({
    setVaultData,
    gamesById,
    showToast,
  });

  const {
    addGameMilestone,
    toggleGameMilestone,
    deleteGameMilestone,
    applyDefaultMilestones,
    syncProgressFromMilestones,
    setYearlyGoalTarget,
  } = useMilestones({
    milestones: vaultData.milestones,
    setVaultData,
    updateGameRecord,
    showToast,
  });

  const { safetyBackup, getSnapshot, importBackupData, restoreSafetyBackup, resetLibraryLocal } = useBackup({
    vaultData,
    setVaultData,
    showToast,
  });

  const { cloudUser, cloudStatus, lastSyncedAt, signInWithGoogle, signOutCloud, resetCloudLibrary } =
    useCloudSync({
      vaultData,
      setVaultData,
      showToast,
      allGames,
      ensureCatalogLoaded,
    });

  const resetLibrary = useCallback(async () => {
    const empty = resetLibraryLocal();
    const clearedCloud = await resetCloudLibrary(empty);
    showToast(
      clearedCloud
        ? "Library reset. This device and your cloud copy are now empty."
        : "Library reset on this device. A safety copy was kept here."
    );
  }, [resetLibraryLocal, resetCloudLibrary, showToast]);

  const value = useMemo<VaultContextValue>(
    () => ({
      page,
      selectedGameId,
      previousPage,
      collectionFilter,
      setCollectionFilter,
      navigate,
      openCollectionWithFilter,
      openGameDetails,
      openJournalForGame,
      draftJournalGameId,
      clearDraftJournalGameId,
      discoverTab,
      setDiscoverTab,
      comparePair,
      setComparePair,
      openCompareWithGame,
      wrappedOpen,
      setWrappedOpen,
      sidebarOpen,
      setSidebarOpen,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar,
      addGameOpen,
      setAddGameOpen,
      commandOpen,
      setCommandOpen,
      overviewSearch,
      setOverviewSearch,
      theme,
      setTheme,
      toggleTheme,
      vaultData,
      catalogReady,
      ensureCatalogLoaded,
      allGames,
      gamesById,
      searchIndex,
      collectionGames,
      favoriteIds: favoriteSet,
      notesByGame: vaultData.notes,
      journalEntries: vaultData.journalEntries,
      tierList: vaultData.tierList,
      shelves: vaultData.shelves,
      milestonesByGame: vaultData.milestones,
      personalRatings: vaultData.personalRatings,
      startedAt: vaultData.startedAt,
      finishedAt: vaultData.finishedAt,
      ownedPlatform: vaultData.ownedPlatform,
      tagsByGame: vaultData.tagsByGame,
      yearlyGoal: vaultData.yearlyGoal,
      safetyBackup,
      toast,
      showToast,
      addToCollection,
      removeFromCollection,
      toggleCollection,
      toggleFavorite,
      updateGameRecord,
      logSessionProgress,
      setPersonalRating,
      setStartedAt,
      setFinishedAt,
      setOwnedPlatform,
      setGameTags,
      addCustomGame,
      registerSteamGame,
      importSteamLibrary,
      bulkEditCollection,
      saveJournalEntry,
      deleteJournalEntry,
      assignGameToTier,
      resetTierList,
      createShelf,
      updateShelf,
      deleteShelf,
      toggleGameInShelf,
      addGameMilestone,
      toggleGameMilestone,
      deleteGameMilestone,
      applyDefaultMilestones,
      syncProgressFromMilestones,
      setYearlyGoalTarget,
      getSnapshot,
      importBackupData,
      restoreSafetyBackup,
      cloudUser,
      cloudStatus,
      lastSyncedAt,
      signInWithGoogle,
      signOutCloud,
      resetLibrary,
    }),
    [
      page,
      selectedGameId,
      previousPage,
      collectionFilter,
      navigate,
      openCollectionWithFilter,
      openGameDetails,
      openJournalForGame,
      draftJournalGameId,
      clearDraftJournalGameId,
      discoverTab,
      comparePair,
      openCompareWithGame,
      wrappedOpen,
      sidebarOpen,
      sidebarCollapsed,
      toggleSidebar,
      addGameOpen,
      commandOpen,
      overviewSearch,
      theme,
      setTheme,
      toggleTheme,
      vaultData,
      catalogReady,
      ensureCatalogLoaded,
      allGames,
      gamesById,
      searchIndex,
      collectionGames,
      favoriteSet,
      safetyBackup,
      toast,
      showToast,
      addToCollection,
      removeFromCollection,
      toggleCollection,
      toggleFavorite,
      updateGameRecord,
      logSessionProgress,
      setPersonalRating,
      setStartedAt,
      setFinishedAt,
      setOwnedPlatform,
      setGameTags,
      addCustomGame,
      registerSteamGame,
      importSteamLibrary,
      bulkEditCollection,
      saveJournalEntry,
      deleteJournalEntry,
      assignGameToTier,
      resetTierList,
      createShelf,
      updateShelf,
      deleteShelf,
      toggleGameInShelf,
      addGameMilestone,
      toggleGameMilestone,
      deleteGameMilestone,
      applyDefaultMilestones,
      syncProgressFromMilestones,
      setYearlyGoalTarget,
      getSnapshot,
      importBackupData,
      restoreSafetyBackup,
      cloudUser,
      cloudStatus,
      lastSyncedAt,
      signInWithGoogle,
      signOutCloud,
      resetLibrary,
    ]
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return context;
}
