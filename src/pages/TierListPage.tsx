import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Download,
  FolderPlus,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useDeferredValue, useMemo, useState } from "react";
import { GameCover } from "../components/GameCover";
import { ModalShell, PREMIUM_EASE } from "../components/MotionPrimitives";
import { useVault } from "../context/VaultContext";
import type { CustomShelf, Game, TierRank } from "../types/gamevault";
import { exportTierListPng } from "../utils/canvasExport";
import { TIER_RANKS } from "../utils/storage";

const TIER_META: Record<TierRank, { subtitle: string; toneClass: string }> = {
  S: { subtitle: "Masterpieces", toneClass: "tier-s" },
  A: { subtitle: "Essential", toneClass: "tier-a" },
  B: { subtitle: "Great", toneClass: "tier-b" },
  C: { subtitle: "Solid", toneClass: "tier-c" },
  D: { subtitle: "Mixed", toneClass: "tier-d" },
};

export function TierListPage() {
  const {
    allGames,
    gamesById,
    searchIndex,
    collectionGames,
    tierList,
    shelves,
    theme,
    assignGameToTier,
    resetTierList,
    createShelf,
    updateShelf,
    deleteShelf,
    toggleGameInShelf,
    openGameDetails,
    showToast,
  } = useVault();

  const [activeTab, setActiveTab] = useState<"tierlist" | "shelves">("tierlist");

  // Tier List state
  const [draggedGameId, setDraggedGameId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<TierRank | "unranked" | null>(null);
  const [unrankedQuery, setUnrankedQuery] = useState("");
  const [quickAssignGame, setQuickAssignGame] = useState<Game | null>(null);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const deferredCatalogQuery = useDeferredValue(catalogQuery);
  const [catalogTargetRank, setCatalogTargetRank] = useState<TierRank>("S");
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  // Custom Shelves state
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(
    () => shelves[0]?.id || null
  );
  const [shelfModalOpen, setShelfModalOpen] = useState(false);
  const [editingShelf, setEditingShelf] = useState<CustomShelf | null>(null);
  const [shelfName, setShelfName] = useState("");
  const [shelfDesc, setShelfDesc] = useState("");
  const [shelfAddModalOpen, setShelfAddModalOpen] = useState(false);
  const [shelfAddQuery, setShelfAddQuery] = useState("");
  const deferredShelfAddQuery = useDeferredValue(shelfAddQuery);
  const [shelfAddSource, setShelfAddSource] = useState<"collection" | "catalog">("collection");
  const [confirmDeleteShelfId, setConfirmDeleteShelfId] = useState<string | null>(null);

  const rankedIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const rank of TIER_RANKS) {
      for (const id of tierList[rank]) set.add(id);
    }
    return set;
  }, [tierList]);

  const totalRankedCount = useMemo(() => {
    let count = 0;
    for (const rank of TIER_RANKS) {
      for (const id of tierList[rank]) {
        if (gamesById.has(id)) count += 1;
      }
    }
    return count;
  }, [tierList, gamesById]);

  const unrankedCollection = useMemo(() => {
    const q = unrankedQuery.trim().toLowerCase();
    return collectionGames.filter((game) => {
      if (rankedIdSet.has(game.id)) return false;
      if (!q) return true;
      return (searchIndex.get(game.id) || game.title.toLowerCase()).includes(q);
    });
  }, [collectionGames, rankedIdSet, unrankedQuery, searchIndex]);

  const catalogMatches = useMemo(() => {
    if (!catalogModalOpen) return [];
    const q = deferredCatalogQuery.trim().toLowerCase();
    const out: Game[] = [];
    for (const game of allGames) {
      if (!q || (searchIndex.get(game.id) || "").includes(q)) {
        out.push(game);
        if (out.length >= 24) break;
      }
    }
    return out;
  }, [catalogModalOpen, deferredCatalogQuery, allGames, searchIndex]);

  const activeShelf = useMemo(() => {
    if (shelves.length === 0) return null;
    return shelves.find((s) => s.id === selectedShelfId) || shelves[0];
  }, [shelves, selectedShelfId]);

  const activeShelfGames = useMemo(() => {
    if (!activeShelf) return [];
    return activeShelf.gameIds
      .map((id) => gamesById.get(id))
      .filter((g): g is Game => Boolean(g));
  }, [activeShelf, gamesById]);

  const shelfPickerMatches = useMemo(() => {
    if (!shelfAddModalOpen) return [];
    const q = deferredShelfAddQuery.trim().toLowerCase();
    const source = shelfAddSource === "collection" ? collectionGames : allGames;
    const out: Game[] = [];
    for (const game of source) {
      if (!q || (searchIndex.get(game.id) || "").includes(q)) {
        out.push(game);
        if (out.length >= 30) break;
      }
    }
    return out;
  }, [shelfAddModalOpen, deferredShelfAddQuery, shelfAddSource, collectionGames, allGames, searchIndex]);

  const handleDragStart = (event: React.DragEvent, gameId: string) => {
    setDraggedGameId(gameId);
    event.dataTransfer.setData("text/plain", gameId);
    event.dataTransfer.effectAllowed = "move";
  };

  const handleDropOnZone = (event: React.DragEvent, target: TierRank | "unranked") => {
    event.preventDefault();
    const gameId = event.dataTransfer.getData("text/plain") || draggedGameId;
    if (gameId) {
      assignGameToTier(gameId, target);
    }
    setDraggedGameId(null);
    setDropTarget(null);
  };

  const handleExportTierPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const ok = await exportTierListPng(tierList, gamesById, theme);
      if (ok) {
        showToast("Tier list exported as PNG.");
      } else {
        showToast("Could not export PNG. Please try again.", true);
      }
    } finally {
      setExportingPng(false);
    }
  };

  const openCreateShelfModal = () => {
    setEditingShelf(null);
    setShelfName("");
    setShelfDesc("");
    setShelfModalOpen(true);
  };

  const openEditShelfModal = (shelf: CustomShelf) => {
    setEditingShelf(shelf);
    setShelfName(shelf.name);
    setShelfDesc(shelf.description);
    setShelfModalOpen(true);
  };

  const handleSaveShelf = (event: React.FormEvent) => {
    event.preventDefault();
    if (!shelfName.trim()) {
      showToast("Please enter a shelf name.", true);
      return;
    }
    if (editingShelf) {
      updateShelf(editingShelf.id, { name: shelfName, description: shelfDesc });
    } else {
      const created = createShelf(shelfName, shelfDesc);
      setSelectedShelfId(created.id);
    }
    setShelfModalOpen(false);
  };

  const getRankForGame = (gameId: string): TierRank | "unranked" => {
    for (const rank of TIER_RANKS) {
      if (tierList[rank].includes(gameId)) return rank;
    }
    return "unranked";
  };

  return (
    <section className="page-content" aria-labelledby="tierlist-title">
      <div className="page-header-row">
        <div>
          <p className="eyebrow">
            <span>Curate &amp; rank</span>
            <span aria-hidden="true">·</span>
            <span>{totalRankedCount} ranked · {shelves.length} shelves</span>
          </p>
          <h1 id="tierlist-title" className="page-title">
            Tier List &amp; <em>Shelves.</em>
          </h1>
          <p className="page-intro">
            Rank your favorite worlds from S to D with drag-and-drop, export your board as a clean
            PNG, or organize custom shelves.
          </p>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Curator mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tierlist"}
            className={`segmented-btn ${activeTab === "tierlist" ? "active" : ""}`}
            onClick={() => setActiveTab("tierlist")}
          >
            Tier List
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shelves"}
            className={`segmented-btn ${activeTab === "shelves" ? "active" : ""}`}
            onClick={() => setActiveTab("shelves")}
          >
            Custom Shelves ({shelves.length})
          </button>
        </div>
      </div>

      {activeTab === "tierlist" ? (
        <div className="tier-workspace">
          {/* Action Toolbar */}
          <div className="tier-toolbar">
            <div className="tier-toolbar-copy">
              <Layers size={16} aria-hidden="true" />
              <span>Drag covers between tiers or click any cover to assign a rank.</span>
            </div>

            <div className="tier-toolbar-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  setCatalogQuery("");
                  setCatalogModalOpen(true);
                }}
              >
                <Plus size={15} /> Add from catalog
              </button>

              {confirmReset ? (
                <div className="inline-confirm-group">
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => {
                      resetTierList();
                      setConfirmReset(false);
                    }}
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="outline-button"
                  disabled={totalRankedCount === 0}
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={15} /> Reset board
                </button>
              )}

              <button
                type="button"
                className="primary-button"
                disabled={exportingPng}
                onClick={() => {
                  void handleExportTierPng();
                }}
              >
                <Download size={15} className="accent-icon" />
                {exportingPng ? "Rendering PNG..." : "Export PNG"}
              </button>
            </div>
          </div>

          {/* S / A / B / C / D Board */}
          <div className="tier-board" aria-label="Tier list ranking board">
            {TIER_RANKS.map((rank) => {
              const rankGames = tierList[rank]
                .map((id) => gamesById.get(id))
                .filter((g): g is Game => Boolean(g));
              const meta = TIER_META[rank];
              const isDropActive = dropTarget === rank;

              return (
                <div
                  key={rank}
                  className={`tier-row ${isDropActive ? "is-drop-active" : ""}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    if (dropTarget !== rank) setDropTarget(rank);
                  }}
                  onDragLeave={() => {
                    if (dropTarget === rank) setDropTarget(null);
                  }}
                  onDrop={(event) => handleDropOnZone(event, rank)}
                >
                  <div className={`tier-label-cell ${meta.toneClass}`}>
                    <strong>{rank}</strong>
                    <span>{meta.subtitle}</span>
                  </div>

                  <div className="tier-dropzone">
                    {rankGames.length > 0 ? (
                      rankGames.map((game) => (
                        <motion.div
                          key={game.id}
                          layout
                          transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                          className={`tier-game-tile ${draggedGameId === game.id ? "is-dragging" : ""}`}
                          draggable
                          onDragStart={(event) =>
                            handleDragStart(event as unknown as React.DragEvent, game.id)
                          }
                          onDragEnd={() => {
                            setDraggedGameId(null);
                            setDropTarget(null);
                          }}
                        >
                          <button
                            type="button"
                            className="tier-tile-trigger"
                            onClick={() => setQuickAssignGame(game)}
                            title={`${game.title} — Click to move or inspect`}
                          >
                            <GameCover
                              src={game.cover}
                              fallbackSrc={game.headerImage}
                              alt={game.title}
                              title={game.title}
                              genre={game.genre}
                            />
                            <span className="tier-tile-title">{game.title}</span>
                          </button>
                          <span className="tier-drag-grip" aria-hidden="true">
                            <GripVertical size={12} />
                          </span>
                        </motion.div>
                      ))
                    ) : (
                      <span className="tier-empty-hint">
                        Drop games here for Tier {rank}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Unranked Collection Pool */}
          <section
            className={`unranked-pool ${dropTarget === "unranked" ? "is-drop-active" : ""}`}
            aria-labelledby="unranked-pool-title"
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (dropTarget !== "unranked") setDropTarget("unranked");
            }}
            onDragLeave={() => {
              if (dropTarget === "unranked") setDropTarget(null);
            }}
            onDrop={(event) => handleDropOnZone(event, "unranked")}
          >
            <div className="unranked-head">
              <div>
                <p className="section-kicker">Ready to rank</p>
                <h2 id="unranked-pool-title">
                  Unranked collection ({unrankedCollection.length})
                </h2>
              </div>

              <div className="unranked-search">
                <Search className="search-icon" size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={unrankedQuery}
                  onChange={(event) => setUnrankedQuery(event.target.value)}
                  placeholder="Filter unranked games..."
                  aria-label="Filter unranked games"
                />
                {unrankedQuery && (
                  <button
                    type="button"
                    className="clear-input-btn"
                    onClick={() => setUnrankedQuery("")}
                    aria-label="Clear filter"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {unrankedCollection.length > 0 ? (
              <div className="unranked-grid">
                {unrankedCollection.map((game) => (
                  <div
                    key={game.id}
                    className="unranked-card"
                    draggable
                    onDragStart={(event) => handleDragStart(event, game.id)}
                    onDragEnd={() => {
                      setDraggedGameId(null);
                      setDropTarget(null);
                    }}
                  >
                    <button
                      type="button"
                      className="unranked-cover-btn"
                      onClick={() => setQuickAssignGame(game)}
                    >
                      <GameCover
                        src={game.cover}
                        fallbackSrc={game.headerImage}
                        alt={game.title}
                        title={game.title}
                        genre={game.genre}
                      />
                    </button>
                    <div className="unranked-card-meta">
                      <strong>{game.title}</strong>
                      <div className="quick-rank-row" role="group" aria-label={`Assign tier to ${game.title}`}>
                        {TIER_RANKS.map((rank) => (
                          <button
                            key={rank}
                            type="button"
                            className={`quick-rank-btn ${TIER_META[rank].toneClass}`}
                            onClick={() => assignGameToTier(game.id, rank)}
                            title={`Move ${game.title} to Tier ${rank}`}
                          >
                            {rank}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-small">
                {unrankedQuery
                  ? "No unranked collection games match that search."
                  : "Every game in your collection is ranked! Add more titles from the 5,346-game catalog above."}
              </p>
            )}
          </section>
        </div>
      ) : (
        /* ---------------- Custom Shelves Workspace ---------------- */
        <div className="shelves-workspace">
          <div className="shelves-sidebar">
            <div className="shelves-sidebar-head">
              <h2>Your Shelves</h2>
              <button
                type="button"
                className="primary-button shelf-create-btn"
                onClick={openCreateShelfModal}
              >
                <FolderPlus size={15} className="accent-icon" /> New shelf
              </button>
            </div>

            {shelves.length > 0 ? (
              <div className="shelf-list" role="listbox" aria-label="Custom shelves">
                {shelves.map((shelf) => {
                  const isSelected = activeShelf?.id === shelf.id;
                  return (
                    <button
                      key={shelf.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`shelf-list-item ${isSelected ? "active" : ""}`}
                      onClick={() => {
                        setSelectedShelfId(shelf.id);
                        setConfirmDeleteShelfId(null);
                      }}
                    >
                      <div className="shelf-list-copy">
                        <strong>{shelf.name}</strong>
                        <span>
                          {shelf.description || "Custom curated list"}
                        </span>
                      </div>
                      <span className="shelf-list-count mono-num">{shelf.gameIds.length}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="empty-panel">
                <h3>No custom shelves yet</h3>
                <p>Group games by mood, genre, series, or weekend goals.</p>
                <button
                  type="button"
                  className="outline-button"
                  onClick={openCreateShelfModal}
                >
                  Create your first shelf
                </button>
              </div>
            )}
          </div>

          <div className="shelf-detail-panel">
            {activeShelf ? (
              <>
                <div className="shelf-detail-head">
                  <div>
                    <p className="section-kicker">
                      Custom shelf · {activeShelfGames.length}{" "}
                      {activeShelfGames.length === 1 ? "title" : "titles"}
                    </p>
                    <h2>{activeShelf.name}</h2>
                    {activeShelf.description && (
                      <p className="shelf-detail-desc">{activeShelf.description}</p>
                    )}
                  </div>

                  <div className="shelf-detail-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => {
                        setShelfAddQuery("");
                        setShelfAddModalOpen(true);
                      }}
                    >
                      <BookmarkPlus size={15} className="accent-icon" /> Add games
                    </button>
                    <button
                      type="button"
                      className="outline-button"
                      onClick={() => openEditShelfModal(activeShelf)}
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    {confirmDeleteShelfId === activeShelf.id ? (
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => {
                          deleteShelf(activeShelf.id);
                          setConfirmDeleteShelfId(null);
                        }}
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="outline-button"
                        onClick={() => setConfirmDeleteShelfId(activeShelf.id)}
                        aria-label={`Delete shelf ${activeShelf.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {activeShelfGames.length > 0 ? (
                  <div className="shelf-games-grid">
                    {activeShelfGames.map((game) => (
                      <article key={game.id} className="shelf-game-card">
                        <div
                          className="shelf-game-cover"
                          role="button"
                          tabIndex={0}
                          onClick={() => openGameDetails(game.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openGameDetails(game.id);
                            }
                          }}
                        >
                          <GameCover
                            src={game.cover}
                            fallbackSrc={game.headerImage}
                            alt={game.title}
                            title={game.title}
                            genre={game.genre}
                          />
                          <button
                            type="button"
                            className="shelf-remove-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleGameInShelf(activeShelf.id, game.id);
                            }}
                            aria-label={`Remove ${game.title} from ${activeShelf.name}`}
                            title="Remove from shelf"
                          >
                            <X size={13} />
                          </button>
                        </div>
                        <div className="shelf-game-info">
                          <h3 onClick={() => openGameDetails(game.id)}>{game.title}</h3>
                          <div className="game-meta">
                            <span>{game.releaseYear}</span>
                            <span aria-hidden="true">·</span>
                            <span>{game.genre}</span>
                            <strong>
                              <span className="star">★</span> {game.rating.toFixed(1)}
                            </strong>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-panel">
                    <h3>This shelf is empty</h3>
                    <p>Add games from your personal collection or the full 5,346-game catalog.</p>
                    <button
                      type="button"
                      className="outline-button"
                      onClick={() => {
                        setShelfAddQuery("");
                        setShelfAddModalOpen(true);
                      }}
                    >
                      Add games to shelf <ArrowRight size={15} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-panel">
                <h3>Select or create a shelf</h3>
                <p>Organize custom playlists like &ldquo;Cozy Rainy Day&rdquo; or &ldquo;Best Boss Fights&rdquo;.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="page-footer">
        <span>GameVault · Tier Lists &amp; Custom Shelves</span>
        <span>Saved locally &amp; included in JSON backups</span>
      </footer>

      {/* Quick Assign Modal (accessible click/tap alternative to drag-and-drop) */}
      <ModalShell
        open={Boolean(quickAssignGame)}
        onClose={() => setQuickAssignGame(null)}
        labelledBy="quickAssignTitle"
      >
        {quickAssignGame && (
          <>
            <div className="modal-heading">
              <div>
                <p className="section-kicker">Assign tier</p>
                <h2 id="quickAssignTitle">{quickAssignGame.title}</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setQuickAssignGame(null)}
                aria-label="Close tier assignment"
              >
                <X size={18} />
              </button>
            </div>

            <div className="quick-assign-grid">
              {TIER_RANKS.map((rank) => {
                const current = getRankForGame(quickAssignGame.id) === rank;
                return (
                  <button
                    key={rank}
                    type="button"
                    className={`quick-assign-option ${TIER_META[rank].toneClass} ${current ? "is-current" : ""}`}
                    onClick={() => {
                      assignGameToTier(quickAssignGame.id, rank);
                      setQuickAssignGame(null);
                    }}
                  >
                    <strong>Tier {rank}</strong>
                    <span>{TIER_META[rank].subtitle}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="quick-assign-option quick-assign-unrank"
                onClick={() => {
                  assignGameToTier(quickAssignGame.id, "unranked");
                  setQuickAssignGame(null);
                }}
              >
                <strong>Unranked</strong>
                <span>Remove from board</span>
              </button>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  const id = quickAssignGame.id;
                  setQuickAssignGame(null);
                  openGameDetails(id);
                }}
              >
                Open game details <ArrowRight size={14} />
              </button>
            </div>
          </>
        )}
      </ModalShell>

      {/* Add from 5,346 Catalog into Tier List Modal */}
      <ModalShell
        open={catalogModalOpen}
        onClose={() => setCatalogModalOpen(false)}
        labelledBy="tierCatalogTitle"
        cardClassName="modal-card modal-card-wide"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker">Full catalog search</p>
            <h2 id="tierCatalogTitle">Add any game to Tier {catalogTargetRank}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setCatalogModalOpen(false)}
            aria-label="Close catalog picker"
          >
            <X size={18} />
          </button>
        </div>

        <div className="tier-picker-controls">
          <div className="tier-picker-search">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={catalogQuery}
              onChange={(event) => setCatalogQuery(event.target.value)}
              placeholder={`Search ${allGames.length.toLocaleString("en-US")} games...`}
            />
          </div>

          <div className="tier-target-pills" role="group" aria-label="Target tier">
            {TIER_RANKS.map((rank) => (
              <button
                key={rank}
                type="button"
                className={`quick-rank-btn ${TIER_META[rank].toneClass} ${catalogTargetRank === rank ? "is-selected" : ""}`}
                onClick={() => setCatalogTargetRank(rank)}
              >
                {rank}
              </button>
            ))}
          </div>
        </div>

        <div className="picker-results-list">
          {catalogMatches.map((game) => {
            const currentRank = getRankForGame(game.id);
            const isInTarget = currentRank === catalogTargetRank;
            return (
              <button
                key={game.id}
                type="button"
                className="picker-result-row"
                onClick={() => {
                  assignGameToTier(game.id, isInTarget ? "unranked" : catalogTargetRank);
                }}
              >
                <span className="picker-result-thumb">
                  <GameCover
                    src={game.cover}
                    fallbackSrc={game.headerImage}
                    alt={game.title}
                    title={game.title}
                    genre={game.genre}
                  />
                </span>
                <span className="picker-result-copy">
                  <strong>{game.title}</strong>
                  <span>
                    {game.genre} · {game.releaseYear} · ★ {game.rating.toFixed(1)}
                  </span>
                </span>
                <span className={`picker-result-badge ${currentRank !== "unranked" ? "is-assigned" : ""}`}>
                  {currentRank === "unranked" ? `Add to ${catalogTargetRank}` : `Tier ${currentRank}`}
                </span>
              </button>
            );
          })}
        </div>
      </ModalShell>

      {/* Create / Edit Shelf Modal */}
      <ModalShell
        open={shelfModalOpen}
        onClose={() => setShelfModalOpen(false)}
        labelledBy="shelfModalTitle"
      >
        <div className="modal-heading">
          <div>
            <p className="section-kicker">Custom shelf</p>
            <h2 id="shelfModalTitle">{editingShelf ? "Edit shelf" : "Create a new shelf"}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setShelfModalOpen(false)}
            aria-label="Close shelf form"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveShelf}>
          <label className="form-field">
            Shelf name
            <input
              type="text"
              required
              autoFocus
              value={shelfName}
              onChange={(event) => setShelfName(event.target.value)}
              placeholder="e.g., Cozy Rainy Day, Best Boss Fights"
            />
          </label>

          <label className="form-field">
            Description (optional)
            <textarea
              rows={3}
              value={shelfDesc}
              onChange={(event) => setShelfDesc(event.target.value)}
              placeholder="What ties these games together?"
            />
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="text-button"
              onClick={() => setShelfModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="primary-button">
              {editingShelf ? "Save shelf" : "Create shelf"}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Add Games to Active Shelf Modal */}
      <ModalShell
        open={shelfAddModalOpen && Boolean(activeShelf)}
        onClose={() => setShelfAddModalOpen(false)}
        labelledBy="shelfAddTitle"
        cardClassName="modal-card modal-card-wide"
      >
        {activeShelf && (
          <>
            <div className="modal-heading">
              <div>
                <p className="section-kicker">Curate shelf</p>
                <h2 id="shelfAddTitle">Add games to &ldquo;{activeShelf.name}&rdquo;</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShelfAddModalOpen(false)}
                aria-label="Close shelf picker"
              >
                <X size={18} />
              </button>
            </div>

            <div className="tier-picker-controls">
              <div className="tier-picker-search">
                <Search size={15} className="search-icon" aria-hidden="true" />
                <input
                  type="search"
                  autoFocus
                  value={shelfAddQuery}
                  onChange={(event) => setShelfAddQuery(event.target.value)}
                  placeholder="Search games to toggle..."
                />
              </div>

              <div className="segmented-control" role="group" aria-label="Search scope">
                <button
                  type="button"
                  className={`segmented-btn ${shelfAddSource === "collection" ? "active" : ""}`}
                  onClick={() => setShelfAddSource("collection")}
                >
                  Collection
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${shelfAddSource === "catalog" ? "active" : ""}`}
                  onClick={() => setShelfAddSource("catalog")}
                >
                  All 5,346
                </button>
              </div>
            </div>

            <div className="picker-results-list">
              {shelfPickerMatches.map((game) => {
                const isAdded = activeShelf.gameIds.includes(game.id);
                return (
                  <button
                    key={game.id}
                    type="button"
                    className="picker-result-row"
                    onClick={() => toggleGameInShelf(activeShelf.id, game.id)}
                  >
                    <span className="picker-result-thumb">
                      <GameCover
                        src={game.cover}
                        fallbackSrc={game.headerImage}
                        alt={game.title}
                        title={game.title}
                        genre={game.genre}
                      />
                    </span>
                    <span className="picker-result-copy">
                      <strong>{game.title}</strong>
                      <span>
                        {game.genre} · {game.releaseYear} · ★ {game.rating.toFixed(1)}
                      </span>
                    </span>
                    <span className={`picker-result-badge ${isAdded ? "is-assigned" : ""}`}>
                      {isAdded ? (
                        <>
                          <Check size={12} /> In shelf
                        </>
                      ) : (
                        "Add"
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </ModalShell>
    </section>
  );
}
