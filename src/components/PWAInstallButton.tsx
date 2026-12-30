import { Download, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { ModalShell } from "./MotionPrimitives";

interface PWAInstallButtonProps {
  variant?: "sidebar" | "settings";
}

export function PWAInstallButton({ variant = "sidebar" }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Auto-suppress when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Native Chromium / Android / Desktop install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        className={variant === "sidebar" ? "pwa-install-sidebar-btn" : "primary-button"}
        onClick={() => {
          void install();
        }}
      >
        <Download size={14} className={variant === "settings" ? "accent-icon" : undefined} />
        <span>Install GameVault</span>
      </button>
    );
  }

  // iOS Safari guided install (WebKit does not emit beforeinstallprompt)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          className={variant === "sidebar" ? "pwa-install-sidebar-btn" : "outline-button"}
          onClick={() => setShowGuide(true)}
        >
          <Smartphone size={14} />
          <span>Install on iOS</span>
        </button>

        <ModalShell
          open={showGuide}
          onClose={() => setShowGuide(false)}
          labelledBy="pwa-ios-guide-title"
        >
          <div className="modal-heading">
            <div>
              <p className="section-kicker">Install app</p>
              <h2 id="pwa-ios-guide-title">Install on iPhone &amp; iPad</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => setShowGuide(false)}
              aria-label="Close install instructions"
            >
              <X size={18} />
            </button>
          </div>
          <ol className="pwa-guide-steps">
            <li>
              Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
            </li>
            <li>
              Scroll down and select <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong> to launch GameVault full-screen with offline support.
            </li>
          </ol>
          <div className="modal-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowGuide(false)}
            >
              Got it
            </button>
          </div>
        </ModalShell>
      </>
    );
  }

  // In Settings only, offer a manual browser install guide when beforeinstallprompt hasn't fired (e.g. iframe preview)
  if (variant === "settings") {
    return (
      <>
        <button
          type="button"
          className="outline-button"
          onClick={() => setShowGuide(true)}
        >
          <Download size={15} /> Install guide
        </button>

        <ModalShell
          open={showGuide}
          onClose={() => setShowGuide(false)}
          labelledBy="pwa-desktop-guide-title"
        >
          <div className="modal-heading">
            <div>
              <p className="section-kicker">Progressive Web App</p>
              <h2 id="pwa-desktop-guide-title">Install GameVault</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => setShowGuide(false)}
              aria-label="Close install guide"
            >
              <X size={18} />
            </button>
          </div>
          <ol className="pwa-guide-steps">
            <li>
              Open GameVault in its own browser tab (Chrome, Edge, Safari, or Brave).
            </li>
            <li>
              Click the <strong>Install</strong> icon in your browser&apos;s address bar, or open
              the browser menu and select <strong>Install GameVault</strong>.
            </li>
            <li>
              Once installed, GameVault launches in its own standalone window and caches your
              library for offline use.
            </li>
          </ol>
          <div className="modal-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowGuide(false)}
            >
              Close
            </button>
          </div>
        </ModalShell>
      </>
    );
  }

  return null;
}
