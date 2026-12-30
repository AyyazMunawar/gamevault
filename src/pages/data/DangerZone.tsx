// Danger zone: reset the whole library, guarded so it cannot happen
// by accident — explanatory modal, backup download offer, and the
// user must type RESET before the confirm button enables. A safety
// copy is kept on this device (restorable from the Recovery section).
import { AlertTriangle, Download, Trash2, X } from "lucide-react";
import { useState } from "react";
import { ModalShell } from "../../components/MotionPrimitives";
import { useVault } from "../../context/VaultContext";

interface DangerZoneProps {
  onDownloadBackup: () => void;
}

export function DangerZone({ onDownloadBackup }: DangerZoneProps) {
  const { cloudUser, resetLibrary } = useVault();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);

  const close = () => {
    if (resetting) return;
    setOpen(false);
    setConfirmText("");
  };

  const handleReset = async () => {
    if (confirmText !== "RESET" || resetting) return;
    setResetting(true);
    try {
      await resetLibrary();
      setOpen(false);
      setConfirmText("");
    } finally {
      setResetting(false);
    }
  };

  return (
    <section className="danger-zone" aria-labelledby="danger-zone-title">
      <div>
        <p className="section-kicker danger-kicker">Danger zone</p>
        <h2 id="danger-zone-title">Reset library</h2>
        <p>
          Erase your collection, journal, tier list, shelves, milestones and
          custom games and start again with an empty library.
          {cloudUser
            ? " You are signed in, so your cloud copy will be cleared too and other devices will empty on their next sync."
            : " You are signed out, so only this device will be cleared — sign in first if you also want to clear your cloud copy."}
        </p>
      </div>

      <button
        type="button"
        className="danger-button"
        onClick={() => setOpen(true)}
      >
        <Trash2 size={15} /> Reset library…
      </button>

      <ModalShell
        open={open}
        onClose={close}
        labelledBy="resetLibraryTitle"
        cardClassName="modal-card"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker danger-kicker">
              <AlertTriangle size={13} aria-hidden="true" /> This cannot be
              undone from the cloud
            </p>
            <h2 id="resetLibraryTitle">Reset your library?</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={close}
            aria-label="Cancel reset"
          >
            <X size={18} />
          </button>
        </div>

        <p className="danger-modal-copy">
          This permanently deletes your collection, favorites, progress,
          hours, notes, journal entries, tier list, shelves, milestones,
          custom games and preferences
          {cloudUser
            ? " on this device and in your cloud copy. Your Google account itself stays signed in."
            : " on this device. Your cloud copy (if any) is not touched while signed out."}
        </p>
        <p className="danger-modal-copy">
          A safety copy of your current library is kept on this device, so
          you can restore it from the Recovery section above if you change
          your mind. Downloading a backup first is still recommended.
        </p>

        <button
          type="button"
          className="outline-button danger-backup-button"
          onClick={onDownloadBackup}
        >
          <Download size={15} /> Download backup first
        </button>

        <label className="danger-confirm-label" htmlFor="reset-confirm-input">
          Type <strong>RESET</strong> to confirm
        </label>
        <input
          id="reset-confirm-input"
          className="danger-confirm-input"
          type="text"
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          placeholder="RESET"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />

        <div className="modal-actions">
          <button type="button" className="text-button" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="danger-button danger-button-solid"
            onClick={() => void handleReset()}
            disabled={confirmText !== "RESET" || resetting}
          >
            <Trash2 size={15} /> {resetting ? "Resetting…" : "Erase everything"}
          </button>
        </div>
      </ModalShell>
    </section>
  );
}
