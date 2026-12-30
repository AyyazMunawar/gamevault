// Account & cloud sync card for the Data page: Google sign-in,
// signed-in profile, sync status, and sign-out. Signed-out users keep
// the exact local-only behaviour; signing in merges the local library
// with the cloud copy so nothing is lost.
import { Cloud, CloudOff, LoaderCircle, LogIn, LogOut } from "lucide-react";
import { useVault } from "../../context/VaultContext";
import type { CloudSyncStatus } from "../../lib/firebase";

const STATUS_LABELS: Record<CloudSyncStatus, string> = {
  "signed-out": "Not signed in",
  loading: "Connecting…",
  syncing: "Syncing…",
  synced: "Synced",
  "action-needed": "Action needed — choose what happens to this device's library",
  offline: "Offline — will sync when you reconnect",
  error: "Sync problem — local library is safe",
};

export function AccountCard() {
  const { cloudUser, cloudStatus, lastSyncedAt, signInWithGoogle, signOutCloud } =
    useVault();
  const busy = cloudStatus === "loading" || cloudStatus === "syncing";

  return (
    <section className="settings-row account-card" aria-labelledby="account-title">
      <div className="account-copy">
        <p className="section-kicker">Account &amp; cloud sync</p>
        <h2 id="account-title">
          {cloudUser ? "Your library, on every device" : "Sync across devices"}
        </h2>
        {cloudUser ? (
          <>
            <div className="account-identity">
              {cloudUser.photoURL ? (
                <img
                  className="account-avatar"
                  src={cloudUser.photoURL}
                  alt=""
                  width={40}
                  height={40}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="account-avatar account-avatar-fallback" aria-hidden="true">
                  {(cloudUser.displayName || cloudUser.email || "G").charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <strong>{cloudUser.displayName || "Google user"}</strong>
                {cloudUser.email && <span>{cloudUser.email}</span>}
              </div>
            </div>
            <p className="account-status" role="status">
              {cloudStatus === "offline" ||
            cloudStatus === "error" ||
            cloudStatus === "action-needed" ? (
                <CloudOff size={15} aria-hidden="true" />
              ) : busy ? (
                <LoaderCircle size={15} className="account-spinner" aria-hidden="true" />
              ) : (
                <Cloud size={15} aria-hidden="true" />
              )}
              <span>
                {STATUS_LABELS[cloudStatus]}
                {cloudStatus === "synced" && lastSyncedAt
                  ? ` · ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : ""}
              </span>
            </p>
          </>
        ) : (
          <p>
            Sign in with Google to back up your collection, journal, and tier
            lists to the cloud and pick them up on your phone or another
            computer. Your local library is merged in — nothing is lost.
          </p>
        )}
      </div>

      {cloudUser ? (
        <button
          type="button"
          className="outline-button"
          onClick={() => void signOutCloud()}
        >
          <LogOut size={15} /> Sign out
        </button>
      ) : (
        <button
          type="button"
          className="primary-button"
          onClick={() => void signInWithGoogle()}
          disabled={busy}
        >
          {busy ? (
            <LoaderCircle size={15} className="account-spinner" aria-hidden="true" />
          ) : (
            <LogIn size={15} aria-hidden="true" />
          )}
          Sign in with Google
        </button>
      )}
    </section>
  );
}
