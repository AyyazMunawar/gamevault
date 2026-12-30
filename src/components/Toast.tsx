import { AlertCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useVault } from "../context/VaultContext";
import { PREMIUM_EASE, SuccessCheck } from "./MotionPrimitives";

export function Toast() {
  const { toasts, dismissToast, setToastsPaused } = useVault();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="toast-stack"
      onMouseEnter={() => { setExpanded(true); setToastsPaused(true); }}
      onMouseLeave={() => { setExpanded(false); setToastsPaused(false); }}>
      <AnimatePresence>
        {toasts.map((toast, index) => {
          const depth = toasts.length - 1 - index;
          const compressed = !expanded && depth > 0;
          return (
            <motion.div key={toast.id} layout
              className={`toast show ${toast.isError ? "is-error" : ""}`}
              role="status" aria-live="polite"
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: compressed ? 0.75 : 1, y: compressed ? depth * 6 : 0, scale: compressed ? 1 - depth * 0.04 : 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.24, ease: PREMIUM_EASE }}
              style={{ zIndex: index }}>
              {toast.isError ? <AlertCircle size={16} className="success-check" aria-hidden="true" /> : <SuccessCheck size={17} />}
              <span>{toast.message}</span>
              <button type="button" className="text-button" aria-label="Dismiss notification" onClick={() => dismissToast(toast.id)}>
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
