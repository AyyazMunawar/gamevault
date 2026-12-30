import { ArrowRight, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useVault } from "../context/VaultContext";
import { GENRE_OPTIONS } from "../data/games";
import type { GameStatus } from "../types/gamevault";
import { ModalShell } from "./MotionPrimitives";

const DEFAULT_YEAR = String(new Date().getFullYear());

export function AddGameModal() {
  const { addGameOpen, setAddGameOpen, addCustomGame } = useVault();

  const [title, setTitle] = useState("");
  const [releaseYear, setReleaseYear] = useState(DEFAULT_YEAR);
  const [genre, setGenre] = useState("Action");
  const [status, setStatus] = useState<Exclude<GameStatus, "catalog">>("backlog");
  const [hoursPlayed, setHoursPlayed] = useState("0");
  const [developer, setDeveloper] = useState("");
  const [cover, setCover] = useState("");

  useEffect(() => {
    if (!addGameOpen) {
      setTitle("");
      setReleaseYear(DEFAULT_YEAR);
      setGenre("Action");
      setStatus("backlog");
      setHoursPlayed("0");
      setDeveloper("");
      setCover("");
    }
  }, [addGameOpen]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    addCustomGame({
      title,
      releaseYear: Number(releaseYear) || Number(DEFAULT_YEAR),
      genre,
      status,
      hoursPlayed: Math.max(0, Number(hoursPlayed) || 0),
      developer,
      cover,
    });
    setAddGameOpen(false);
  };

  return (
    <ModalShell
      open={addGameOpen}
      onClose={() => setAddGameOpen(false)}
      labelledBy="addGameModalTitle"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker">Library update</p>
          <h2 id="addGameModalTitle">Add a game</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => setAddGameOpen(false)}
          aria-label="Close add game modal"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <label className="form-field">
          Game title
          <input
            type="text"
            required
            maxLength={64}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Control"
            autoFocus
          />
        </label>

        <div className="form-row">
          <label className="form-field">
            Release year
            <input
              type="number"
              min={1970}
              max={2035}
              required
              value={releaseYear}
              onChange={(event) => setReleaseYear(event.target.value)}
            />
          </label>

          <label className="form-field">
            Genre
            <select value={genre} onChange={(event) => setGenre(event.target.value)}>
              {GENRE_OPTIONS.filter((g) => g !== "All Games").map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="form-row">
          <label className="form-field">
            Status
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as Exclude<GameStatus, "catalog">)
              }
            >
              <option value="backlog">Want to Play</option>
              <option value="playing">Currently Playing</option>
              <option value="completed">Completed</option>
              <option value="on-hold">On Hold</option>
              <option value="dropped">Dropped</option>
            </select>
          </label>

          <label className="form-field">
            Hours played
            <input
              type="number"
              min={0}
              step={1}
              required
              value={hoursPlayed}
              onChange={(event) => setHoursPlayed(event.target.value)}
            />
          </label>
        </div>

        <label className="form-field">
          <span>
            Developer <span className="field-optional">(optional)</span>
          </span>
          <input
            type="text"
            maxLength={60}
            value={developer}
            onChange={(event) => setDeveloper(event.target.value)}
            placeholder="e.g. Remedy Entertainment"
          />
        </label>

        <label className="form-field">
          <span>
            Cover artwork URL <span className="field-optional">(optional)</span>
          </span>
          <input
            type="url"
            value={cover}
            onChange={(event) => setCover(event.target.value)}
            placeholder="https://..."
          />
        </label>

        <div className="modal-actions">
          <button
            type="button"
            className="text-button"
            onClick={() => setAddGameOpen(false)}
          >
            Cancel
          </button>
          <button type="submit" className="primary-button">
            Add to library <ArrowRight size={15} className="accent-icon" />
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
