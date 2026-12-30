// Animated import-preview modal (markup moved verbatim from DataPage;
// pending-import state and handlers stay in DataPage).
import { ArrowRight, X } from "lucide-react";
import { ModalShell } from "../../components/MotionPrimitives";
import type { GameVaultDataPayload } from "../../types/gamevault";

export interface PendingImportState {
  data: GameVaultDataPayload;
  warnings: string[];
}

interface PendingCounts {
  collection: number;
  favorites: number;
  journal: number;
  reviews: number;
}

interface ImportPreviewModalProps {
  pendingImport: PendingImportState | null;
  pendingCounts: PendingCounts | null;
  importMode: "merge" | "replace";
  confirmReplace: boolean;
  onClose: () => void;
  onImportModeChange: (mode: "merge" | "replace") => void;
  onApplyImport: () => void;
}

export function ImportPreviewModal({
  pendingImport,
  pendingCounts,
  importMode,
  confirmReplace,
  onClose,
  onImportModeChange,
  onApplyImport,
}: ImportPreviewModalProps) {
  return (
    <ModalShell
      open={Boolean(pendingImport && pendingCounts)}
      onClose={onClose}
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
              onClick={onClose}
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
                onChange={() => onImportModeChange("merge")}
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
                onChange={() => onImportModeChange("replace")}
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
            <button type="button" className="text-button" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-button" onClick={onApplyImport}>
              {confirmReplace ? "Confirm replace" : "Apply import"}{" "}
              <ArrowRight size={15} className="accent-icon" />
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}
