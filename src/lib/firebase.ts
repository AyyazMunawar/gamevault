// Firebase (Google sign-in + Firestore cloud sync), lazy-loaded.
//
// The SDK is pulled in with dynamic import() only when the user signs
// in, or on later visits when a previous sign-in is remembered (see
// useCloudSync). Signed-out first load therefore ships none of this
// code. Only the modular app/auth/firestore entry points are used so
// tree-shaking keeps the chunk as small as possible.
//
// The config values below are public web identifiers (they ship in
// every Firebase web app); access control lives in the Firestore
// security rules, which only allow users/{uid} to its owner.
import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyDA4F0bEBXzk9qGfILmzvkURlY2HCJZ6_0",
  authDomain: "game-98074.firebaseapp.com",
  databaseURL: "https://game-98074-default-rtdb.firebaseio.com",
  projectId: "game-98074",
  storageBucket: "game-98074.firebasestorage.app",
  messagingSenderId: "952266183006",
  appId: "1:952266183006:web:087f58976b37a64729bfcf",
};

/** Minimal profile shape the UI needs; decoupled from the SDK User. */
export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export type CloudSyncStatus =
  | "signed-out"
  | "loading"
  | "syncing"
  | "synced"
  /** Signed in, but sync is paused awaiting an account-switch choice. */
  | "action-needed"
  | "offline"
  | "error";

export interface FirebaseBundle {
  auth: Auth;
  db: Firestore;
  authApi: typeof import("firebase/auth");
  firestoreApi: typeof import("firebase/firestore");
}

let bundlePromise: Promise<FirebaseBundle> | null = null;

/** Load (once) and initialise the Firebase SDK. */
export function loadFirebase(): Promise<FirebaseBundle> {
  if (!bundlePromise) {
    bundlePromise = (async () => {
      const [appApi, authApi, firestoreApi] = await Promise.all([
        import("firebase/app"),
        import("firebase/auth"),
        import("firebase/firestore"),
      ]);
      const app =
        appApi.getApps().length > 0
          ? appApi.getApp()
          : appApi.initializeApp(firebaseConfig);
      return {
        auth: authApi.getAuth(app),
        db: firestoreApi.getFirestore(app),
        authApi,
        firestoreApi,
      };
    })().catch((error) => {
      // Allow a later retry (e.g. after coming back online).
      bundlePromise = null;
      throw error;
    });
  }
  return bundlePromise;
}

export function toCloudUser(user: User): CloudUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}
