import { Compass, LayoutGrid, Library, Menu, Trophy } from "lucide-react";
import { useVault } from "../context/VaultContext";
import type { ActivePage } from "../types/gamevault";

interface MobileTabItem {
  id: ActivePage;
  label: string;
  icon: typeof LayoutGrid;
}

const MOBILE_TABS: MobileTabItem[] = [
  { id: "overview", label: "Home", icon: LayoutGrid },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "collection", label: "Library", icon: Library },
  { id: "tierlist", label: "Ranks", icon: Trophy },
];

export function MobileNavBar() {
  const { page, navigate, sidebarOpen, setSidebarOpen } = useVault();

  const isMoreActive =
    sidebarOpen ||
    page === "discover" ||
    page === "journal" ||
    page === "statistics" ||
    page === "data";

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {MOBILE_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = page === tab.id && !sidebarOpen;
        return (
          <button
            key={tab.id}
            type="button"
            className={`mobile-nav-tab ${isActive ? "is-active" : ""}`}
            aria-current={isActive ? "page" : undefined}
            onClick={() => navigate(tab.id)}
          >
            <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}

      <button
        type="button"
        className={`mobile-nav-tab ${isMoreActive ? "is-active" : ""}`}
        aria-expanded={sidebarOpen}
        aria-label="Open full navigation menu"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        <Menu size={20} strokeWidth={isMoreActive ? 2.2 : 1.8} aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  );
}
