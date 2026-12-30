import {
  BarChart3,
  BookOpen,
  Compass,
  Database,
  Layers,
  LayoutGrid,
  Library,
  Shuffle,
  Trophy,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useVault } from "../context/VaultContext";
import type { ActivePage } from "../types/gamevault";
import { PWAInstallButton } from "./PWAInstallButton";

interface NavItemConfig {
  id: ActivePage;
  label: string;
  icon: typeof LayoutGrid;
  count?: string;
}

export function Sidebar() {
  const {
    page,
    previousPage,
    navigate,
    sidebarOpen,
    setSidebarOpen,
    setWrappedOpen,
    allGames,
    collectionGames,
    journalEntries,
    shelves,
  } = useVault();

  const activeNavId = page === "details" ? previousPage : page;

  const workspaceItems: NavItemConfig[] = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    {
      id: "explore",
      label: "Explore Games",
      icon: Compass,
      count: allGames.length.toLocaleString("en-US"),
    },
    {
      id: "collection",
      label: "My Collection",
      icon: Library,
      count: String(collectionGames.length),
    },
    {
      id: "tierlist",
      label: "Tier List & Shelves",
      icon: Layers,
      count: String(shelves.length),
    },
    {
      id: "discover",
      label: "Play Next & Compare",
      icon: Shuffle,
    },
    {
      id: "journal",
      label: "Gaming Journal",
      icon: BookOpen,
      count: String(journalEntries.length),
    },
    { id: "statistics", label: "Statistics", icon: BarChart3 },
  ];

  const storagePercent = Math.min(100, Math.round((collectionGames.length / 50) * 100));

  return (
    <>
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Primary sidebar">
        <div className="brand-header">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => navigate("overview")}
          >
            <div className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <span className="brand-name">
              GAME<span>VAULT</span>
            </span>
          </button>

          <button
            type="button"
            className="sidebar-close icon-button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="primary-nav" aria-label="Primary navigation">
          <p className="nav-label">Workspace</p>
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => navigate(item.id)}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    className="nav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={17} />
                <span>{item.label}</span>
                {item.count !== undefined && <span className="nav-count">{item.count}</span>}
              </button>
            );
          })}

          <p className="nav-label nav-label-spaced">Personalize</p>
          <button
            type="button"
            className="nav-item"
            onClick={() => {
              setSidebarOpen(false);
              setWrappedOpen(true);
            }}
          >
            <Trophy size={17} />
            <span>Vault Wrapped</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeNavId === "data" ? "active" : ""}`}
            onClick={() => navigate("data")}
          >
            {activeNavId === "data" && (
              <motion.span
                layoutId="sidebarActivePill"
                className="nav-active-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <Database size={17} />
            <span>Data &amp; Settings</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="storage-head">
            <span>Library capacity</span>
            <strong>{storagePercent}%</strong>
          </div>
          <div
            className="storage-bar"
            role="progressbar"
            aria-valuenow={storagePercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <motion.span
              initial={false}
              animate={{ width: `${storagePercent}%` }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <p>
            {collectionGames.length} {collectionGames.length === 1 ? "game" : "games"} in your
            collection
          </p>
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            className="sidebar-footer-link"
            onClick={() => navigate("data")}
          >
            Manage backups ↗
          </button>
        </div>
      </aside>

      <div
        className={`sidebar-scrim ${sidebarOpen ? "show" : ""}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />
    </>
  );
}
