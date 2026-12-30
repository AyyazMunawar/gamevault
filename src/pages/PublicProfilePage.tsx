// Public profile page (/u/<uid>, Phase F). Reads the opt-in snapshot
// at publicProfiles/{uid}. Until the Firestore rules snippet from the
// README is published, this read is permission-denied and the page
// says so plainly instead of pretending the profile doesn't exist.
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useVault } from "../context/VaultContext";
import { fetchPublicProfile } from "../lib/publicProfile";
import type { PublicProfileSnapshot } from "../utils/shareProfile";
import { formatRatingLabel } from "../utils/analytics";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; profile: PublicProfileSnapshot }
  | { kind: "missing" }
  | { kind: "blocked"; message: string };

export function PublicProfilePage() {
  const { profileUid, navigate, openGameDetails, gamesById } = useVault();
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    if (!profileUid) {
      setState({ kind: "missing" });
      return;
    }
    let cancelled = false;
    setState({ kind: "loading" });
    void fetchPublicProfile(profileUid).then((result) => {
      if (cancelled) return;
      if (!result.ok) setState({ kind: "blocked", message: result.message });
      else if (result.profile) setState({ kind: "ready", profile: result.profile });
      else setState({ kind: "missing" });
    });
    return () => {
      cancelled = true;
    };
  }, [profileUid]);

  if (state.kind === "loading") {
    return (
      <section className="page-content">
        <div className="empty-panel empty-panel-spaced">
          <h3>Loading profile…</h3>
        </div>
      </section>
    );
  }
  if (state.kind !== "ready") {
    return (
      <section className="page-content">
        <div className="empty-panel empty-panel-spaced">
          <h3>
            {state.kind === "blocked"
              ? "Public profiles aren't enabled yet."
              : "This profile isn't public."}
          </h3>
          <p>
            {state.kind === "blocked"
              ? state.message
              : "The owner hasn't published a public profile, or the link is outdated."}
          </p>
          <button type="button" className="primary-button" onClick={() => navigate("overview")}>
            Open GameVault <ArrowRight size={15} />
          </button>
        </div>
      </section>
    );
  }

  const { profile } = state;
  const titleToId = new Map(
    [...gamesById.values()].map((g) => [g.title.toLowerCase(), g.id])
  );
  return (
    <section className="page-content" aria-labelledby="public-profile-title">
      <p className="eyebrow"><span>Public profile</span></p>
      <h1 id="public-profile-title" className="page-title">
        {profile.displayName}<em>'s vault.</em>
      </h1>
      <p className="page-intro">
        {profile.stats.total} games · {profile.stats.completed} completed ·{" "}
        {profile.stats.playing} playing · {profile.stats.backlog} in backlog ·{" "}
        {profile.stats.totalHours}h played · ★ {profile.stats.averageRating} average
        {profile.updatedAt
          ? ` · updated ${new Date(profile.updatedAt).toLocaleDateString()}`
          : ""}
      </p>
      <div className="phasef-release-grid">
        {profile.topGames.map((game) => {
          const localId = titleToId.get(game.title.toLowerCase());
          return (
            <article key={game.title} className="phasef-release-card">
              <span className="phasef-release-title">{game.title}</span>
              <span className="phasef-release-meta">
                {game.genre} · {game.releaseYear} · {formatRatingLabel(game.rating)} · {game.status}
              </span>
              {localId && (
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => openGameDetails(localId)}
                >
                  View game
                </button>
              )}
            </article>
          );
        })}
      </div>
      <footer className="page-footer">
        <span>GameVault · Public profile</span>
        <span>Shared by the owner</span>
      </footer>
    </section>
  );
}
