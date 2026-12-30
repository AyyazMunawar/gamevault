// Google sign-in + Firestore cloud sync.
//
// Local storage stays the source of truth: the app works fully signed
// out and offline, and sync failures never touch local data. When
// signed in, the whole GameVaultDataPayload lives in one Firestore
// document, users/{uid}, as { data, schemaVersion, updatedAt, origin }.
//
// Merge policy (never lose data):
// - First sign-in: cloud and local are union-merged with the existing
//   mergeVaultData logic, then the merged result is pushed back.
// - Later local edits: debounced push of the full payload.
// - Changes from another device (onSnapshot): if this device has no
//   unsynced edits, the cloud payload is applied as-is so deletions
//   propagate; if both sides changed, they are union-merged and the
//   merged result is pushed.
// Echo loops are prevented with a per-session `origin` id plus
// updatedAt comparison, and pending local writes are ignored.
//
// The Firebase SDK is lazy-loaded: signed-out visitors download none
// of it. A localStorage hint remembers a previous sign-in so returning
// users get their session restored (SDK loads in the background then).
import { useCallback, useEffect, useRef, useState } from "react";
import type { Unsubscribe } from "firebase/auth";
import type { CloudSyncStatus, CloudUser, FirebaseBundle } from "../../lib/firebase";
import type { Game, GameVaultDataPayload } from "../../types/gamevault";
import {
  GAMEVAULT_SCHEMA_VERSION,
  mergeVaultData,
  validateGameVaultBackup,
} from "../../utils/storage";
import type { SetVaultData, ShowToast } from "./types";

const SIGNED_IN_HINT_KEY = "gamevault-cloud-signed-in";
const RESET_GUARD_KEY = "gamevault-library-reset-at";
const PUSH_DEBOUNCE_MS = 1500;
// Firestore documents cap at 1 MiB; stay safely below it.
const MAX_SYNC_BYTES = 950_000;

interface UseCloudSyncOptions {
  vaultData: GameVaultDataPayload;
  setVaultData: SetVaultData;
  showToast: ShowToast;
  allGames: Game[];
  ensureCatalogLoaded: () => Promise<Game[]>;
}

interface CloudDocument {
  data: GameVaultDataPayload;
  schemaVersion: number;
  updatedAt: number;
  origin: string;
}

function payloadJson(data: GameVaultDataPayload): string {
  return JSON.stringify(data);
}

/** Firestore rejects `undefined` values; a JSON round-trip strips them. */
function stripUndefined(data: GameVaultDataPayload): GameVaultDataPayload {
  return JSON.parse(JSON.stringify(data)) as GameVaultDataPayload;
}

function errorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : "";
}

