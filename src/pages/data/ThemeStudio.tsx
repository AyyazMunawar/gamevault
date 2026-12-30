// Appearance settings — visual Theme Studio (markup moved verbatim from
// DataPage; theme state stays in the vault context via DataPage props).
import { Check } from "lucide-react";
import type { ThemeMode } from "../../types/gamevault";

interface ThemeStudioProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode, origin?: { x: number; y: number }) => void;
}

export function ThemeStudio({ theme, onSetTheme }: ThemeStudioProps) {
  return (
    <section className="settings-row theme-studio-section" aria-labelledby="appearance-title">
      <div className="theme-studio-header">
        <div>
          <p className="section-kicker">Appearance</p>
          <h2 id="appearance-title">Theme Studio</h2>
          <p>
            Switch between PlayStation 5 Midnight OLED with adaptive game backdrops, quiet
            charcoal dark, or warm gallery light mode.
          </p>
        </div>
      </div>

      <div className="theme-studio-grid" role="radiogroup" aria-label="Color theme">
        {(
          [
            {
              id: "playstation",
              title: "PlayStation OLED",
              desc: "Midnight sapphire black, frosted glass chrome, cobalt focus rings & adaptive cover art.",
              previewClass: "preview-playstation",
            },
            {
              id: "dark",
              title: "Charcoal Studio",
              desc: "Matte dark slate canvas with subtle warm lime accents.",
              previewClass: "preview-dark",
            },
            {
              id: "light",
              title: "Warm Paper",
              desc: "Bright editorial paper surface with crisp contrast.",
              previewClass: "preview-light",
            },
          ] as const
        ).map((option) => {
          const isSelected = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`theme-preview-card ${isSelected ? "is-selected" : ""}`}
              onClick={(event) => onSetTheme(option.id, { x: event.clientX, y: event.clientY })}
            >
              <div className={`theme-preview-canvas ${option.previewClass}`} aria-hidden="true">
                <div className="preview-rail">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="preview-main">
                  <div className="preview-banner" />
                  <div className="preview-tiles">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
              <div className="theme-preview-meta">
                <div>
                  <strong>{option.title}</strong>
                  <span>{option.desc}</span>
                </div>
                {isSelected && <Check size={16} className="theme-active-indicator" />}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
