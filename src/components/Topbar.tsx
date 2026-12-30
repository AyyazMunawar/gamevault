import {
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Gamepad2,
  LoaderCircle,
  LogIn,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useVault } from "../context/VaultContext";
import type { ActivePage, ThemeMode } from "../types/gamevault";

const PAGE_LABELS: Record<ActivePage, string> = {
  overview: "Overview",
  explore: "Explore Games",
  collection: "My Collection",
  tierlist: "Tier List & Shelves",
  discover: "Play Next & Compare",
  details: "Game Details",
  journal: "Gaming Journal",
  statistics: "Statistics",
  data: "Data & Settings",
  profile: "Public Profile",
};

const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  shortLabel: string;
  subtitle: string;
  swatchClass: string;
}[] = [
  {
    id: "playstation",
    label: "PlayStation OLED",
    shortLabel: "PlayStation OLED",
    subtitle: "Midnight obsidian, cobalt glow & adaptive art",
    swatchClass: "swatch-playstation",
  },
  {
    id: "dark",
    label: "Charcoal Studio",
    shortLabel: "Charcoal Studio",
    subtitle: "Quiet dark matte with editorial lime",
    swatchClass: "swatch-dark",
  },
  {
    id: "light",
    label: "Warm Paper",
    shortLabel: "Warm Paper",
    subtitle: "Daylight archival canvas",
    swatchClass: "swatch-light",
  },
];

