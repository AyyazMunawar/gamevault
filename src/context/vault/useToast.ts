// Toast stack: up to 3 transient notifications, newest last, each
// auto-dismissed; hovering the stack pauses dismissal (see Toast.tsx).
import { useCallback, useEffect, useRef, useState } from "react";
import type { ToastItem } from "./types";

let nextId = 1;

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<number, number>>(new Map());
  const pausedRef = useRef(false);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(id);
  }, []);

  const schedule = useCallback(
    (id: number) => {
      const timer = window.setTimeout(() => {
        if (pausedRef.current) {
          schedule(id);
          return;
        }
        dismiss(id);
      }, 3000);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const showToast = useCallback(
    (message: string, isError = false) => {
      const id = nextId++;
      setToasts((prev) => [...prev.slice(-2), { id, message, isError }]);
      schedule(id);
    },
    [schedule]
  );

  const setToastsPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  return { toasts, showToast, dismissToast: dismiss, setToastsPaused };
}
