import { Download, Layers, Plus, RotateCcw } from "lucide-react";
import { SegmentedPill } from "../components/MotionPrimitives";
import React, { useDeferredValue, useMemo, useState } from "react";
import { useVault } from "../context/VaultContext";
import type { CustomShelf, Game, TierRank } from "../types/gamevault";
import { exportTierListPng } from "../utils/canvasExport";
import { TIER_RANKS } from "../utils/storage";
import { CatalogTierModal } from "./tierlist/CatalogTierModal";
import { QuickAssignModal } from "./tierlist/QuickAssignModal";
import { ShelfAddModal } from "./tierlist/ShelfAddModal";
import { ShelvesWorkspace } from "./tierlist/ShelvesWorkspace";
import { ShelfFormModal } from "./tierlist/ShelfFormModal";
import { TierRow, type TierDensity } from "./tierlist/TierRow";
import { UnrankedPool } from "./tierlist/UnrankedPool";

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
  // Density: remembered per device; big boards start compact so rows
  // stay balanced instead of growing into walls of covers.
  const [density, setDensity] = useState<TierDensity>(() => {
    try {
      const stored = window.localStorage.getItem("gamevault-tier-density");
      if (stored === "compact" || stored === "comfortable") return stored;
    } catch {
      /* storage unavailable */
    }
    const ranked = TIER_RANKS.reduce((sum, rank) => sum + tierList[rank].length, 0);
    return ranked > 60 ? "compact" : "comfortable";
  });
  const changeDensity = (next: TierDensity) => {
    setDensity(next);
    try {
      window.localStorage.setItem("gamevault-tier-density", next);
    } catch {
      /* storage unavailable */
    }
  };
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
    // Lifted drag ghost: slightly larger, tilted, deep shadow.
    const source = event.currentTarget as HTMLElement;
    if (source && event.dataTransfer.setDragImage) {
      const ghost = source.cloneNode(true) as HTMLElement;
      const rect = source.getBoundingClientRect();
      ghost.style.cssText = `position:fixed;top:-1000px;left:-1000px;width:${rect.width}px;height:${rect.height}px;transform:scale(1.06) rotate(-2deg);box-shadow:0 24px 48px rgba(0,0,0,.45);border-radius:12px;overflow:hidden;pointer-events:none;`;
      document.body.appendChild(ghost);
      event.dataTransfer.setDragImage(ghost, rect.width / 2, rect.height / 2);
      window.setTimeout(() => ghost.remove(), 0);
    }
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
            <span>{totalRankedCount} ranked · {shelves.length} {shelves.length === 1 ? "shelf" : "shelves"}</span>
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
            {activeTab === "tierlist" && <SegmentedPill layoutId="curatorTabPill" />}
            <span>Tier List</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shelves"}
            className={`segmented-btn ${activeTab === "shelves" ? "active" : ""}`}
            onClick={() => setActiveTab("shelves")}
          >
            {activeTab === "shelves" && <SegmentedPill layoutId="curatorTabPill" />}
            <span>Custom Shelves ({shelves.length})</span>
          </button>
        </div>
      </div>

      {activeTab === "tierlist" ? (
        <div className="tier-workspace">
          {/* Action Toolbar */}
          <div className="tier-toolbar">
            <div className="tier-toolbar-copy">
              <Layers size={16} aria-hidden="true" />
              <span className="tier-copy-pointer">Drag covers between tiers or click any cover to assign a rank.</span>
              <span className="tier-copy-touch">Tap a cover to assign its rank, or use the S–D buttons below.</span>
            </div>

            <div className="tier-toolbar-actions">
              <div className="segmented-control tier-density-toggle" role="group" aria-label="Tier tile size">
                <button
                  type="button"
                  className={`segmented-btn ${density === "comfortable" ? "active" : ""}`}
                  aria-pressed={density === "comfortable"}
                  onClick={() => changeDensity("comfortable")}
                >
                  {density === "comfortable" && <SegmentedPill layoutId="tierDensityPill" />}
                  <span>Comfortable</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${density === "compact" ? "active" : ""}`}
                  aria-pressed={density === "compact"}
                  onClick={() => changeDensity("compact")}
                >
                  {density === "compact" && <SegmentedPill layoutId="tierDensityPill" />}
                  <span>Compact</span>
                </button>
              </div>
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
                disabled={exportingPng || totalRankedCount === 0}
                title={totalRankedCount === 0 ? "Rank at least one game before exporting" : undefined}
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
          <div className={`tier-board density-${density}`} aria-label="Tier list ranking board">
            {TIER_RANKS.map((rank) => (
              <TierRow
                key={rank}
                rank={rank}
                density={density}
                games={tierList[rank]
                  .map((id) => gamesById.get(id))
                  .filter((g): g is Game => Boolean(g))}
                isDropActive={dropTarget === rank}
                draggedGameId={draggedGameId}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (dropTarget !== rank) setDropTarget(rank);
                }}
                onDragLeave={() => {
                  if (dropTarget === rank) setDropTarget(null);
                }}
                onDrop={(event) => handleDropOnZone(event, rank)}
                onTileDragStart={handleDragStart}
                onTileDragEnd={() => {
                  setDraggedGameId(null);
                  setDropTarget(null);
                }}
                onTileClick={setQuickAssignGame}
              />
            ))}
          </div>

          {/* Unranked Collection Pool */}
          <UnrankedPool
            draggedGameId={draggedGameId}
            games={unrankedCollection}
            collectionCount={collectionGames.length}
            query={unrankedQuery}
            onQueryChange={setUnrankedQuery}
            isDropActive={dropTarget === "unranked"}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (dropTarget !== "unranked") setDropTarget("unranked");
            }}
            onDragLeave={() => {
              if (dropTarget === "unranked") setDropTarget(null);
            }}
            onDrop={(event) => handleDropOnZone(event, "unranked")}
            onCardDragStart={handleDragStart}
            onCardDragEnd={() => {
              setDraggedGameId(null);
              setDropTarget(null);
            }}
            onCardClick={setQuickAssignGame}
            onAssignRank={assignGameToTier}
          />
        </div>
      ) : (
        /* ---------------- Custom Shelves Workspace ---------------- */
        <ShelvesWorkspace
          shelves={shelves}
          activeShelf={activeShelf}
          activeShelfGames={activeShelfGames}
          confirmDeleteShelfId={confirmDeleteShelfId}
          onCreateShelf={openCreateShelfModal}
          onSelectShelf={(shelfId) => {
            setSelectedShelfId(shelfId);
            setConfirmDeleteShelfId(null);
          }}
          onAddGames={() => {
            setShelfAddQuery("");
            setShelfAddModalOpen(true);
          }}
          onEditShelf={openEditShelfModal}
          onRequestDeleteShelf={setConfirmDeleteShelfId}
          onConfirmDeleteShelf={(shelfId) => {
            deleteShelf(shelfId);
            setConfirmDeleteShelfId(null);
          }}
          onOpenGame={openGameDetails}
          onRemoveFromShelf={toggleGameInShelf}
        />
      )}

      <footer className="page-footer">
        <span>GameVault · Tier List &amp; Shelves</span>
        <span>Saved locally &amp; included in JSON backups</span>
      </footer>

      {/* Quick Assign Modal (accessible click/tap alternative to drag-and-drop) */}
      <QuickAssignModal
        game={quickAssignGame}
        getRankForGame={getRankForGame}
        onClose={() => setQuickAssignGame(null)}
        onAssign={(gameId, rank) => {
          assignGameToTier(gameId, rank);
          setQuickAssignGame(null);
        }}
        onOpenDetails={(gameId) => {
          setQuickAssignGame(null);
          openGameDetails(gameId);
        }}
      />

      {/* Add from catalog into Tier List Modal */}
      <CatalogTierModal
        open={catalogModalOpen}
        query={catalogQuery}
        onQueryChange={setCatalogQuery}
        targetRank={catalogTargetRank}
        onTargetRankChange={setCatalogTargetRank}
        matches={catalogMatches}
        getRankForGame={getRankForGame}
        onToggleGame={(gameId, isInTarget) =>
          assignGameToTier(gameId, isInTarget ? "unranked" : catalogTargetRank)
        }
        onClose={() => setCatalogModalOpen(false)}
      />

      {/* Create / Edit Shelf Modal */}
      <ShelfFormModal
        open={shelfModalOpen}
        editingShelf={editingShelf}
        name={shelfName}
        description={shelfDesc}
        onNameChange={setShelfName}
        onDescriptionChange={setShelfDesc}
        onClose={() => setShelfModalOpen(false)}
        onSubmit={handleSaveShelf}
      />

      {/* Add Games to Active Shelf Modal */}
      <ShelfAddModal
        open={shelfAddModalOpen && Boolean(activeShelf)}
        activeShelf={activeShelf}
        query={shelfAddQuery}
        onQueryChange={setShelfAddQuery}
        source={shelfAddSource}
        onSourceChange={setShelfAddSource}
        matches={shelfPickerMatches}
        onToggleGame={toggleGameInShelf}
        onClose={() => setShelfAddModalOpen(false)}
      />
    </section>
  );
}
