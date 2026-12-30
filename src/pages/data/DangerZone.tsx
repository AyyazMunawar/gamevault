// Danger zone: reset the whole library and delete the account, both
// guarded so they cannot happen by accident — explanatory modal,
// backup download offer, and the user must type RESET / DELETE before
// the confirm button enables. Reset keeps a safety copy on this
// device (restorable from the Recovery section); account deletion
// removes the Firestore document and the Firebase Auth user, with a
// choice to keep or clear the local library.
import { AlertTriangle, Download, Trash2, UserX, X } from "lucide-react";
import { useState } from "react";
import { ModalShell } from "../../components/MotionPrimitives";
import { useVault } from "../../context/VaultContext";

interface DangerZoneProps {
  onDownloadBackup: () => void;
}

export function DangerZone({ onDownloadBackup }: DangerZoneProps) {
  const { cloudUser, resetLibrary, deleteAccount } = useVault();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [keepLocal, setKeepLocal] = useState(true);
  const [deleting, setDeleting] = useState(false);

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

  const closeDelete = () => {
    if (deleting) return;
    setDeleteOpen(false);
    setDeleteConfirmText("");
    setKeepLocal(true);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE" || deleting) return;
    setDeleting(true);
    try {
      const deleted = await deleteAccount(keepLocal);
      if (deleted) {
        setDeleteOpen(false);
        setDeleteConfirmText("");
        setKeepLocal(true);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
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
          className={`danger-confirm-input ${confirmText.length >= 5 && confirmText !== "RESET" ? "is-shaking is-invalid" : ""}`}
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

    <section className="danger-zone" aria-labelledby="delete-account-title">
      <div>
        <p className="section-kicker danger-kicker">Danger zone</p>
        <h2 id="delete-account-title">Delete account</h2>
        <p>
          {cloudUser
            ? `Permanently delete your GameVault account (${cloudUser.email || cloudUser.displayName || "signed-in Google user"}): the cloud copy of your library and your sign-in are removed. Your Google account itself is not affected. You choose whether this device's library stays or is cleared.`
            : "Sign in first to delete your GameVault account and its cloud copy. Signed-out use is local-only, so there is no account to delete right now."}
        </p>
      </div>

      <button
        type="button"
        className="danger-button"
        onClick={() => setDeleteOpen(true)}
        disabled={!cloudUser}
      >
        <UserX size={15} /> Delete account…
      </button>

      <ModalShell
        open={deleteOpen}
        onClose={closeDelete}
        labelledBy="deleteAccountTitle"
        cardClassName="modal-card"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker danger-kicker">
              <AlertTriangle size={13} aria-hidden="true" /> This cannot be
              undone
            </p>
            <h2 id="deleteAccountTitle">Delete your account?</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={closeDelete}
            aria-label="Cancel account deletion"
          >
            <X size={18} />
          </button>
        </div>

        <p className="danger-modal-copy">
          This permanently deletes the cloud copy of your library and your
          GameVault sign-in. Other devices will stop syncing. Google may ask
          you to confirm it's you before deletion finishes.
        </p>

        <fieldset className="danger-choice-group">
          <legend>What happens to this device's library?</legend>
          <label className="danger-choice">
            <input
              type="radio"
              name="delete-account-local"
              checked={keepLocal}
              onChange={() => setKeepLocal(true)}
            />
            <span>
              <strong>Keep it on this device</strong>
              <small>
                Local-only from now on. If you sign in again later, GameVault
                will ask before merging it into an account.
              </small>
            </span>
          </label>
          <label className="danger-choice">
            <input
              type="radio"
              name="delete-account-local"
              checked={!keepLocal}
              onChange={() => setKeepLocal(false)}
            />
            <span>
              <strong>Clear it too</strong>
              <small>
                Erase the library and its safety copy from this device as
                well. Download a backup first if you might want it back.
              </small>
            </span>
          </label>
        </fieldset>

        <button
          type="button"
          className="outline-button danger-backup-button"
          onClick={onDownloadBackup}
        >
          <Download size={15} /> Download backup first
        </button>

        <label className="danger-confirm-label" htmlFor="delete-confirm-input">
          Type <strong>DELETE</strong> to confirm
        </label>
        <input
          id="delete-confirm-input"
          className={`danger-confirm-input ${deleteConfirmText.length >= 6 && deleteConfirmText !== "DELETE" ? "is-shaking is-invalid" : ""}`}
          type="text"
          value={deleteConfirmText}
          onChange={(event) => setDeleteConfirmText(event.target.value)}
          placeholder="DELETE"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />

        <div className="modal-actions">
          <button type="button" className="text-button" onClick={closeDelete}>
            Cancel
          </button>
          <button
            type="button"
            className="danger-button danger-button-solid"
            onClick={() => void handleDeleteAccount()}
            disabled={deleteConfirmText !== "DELETE" || deleting}
          >
            <UserX size={15} /> {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </ModalShell>
    </section>
    </>
  );
}
