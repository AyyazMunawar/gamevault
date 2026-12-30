// Side-by-side compare tab: toolbar, contender hero cards, comparison matrix.
// Compare pair state stays in DiscoverToolsPage / vault context.
import { ArrowLeftRight, ArrowRight, Check, Dices, Plus, Scale } from "lucide-react";
import { GameCover } from "../../components/GameCover";
import type { Game } from "../../types/gamevault";
import { formatReviewLabel, formatShortStatus } from "../../utils/analytics";
import { displayDeveloper } from "../../utils/catalogDisplay";

interface CompareWorkspaceProps {
  gameA: Game | null;
  gameB: Game | null;
  milestonesSummary: (gameId: string) => string;
  onSwap: () => void;
  onRandomMatchup: () => void;
  onChangeSlot: (slot: 0 | 1) => void;
  onOpenGame: (gameId: string) => void;
  onToggleCollection: (gameId: string) => void;
}

export function CompareWorkspace({
  gameA,
  gameB,
  milestonesSummary,
  onSwap,
  onRandomMatchup,
  onChangeSlot,
  onOpenGame,
  onToggleCollection,
}: CompareWorkspaceProps) {
  return (
    <div className="compare-workspace">
      <div className="compare-toolbar">
        <span className="tier-toolbar-copy">
          <Scale size={16} aria-hidden="true" />
          Compare any two titles from your library or the 5,346-game catalog.
        </span>

        <div className="tier-toolbar-actions">
          <button
            type="button"
            className="outline-button"
            onClick={onSwap}
          >
            <ArrowLeftRight size={15} /> Swap sides
          </button>
          <button
            type="button"
            className="outline-button"
            onClick={onRandomMatchup}
          >
            <Dices size={15} /> Random matchup
          </button>
        </div>
      </div>

      {gameA && gameB && (
        <>
          <div className="compare-cards-grid">
            {[
              { game: gameA, slot: 0 as const, label: "Contender A" },
              { game: gameB, slot: 1 as const, label: "Contender B" },
            ].map(({ game, slot, label }) => (
              <article key={`${slot}-${game.id}`} className="compare-hero-card">
                <div className="compare-hero-head">
                  <span className="section-kicker">{label}</span>
                  <button
                    type="button"
                    className="outline-button compare-change-btn"
                                            onClick={() => onChangeSlot(slot)}
                  >
                    Change game
                  </button>
                </div>

                <div
                  className="compare-hero-art"
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenGame(game.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpenGame(game.id);
                    }
                  }}
                >
                  <GameCover
                    src={game.headerImage || game.cover}
                    fallbackSrc={game.cover}
                    alt={game.title}
                    title={game.title}
                    genre={game.genre}
                  />
                </div>

                <div className="compare-hero-info">
                  <h3>{game.title}</h3>
                  <p>{game.description}</p>
                  <div className="compare-hero-actions">
                    <button
                      type="button"
                      className={`outline-button ${game.inCollection ? "is-collected-btn" : ""}`}
                      onClick={() => onToggleCollection(game.id)}
                    >
                      {game.inCollection ? (
                        <>
                          <Check size={14} /> In collection
                        </>
                      ) : (
                        <>
                          <Plus size={14} /> Add to library
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => onOpenGame(game.id)}
                    >
                      Details <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Structured Comparison Matrix */}
          <div className="compare-table-panel">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  <th>{gameA.title}</th>
                  <th>{gameB.title}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Community rating</td>
                  <td
                    className={`mono-num ${gameA.rating > gameB.rating ? "compare-edge" : ""}`}
                  >
                    ★ {gameA.rating.toFixed(1)} / 5.0
                    {gameA.rating > gameB.rating && <span className="edge-tag">Higher</span>}
                  </td>
                  <td
                    className={`mono-num ${gameB.rating > gameA.rating ? "compare-edge" : ""}`}
                  >
                    ★ {gameB.rating.toFixed(1)} / 5.0
                    {gameB.rating > gameA.rating && <span className="edge-tag">Higher</span>}
                  </td>
                </tr>
                <tr>
                  <td>Reviews</td>
                  <td
                    className={`mono-num ${(gameA.reviewCount || 0) > (gameB.reviewCount || 0) ? "compare-edge" : ""}`}
                  >
                    {formatReviewLabel(gameA.reviewCount, "Curated")}
                    {(gameA.reviewCount || 0) > (gameB.reviewCount || 0) && (
                      <span className="edge-tag">More reviews</span>
                    )}
                  </td>
                  <td
                    className={`mono-num ${(gameB.reviewCount || 0) > (gameA.reviewCount || 0) ? "compare-edge" : ""}`}
                  >
                    {formatReviewLabel(gameB.reviewCount, "Curated")}
                    {(gameB.reviewCount || 0) > (gameA.reviewCount || 0) && (
                      <span className="edge-tag">More reviews</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Release year</td>
                  <td className="mono-num">{gameA.releaseYear}</td>
                  <td className="mono-num">{gameB.releaseYear}</td>
                </tr>
                <tr>
                  <td>Genre</td>
                  <td>{gameA.genre}</td>
                  <td>{gameB.genre}</td>
                </tr>
                <tr>
                  <td>Developer</td>
                  <td>{displayDeveloper(gameA.developer) ?? "—"}</td>
                  <td>{displayDeveloper(gameB.developer) ?? "—"}</td>
                </tr>
                <tr>
                  <td>Platforms</td>
                  <td>{(gameA.platforms || ["PC"]).join(" · ")}</td>
                  <td>{(gameB.platforms || ["PC"]).join(" · ")}</td>
                </tr>
                <tr>
                  <td>Your status</td>
                  <td>{gameA.inCollection ? formatShortStatus(gameA.status) : "Not in library"}</td>
                  <td>{gameB.inCollection ? formatShortStatus(gameB.status) : "Not in library"}</td>
                </tr>
                <tr>
                  <td>Hours &amp; progress</td>
                  <td className="mono-num">
                    {gameA.inCollection
                      ? `${gameA.hoursPlayed}h · ${gameA.progress}%`
                      : "—"}
                  </td>
                  <td className="mono-num">
                    {gameB.inCollection
                      ? `${gameB.hoursPlayed}h · ${gameB.progress}%`
                      : "—"}
                  </td>
                </tr>
                <tr>
                  <td>Milestones</td>
                  <td className="mono-num">{milestonesSummary(gameA.id)}</td>
                  <td className="mono-num">{milestonesSummary(gameB.id)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
