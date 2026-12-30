// Steam library import card (Data page): paste a public Steam profile
// URL / vanity / SteamID64, preview the library, then merge it into
// the collection. No Steam login or API key is involved; the profile's
// game details must be public for Steam to expose the library.
import { Download, Gamepad2, Loader2, Search } from "lucide-react";
import React, { useState } from "react";
import { SuccessCheck } from "../../components/MotionPrimitives";
import { useVault } from "../../context/VaultContext";
import {
  fetchSteamLibrary,
  parseSteamProfileInput,
  SteamLibraryError,
  type SteamImportStats,
  type SteamLibraryResult,
} from "../../utils/steamLibrary";

type Phase = "idle" | "fetching" | "preview" | "importing" | "done";

export function SteamImportCard() {
  const { ensureCatalogLoaded, importSteamLibrary, showToast, navigate } =
    useVault();
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [preview, setPreview] = useState<SteamLibraryResult | null>(null);
  const [stats, setStats] = useState<SteamImportStats | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null
  );

  const handleFetch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!parseSteamProfileInput(input)) {
      setError({
        code: "invalid_input",
        message:
          "That does not look like a Steam profile. Paste your profile URL (steamcommunity.com/id/… or /profiles/…), vanity name, or 17-digit SteamID64.",
      });
      return;
    }
    setPhase("fetching");
    setError(null);
    setPreview(null);
    setStats(null);
    try {
      const result = await fetchSteamLibrary(input);
      if (result.count === 0) {
        setError({
          code: "empty",
          message:
            "Steam returned an empty library for this profile. If you own games, check that game details are public (see below).",
        });
        setPhase("idle");
        return;
      }
      setPreview(result);
      setPhase("preview");
    } catch (err) {
      const code = err instanceof SteamLibraryError ? err.code : "network_error";
      setError({
        code,
        message:
          err instanceof Error
            ? err.message
            : "Steam import failed. Try again in a minute.",
      });
      setPhase("idle");
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    setPhase("importing");
    try {
      // Load the full catalog first so imported games match catalog
      // entries by appId instead of being registered as duplicates.
      const catalog = await ensureCatalogLoaded().catch(() => []);
      const result = importSteamLibrary(preview.games, catalog);
      setStats(result);
      setPhase("done");
    } catch {
      showToast("Steam import failed. Your collection is unchanged.", true);
      setPhase("preview");
    }
  };

  const sample = preview?.games.slice(0, 6) ?? [];
  const busy = phase === "fetching" || phase === "importing";
  const showPrivacyHelp =
    error &&
    (error.code === "profile_private" ||
      error.code === "profile_not_found" ||
      error.code === "empty");

  return (
    <section className="section-block" aria-labelledby="steam-import-title">
      <article className="data-card steam-import-card">
        <div className="data-card-icon" aria-hidden="true">
          <Gamepad2 size={19} />
        </div>
        <p className="section-kicker">Steam library</p>
        <h2 id="steam-import-title">Import from Steam</h2>
        <p className="data-card-copy">
          Bring your whole Steam library into GameVault — games, playtime
          hours, and all. Your profile and game details must be public.
          Note: Steam only allows API keys on accounts with purchase
          history, so brand-new or limited accounts (no games bought)
          get access denied — use “Import a list of games” above
          instead, it needs no key and no account. Games you already
          track keep their status, and hours never go down.
        </p>

        <form className="steam-import-form" onSubmit={handleFetch}>
          <label className="steam-import-label" htmlFor="steam-profile-input">
            Steam profile URL, vanity name, or SteamID64
          </label>
          <div className="steam-import-row">
            <input
              id="steam-profile-input"
              type="text"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (phase === "preview" || phase === "done") {
                  setPhase("idle");
                  setPreview(null);
                  setStats(null);
                }
              }}
              placeholder="steamcommunity.com/id/yourname"
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
            />
            <button
              type="submit"
              className="outline-button"
              disabled={busy || !input.trim()}
            >
              {phase === "fetching" ? (
                <Loader2 size={15} className="spin-icon" />
              ) : (
                <Search size={15} />
              )}
              {phase === "fetching" ? "Fetching…" : "Fetch library"}
            </button>
          </div>
        </form>

        {error && (
          <div className="steam-import-error" role="alert">
            <p>{error.message}</p>
            {showPrivacyHelp && (
              <ol>
                <li>
                  Open Steam → your profile → <strong>Edit Profile</strong> →{" "}
                  <strong>Privacy Settings</strong>.
                </li>
                <li>
                  Set <strong>My profile</strong> and{" "}
                  <strong>Game details</strong> to <strong>Public</strong>.
                </li>
                <li>Wait a minute, then fetch again.</li>
              </ol>
            )}
          </div>
        )}

        {preview && phase !== "done" && (
          <div className="steam-import-preview">
            <p>
              Found{" "}
              <strong>{preview.count.toLocaleString("en-US")} games</strong>{" "}
              with{" "}
              <strong>
                {preview.totalHours.toLocaleString("en-US")} total hours
              </strong>{" "}
              on record.
            </p>
            <ul className="steam-import-sample">
              {sample.map((game) => (
                <li key={game.appId}>
                  <span>{game.name}</span>
                  <span className="tabular-nums">
                    {game.hours > 0 ? `${game.hours}h` : "—"}
                  </span>
                </li>
              ))}
              {preview.count > sample.length && (
                <li className="steam-import-more">
                  +{(preview.count - sample.length).toLocaleString("en-US")}{" "}
                  more games
                </li>
              )}
            </ul>
            <button
              type="button"
              className="primary-button"
              onClick={handleImport}
              disabled={busy}
            >
              {phase === "importing" ? (
                <Loader2 size={15} className="spin-icon" />
              ) : (
                <Download size={15} className="accent-icon" />
              )}
              {phase === "importing"
                ? "Importing…"
                : `Import ${preview.count.toLocaleString("en-US")} games`}
            </button>
            <small>
              New games with over 10 hours start as “Currently Playing”, the
              rest as “Want to Play”. Everything is tagged “Steam” on PC.
            </small>
          </div>
        )}

        {phase === "done" && stats && (
          <div className="steam-import-done" role="status">
            <p>
              <SuccessCheck size={17} /> Import complete:{" "}
              {stats.added} added, {stats.updated} updated
              {stats.registered > 0
                ? `, ${stats.registered} new games registered`
                : ""}
              .
            </p>
            <button
              type="button"
              className="outline-button"
              onClick={() => navigate("collection")}
            >
              View collection
            </button>
          </div>
        )}
      </article>
    </section>
  );
}
