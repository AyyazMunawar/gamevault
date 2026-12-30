// Share card (Phase F) for Data & Settings: copy a library summary,
// and opt in/out of a public profile snapshot at /u/<uid>.
//
// Nothing is public by default; publishing is an explicit opt-in
// and unpublishing removes the snapshot.
import { Copy, Globe, Link2, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { useVault } from "../../context/VaultContext";
import {
  publishPublicProfile,
  unpublishPublicProfile,
} from "../../lib/publicProfile";
import {
  buildLibrarySummaryText,
  buildPublicProfileSnapshot,
} from "../../utils/shareProfile";

export function ShareCard() {
  const {
    cloudUser,
    collectionGames,
    personalRatings,
    publicProfileEnabled,
    setPublicProfileEnabled,
    showToast,
  } = useVault();
  const [busy, setBusy] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const profileUrl = cloudUser
    ? `${window.location.origin}/u/${encodeURIComponent(cloudUser.uid)}`
    : null;

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(message);
    } catch {
      showToast(`Copy this: ${text}`, true);
    }
  };

  const handlePublish = async () => {
    if (!cloudUser) return;
    setBusy(true);
    setLastError(null);
    const snapshot = buildPublicProfileSnapshot(
      collectionGames,
      cloudUser.displayName,
      personalRatings
    );
    const result = await publishPublicProfile(cloudUser.uid, snapshot);
    setBusy(false);
    if (result.ok) {
      setPublicProfileEnabled(true);
      showToast("Public profile published. Anyone with the link can view it.");
    } else {
      setLastError(result.message);
      showToast("Public profile could not be published yet.", true);
    }
  };

  const handleUnpublish = async () => {
    if (!cloudUser) return;
    setBusy(true);
    setLastError(null);
    const result = await unpublishPublicProfile(cloudUser.uid);
    setBusy(false);
    if (result.ok) {
      setPublicProfileEnabled(false);
      showToast("Public profile removed.");
    } else {
      setLastError(result.message);
      showToast("Could not remove the public profile.", true);
    }
  };

  return (
    <section className="settings-row account-card" aria-labelledby="share-title">
      <div className="account-copy">
        <p className="section-kicker">Share</p>
        <h2 id="share-title">Share your library</h2>
        <p>
          Copy a short library summary to paste anywhere. Or publish an opt-in
          public profile (display name, headline stats, top 12 games — never
          notes, journal, or email) that anyone with the link can view.
        </p>
        {cloudUser ? (
          <p className="phasef-note">
            {publicProfileEnabled
              ? "Public profile is on. Re-publish after big library changes to refresh it."
              : "Public profile is off (default). Publish to get a shareable link; unpublish any time to take it down."}
          </p>
        ) : (
          <p className="phasef-note">
            Sign in with Google (above) to publish a public profile. The summary
            copy works signed out.
          </p>
        )}
        {lastError && (
          <p className="phasef-error" role="alert">{lastError}</p>
        )}
        <div className="detail-actions phasef-actions">
          <button
            type="button"
            className="outline-button"
            onClick={() =>
              void copyText(
                buildLibrarySummaryText(collectionGames, cloudUser?.displayName),
                "Library summary copied."
              )
            }
          >
            <Copy size={15} /> Copy library summary
          </button>
          {cloudUser && (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => void handlePublish()}
                disabled={busy}
              >
                <Upload size={15} /> {publicProfileEnabled ? "Re-publish profile" : "Publish public profile"}
              </button>
              {publicProfileEnabled && (
                <>
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => profileUrl && void copyText(profileUrl, "Profile link copied.")}
                  >
                    <Link2 size={15} /> Copy profile link
                  </button>
                  {profileUrl && (
                    <a
                      className="outline-button"
                      href={profileUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Globe size={15} /> View profile
                    </a>
                  )}
                  <button
                    type="button"
                    className="outline-button"
                    onClick={() => void handleUnpublish()}
                    disabled={busy}
                  >
                    <Trash2 size={15} /> Unpublish
                  </button>
                </>
              )}
            </>
          )}
        </div>
        {cloudUser && publicProfileEnabled && profileUrl && (
          <p className="phasef-note">
            <Globe size={13} aria-hidden="true" /> {profileUrl}
          </p>
        )}
      </div>
    </section>
  );
}
