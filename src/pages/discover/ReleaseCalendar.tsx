// Release calendar (Phase F): catalog games dated this year or later.
// The catalog only knows release YEARS, so this is a year list, not a
// dated calendar — games dated this year may already be out.
import { Pin, PinOff } from "lucide-react";
import { useMemo, useState } from "react";
import { GameCover } from "../../components/GameCover";
import { useVault } from "../../context/VaultContext";
import { followedFirst, upcomingReleases } from "../../utils/releases";
import { formatRatingLabel } from "../../utils/analytics";

export function ReleaseCalendar() {
  const { allGames, catalogReady, followingIds, toggleFollowing, openGameDetails } =
    useVault();
  const [followedOnly, setFollowedOnly] = useState(false);
  const currentYear = new Date().getFullYear();
  const releases = useMemo(
    () => followedFirst(upcomingReleases(allGames, followingIds, currentYear, 120)),
    [allGames, followingIds, currentYear]
  );
  const visible = followedOnly ? releases.filter((r) => r.followed) : releases;
  const followedCount = releases.filter((r) => r.followed).length;

  return (
    <section className="section-block" aria-labelledby="release-calendar-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Release calendar</p>
          <h2 id="release-calendar-title">Coming in {currentYear} and beyond</h2>
        </div>
        <span className="section-meta">
          {followedCount} pinned · year-only dates from the catalog snapshot
        </span>
      </div>
      <p className="phasef-note">
        Honest limit: the catalog knows release <strong>years</strong> only, not
        months or days — so {currentYear} games below may already be out. Pin
        the ones you care about and they stay at the top (no notifications).
      </p>
      <div className="detail-actions phasef-actions">
        <button
          type="button"
          className={`outline-button ${followedOnly ? "is-favorite" : ""}`}
          onClick={() => setFollowedOnly((v) => !v)}
          aria-pressed={followedOnly}
        >
          {followedOnly ? "Showing pinned only" : "Show pinned only"}
        </button>
      </div>
      {!catalogReady ? (
        <p className="empty-small">Loading the full catalog…</p>
      ) : visible.length === 0 ? (
        <p className="empty-small">
          {followedOnly
            ? "No pinned releases yet — tap Pin on any game below or on its details page."
            : `No catalog games dated ${currentYear} or later.`}
        </p>
      ) : (
        <div className="phasef-release-grid">
          {visible.slice(0, 60).map(({ game, followed }) => (
            <article
              key={game.id}
              className={`phasef-release-card ${followed ? "is-followed" : ""}`}
            >
              <button
                type="button"
                className="phasef-release-open"
                onClick={() => openGameDetails(game.id)}
              >
                <GameCover
                  src={game.cover}
                  fallbackSrc={game.headerImage}
                  alt={`${game.title} artwork`}
                  title={game.title}
                  genre={game.genre}
                />
                <span className="phasef-release-title">{game.title}</span>
                <span className="phasef-release-meta">
                  {game.releaseYear} · {game.genre} · {formatRatingLabel(game.rating)}
                  {followed ? " · Pinned" : ""}
                </span>
              </button>
              <button
                type="button"
                className={`outline-button ${followed ? "is-favorite" : ""}`}
                onClick={() => toggleFollowing(game.id)}
                aria-pressed={followed}
              >
                {followed ? <PinOff size={14} /> : <Pin size={14} />}
                {followed ? "Pinned" : "Pin"}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
