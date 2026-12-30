import { WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { PREMIUM_EASE } from "./MotionPrimitives";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          role="status"
          aria-live="polite"
          className="offline-indicator"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.22, ease: PREMIUM_EASE }}
        >
          <WifiOff size={14} aria-hidden="true" />
          <span>Offline Mode — Cached vault data is active.</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
