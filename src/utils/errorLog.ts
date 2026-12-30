// Lightweight on-device error monitoring.
//
// Uncaught errors and unhandled promise rejections are recorded into a
// small capped log in localStorage (newest first, max 20) that the user
// can view and clear on the Data page. Nothing is sent anywhere: there
// is deliberately no external error-reporting service or DSN. A toast
// is shown at most once per session so a repeating error cannot spam.
export const ERROR_LOG_KEY = "gamevault-error-log";
export const ERROR_LOG_CAP = 20;
const MAX_MESSAGE_LENGTH = 300;
const MAX_STACK_LENGTH = 600;

export interface ErrorLogEntry {
  /** Epoch ms when the error was recorded. */
  at: number;
  /** "error" | "unhandledrejection" | "react" | "storage" | ... */
  kind: string;
  message: string;
  stack?: string;
  /** Page path where it happened, when known. */
  path?: string;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function sanitizeErrorLogEntry(value: unknown): ErrorLogEntry | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const at = Number(record.at);
  const message = typeof record.message === "string" ? record.message.trim() : "";
  if (!Number.isFinite(at) || at <= 0 || !message) return null;
  return {
    at,
    kind:
      typeof record.kind === "string" && record.kind.trim()
        ? truncate(record.kind.trim(), 40)
        : "error",
    message: truncate(message, MAX_MESSAGE_LENGTH),
    stack:
      typeof record.stack === "string" && record.stack.trim()
        ? truncate(record.stack, MAX_STACK_LENGTH)
        : undefined,
    path:
      typeof record.path === "string" && record.path.trim()
        ? truncate(record.path.trim(), 120)
        : undefined,
  };
}

/** Pure: prepend an entry, dedupe identical consecutive errors, cap. */
export function appendErrorLog(
  entries: ErrorLogEntry[],
  entry: ErrorLogEntry,
  cap: number = ERROR_LOG_CAP
): ErrorLogEntry[] {
  const clean = sanitizeErrorLogEntry(entry);
  if (!clean) return entries.slice(0, cap);
  const newest = entries[0];
  if (
    newest &&
    newest.kind === clean.kind &&
    newest.message === clean.message &&
    clean.at - newest.at < 5000
  ) {
    // Same error firing repeatedly (e.g. render loop): keep one copy.
    return entries.slice(0, cap);
  }
  return [clean, ...entries].slice(0, cap);
}

export function readErrorLog(
  storage: StorageLike | null = defaultStorage()
): ErrorLogEntry[] {
  try {
    const raw = storage?.getItem(ERROR_LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeErrorLogEntry)
      .filter((entry): entry is ErrorLogEntry => entry !== null)
      .slice(0, ERROR_LOG_CAP);
  } catch {
    return [];
  }
}

export function clearErrorLog(
  storage: StorageLike | null = defaultStorage()
): void {
  try {
    storage?.removeItem(ERROR_LOG_KEY);
  } catch {
    // Best-effort only.
  }
}

export function describeError(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      message: truncate(error.message || error.name || "Unknown error", MAX_MESSAGE_LENGTH),
      stack: error.stack ? truncate(error.stack, MAX_STACK_LENGTH) : undefined,
    };
  }
  if (typeof error === "string" && error.trim()) {
    return { message: truncate(error.trim(), MAX_MESSAGE_LENGTH) };
  }
  try {
    return { message: truncate(JSON.stringify(error) ?? "Unknown error", MAX_MESSAGE_LENGTH) };
  } catch {
    return { message: "Unknown error" };
  }
}

/** Record one error. Never throws, even when storage is full/blocked. */
export function recordError(
  kind: string,
  error: unknown,
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now()
): ErrorLogEntry[] {
  const { message, stack } = describeError(error);
  const entry: ErrorLogEntry = {
    at: now,
    kind,
    message,
    stack,
    path:
      typeof window !== "undefined" ? window.location.pathname : undefined,
  };
  const next = appendErrorLog(readErrorLog(storage), entry);
  try {
    storage?.setItem(ERROR_LOG_KEY, JSON.stringify(next));
  } catch {
    // Storage full/blocked: the log is best-effort and must never
    // cascade into another failure (or a storage-error toast loop).
  }
  return next;
}

let handlersInstalled = false;

/**
 * Install window.onerror / unhandledrejection capture once.
 * `onFirstError` fires at most once per session (for a single toast).
 * Returns an uninstall function (mainly for tests/HMR).
 */
export function installGlobalErrorHandlers(
  onFirstError?: (entry: ErrorLogEntry) => void
): () => void {
  if (typeof window === "undefined" || handlersInstalled) {
    return () => undefined;
  }
  handlersInstalled = true;
  let toasted = false;
  const notify = (kind: string, error: unknown) => {
    const entries = recordError(kind, error);
    if (!toasted && entries[0]) {
      toasted = true;
      try {
        onFirstError?.(entries[0]);
      } catch {
        // Toast failures must not break error capture.
      }
    }
  };
  const onError = (event: ErrorEvent) => {
    notify("error", event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    notify("unhandledrejection", event.reason);
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    handlersInstalled = false;
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
