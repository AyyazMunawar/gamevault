// Keyless paste-list import (Data page): paste game titles, one per
// line, match against the catalog, import into the collection. Works
// with no Steam account or API key at all.
import { ClipboardList, Download, Loader2, Search } from "lucide-react";
import { useState } from "react";
import { SuccessCheck } from "../../components/MotionPrimitives";
import { GameCover } from "../../components/GameCover";
import { useVault } from "../../context/VaultContext";
import type { Game, GameStatus } from "../../types/gamevault";
import {
  matchPastedEntries,
  parseTitleList,
  type PasteImportStats,
  type PasteMatch,
} from "../../utils/pasteImport";
import {
  buildSteamGame,
  fetchSteamGameInfo,
  fetchSteamSearch,
} from "../../utils/steamSearch";

type Status = Exclude<GameStatus, "catalog">;

export function PasteImportCard() {
  const { allGames, ensureCatalogLoaded, importPastedGames, navigate, showToast } =
    useVault();
  const [text, setText] = useState("");
  const [matches, setMatches] = useState<PasteMatch[] | null>(null);
  const [catalog, setCatalog] = useState<Game[]>([]);
  const [status, setStatus] = useState<Status>("backlog");
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [stats, setStats] = useState<PasteImportStats | null>(null);
  const [shake, setShake] = useState(false);

  const matched = matches?.filter((m) => m.game) ?? [];
  const unmatched = matches?.filter((m) => !m.game) ?? [];

  const handleMatch = async () => {
    const entries = parseTitleList(text);
    if (!entries.length) {
      setShake(true);
      window.setTimeout(() => setShake(false), 360);
      showToast("Paste at least one game title first.", true);
      return;
    }
    setBusy(true);
    setStats(null);
    try {
      const loaded = await ensureCatalogLoaded().catch(() => []);
      setCatalog(loaded);
      const pool = [...allGames, ...loaded];
      const deduped = [...new Map(pool.map((g) => [g.id, g])).values()];
      setMatches(matchPastedEntries(entries, deduped));
    } finally {
      setBusy(false);
    }
  };

  const handleSteamSearchUnmatched = async () => {
    if (!matches || !unmatched.length) return;
    setSearching(true);
    try {
      const next = [...matches];
      for (let i = 0; i < next.length; i += 1) {
        if (next[i].game) continue;
        const items = await fetchSteamSearch(next[i].entry.title);
        const item = items[0];
        if (item) {
          const info = await fetchSteamGameInfo(item.id);
          next[i] = { ...next[i], game: buildSteamGame(item, info) };
        }
      }
      setMatches(next);
    } finally {
      setSearching(false);
    }
  };

  const handleImport = () => {
    const games = matched
      .map((m) => m.game)
      .filter((g): g is Game => Boolean(g));
    if (!games.length) return;
    const result = importPastedGames(games, catalog, status);
    setStats(result);
  };

  return (
    <section className="section-block" aria-labelledby="paste-import-title">
      <article className="data-card steam-import-card">
        <div className="data-card-icon" aria-hidden="true">
          <ClipboardList size={19} />
        </div>
        <p className="section-kicker">No account needed</p>
        <h2 id="paste-import-title">Import a list of games</h2>
        <p className="data-card-copy">
          Paste game titles, one per line (commas work too), and GameVault
          matches them against its catalog. No Steam account or API key
          needed. You can also paste a Steam profile games page XML/HTML
          source and the games are read from it.
        </p>
        <div className="steam-import-form">
          <label className="steam-import-label" htmlFor="paste-import-input">
            Game titles
          </label>
          <textarea
            id="paste-import-input"
            className={`paste-import-textarea ${shake ? "is-shaking is-invalid" : ""}`}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setMatches(null);
              setStats(null);
            }}
            placeholder={"Grand Theft Auto: Vice City\nElden Ring\nHades\nStardew Valley"}
            rows={7}
            spellCheck={false}
          />
          <div className="steam-import-row paste-import-actions">
            <button
              type="button"
              className="outline-button"
              onClick={handleMatch}
              disabled={busy}
            >
              {busy ? <Loader2 size={15} className="spin-icon" /> : <Search size={15} />}
              {busy ? "Matching…" : "Match games"}
            </button>
            <label className="paste-import-status">
              Add as
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Status)}
                aria-label="Status for imported games"
              >
                <option value="backlog">Want to Play</option>
                <option value="playing">Currently Playing</option>
                <option value="completed">Completed</option>
                <option value="on-hold">On Hold</option>
              </select>
            </label>
          </div>
        </div>

        {matches && (
          <div className="steam-import-preview">
            <p>
              <strong>{matched.length} matched</strong>
              {unmatched.length > 0 && (
                <>
                  {" "}· <strong>{unmatched.length} not found</strong>
                </>
              )}
            </p>
            {matched.length > 0 && (
              <ul className="steam-import-sample paste-import-matched">
                {matched.slice(0, 30).map((m) => (
                  <li key={`${m.entry.title}-${m.game?.id}`}>
                    <span className="paste-import-game">
                      {m.game && (
                        <GameCover
                          src={m.game.cover}
                          fallbackSrc={m.game.headerImage}
                          alt=""
                          title={m.game.title}
                          genre={m.game.genre}
                          className="paste-import-cover"
                        />
                      )}
                      <span>{m.game?.title}</span>
                    </span>
                    <span className="tabular-nums">{m.game?.releaseYear}</span>
                  </li>
                ))}
                {matched.length > 30 && (
                  <li className="steam-import-more">
                    +{matched.length - 30} more matched games
                  </li>
                )}
              </ul>
            )}
            {unmatched.length > 0 && (
              <>
                <ul className="steam-import-sample">
                  {unmatched.slice(0, 20).map((m) => (
                    <li key={m.entry.title}>
                      <span>{m.entry.title}</span>
                      <span>not found</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="outline-button"
                  onClick={handleSteamSearchUnmatched}
                  disabled={searching}
                >
                  {searching ? (
                    <Loader2 size={15} className="spin-icon" />
                  ) : (
                    <Search size={15} />
                  )}
                  {searching
                    ? "Searching Steam…"
                    : `Search Steam for ${unmatched.length} unmatched`}
                </button>
              </>
            )}
            {matched.length > 0 && !stats && (
              <div className="paste-import-actions">
                <button type="button" className="primary-button" onClick={handleImport}>
                  <Download size={15} className="accent-icon" />
                  Import {matched.length} games
                </button>
                <small>Tagged “Imported”. Games already tracked are skipped.</small>
              </div>
            )}
          </div>
        )}

        {stats && (
          <div className="steam-import-done" role="status">
            <p>
              <SuccessCheck size={17} /> Import complete:{" "}
              {stats.added} added, {stats.alreadyInCollection} already in
              your collection.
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
