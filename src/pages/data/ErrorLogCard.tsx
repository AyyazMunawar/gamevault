// On-device error log viewer for the Data page. Entries come from
// window.onerror / unhandled rejections / React error boundary /
// storage write failures (see utils/errorLog.ts). Stored only in this
// browser's localStorage, capped at 20, clearable here. Nothing is
// sent to any external service.
import { Bug, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useVault } from "../../context/VaultContext";
import {
  ERROR_LOG_CAP,
  clearErrorLog,
  readErrorLog,
  type ErrorLogEntry,
} from "../../utils/errorLog";

export function ErrorLogCard() {
  const { showToast } = useVault();
  const [entries, setEntries] = useState<ErrorLogEntry[]>(() => readErrorLog());

  const refresh = useCallback(() => setEntries(readErrorLog()), []);

  // Pick up errors recorded while this page is open.
  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const handleClear = () => {
    clearErrorLog();
    setEntries([]);
    showToast("Error log cleared.");
  };

  return (
    <section className="settings-row error-log-card" aria-labelledby="error-log-title">
      <div className="error-log-copy">
        <p className="section-kicker">
          <Bug size={13} aria-hidden="true" /> Diagnostics
        </p>
        <h2 id="error-log-title">Error log</h2>
        <p>
          Recent app errors are kept only on this device (latest{" "}
          {ERROR_LOG_CAP}) so problems are visible instead of silent.
          Nothing is sent anywhere.
        </p>

        {entries.length === 0 ? (
          <p className="error-log-empty">No errors recorded. All quiet.</p>
        ) : (
          <ul className="error-log-list">
            {entries.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="error-log-entry">
                <div className="error-log-entry-head">
                  <span className="error-log-kind">{entry.kind}</span>
                  <time dateTime={new Date(entry.at).toISOString()}>
                    {new Date(entry.at).toLocaleString()}
                  </time>
                  {entry.path && <span className="error-log-path">{entry.path}</span>}
                </div>
                <p className="error-log-message">{entry.message}</p>
                {entry.stack && (
                  <details className="error-log-details">
                    <summary>Stack trace</summary>
                    <pre>{entry.stack}</pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {entries.length > 0 && (
        <button type="button" className="outline-button" onClick={handleClear}>
          <Trash2 size={15} /> Clear log
        </button>
      )}
    </section>
  );
}
