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
import { useEffect, useRef, useState } from "react";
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
    sidebarCollapsed,
    setWrappedOpen,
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

  const playingCount = collectionGames.filter(
    (game) => game.status === "playing"
  ).length;
  const completedCount = collectionGames.filter(
    (game) => game.status === "completed"
  ).length;

  // A translated-off-canvas sidebar must not stay keyboard/screen-reader
  // reachable: inert + aria-hidden whenever it is visually hidden
  // (mobile drawer closed, or desktop rail collapsed).
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 760px)").matches
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  const sidebarHidden = isMobile ? !sidebarOpen : sidebarCollapsed;
  const sidebarRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = sidebarRef.current as
      | (HTMLElement & { inert: boolean })
      | null;
    if (el) el.inert = sidebarHidden;
  }, [sidebarHidden]);

  return (
    <>
      <aside
        ref={sidebarRef}
        className={`sidebar ${sidebarOpen ? "open" : ""}`}
        aria-label="Primary sidebar"
        aria-hidden={sidebarHidden || undefined}
      >
        <div className="brand-header">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => navigate("overview")}
          >
            <svg
              className="brand-mark"
              viewBox="0 0 470 120"
              role="img"
              aria-label="GameVault"
              focusable="false"
            >
              <rect width="120" height="120" rx="26" fill="#151614" />
              <text
                x="60"
                y="94"
                textAnchor="middle"
                fontFamily="'Arial Black', Arial, Helvetica, sans-serif"
                fontSize="98"
                fontWeight="900"
                fill="#b7d44b"
              >
                G
              </text>
              <text
                x="90"
                y="77"
                fontFamily="'Arial Black', Arial, Helvetica, sans-serif"
                fontSize="54"
                fontWeight="900"
                letterSpacing="0.5"
                fill="currentColor"
                strokeWidth="7"
                paintOrder="stroke"
                className="brand-word"
              >
                amevault
              </text>
            </svg>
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
                aria-current={isActive ? "page" : undefined}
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
            aria-current={activeNavId === "data" ? "page" : undefined}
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
            <span>Your library</span>
            <strong>
              {collectionGames.length}{" "}
              {collectionGames.length === 1 ? "game" : "games"}
            </strong>
          </div>
          <p className="sidebar-library-summary">
            {collectionGames.length === 0
              ? "Explore the catalog to add your first game."
              : `${playingCount} playing · ${completedCount} completed`}
          </p>
          <PWAInstallButton variant="sidebar" />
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
