// VaultProvider: owns the single persisted vault payload (loaded once
// from storage, written back on every change) and composes the focused
// hooks under ./vault/ into the public useVault() value. The hook call
// order below preserves the original effect registration order: theme,
// persist, toast cleanup, sidebar Escape, Cmd+K, catalog idle load.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { GameVaultDataPayload } from "../types/gamevault";
import { installGlobalErrorHandlers, recordError } from "../utils/errorLog";
import {
  loadVaultSnapshot,
  onStorageWriteError,
  persistVaultData,
} from "../utils/storage";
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
import { useWishlist } from "./vault/useWishlist";

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [vaultData, setVaultData] = useState<GameVaultDataPayload>(
    () => loadVaultSnapshot().data
  );

  const { theme, setTheme, toggleTheme } = usePreferences({ vaultData, setVaultData });

  const { toasts, showToast, dismissToast, setToastsPaused } = useToast();

  // localStorage write failures (quota full / storage blocked) are
  // surfaced, never silent: toast throttled to once per 30s so typing
  // in a notes field cannot spam, plus a local error-log entry.
  const lastStorageToastAtRef = useRef(0);
  useEffect(() => {
    return onStorageWriteError((error) => {
      recordError(
        "storage",
        new Error(`${error.errorName} writing ${error.key}: ${error.message}`)
      );
      const now = Date.now();
      if (now - lastStorageToastAtRef.current < 30_000) return;
      lastStorageToastAtRef.current = now;
      showToast(
        error.isQuota
          ? "Device storage is full — latest changes may not be saved here. Export a backup from Data & Settings and free up space."
          : "Could not save to device storage — latest changes may not persist. Export a backup from Data & Settings.",
        true
      );
    });
  }, [showToast]);

  // On-device error log: capture uncaught errors/rejections, toast
  // once per session, viewable/clearable on the Data page.
  useEffect(() => {
    return installGlobalErrorHandlers(() => {
      showToast(
        "Something went wrong. Details were saved to the error log in Data & Settings.",
        true
      );
    });
  }, [showToast]);

  useEffect(() => {
    persistVaultData(vaultData);
  }, [vaultData]);

  const {
    page,
    previousPage,
    collectionFilter,
    setCollectionFilter,
    selectedGameId,
    profileUid,
    draftJournalGameId,
    clearDraftJournalGameId,
    discoverTab,
    setDiscoverTab,
    exploreWishlistOnly,
    setExploreWishlistOnly,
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
    deleteCustomGame,
    renameCustomGame,
    registerSteamGame,
    importSteamLibrary,
    importPastedGames,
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

  const { safetyBackup, getSnapshot, importBackupData, restoreSafetyBackup, clearSafetyBackup, resetLibraryLocal } = useBackup({
    vaultData,
    setVaultData,
    showToast,
  });

  const {
    cloudUser,
    cloudStatus,
    lastSyncedAt,
    signInWithGoogle,
    signOutCloud,
    pendingAccountSwitch,
    resolveAccountSwitch,
    deleteAccount,
    resetCloudLibrary,
  } = useCloudSync({
    vaultData,
    setVaultData,
    showToast,
    allGames,
    ensureCatalogLoaded,
    onClearLocalLibrary: clearSafetyBackup,
  });

  const {
    priceDrops,
    dismissPriceDrops,
    setEstimatedHours,
    toggleWantToBuy,
    toggleFollowing,
    setPublicProfileEnabled,
    recordLastSeenPrice,
  } = useWishlist({ vaultData, setVaultData, gamesById, catalogReady, showToast });

  const wantToBuyIds = useMemo(() => new Set(vaultData.wantToBuy ?? []), [vaultData.wantToBuy]);
  const followingIdSet = useMemo(() => new Set(vaultData.followingIds ?? []), [vaultData.followingIds]);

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
      profileUid,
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
      exploreWishlistOnly,
      setExploreWishlistOnly,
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
      estimatedHours: vaultData.estimatedHours ?? {},
      wantToBuyIds,
      lastSeenPrices: vaultData.lastSeenPrices ?? {},
      followingIds: followingIdSet,
      publicProfileEnabled: vaultData.publicProfileEnabled === true,
      priceDrops,
      dismissPriceDrops,
      setEstimatedHours,
      toggleWantToBuy,
      toggleFollowing,
      setPublicProfileEnabled,
      recordLastSeenPrice,
      yearlyGoal: vaultData.yearlyGoal,
      safetyBackup,
      toasts,
      dismissToast,
      setToastsPaused,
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
      deleteCustomGame,
      renameCustomGame,
      registerSteamGame,
      importSteamLibrary,
      importPastedGames,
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
      pendingAccountSwitch,
      resolveAccountSwitch,
      deleteAccount,
      resetLibrary,
    }),
    [
      page,
      selectedGameId,
      profileUid,
      previousPage,
      collectionFilter,
      navigate,
      openCollectionWithFilter,
      openGameDetails,
      openJournalForGame,
      draftJournalGameId,
      clearDraftJournalGameId,
      discoverTab,
      exploreWishlistOnly,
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
      wantToBuyIds,
      followingIdSet,
      priceDrops,
      dismissPriceDrops,
      setEstimatedHours,
      toggleWantToBuy,
      toggleFollowing,
      setPublicProfileEnabled,
      recordLastSeenPrice,
      safetyBackup,
      toasts,
      dismissToast,
      setToastsPaused,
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
      deleteCustomGame,
      renameCustomGame,
      registerSteamGame,
      importSteamLibrary,
      importPastedGames,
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
      pendingAccountSwitch,
      resolveAccountSwitch,
      deleteAccount,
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
