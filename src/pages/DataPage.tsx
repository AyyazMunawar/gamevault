import {
  ArrowRight,
  Check,
  Download,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  AnimatedCounter,
  ModalShell,
  StaggerGroup,
  StaggerItem,
} from "../components/MotionPrimitives";
import { PWAInstallButton } from "../components/PWAInstallButton";
import { useVault } from "../context/VaultContext";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import type { GameVaultDataPayload } from "../types/gamevault";
import { formatBytes } from "../utils/analytics";
import {
  GAMEVAULT_SCHEMA_VERSION,
  validateGameVaultBackup,
} from "../utils/storage";

interface PendingImportState {
  data: GameVaultDataPayload;
  warnings: string[];
}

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

      {/* Export / Import Backup Cards */}
      <section className="backup-grid" aria-label="Backup actions">
        <article className="data-card">
          <div className="data-card-icon" aria-hidden="true">
            <Download size={19} />
          </div>
          <p className="section-kicker">Take it with you</p>
          <h2>Export a backup</h2>
          <p className="data-card-copy">
            Download a readable JSON snapshot of your collection, completion progress, favorites,
            tier list, custom shelves, milestones, yearly goal, journal entries, and preferences.
          </p>
          <button type="button" className="primary-button" onClick={handleExport}>
            Download backup <Download size={15} className="accent-icon" />
          </button>
          <small>
            {lastExportTime
              ? `Exported at ${lastExportTime}`
              : "Nothing exported this session."}
          </small>
        </article>

        <article className="data-card">
          <div className="data-card-icon" aria-hidden="true">
            <Upload size={19} />
          </div>
          <p className="section-kicker">Bring it back</p>
          <h2>Import data</h2>
          <p className="data-card-copy">
            Preview any GameVault v1 backup before it changes anything. Choose whether to merge
            records or replace your local data safely.
          </p>
          <label className="file-button">
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
            />
            <Upload size={15} /> Choose backup file
          </label>
          <small>
            JSON backups only. Your current data stays untouched until you confirm.
          </small>
        </article>
      </section>

      {/* Appearance Settings — Visual Theme Studio */}
      <section className="settings-row theme-studio-section" aria-labelledby="appearance-title">
        <div className="theme-studio-header">
          <div>
            <p className="section-kicker">Appearance</p>
            <h2 id="appearance-title">Theme Studio</h2>
            <p>
              Switch between PlayStation 5 Midnight OLED with adaptive game backdrops, quiet
              charcoal dark, or warm gallery light mode.
            </p>
          </div>
        </div>

        <div className="theme-studio-grid" role="radiogroup" aria-label="Color theme">
          {(
            [
              {
                id: "playstation",
                title: "PlayStation OLED",
                desc: "Midnight sapphire black, frosted glass chrome, cobalt focus rings & adaptive cover art.",
                previewClass: "preview-playstation",
              },
              {
                id: "dark",
                title: "Charcoal Studio",
                desc: "Matte dark slate canvas with subtle warm lime accents.",
                previewClass: "preview-dark",
              },
              {
                id: "light",
                title: "Warm Paper",
                desc: "Bright editorial paper surface with crisp contrast.",
                previewClass: "preview-light",
              },
            ] as const
          ).map((option) => {
            const isSelected = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`theme-preview-card ${isSelected ? "is-selected" : ""}`}
                onClick={() => setTheme(option.id)}
              >
                <div className={`theme-preview-canvas ${option.previewClass}`} aria-hidden="true">
                  <div className="preview-rail">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="preview-main">
                    <div className="preview-banner" />
                    <div className="preview-tiles">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
                <div className="theme-preview-meta">
                  <div>
                    <strong>{option.title}</strong>
                    <span>{option.desc}</span>
                  </div>
                  {isSelected && <Check size={16} className="theme-active-indicator" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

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

      <footer className="page-footer">
        <span>GameVault · Data portability &amp; preferences</span>
        <span>Compatible with Schema v1 JSON backups</span>
      </footer>

      {/* Animated Import Preview Modal */}
      <ModalShell
        open={Boolean(pendingImport && pendingCounts)}
        onClose={() => {
          setPendingImport(null);
          setConfirmReplace(false);
        }}
        labelledBy="importPreviewTitle"
        cardClassName="modal-card modal-card-wide"
      >
        {pendingImport && pendingCounts && (
          <>
            <div className="modal-heading">
              <div>
                <p className="section-kicker">Review before applying</p>
                <h2 id="importPreviewTitle">Import preview</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setPendingImport(null);
                  setConfirmReplace(false);
                }}
                aria-label="Close import preview"
              >
                <X size={18} />
              </button>
            </div>

            <div className="import-summary">
              <div className="import-stat">
                <span>Collection</span>
                <strong>{pendingCounts.collection}</strong>
              </div>
              <div className="import-stat">
                <span>Favorites</span>
                <strong>{pendingCounts.favorites}</strong>
              </div>
              <div className="import-stat">
                <span>Journal</span>
                <strong>{pendingCounts.journal}</strong>
              </div>
              <div className="import-stat">
                <span>Reviews</span>
                <strong>{pendingCounts.reviews}</strong>
              </div>
            </div>

            {pendingImport.warnings.length > 0 && (
              <div className="import-warnings">{pendingImport.warnings.join(" ")}</div>
            )}

            <div className="import-mode">
              <label
                className={`import-mode-option ${importMode === "merge" ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === "merge"}
                  onChange={() => {
                    setImportMode("merge");
                    setConfirmReplace(false);
                  }}
                />
                <div>
                  <strong>Merge with existing data</strong>
                  <span>Keep your current records when conflicts occur.</span>
                </div>
              </label>

              <label
                className={`import-mode-option ${importMode === "replace" ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name="importMode"
                  checked={importMode === "replace"}
                  onChange={() => {
                    setImportMode("replace");
                    setConfirmReplace(false);
                  }}
                />
                <div>
                  <strong>Replace existing data</strong>
                  <span>Automatically saves a safety backup before replacing.</span>
                </div>
              </label>
            </div>

            {confirmReplace && (
              <div className="confirm-replace-box">
                Confirm replacement: your current GameVault data will be saved to the safety copy
                and replaced with this backup. Click &ldquo;Confirm replace&rdquo; to proceed.
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setPendingImport(null);
                  setConfirmReplace(false);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleApplyImport}
              >
                {confirmReplace ? "Confirm replace" : "Apply import"}{" "}
                <ArrowRight size={15} className="accent-icon" />
              </button>
            </div>
          </>
        )}
      </ModalShell>
    </section>
  );
}
