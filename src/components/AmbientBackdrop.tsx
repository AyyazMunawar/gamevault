import { AnimatePresence, motion } from "motion/react";
import { useVault } from "../context/VaultContext";

interface AmbientBackdropProps {
  imageUrl?: string | null;
}

export function AmbientBackdrop({ imageUrl }: AmbientBackdropProps) {
  const { theme } = useVault();

  if (theme !== "playstation" || !imageUrl) {
    return null;
  }

  return (
    <div className="ps-ambient-backdrop is-active" aria-hidden="true">
      <AnimatePresence mode="sync">
        <motion.div
          key={imageUrl}
          className="ps-ambient-layer"
          style={{ backgroundImage: `url("${imageUrl}")` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.72 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        />
      </AnimatePresence>
      <div className="ps-ambient-scrim" />
    </div>
  );
}