export function useCloudSync({
  vaultData,
  setVaultData,
  showToast,
  allGames,
  ensureCatalogLoaded,
}: UseCloudSyncOptions) {
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("signed-out");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const vaultDataRef = useRef(vaultData);
  vaultDataRef.current = vaultData;
  const allGamesRef = useRef(allGames);
  allGamesRef.current = allGames;

  const deviceIdRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `device-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const bundleRef = useRef<FirebaseBundle | null>(null);
  const authUnsubscribeRef = useRef<Unsubscribe | null>(null);
  const snapshotUnsubscribeRef = useRef<Unsubscribe | null>(null);
  const activeUidRef = useRef<string | null>(null);
  const initialSyncDoneRef = useRef(false);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const lastSeenUpdatedAtRef = useRef(0);
  const pushTimerRef = useRef<number | null>(null);
  const userInitiatedSignInRef = useRef(false);
  // After a library reset, cloud snapshots older than the reset must
  // never be merged back in (that would resurrect the deleted data).
  const resetGuardAtRef = useRef<number>(
    (() => {
      try {
        return Number(localStorage.getItem(RESET_GUARD_KEY)) || 0;
      } catch {
        return 0;
      }
    })()
  );
  const errorToastShownRef = useRef(false);

  const reportSyncError = useCallback(
    (error: unknown) => {
      const code = errorCode(error);
      const offline =
        code === "unavailable" ||
        code === "auth/network-request-failed" ||
        (typeof navigator !== "undefined" && !navigator.onLine);
      setCloudStatus(offline ? "offline" : "error");
      if (!errorToastShownRef.current) {
        errorToastShownRef.current = true;
        showToast(
          offline
            ? "Cloud sync is offline. Your library is safe on this device."
            : "Cloud sync hit a problem. Your library is safe on this device.",
          true
        );
      }
    },
    [showToast]
  );

  /** Validate a cloud payload the same way backup imports are validated. */
  const validateCloudPayload = useCallback(
    async (raw: unknown): Promise<GameVaultDataPayload | null> => {
      // Wait for the catalog so references to catalog games are
      // recognised instead of being dropped as unknown.
      const catalog = await ensureCatalogLoaded().catch(() => [] as Game[]);
      const knownGameIds = new Set([
        ...allGamesRef.current.map((game) => game.id),
        ...catalog.map((game) => game.id),
      ]);
      const result = validateGameVaultBackup(
        {
          app: "GameVault",
          schemaVersion: GAMEVAULT_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          data: raw,
        },
        knownGameIds
      );
      return result.valid ? result.data : null;
    },
    [ensureCatalogLoaded]
  );

  const pushToCloud = useCallback(
    async (data: GameVaultDataPayload): Promise<boolean> => {
      const bundle = bundleRef.current;
      const uid = activeUidRef.current;
      if (!bundle || !uid) return false;
      const json = payloadJson(data);
      if (new Blob([json]).size > MAX_SYNC_BYTES) {
        setCloudStatus("error");
        showToast(
          "Your library is too large to sync (1 MB cloud limit). Local data is safe; export a backup instead.",
          true
        );
        return false;
      }
      try {
        const updatedAt = Date.now();
        await bundle.firestoreApi.setDoc(
          bundle.firestoreApi.doc(bundle.db, "users", uid),
          {
            data: stripUndefined(data),
            schemaVersion: GAMEVAULT_SCHEMA_VERSION,
            updatedAt,
            origin: deviceIdRef.current,
          } satisfies CloudDocument
        );
        lastSyncedJsonRef.current = json;
        lastSeenUpdatedAtRef.current = Math.max(lastSeenUpdatedAtRef.current, updatedAt);
        errorToastShownRef.current = false;
        setLastSyncedAt(updatedAt);
        setCloudStatus("synced");
        return true;
      } catch (error) {
        reportSyncError(error);
        return false;
      }
    },
    [reportSyncError, showToast]
  );

  const applyRemote = useCallback(
    async (remote: CloudDocument) => {
      if ((remote.updatedAt || 0) < resetGuardAtRef.current) return;
      const remoteData = await validateCloudPayload(remote.data);
      if (!remoteData) {
        setCloudStatus("error");
        showToast("Cloud data could not be read. Your local library is unchanged.", true);
        return;
      }
      const local = vaultDataRef.current;
      const localJson = payloadJson(local);
      const remoteJson = payloadJson(remoteData);
      lastSeenUpdatedAtRef.current = Math.max(
        lastSeenUpdatedAtRef.current,
        remote.updatedAt || 0
      );
      if (remoteJson === localJson) {
        lastSyncedJsonRef.current = remoteJson;
        setLastSyncedAt(remote.updatedAt || Date.now());
        setCloudStatus("synced");
        return;
      }
      if (localJson === lastSyncedJsonRef.current) {
        // No unsynced local edits: take the cloud copy as-is so
        // deletions made on another device propagate here.
        lastSyncedJsonRef.current = remoteJson;
        setVaultData(remoteData);
        setLastSyncedAt(remote.updatedAt || Date.now());
        setCloudStatus("synced");
        return;
      }
      // Both sides changed: union-merge, then push the merged result.
      const merged = mergeVaultData(local, remoteData);
      setVaultData(merged);
      await pushToCloud(merged);
    },
    [pushToCloud, setVaultData, showToast, validateCloudPayload]
  );

  const startSync = useCallback(
    async (bundle: FirebaseBundle, user: CloudUser) => {
      if (activeUidRef.current === user.uid && initialSyncDoneRef.current) return;
      activeUidRef.current = user.uid;
      initialSyncDoneRef.current = false;
      setCloudUser(user);
      setCloudStatus("syncing");
      try {
        localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
      } catch {
        // Hint is best-effort only.
      }
      const { doc, getDoc, onSnapshot } = bundle.firestoreApi;
      const docRef = doc(bundle.db, "users", user.uid);
      try {
        const snapshot = await getDoc(docRef);
        if (activeUidRef.current !== user.uid) return;
        if (!snapshot.exists()) {
          // First sign-in on this account: upload the local library.
          await pushToCloud(vaultDataRef.current);
        } else {
          const remote = snapshot.data() as CloudDocument;
          const remoteData = await validateCloudPayload(remote.data);
          if (!remoteData) {
            setCloudStatus("error");
            showToast(
              "Cloud data could not be read. Your local library is unchanged.",
              true
            );
            return;
          }
          lastSeenUpdatedAtRef.current = remote.updatedAt || 0;
          if ((remote.updatedAt || 0) < resetGuardAtRef.current) {
            // Cloud copy predates a reset on this device: overwrite it
            // with the (empty) local library instead of merging back.
            await pushToCloud(vaultDataRef.current);
          } else {
          const merged = mergeVaultData(vaultDataRef.current, remoteData);
          if (payloadJson(merged) !== payloadJson(vaultDataRef.current)) {
            setVaultData(merged);
          }
          if (payloadJson(merged) !== payloadJson(remoteData)) {
            await pushToCloud(merged);
          } else {
            lastSyncedJsonRef.current = payloadJson(merged);
            setLastSyncedAt(remote.updatedAt || Date.now());
            setCloudStatus("synced");
          }
          }
        }
      } catch (error) {
        if (activeUidRef.current === user.uid) reportSyncError(error);
        return;
      }
      if (activeUidRef.current !== user.uid) return;
      initialSyncDoneRef.current = true;
      if (userInitiatedSignInRef.current) {
        userInitiatedSignInRef.current = false;
        showToast(`Signed in as ${user.displayName || user.email || "Google user"} — library synced.`);
      }
      snapshotUnsubscribeRef.current?.();
      snapshotUnsubscribeRef.current = onSnapshot(
        docRef,
        (snapshot) => {
          if (activeUidRef.current !== user.uid) return;
          if (snapshot.metadata.hasPendingWrites || !snapshot.exists()) return;
          const remote = snapshot.data() as CloudDocument;
          if (remote.origin === deviceIdRef.current) return;
          if ((remote.updatedAt || 0) <= lastSeenUpdatedAtRef.current) return;
          void applyRemote(remote);
        },
        (error) => {
          if (activeUidRef.current === user.uid) reportSyncError(error);
        }
      );
    },
    [applyRemote, pushToCloud, reportSyncError, setVaultData, showToast, validateCloudPayload]
  );

  const stopSync = useCallback(() => {
    snapshotUnsubscribeRef.current?.();
    snapshotUnsubscribeRef.current = null;
    activeUidRef.current = null;
    initialSyncDoneRef.current = false;
    lastSyncedJsonRef.current = null;
    lastSeenUpdatedAtRef.current = 0;
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
  }, []);

  /** Load the SDK and start listening for auth state (once). */
  const initAuth = useCallback(async (): Promise<FirebaseBundle> => {
    const { loadFirebase, toCloudUser } = await import("../../lib/firebase");
    const bundle = await loadFirebase();
    bundleRef.current = bundle;
    if (!authUnsubscribeRef.current) {
      // Complete a redirect sign-in if we just came back from one.
      await bundle.authApi.getRedirectResult(bundle.auth).catch(() => null);
      authUnsubscribeRef.current = bundle.authApi.onAuthStateChanged(
        bundle.auth,
        (user) => {
          if (user) {
            void startSync(bundle, toCloudUser(user));
          } else {
            stopSync();
            setCloudUser(null);
            setCloudStatus("signed-out");
            setLastSyncedAt(null);
            try {
              localStorage.removeItem(SIGNED_IN_HINT_KEY);
            } catch {
              // Best-effort only.
            }
          }
        }
      );
    }
    return bundle;
  }, [startSync, stopSync]);

  // Returning signed-in users: restore the session in the background.
  useEffect(() => {
    let hint = false;
    try {
      hint = localStorage.getItem(SIGNED_IN_HINT_KEY) === "1";
    } catch {
      hint = false;
    }
    if (hint) {
      setCloudStatus("loading");
      initAuth().catch((error) => reportSyncError(error));
    }
    // Run once on mount; initAuth is stable enough for this purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced push of local edits while signed in.
  useEffect(() => {
    if (!activeUidRef.current || !initialSyncDoneRef.current) return;
    if (payloadJson(vaultData) === lastSyncedJsonRef.current) return;
    setCloudStatus((prev) => (prev === "offline" ? prev : "syncing"));
    if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      void pushToCloud(vaultDataRef.current);
    }, PUSH_DEBOUNCE_MS);
    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
    };
  }, [vaultData, pushToCloud]);

  // Reflect connectivity in the status indicator; retry on reconnect.
  useEffect(() => {
    const handleOffline = () => {
      if (activeUidRef.current) setCloudStatus("offline");
    };
    const handleOnline = () => {
      if (!activeUidRef.current || !initialSyncDoneRef.current) return;
      if (payloadJson(vaultDataRef.current) !== lastSyncedJsonRef.current) {
        void pushToCloud(vaultDataRef.current);
      } else {
        setCloudStatus("synced");
      }
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [pushToCloud]);

  useEffect(
    () => () => {
      authUnsubscribeRef.current?.();
      snapshotUnsubscribeRef.current?.();
      if (pushTimerRef.current !== null) window.clearTimeout(pushTimerRef.current);
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    userInitiatedSignInRef.current = true;
    setCloudStatus("loading");
    try {
      const bundle = await initAuth();
      const provider = new bundle.authApi.GoogleAuthProvider();
      await bundle.authApi.signInWithPopup(bundle.auth, provider);
      // onAuthStateChanged starts the sync.
    } catch (error) {
      const code = errorCode(error);
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
        } catch {
          // Best-effort only.
        }
        const bundle = bundleRef.current;
        if (bundle) {
          const provider = new bundle.authApi.GoogleAuthProvider();
          await bundle.authApi.signInWithRedirect(bundle.auth, provider);
          return;
        }
      }
      userInitiatedSignInRef.current = false;
      setCloudStatus(activeUidRef.current ? "synced" : "signed-out");
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        showToast("Google sign-in failed. Please try again.", true);
      }
    }
  }, [initAuth, showToast]);

  const signOutCloud = useCallback(async () => {
    try {
      const bundle = bundleRef.current;
      if (bundle) await bundle.authApi.signOut(bundle.auth);
      // onAuthStateChanged clears state; local library stays untouched.
      showToast("Signed out. Your library remains on this device.");
    } catch {
      showToast("Sign-out failed. Please try again.", true);
    }
  }, [showToast]);

  /**
   * Clear the cloud copy after a local library reset. Sets the reset
   * guard first so older cloud snapshots cannot resurrect the data,
   * cancels any pending debounced push, then pushes the empty payload
   * immediately. If the push fails (offline), the guard stays and the
   * normal debounced push retries the empty payload on reconnect.
   */
  const resetCloudLibrary = useCallback(
    async (empty: GameVaultDataPayload): Promise<boolean> => {
      resetGuardAtRef.current = Date.now();
      try {
        localStorage.setItem(RESET_GUARD_KEY, String(resetGuardAtRef.current));
      } catch {
        // Guard still applies for this session.
      }
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      if (!activeUidRef.current) return false;
      setCloudStatus("syncing");
      return pushToCloud(empty);
    },
    [pushToCloud]
  );

  return {
    cloudUser,
    cloudStatus,
    lastSyncedAt,
    signInWithGoogle,
    signOutCloud,
    resetCloudLibrary,
  };
}
