// Google sign-in + Firestore cloud sync.
//
// Local storage stays the source of truth: the app works fully signed
// out and offline, and sync failures never touch local data. When
// signed in, the whole GameVaultDataPayload lives in one Firestore
// document, users/{uid}, as { data, schemaVersion, updatedAt, origin }.
//
// Account-switch guard (never silently merge someone else's library):
// lastUid + libraryOwnerUid are remembered locally. If a different
// account signs in while the local library is non-empty and not known
// to belong to it, sync pauses (no merge, no push, no snapshot
// listener) and the user chooses merge / start fresh / cancel.
//
// Merge policy (never lose data):
// - First sign-in (same/unknown-empty owner, or explicit "merge"):
//   cloud and local are union-merged with the existing mergeVaultData
//   logic, then the merged result is pushed back.
// - Explicit "start fresh": local library is replaced by this
//   account's cloud copy (or emptied when the account has none).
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
  clearAccountOwnership,
  countLibraryItems,
  decideAccountSwitch,
  decideRemoteApply,
  effectiveResetGuardAt,
  isLibraryEmpty,
  readLastUid,
  readLibraryOwnerUid,
  rememberAccountOwnership,
  type AccountSwitchChoice,
} from "../../utils/accountSafety";
import {
  GAMEVAULT_SCHEMA_VERSION,
  STORAGE_KEYS,
  createEmptyVaultData,
  mergeVaultData,
  validateGameVaultBackup,
} from "../../utils/storage";
import type {
  PendingAccountSwitch,
  SetVaultData,
  ShowToast,
} from "./types";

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
  /**
   * Called when the local library is deliberately cleared (account
   * switch "start fresh", account delete with clear-local) so the
   * on-device safety copy is erased too, not left restorable.
   */
  onClearLocalLibrary?: () => void;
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
  onClearLocalLibrary,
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
  // The guard is account-scoped (see effectiveResetGuardAt) so one
  // account's reset can never wipe another account's cloud copy.
  const resetGuardRef = useRef<{ at: number; uid: string | null }>(
    (() => {
      try {
        const raw = localStorage.getItem(RESET_GUARD_KEY);
        if (!raw) return { at: 0, uid: null };
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed === "number") return { at: parsed || 0, uid: null };
        if (parsed && typeof parsed === "object") {
          const record = parsed as Record<string, unknown>;
          return {
            at: Number(record.at) || 0,
            uid: typeof record.uid === "string" ? record.uid : null,
          };
        }
        return { at: 0, uid: null };
      } catch {
        return { at: 0, uid: null };
      }
    })()
  );
  const [pendingAccountSwitch, setPendingAccountSwitch] =
    useState<PendingAccountSwitch | null>(null);
  const pendingSwitchRef = useRef<{
    bundle: FirebaseBundle;
    user: CloudUser;
  } | null>(null);
  const errorToastShownRef = useRef(false);

  const resetGuardFor = useCallback((uid: string): number => {
    return effectiveResetGuardAt({
      guardAt: resetGuardRef.current.at,
      guardUid: resetGuardRef.current.uid,
      uid,
      libraryOwnerUid: readLibraryOwnerUid(),
      lastUid: readLastUid(),
    });
  }, []);

  const clearResetGuard = useCallback(() => {
    resetGuardRef.current = { at: 0, uid: null };
    try {
      localStorage.removeItem(RESET_GUARD_KEY);
    } catch {
      // Best-effort only.
    }
  }, []);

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
      const uid = activeUidRef.current;
      if (!uid) return;
      const remoteData = await validateCloudPayload(remote.data);
      if (!remoteData) {
        setCloudStatus("error");
        showToast("Cloud data could not be read. Your local library is unchanged.", true);
        return;
      }
      const local = vaultDataRef.current;
      const decision = decideRemoteApply({
        localJson: payloadJson(local),
        remoteJson: payloadJson(remoteData),
        lastSyncedJson: lastSyncedJsonRef.current,
        remoteUpdatedAt: remote.updatedAt || 0,
        resetGuardAt: resetGuardFor(uid),
      });
      if (decision === "ignore-stale-after-reset") return;
      lastSeenUpdatedAtRef.current = Math.max(
        lastSeenUpdatedAtRef.current,
        remote.updatedAt || 0
      );
      if (decision === "already-synced") {
        lastSyncedJsonRef.current = payloadJson(remoteData);
        setLastSyncedAt(remote.updatedAt || Date.now());
        setCloudStatus("synced");
        return;
      }
      if (decision === "apply-remote") {
        // No unsynced local edits: take the cloud copy as-is so
        // deletions made on another device propagate here.
        lastSyncedJsonRef.current = payloadJson(remoteData);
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
    [pushToCloud, resetGuardFor, setVaultData, showToast, validateCloudPayload]
  );

  const startSync = useCallback(
    async (
      bundle: FirebaseBundle,
      user: CloudUser,
      mode: "normal" | "merge" | "start-fresh" = "normal"
    ) => {
      if (activeUidRef.current === user.uid && initialSyncDoneRef.current) return;
      if (mode === "normal") {
        // Account-switch guard: pause before touching anything when
        // this device holds a non-empty library that is not known to
        // belong to the account that just signed in.
        const decision = decideAccountSwitch({
          newUid: user.uid,
          lastUid: readLastUid(),
          libraryOwnerUid: readLibraryOwnerUid(),
          localLibraryEmpty: isLibraryEmpty(vaultDataRef.current),
        });
        if (decision.action === "prompt") {
          pendingSwitchRef.current = { bundle, user };
          setPendingAccountSwitch({
            user,
            reason:
              decision.reason === "different-owner"
                ? "different-owner"
                : "unknown-owner",
            localCounts: countLibraryItems(vaultDataRef.current),
          });
          setCloudUser(user);
          setCloudStatus("action-needed");
          try {
            // Remember the session so a reload re-prompts instead of
            // silently dropping the sign-in.
            localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
          } catch {
            // Hint is best-effort only.
          }
          return;
        }
      }
      pendingSwitchRef.current = null;
      setPendingAccountSwitch(null);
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
          if (mode === "start-fresh") {
            // This account has no cloud copy: start from empty here.
            const empty = createEmptyVaultData();
            onClearLocalLibrary?.();
            setVaultData(empty);
            await pushToCloud(empty);
          } else {
            // First sign-in on this account: upload the local library.
            await pushToCloud(vaultDataRef.current);
          }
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
          if (mode === "start-fresh") {
            // Explicit choice: this account's cloud copy replaces the
            // local library wholesale (reset guard does not apply).
            lastSyncedJsonRef.current = payloadJson(remoteData);
            onClearLocalLibrary?.();
            setVaultData(remoteData);
            setLastSyncedAt(remote.updatedAt || Date.now());
            setCloudStatus("synced");
          } else if (
            mode === "normal" &&
            (remote.updatedAt || 0) < resetGuardFor(user.uid)
          ) {
            // Cloud copy predates a reset on this device: overwrite it
            // with the (empty) local library instead of merging back.
            await pushToCloud(vaultDataRef.current);
          } else {
            // Normal same-owner sync, or explicit "merge" choice:
            // union-merge local + cloud, push back if it changed.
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
      // Ownership is only remembered after a successful initial sync,
      // so a failed first sync re-prompts instead of silently merging
      // on the next attempt.
      rememberAccountOwnership(user.uid);
      if (mode !== "normal") {
        // The explicit choice supersedes any earlier reset guard.
        clearResetGuard();
      }
      if (userInitiatedSignInRef.current) {
        userInitiatedSignInRef.current = false;
        showToast(
          mode === "start-fresh"
            ? `Signed in as ${user.displayName || user.email || "Google user"} — loaded this account's cloud library.`
            : `Signed in as ${user.displayName || user.email || "Google user"} — library synced.`
        );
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
    [
      applyRemote,
      clearResetGuard,
      onClearLocalLibrary,
      pushToCloud,
      reportSyncError,
      resetGuardFor,
      setVaultData,
      showToast,
      validateCloudPayload,
    ]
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
            pendingSwitchRef.current = null;
            setPendingAccountSwitch(null);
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
      // Ownership memory (lastUid/libraryOwnerUid) is kept on purpose:
      // it is what lets the guard recognise a different account later.
      showToast("Signed out. Your library remains on this device.");
    } catch {
      showToast("Sign-out failed. Please try again.", true);
    }
  }, [showToast]);

  /**
   * Resolve a paused account-switch sign-in. "merge" union-merges the
   * local library into the new account, "start-fresh" replaces the
   * local library with that account's cloud copy, and "cancel" signs
   * the new account back out leaving local data untouched.
   */
  const resolveAccountSwitch = useCallback(
    async (choice: AccountSwitchChoice) => {
      const pending = pendingSwitchRef.current;
      if (!pending) return;
      pendingSwitchRef.current = null;
      setPendingAccountSwitch(null);
      if (choice === "cancel") {
        userInitiatedSignInRef.current = false;
        try {
          await pending.bundle.authApi.signOut(pending.bundle.auth);
        } catch {
          // Auth listener still clears state if sign-out landed.
        }
        showToast(
          "Sign-in cancelled. Nothing was merged and your local library is unchanged."
        );
        return;
      }
      await startSync(pending.bundle, pending.user, choice);
    },
    [showToast, startSync]
  );

  /**
   * Permanently delete the signed-in account. Order matters: the
   * Firestore users/{uid} document goes first (after the Auth user is
   * gone, security rules would no longer let us delete it), then the
   * Firebase Auth user. If Firebase demands a recent login, a Google
   * reauthentication popup runs and deletion retries once. Sync is
   * paused before deleting so no debounced push can recreate the
   * document. The local library is only kept/cleared after both
   * deletions succeed; on failure it is left exactly as it was.
   */
  const deleteAccount = useCallback(
    async (keepLocalLibrary: boolean): Promise<boolean> => {
      const bundle = bundleRef.current;
      const currentUser = bundle?.auth.currentUser ?? null;
      if (!bundle || !currentUser) {
        showToast("You need to be signed in to delete your account.", true);
        return false;
      }
      const uid = currentUser.uid;
      // Pause sync first: cancel pending pushes and the snapshot
      // listener so nothing recreates users/{uid} mid-deletion.
      stopSync();
      pendingSwitchRef.current = null;
      setPendingAccountSwitch(null);
      setCloudStatus("loading");

      const deleteCloudDoc = () =>
        bundle.firestoreApi.deleteDoc(
          bundle.firestoreApi.doc(bundle.db, "users", uid)
        );
      const deleteAuthUser = () => bundle.authApi.deleteUser(currentUser);

      try {
        await deleteCloudDoc();
        try {
          await deleteAuthUser();
        } catch (error) {
          if (errorCode(error) !== "auth/requires-recent-login") throw error;
          showToast("Confirm it's you to finish deleting your account.");
          const provider = new bundle.authApi.GoogleAuthProvider();
          await bundle.authApi.reauthenticateWithPopup(currentUser, provider);
          // The doc is already gone; deleting again is a harmless
          // no-op that also covers any recreation in between.
          await deleteCloudDoc();
          await deleteAuthUser();
        }
      } catch (error) {
        const code = errorCode(error);
        setCloudStatus("error");
        showToast(
          code === "auth/popup-closed-by-user" ||
            code === "auth/cancelled-popup-request"
            ? "Account deletion was cancelled. Your local library is unchanged; the cloud copy may already be deleted — reloading will re-sync it from this device."
            : "Account deletion did not finish. Your local library is unchanged; please try again.",
          true
        );
        return false;
      }

      // Both deletions succeeded. Forget ownership so kept local data
      // is treated as unknown-owner (next sign-in prompts, no silent
      // merge), and drop the session hint + reset guard.
      clearAccountOwnership();
      clearResetGuard();
      try {
        localStorage.removeItem(SIGNED_IN_HINT_KEY);
        if (!keepLocalLibrary) {
          // "Clear local" also erases the on-device safety copy.
          localStorage.removeItem(STORAGE_KEYS.replaceBackup);
        }
      } catch {
        // Best-effort only.
      }
      setCloudUser(null);
      setCloudStatus("signed-out");
      setLastSyncedAt(null);
      if (!keepLocalLibrary) {
        onClearLocalLibrary?.();
        setVaultData(createEmptyVaultData());
      }
      showToast(
        keepLocalLibrary
          ? "Account deleted. Your library stays on this device only."
          : "Account deleted and this device's library cleared."
      );
      return true;
    },
    [clearResetGuard, onClearLocalLibrary, setVaultData, showToast, stopSync]
  );

  /**
   * Clear the cloud copy after a local library reset. Sets the reset
   * guard first so older cloud snapshots cannot resurrect the data,
   * cancels any pending debounced push, then pushes the empty payload
   * immediately. If the push fails (offline), the guard stays and the
   * normal debounced push retries the empty payload on reconnect.
   */
  const resetCloudLibrary = useCallback(
    async (empty: GameVaultDataPayload): Promise<boolean> => {
      resetGuardRef.current = { at: Date.now(), uid: activeUidRef.current };
      try {
        localStorage.setItem(
          RESET_GUARD_KEY,
          JSON.stringify(resetGuardRef.current)
        );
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
    pendingAccountSwitch,
    resolveAccountSwitch,
    deleteAccount,
    resetCloudLibrary,
  };
}