export function Topbar() {
  const {
    page,
    previousPage,
    selectedGameId,
    gamesById,
    navigate,
    sidebarOpen,
    sidebarCollapsed,
    toggleSidebar,
    setCommandOpen,
    theme,
    setTheme,
    overviewSearch,
    setOverviewSearch,
    cloudUser,
    cloudStatus,
    signInWithGoogle,
  } = useVault();

  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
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
  const sidebarVisible = isMobile ? sidebarOpen : !sidebarCollapsed;
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setThemeMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [themeMenuOpen]);

  const currentGame =
    page === "details" && selectedGameId ? gamesById.get(selectedGameId) || null : null;

  const activeThemeMeta =
    THEME_OPTIONS.find((item) => item.id === theme) || THEME_OPTIONS[0];

  const renderThemeIcon = (mode: ThemeMode) => {
    if (mode === "playstation") return <Gamepad2 size={16} />;
    if (mode === "dark") return <Moon size={16} />;
    return <Sun size={16} />;
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="menu-toggle icon-button"
          onClick={toggleSidebar}
          aria-label="Toggle navigation sidebar"
          aria-expanded={sidebarVisible}
          title={sidebarVisible ? "Hide sidebar" : "Show sidebar"}
        >
          <Menu size={18} />
        </button>

        {page === "overview" ? (
          <div className="search-wrap">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              value={overviewSearch}
              onChange={(event) => setOverviewSearch(event.target.value)}
              placeholder="Search games..."
              aria-label="Filter your game library"
            />
            {overviewSearch ? (
              <button
                type="button"
                className="clear-input-btn"
                onClick={() => setOverviewSearch("")}
                aria-label="Clear library filter"
              >
                <X size={15} />
              </button>
            ) : (
              <button
                type="button"
                className="search-kbd-trigger"
                onClick={() => setCommandOpen(true)}
                aria-label="Open global quick search"
              >
                <kbd>⌘K</kbd>
              </button>
            )}
          </div>
        ) : (
          <div className="breadcrumb" aria-label="Breadcrumb">
            <button
              type="button"
              className="breadcrumb-root"
              onClick={() => navigate("overview")}
            >
              Overview
            </button>
            <span className="breadcrumb-sep" aria-hidden="true">/</span>
            {page === "details" && previousPage !== "overview" && (
              <>
                <button
                  type="button"
                  className="breadcrumb-middle"
                  onClick={() => navigate(previousPage)}
                >
                  {PAGE_LABELS[previousPage]}
                </button>
                <span className="breadcrumb-middle-sep" aria-hidden="true">/</span>
              </>
            )}
            <strong aria-current="page">
              {currentGame ? currentGame.title : PAGE_LABELS[page]}
            </strong>
          </div>
        )}
      </div>

      <div className="top-actions">
        <button
          type="button"
          className={`command-trigger ${page === "overview" ? "command-trigger-mobile-only" : ""}`}
          onClick={() => setCommandOpen(true)}
          aria-label="Quick search across all games"
        >
          <Search size={14} />
          <span>Quick search</span>
          <kbd>⌘K</kbd>
        </button>

        <div className="theme-menu-wrap" ref={themeMenuRef}>
          <button
            type="button"
            className="icon-button theme-trigger-btn"
            onClick={() => setThemeMenuOpen((prev) => !prev)}
            aria-label="Switch color theme"
            aria-expanded={themeMenuOpen}
            aria-haspopup="menu"
            title={`Theme: ${activeThemeMeta.label}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                className="theme-icon-swap"
                initial={{ opacity: 0, rotate: -30, scale: 0.75 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 30, scale: 0.75 }}
                transition={{ duration: 0.16 }}
              >
                {renderThemeIcon(theme)}
              </motion.span>
            </AnimatePresence>
            <span className="theme-trigger-label">{activeThemeMeta.shortLabel}</span>
            <ChevronDown size={13} className="theme-trigger-chevron" aria-hidden="true" />
          </button>

          <AnimatePresence>
            {themeMenuOpen && (
              <motion.div
                className="theme-popover"
                role="menu"
                aria-label="Theme selection"
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="theme-popover-title">Appearance theme</p>
                {THEME_OPTIONS.map((option) => {
                  const isActive = theme === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      className={`theme-option-row ${isActive ? "is-active" : ""}`}
                      onClick={(event) => {
                        setTheme(option.id, { x: event.clientX, y: event.clientY });
                        setThemeMenuOpen(false);
                      }}
                    >
                      <span
                        className={`theme-swatch-mini ${option.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="theme-option-copy">
                        <strong>{option.label}</strong>
                        <span>{option.subtitle}</span>
                      </span>
                      {isActive && <Check size={15} className="theme-option-check" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {cloudUser ? (
          <button
            type="button"
            className="profile"
            onClick={() => navigate("data")}
            title="Account & cloud sync"
            aria-label="Open account and cloud sync settings"
          >
            {cloudUser.photoURL ? (
              <img
                className="avatar avatar-photo"
                src={cloudUser.photoURL}
                alt=""
                width={34}
                height={34}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="avatar" aria-hidden="true">
                {(cloudUser.displayName || cloudUser.email || "G")
                  .charAt(0)
                  .toUpperCase()}
              </div>
            )}
            <div className="profile-copy">
              <strong>{cloudUser.displayName || "Google user"}</strong>
              <span className="profile-sync-status">
                {cloudStatus === "syncing" || cloudStatus === "loading" ? (
                  <>
                    <LoaderCircle size={11} className="account-spinner" aria-hidden="true" />
                    Syncing…
                  </>
                ) : cloudStatus === "offline" ? (
                  <>
                    <CloudOff size={11} aria-hidden="true" /> Offline
                  </>
                ) : cloudStatus === "error" ? (
                  <>
                    <CloudOff size={11} aria-hidden="true" /> Sync problem
                  </>
                ) : (
                  <>
                    <Cloud size={11} aria-hidden="true" /> Synced
                  </>
                )}
              </span>
            </div>
          </button>
        ) : (
          <button
            type="button"
            className={`outline-button topbar-signin ${cloudStatus === "error" ? "is-shaking" : ""}`}
            onClick={() => void signInWithGoogle()}
            disabled={cloudStatus === "loading"}
            title="Sign in with Google to sync your library"
          >
            {cloudStatus === "loading" ? (
              <LoaderCircle size={15} className="account-spinner" aria-hidden="true" />
            ) : (
              <LogIn size={15} aria-hidden="true" />
            )}
            <span className="topbar-signin-label">Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}
