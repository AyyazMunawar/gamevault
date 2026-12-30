// Account-switch safety: pure decision logic + the localStorage keys
// that remember which account the on-device library belongs to.
//
// Why: cloud sync union-merges local + cloud on sign-in. If a different
// Google account signs in on a device that already holds someone's
// library, a silent merge would copy that library into the new account
// (and pull the new account's games into this device). Instead sync
// pauses and the user explicitly chooses merge / start fresh / cancel.
//
// Two keys are persisted locally (never synced):
// - lastUid: the most recent account that completed sign-in here.
// - libraryOwnerUid: the account the current local library is known to
//   belong to. Set when sync proceeds for an account; cleared when the
//   account is deleted (kept local data then has an unknown owner, so
//   the next sign-in prompts instead of silently merging).
import type { GameVaultDataPayload } from "../types/gamevault";

export const LAST_UID_KEY = "gamevault-last-uid";
export const LIBRARY_OWNER_UID_KEY = "gamevault-library-owner-uid";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function readStoredUid(
  key: string,
  storage: StorageLike | null = defaultStorage()
): string | null {
  try {
    const value = storage?.getItem(key)?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredUid(
  key: string,
  uid: string | null,
  storage: StorageLike | null = defaultStorage()
): void {
  try {
    if (uid) storage?.setItem(key, uid);
    else storage?.removeItem(key);
  } catch {
    // Best-effort: if storage is blocked/full the guard falls back to
    // "unknown owner", which prompts rather than silently merging.
  }
}

export function readLastUid(storage?: StorageLike | null): string | null {
  return readStoredUid(LAST_UID_KEY, storage ?? defaultStorage());
}

export function readLibraryOwnerUid(
  storage?: StorageLike | null
): string | null {
  return readStoredUid(LIBRARY_OWNER_UID_KEY, storage ?? defaultStorage());
}

/** Remember that `uid` signed in and now owns the local library. */
export function rememberAccountOwnership(
  uid: string,
  storage: StorageLike | null = defaultStorage()
): void {
  writeStoredUid(LAST_UID_KEY, uid, storage);
  writeStoredUid(LIBRARY_OWNER_UID_KEY, uid, storage);
}

/**
 * Forget account ownership (account deleted, or local library cleared
 * for a fresh start). Kept local data becomes "unknown owner".
 */
export function clearAccountOwnership(
  storage: StorageLike | null = defaultStorage()
): void {
  writeStoredUid(LAST_UID_KEY, null, storage);
  writeStoredUid(LIBRARY_OWNER_UID_KEY, null, storage);
}

function mapHasEntries(map: Record<string, unknown> | undefined): boolean {
  return Boolean(map) && Object.keys(map as object).length > 0;
}

/**
 * True when the payload holds no user library content. Preferences and
 * the yearly goal are defaults every install has, so they do not count
 * as data worth protecting from a silent merge.
 */
export function isLibraryEmpty(data: GameVaultDataPayload): boolean {
  return (
    data.collectionIds.length === 0 &&
    data.favorites.length === 0 &&
    data.customGames.length === 0 &&
    data.journalEntries.length === 0 &&
    data.shelves.length === 0 &&
    data.tierList.S.length === 0 &&
    data.tierList.A.length === 0 &&
    data.tierList.B.length === 0 &&
    data.tierList.C.length === 0 &&
    data.tierList.D.length === 0 &&
    !mapHasEntries(data.progress) &&
    !mapHasEntries(data.hours) &&
    !mapHasEntries(data.notes) &&
    !mapHasEntries(data.status) &&
    !mapHasEntries(data.milestones) &&
    !mapHasEntries(data.personalRatings) &&
    !mapHasEntries(data.startedAt) &&
    !mapHasEntries(data.finishedAt) &&
    !mapHasEntries(data.ownedPlatform) &&
    !mapHasEntries(data.tagsByGame) &&
    (data.wantToBuy ?? []).length === 0 &&
    (data.followingIds ?? []).length === 0 &&
    !mapHasEntries(data.estimatedHours)
  );
}

export interface LibraryCounts {
  collection: number;
  journal: number;
  customGames: number;
}

export function countLibraryItems(data: GameVaultDataPayload): LibraryCounts {
  return {
    collection: data.collectionIds.length,
    journal: data.journalEntries.length,
    customGames: data.customGames.length,
  };
}

export type AccountSwitchReason =
  | "empty-local"
  | "same-owner"
  | "different-owner"
  | "unknown-owner";

export interface AccountSwitchDecision {
  /** "proceed" = normal sync; "prompt" = pause and ask the user. */
  action: "proceed" | "prompt";
  reason: AccountSwitchReason;
}

export interface AccountSwitchInput {
  /** The account that just signed in. */
  newUid: string;
  /** Most recent account that signed in on this device, if remembered. */
  lastUid: string | null;
  /** Account the local library is known to belong to, if known. */
  libraryOwnerUid: string | null;
  /** Whether the local library holds any user content. */
  localLibraryEmpty: boolean;
}

/**
 * Decide whether sign-in may sync immediately or must pause for an
 * explicit merge / start-fresh / cancel choice. Never silently merge
 * a non-empty local library into a different (or unknown-owner)
 * account. `lastUid` alone never authorises a merge: ownership of the
 * data on disk is what matters.
 */
export function decideAccountSwitch(
  input: AccountSwitchInput
): AccountSwitchDecision {
  if (input.localLibraryEmpty) {
    return { action: "proceed", reason: "empty-local" };
  }
  if (input.libraryOwnerUid === input.newUid) {
    return { action: "proceed", reason: "same-owner" };
  }
  if (input.libraryOwnerUid) {
    return { action: "prompt", reason: "different-owner" };
  }
  return { action: "prompt", reason: "unknown-owner" };
}

export type AccountSwitchChoice = "merge" | "start-fresh" | "cancel";

/**
 * Reset guard: a cloud snapshot written before a local library reset
 * must never be merged back in (it would resurrect deleted data).
 * Snapshots at/after the reset are the cleared copy and may apply.
 */
export function shouldApplyRemoteAfterReset(
  remoteUpdatedAt: number,
  resetGuardAt: number
): boolean {
  return (remoteUpdatedAt || 0) >= resetGuardAt;
}

/**
 * The reset guard is account-scoped: a reset performed under account A
 * must never cause account B's (older) cloud copy to be overwritten
 * with the empty local library when B signs in on this device.
 * Legacy guards recorded before ownership tracking have no uid; they
 * only apply when this device already knows the signing-in account as
 * its owner/last user. Resurrecting a reset library is recoverable;
 * wiping another account's cloud copy is not, so ambiguity fails safe.
 */
export function effectiveResetGuardAt(input: {
  guardAt: number;
  guardUid: string | null;
  uid: string;
  libraryOwnerUid: string | null;
  lastUid: string | null;
}): number {
  if (!input.guardAt) return 0;
  if (input.guardUid) return input.guardUid === input.uid ? input.guardAt : 0;
  return input.libraryOwnerUid === input.uid || input.lastUid === input.uid
    ? input.guardAt
    : 0;
}

export type RemoteApplyDecision =
  | "ignore-stale-after-reset"
  | "already-synced"
  | "apply-remote"
  | "merge-both-changed";

/**
 * Pure decision for an incoming cloud snapshot during live sync:
 * stale pre-reset copies are ignored, identical copies are a no-op,
 * a clean local state takes the cloud copy as-is (deletions from
 * another device propagate), and divergent states union-merge.
 */
export function decideRemoteApply(input: {
  localJson: string;
  remoteJson: string;
  lastSyncedJson: string | null;
  remoteUpdatedAt: number;
  resetGuardAt: number;
}): RemoteApplyDecision {
  if (!shouldApplyRemoteAfterReset(input.remoteUpdatedAt, input.resetGuardAt)) {
    return "ignore-stale-after-reset";
  }
  if (input.remoteJson === input.localJson) return "already-synced";
  if (input.localJson === input.lastSyncedJson) return "apply-remote";
  return "merge-both-changed";
}

/** True for localStorage quota-exceeded errors across browsers. */
export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String((error as { name: unknown }).name) : "";
  const code = "code" in error ? Number((error as { code: unknown }).code) : NaN;
  const message =
    "message" in error ? String((error as { message: unknown }).message) : "";
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014 ||
    /quota/i.test(message)
  );
}
