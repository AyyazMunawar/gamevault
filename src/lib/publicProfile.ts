// Public profile snapshot read/write (Phase F).
//
// IMPORTANT: this only works once the Firestore rules allow it. The
// current rules only permit users/{uid} to its owner, so reads/writes
// of publicProfiles/{uid} fail with permission-denied until the rules
// snippet in the README ("Public profiles") is published in the
// Firebase console. Every function here therefore returns a result
// object instead of throwing, and the UI explains the situation
// instead of pretending it worked.
import {
  parsePublicProfile,
  type PublicProfileSnapshot,
} from "../utils/shareProfile";
import { loadFirebase } from "./firebase";

export type PublicProfileResult =
  | { ok: true; profile: PublicProfileSnapshot | null }
  | { ok: false; reason: "permission" | "error"; message: string };

function classify(error: unknown): PublicProfileResult {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code.includes("permission-denied")) {
    return {
      ok: false,
      reason: "permission",
      message:
        "Firestore rules don't allow public profiles yet. Publish the publicProfiles rules from the README in the Firebase console, then try again.",
    };
  }
  return {
    ok: false,
    reason: "error",
    message: "Could not reach Firestore. Check your connection and try again.",
  };
}

export async function publishPublicProfile(
  uid: string,
  snapshot: PublicProfileSnapshot
): Promise<PublicProfileResult> {
  try {
    const { db, firestoreApi } = await loadFirebase();
    await firestoreApi.setDoc(
      firestoreApi.doc(db, "publicProfiles", uid),
      snapshot as unknown as Record<string, unknown>
    );
    return { ok: true, profile: snapshot };
  } catch (error) {
    return classify(error);
  }
}

export async function unpublishPublicProfile(
  uid: string
): Promise<PublicProfileResult> {
  try {
    const { db, firestoreApi } = await loadFirebase();
    await firestoreApi.deleteDoc(firestoreApi.doc(db, "publicProfiles", uid));
    return { ok: true, profile: null };
  } catch (error) {
    return classify(error);
  }
}

export async function fetchPublicProfile(
  uid: string
): Promise<PublicProfileResult> {
  try {
    const { db, firestoreApi } = await loadFirebase();
    const snap = await firestoreApi.getDoc(
      firestoreApi.doc(db, "publicProfiles", uid)
    );
    return {
      ok: true,
      profile: snap.exists() ? parsePublicProfile(snap.data()) : null,
    };
  } catch (error) {
    return classify(error);
  }
}
