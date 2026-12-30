import { RotateCcw } from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  AnimatedCounter,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { PWAInstallButton } from "../components/PWAInstallButton";
import { useVault } from "../context/VaultContext";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { formatBytes } from "../utils/analytics";
import {
  GAMEVAULT_SCHEMA_VERSION,
  validateGameVaultBackup,
} from "../utils/storage";
import { AccountCard } from "./data/AccountCard";
import { BackupCards } from "./data/BackupCards";
import { ShareCard } from "./data/ShareCard";
import { DangerZone } from "./data/DangerZone";
import { ErrorLogCard } from "./data/ErrorLogCard";
import {
  ImportPreviewModal,
  type PendingImportState,
} from "./data/ImportPreviewModal";
import { PasteImportCard } from "./data/PasteImportCard";
import { SteamImportCard } from "./data/SteamImportCard";
import { ThemeStudio } from "./data/ThemeStudio";

export function DataPage() {
  const {
    theme,
    setTheme,
    vaultData,
    allGames,
    ensureCatalogLoaded,
    getSnapshot,
    importBackupData,
    safetyBackup,
    restoreSafetyBackup,
    showToast,
  } = useVault();

  const isOnline = useOnlineStatus();
  const [lastExportTime, setLastExportTime] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [confirmReplace, setConfirmReplace] = useState(false);

  const estimatedBytes = useMemo(
    () =>
      new Blob([
        JSON.stringify({
          schemaVersion: GAMEVAULT_SCHEMA_VERSION,
          exportedAt: "2026-01-01T00:00:00.000Z",
          app: "GameVault",
          data: vaultData,
        }),
      ]).size,
    [vaultData]
  );

  const counts = useMemo(
    () => ({
      collection: vaultData.collectionIds.length,
      favorites: vaultData.favorites.length,
      journal: vaultData.journalEntries.length,
      reviews: vaultData.journalEntries.filter((e) => e.entryType === "review").length,
      preferences: Object.keys(vaultData.preferences).length,
    }),
    [vaultData]
  );

  const handleExport = () => {
    const current = getSnapshot();
    const date = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(current, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GameVault-Backup-${date}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setLastExportTime(new Date().toLocaleTimeString());
    showToast("Backup downloaded successfully.");
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      // Wait for the full catalog so backup references to catalog games
      // are recognised instead of being dropped as unknown.
      const catalog = await ensureCatalogLoaded().catch(() => []);
      const knownGameIds = new Set([
        ...allGames.map((game) => game.id),
        ...catalog.map((game) => game.id),
      ]);
      const result = validateGameVaultBackup(parsed, knownGameIds);
      if (!result.valid || !result.data) {
        throw new Error(result.errors.join(" "));
      }
      setPendingImport({ data: result.data, warnings: result.warnings });
      setImportMode("merge");
      setConfirmReplace(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid backup file.";
      showToast(`Import failed: ${message}`, true);
    }
  };

  const handleApplyImport = () => {
    if (!pendingImport) return;
    if (importMode === "replace" && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    importBackupData(pendingImport.data, importMode);
    setPendingImport(null);
    setConfirmReplace(false);
  };

  const handleCloseImportPreview = () => {
    setPendingImport(null);
    setConfirmReplace(false);
  };

  const handleImportModeChange = (mode: "merge" | "replace") => {
    setImportMode(mode);
    setConfirmReplace(false);
  };

  const pendingCounts = pendingImport
    ? {
        collection: pendingImport.data.collectionIds.length,
        favorites: pendingImport.data.favorites.length,
        journal: pendingImport.data.journalEntries.length,
        reviews: pendingImport.data.journalEntries.filter((e) => e.entryType === "review")
          .length,
      }
    : null;

  return (
    <section className="page-content" aria-labelledby="data-page-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>Your library, protected</span>
            <span aria-hidden="true">·</span>
            <span>Schema v{GAMEVAULT_SCHEMA_VERSION}</span>
          </p>
          <h1 id="data-page-title" className="page-title">
            Data &amp; <em>Settings.</em>
          </h1>
          <p className="page-intro">
            Keep your GameVault history portable, recoverable, and tailored to your preference.
          </p>
        </div>

        <span className="section-meta">
          Local storage active · {formatBytes(estimatedBytes)}
        </span>
      </div>

      {/* Storage Overview */}
      <section className="section-block" aria-labelledby="storage-overview-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">At a glance</p>
            <h2 id="storage-overview-title">Storage overview</h2>
          </div>
          <span className="section-meta">
            Estimated backup size {formatBytes(estimatedBytes)}
          </span>
        </div>

        <StaggerGroup className="storage-grid">
          <StaggerItem>
            <article className="storage-stat">
              <span>Collection</span>
              <strong>
                <AnimatedCounter value={counts.collection} />
              </strong>
              <small>Games saved</small>
            </article>
          </StaggerItem>
          <StaggerItem>
            <article className="storage-stat">
              <span>Favorites</span>
              <strong>
                <AnimatedCounter value={counts.favorites} />
              </strong>
              <small>Starred titles</small>
            </article>
          </StaggerItem>
          <StaggerItem>
            <article className="storage-stat">
              <span>Journal</span>
              <strong>
                <AnimatedCounter value={counts.journal} />
              </strong>
              <small>{counts.reviews} personal reviews</small>
            </article>
          </StaggerItem>
          <StaggerItem>
            <article className="storage-stat">
              <span>Preferences</span>
              <strong>
                <AnimatedCounter value={counts.preferences} />
              </strong>
              <small>
                Theme:{" "}
                {theme === "playstation"
                  ? "PlayStation OLED"
                  : theme === "dark"
                    ? "Charcoal Dark"
                    : "Warm Paper"}
              </small>
            </article>
          </StaggerItem>
        </StaggerGroup>
      </section>

      {/* Account & Cloud Sync */}
      <AccountCard />
      <ShareCard />

      {/* Export / Import Backup Cards */}
      <BackupCards
        lastExportTime={lastExportTime}
        onExport={handleExport}
        onFileSelected={handleFileSelected}
      />

      {/* Keyless paste-list import */}
      <PasteImportCard />

      {/* Steam Library Import */}
      <SteamImportCard />

      {/* Appearance Settings — Visual Theme Studio */}
      <ThemeStudio theme={theme} onSetTheme={setTheme} />

      {/* Installable App (PWA) & Offline Support */}
      <section className="settings-row" aria-labelledby="pwa-settings-title">
        <div>
          <p className="section-kicker">Installable app</p>
          <h2 id="pwa-settings-title">Offline mode &amp; home screen</h2>
          <p>
            {isOnline
              ? "Online · Service worker caching is active so your library opens offline."
              : "Offline · Running from cached GameVault assets and local storage."}
          </p>
        </div>

        <PWAInstallButton variant="settings" />
      </section>

      {/* Recovery Safety Backup */}
      <section className="settings-row" aria-labelledby="recovery-title">
        <div>
          <p className="section-kicker">Recovery</p>
          <h2 id="recovery-title">Safety status</h2>
          <p>
            {safetyBackup
              ? `A safety copy exists from your last replace operation (${new Date(
                  safetyBackup.exportedAt
                ).toLocaleString()}).`
              : "No replacement backup has been created yet."}
          </p>
        </div>

        {safetyBackup && (
          <button
            type="button"
            className="outline-button"
            onClick={restoreSafetyBackup}
          >
            <RotateCcw size={15} /> Restore safety copy
          </button>
        )}
      </section>

      {/* On-device error log (viewable / clearable, never sent anywhere) */}
      <ErrorLogCard />

      {/* Danger zone: reset library + delete account (both guarded) */}
      <DangerZone onDownloadBackup={handleExport} />

      <footer className="page-footer">
        <span>GameVault · Data portability &amp; preferences</span>
        <span>Compatible with Schema v1 JSON backups</span>
      </footer>

      {/* Animated Import Preview Modal */}
      <ImportPreviewModal
        pendingImport={pendingImport}
        pendingCounts={pendingCounts}
        importMode={importMode}
        confirmReplace={confirmReplace}
        onClose={handleCloseImportPreview}
        onImportModeChange={handleImportModeChange}
        onApplyImport={handleApplyImport}
      />
    </section>
  );
}
