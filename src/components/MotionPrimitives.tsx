import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

export const PREMIUM_EASE = [0.16, 1, 0.3, 1] as const;

let activeModalCount = 0;
// Stack of open modal ids so only the topmost modal traps Tab/Escape
// when dialogs are stacked (e.g. command palette over a page modal).
const modalStack: symbol[] = [];
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PageTransition({
  pageKey,
  children,
}: {
  pageKey: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pageKey}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: PREMIUM_EASE }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function AnimatedCounter({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }
    const start = currentRef.current;
    const end = value;
    if (start === end) return;

    const duration = 420;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = start + (end - start) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        currentRef.current = end;
        setDisplay(end);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("en-US");

  return (
    <span
      className="animated-counter tabular-nums"
      aria-label={`${prefix}${formatted}${suffix}`}
    >
      <span aria-hidden="true">{prefix}</span>
      <span aria-hidden="true" style={{ display: "inline-flex" }}>
        {formatted.split("").map((char, index) =>
          /\d/.test(char) ? (
            <span key={index} className="odometer-digit">
              <span
                className="odometer-reel"
                style={{ transform: `translateY(-${Number(char)}em)` }}
              >
                {Array.from({ length: 10 }, (_, digit) => (
                  <span key={digit}>{digit}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={index}>{char}</span>
          )
        )}
      </span>
      <span aria-hidden="true">{suffix}</span>
    </span>
  );
}

export function StaggerGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.045,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: PREMIUM_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function ModalShell({
  open,
  onClose,
  labelledBy,
  ariaLabel,
  cardClassName = "modal-card",
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  cardClassName?: string;
  children: React.ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const modalId = Symbol("modal");
    modalStack.push(modalId);
    activeModalCount += 1;
    if (activeModalCount === 1) {
      document.body.style.overflow = "hidden";
    }
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // Move focus into the dialog: first focusable control, else card.
    const focusTimer = window.setTimeout(() => {
      const card = cardRef.current;
      if (!card) return;
      const first = card.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (first ?? card).focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== modalId) return;
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const card = cardRef.current;
      if (!card) return;
      const focusable = Array.from(
        card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        card.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !card.contains(active))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (active === last || !card.contains(active))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      const stackIndex = modalStack.indexOf(modalId);
      if (stackIndex >= 0) modalStack.splice(stackIndex, 1);
      activeModalCount = Math.max(0, activeModalCount - 1);
      if (activeModalCount === 0) {
        document.body.style.overflow = "";
      }
      // Return focus to the control that opened the dialog.
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={cardRef}
            tabIndex={-1}
            className={cardClassName}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FavoriteHeart({ active, size = 15 }: { active: boolean; size?: number }) {
  const [pop, setPop] = useState(0);
  const prev = useRef(active);
  useEffect(() => {
    if (active && !prev.current) setPop((value) => value + 1);
    prev.current = active;
  }, [active]);
  return (
    <motion.span
      key={pop}
      className={`favorite-heart ${active ? "is-favorite" : ""}`}
      animate={pop ? { scale: [1, 1.4, 0.9, 1] } : { scale: 1 }}
      transition={{ duration: 0.36, ease: PREMIUM_EASE }}
      aria-hidden="true"
    >
      <Heart size={size} fill={active ? "currentColor" : "none"} />
    </motion.span>
  );
}

export function SuccessCheck({ size = 16 }: { size?: number }) {
  return (
    <span className="success-check" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <motion.circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, ease: PREMIUM_EASE }} />
        <motion.path d="M8 12.5l2.6 2.6L16 9.5" stroke="currentColor" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, delay: 0.18, ease: PREMIUM_EASE }} />
      </svg>
    </span>
  );
}

export function SegmentedPill({ layoutId }: { layoutId: string }) {
  return (
    <motion.span
      layoutId={layoutId}
      className="segmented-pill"
      transition={{ type: "spring", stiffness: 450, damping: 34 }}
      aria-hidden="true"
    />
  );
}
