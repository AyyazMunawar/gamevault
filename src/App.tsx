import { Suspense, lazy, useEffect } from "react";
import { MotionConfig } from "motion/react";
import { AccountSwitchModal } from "./components/AccountSwitchModal";
import { AddGameModal } from "./components/AddGameModal";
import { CommandPalette } from "./components/CommandPalette";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { MobileNavBar } from "./components/MobileNavBar";
import { PageTransition } from "./components/MotionPrimitives";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { Sidebar } from "./components/Sidebar";
import { Toast } from "./components/Toast";
import { Topbar } from "./components/Topbar";
import { VaultProvider, useVault } from "./context/VaultContext";
import { titleForPage } from "./context/vault/routes";
import { OverviewPage } from "./pages/OverviewPage";

// Non-landing pages load on demand so first paint ships less JavaScript.
const CollectionPage = lazy(() =>
  import("./pages/CollectionPage").then((m) => ({ default: m.CollectionPage }))
);
const DataPage = lazy(() =>
  import("./pages/DataPage").then((m) => ({ default: m.DataPage }))
);
const DetailsPage = lazy(() =>
  import("./pages/DetailsPage").then((m) => ({ default: m.DetailsPage }))
);
const DiscoverToolsPage = lazy(() =>
  import("./pages/DiscoverToolsPage").then((m) => ({ default: m.DiscoverToolsPage }))
);
const ExplorePage = lazy(() =>
  import("./pages/ExplorePage").then((m) => ({ default: m.ExplorePage }))
);
const JournalPage = lazy(() =>
  import("./pages/JournalPage").then((m) => ({ default: m.JournalPage }))
);
const StatisticsPage = lazy(() =>
  import("./pages/StatisticsPage").then((m) => ({ default: m.StatisticsPage }))
);
const PublicProfilePage = lazy(() =>
  import("./pages/PublicProfilePage").then((m) => ({ default: m.PublicProfilePage }))
);
const TierListPage = lazy(() =>
  import("./pages/TierListPage").then((m) => ({ default: m.TierListPage }))
);
const VaultWrappedModal = lazy(() =>
  import("./components/VaultWrappedModal").then((m) => ({ default: m.VaultWrappedModal }))
);

function GameVaultShell() {
  const { page, selectedGameId, sidebarCollapsed, gamesById } = useVault();

  useEffect(() => {
    const gameTitle =
      page === "details" && selectedGameId
        ? gamesById.get(selectedGameId)?.title
        : null;
    document.title = titleForPage(page, gameTitle);
  }, [page, selectedGameId, gamesById]);
  const pageKey = page === "details" ? `details-${selectedGameId || "none"}` : page;

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar />
      <main className="main-content">
        <Topbar />
        <PageTransition pageKey={pageKey}>
          <ErrorBoundary resetKey={pageKey}>
          <Suspense fallback={null}>
            {page === "overview" && <OverviewPage />}
            {page === "explore" && <ExplorePage />}
            {page === "collection" && <CollectionPage />}
            {page === "tierlist" && <TierListPage />}
            {page === "discover" && <DiscoverToolsPage />}
            {page === "details" && <DetailsPage />}
            {page === "journal" && <JournalPage />}
            {page === "statistics" && <StatisticsPage />}
            {page === "data" && <DataPage />}
            {page === "profile" && <PublicProfilePage />}
          </Suspense>
          </ErrorBoundary>
        </PageTransition>
      </main>
      <MobileNavBar />
      <CommandPalette />
      <AddGameModal />
      <Suspense fallback={null}>
        <VaultWrappedModal />
      </Suspense>
      <OfflineIndicator />
      <AccountSwitchModal />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <VaultProvider>
        <GameVaultShell />
      </VaultProvider>
    </MotionConfig>
  );
}
