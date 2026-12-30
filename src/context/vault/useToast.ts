// Toast state: the single transient notification shown by the app,
// auto-hidden after 2.8s, with its timer cleaned up on unmount.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ToastState } from "./types";

export function useToast() {
  const [toast, setToast] = useState<ToastState>({
    message: "",
    isError: false,
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError, visible: true });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  }, []);

  return { toast, showToast };
}
