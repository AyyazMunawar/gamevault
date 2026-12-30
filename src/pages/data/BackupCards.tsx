// Export / import backup cards (markup moved verbatim from DataPage;
// export/import handlers stay in DataPage and arrive as props).
import { Download, Upload } from "lucide-react";
import type React from "react";

interface BackupCardsProps {
  lastExportTime: string | null;
  onExport: () => void;
  onFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

export function BackupCards({
  lastExportTime,
  onExport,
  onFileSelected,
}: BackupCardsProps) {
  return (
    <section className="backup-grid" aria-label="Backup actions">
      <article className="data-card">
        <div className="data-card-icon" aria-hidden="true">
          <Download size={19} />
        </div>
        <p className="section-kicker">Take it with you</p>
        <h2>Export a backup</h2>
        <p className="data-card-copy">
          Download a readable JSON snapshot of your collection, completion progress, favorites,
          tier list, custom shelves, milestones, yearly goal, journal entries, and preferences.
        </p>
        <button type="button" className="primary-button" onClick={onExport}>
          Download backup <Download size={15} className="accent-icon" />
        </button>
        <small>
          {lastExportTime
            ? `Exported at ${lastExportTime}`
            : "Nothing exported this session."}
        </small>
      </article>

      <article className="data-card">
        <div className="data-card-icon" aria-hidden="true">
          <Upload size={19} />
        </div>
        <p className="section-kicker">Bring it back</p>
        <h2>Import data</h2>
        <p className="data-card-copy">
          Preview any GameVault v1 backup before it changes anything. Choose whether to merge
          records or replace your local data safely.
        </p>
        <label className="file-button">
          <input
            type="file"
            accept="application/json,.json"
            onChange={onFileSelected}
          />
          <Upload size={15} /> Choose backup file
        </label>
        <small>
          JSON backups only. Your current data stays untouched until you confirm.
        </small>
      </article>
    </section>
  );
}
