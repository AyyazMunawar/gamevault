import { beforeEach, describe, expect, it, vi } from "vitest";
// Serverless rate limiter (pure core exported for testing).
import {
  RATE_LIMIT_MAX,
  checkRateLimit,
  clientIp,
  enforceRateLimit,
} from "../api/_rate-limit.js";
import {
  clearAccountOwnership,
  countLibraryItems,
  decideAccountSwitch,
  decideRemoteApply,
  effectiveResetGuardAt,
  isLibraryEmpty,
  isQuotaExceededError,
  readLastUid,
  readLibraryOwnerUid,
  rememberAccountOwnership,
  shouldApplyRemoteAfterReset,
} from "../src/utils/accountSafety";
import {
  ERROR_LOG_CAP,
  appendErrorLog,
  clearErrorLog,
  readErrorLog,
  recordError,
  sanitizeErrorLogEntry,
} from "../src/utils/errorLog";
import {
  createEmptyVaultData,
  mergeVaultData,
  onStorageWriteError,
  persistVaultData,
  type StorageWriteError,
} from "../src/utils/storage";
import { createLocalStorageMock, makeJournalEntry, makePayload } from "./helpers";

describe("isLibraryEmpty", () => {
  it("empty payload and defaults-only payload are empty", () => {
    expect(isLibraryEmpty(createEmptyVaultData())).toBe(true);
    expect(isLibraryEmpty(makePayload())).toBe(true);
    // Preferences / yearly goal are install defaults, not user data.
    expect(
      isLibraryEmpty(
        makePayload({
          preferences: { theme: "dark" },
          yearlyGoal: { year: 2026, target: 50 },
        })
      )
    ).toBe(true);
  });

  it("any real content makes it non-empty", () => {
    expect(isLibraryEmpty(makePayload({ collectionIds: ["hades"] }))).toBe(false);
    expect(isLibraryEmpty(makePayload({ favorites: ["hades"] }))).toBe(false);
    expect(
      isLibraryEmpty(makePayload({ journalEntries: [makeJournalEntry()] }))
    ).toBe(false);
    expect(isLibraryEmpty(makePayload({ notes: { hades: "great" } }))).toBe(false);
    expect(
      isLibraryEmpty(
        makePayload({ tierList: { S: ["hades"], A: [], B: [], C: [], D: [] } })
      )
    ).toBe(false);
    expect(
      isLibraryEmpty(
        makePayload({
          shelves: [
            { id: "s1", name: "Shelf", description: "", gameIds: [], createdAt: "2026-01-01" },
          ],
        })
      )
    ).toBe(false);
    expect(isLibraryEmpty(makePayload({ tagsByGame: { hades: ["rogue"] } }))).toBe(
      false
    );
  });

  it("counts collection/journal/custom for the guard modal", () => {
    const counts = countLibraryItems(
      makePayload({
        collectionIds: ["a", "b"],
        journalEntries: [makeJournalEntry()],
      })
    );
    expect(counts).toEqual({ collection: 2, journal: 1, customGames: 0 });
  });
});

describe("decideAccountSwitch", () => {
  const base = {
    newUid: "uid-new",
    lastUid: null,
    libraryOwnerUid: null,
    localLibraryEmpty: false,
  };

  it("empty local library always proceeds (nothing to protect)", () => {
    expect(
      decideAccountSwitch({ ...base, localLibraryEmpty: true })
    ).toEqual({ action: "proceed", reason: "empty-local" });
    expect(
      decideAccountSwitch({
        ...base,
        localLibraryEmpty: true,
        libraryOwnerUid: "uid-other",
        lastUid: "uid-other",
      })
    ).toEqual({ action: "proceed", reason: "empty-local" });
  });

  it("same owner proceeds with normal sync", () => {
    expect(
      decideAccountSwitch({
        ...base,
        libraryOwnerUid: "uid-new",
        lastUid: "uid-new",
      })
    ).toEqual({ action: "proceed", reason: "same-owner" });
  });

  it("different owner with data prompts — never silent merge", () => {
    expect(
      decideAccountSwitch({
        ...base,
        libraryOwnerUid: "uid-other",
        lastUid: "uid-other",
      })
    ).toEqual({ action: "prompt", reason: "different-owner" });
  });

  it("unknown owner with data prompts (legacy / kept-after-delete)", () => {
    expect(decideAccountSwitch(base)).toEqual({
      action: "prompt",
      reason: "unknown-owner",
    });
  });

  it("lastUid alone never authorises a merge without ownership", () => {
    expect(
      decideAccountSwitch({ ...base, lastUid: "uid-new" })
    ).toEqual({ action: "prompt", reason: "unknown-owner" });
    expect(
      decideAccountSwitch({ ...base, lastUid: "uid-other" })
    ).toEqual({ action: "prompt", reason: "unknown-owner" });
  });

  it("owner match wins even if lastUid differs", () => {
    expect(
      decideAccountSwitch({
        ...base,
        libraryOwnerUid: "uid-new",
        lastUid: "uid-other",
      })
    ).toEqual({ action: "proceed", reason: "same-owner" });
  });
});

describe("account ownership persistence", () => {
  it("remember + clear round-trip (delete clears lastUid and owner)", () => {
    const storage = createLocalStorageMock();
    expect(readLastUid(storage)).toBeNull();
    expect(readLibraryOwnerUid(storage)).toBeNull();
    rememberAccountOwnership("uid-1", storage);
    expect(readLastUid(storage)).toBe("uid-1");
    expect(readLibraryOwnerUid(storage)).toBe("uid-1");
    clearAccountOwnership(storage);
    expect(readLastUid(storage)).toBeNull();
    expect(readLibraryOwnerUid(storage)).toBeNull();
  });

  it("blank stored values read as unknown owner", () => {
    const storage = createLocalStorageMock();
    storage.setItem("gamevault-library-owner-uid", "   ");
    expect(readLibraryOwnerUid(storage)).toBeNull();
  });
});

describe("reset guard", () => {
  it("pre-reset snapshots are ignored, at/after apply", () => {
    expect(shouldApplyRemoteAfterReset(100, 200)).toBe(false);
    expect(shouldApplyRemoteAfterReset(200, 200)).toBe(true);
    expect(shouldApplyRemoteAfterReset(300, 200)).toBe(true);
    expect(shouldApplyRemoteAfterReset(0, 0)).toBe(true);
  });

  it("guard only applies to the account that reset", () => {
    const guard = { guardAt: 1000, libraryOwnerUid: "uid-a", lastUid: "uid-a" };
    expect(
      effectiveResetGuardAt({ ...guard, guardUid: "uid-a", uid: "uid-a" })
    ).toBe(1000);
    // Different account signing in: guard must not wipe their cloud.
    expect(
      effectiveResetGuardAt({ ...guard, guardUid: "uid-a", uid: "uid-b" })
    ).toBe(0);
  });

  it("legacy guard without uid needs known owner/last match", () => {
    expect(
      effectiveResetGuardAt({
        guardAt: 1000,
        guardUid: null,
        uid: "uid-a",
        libraryOwnerUid: "uid-a",
        lastUid: null,
      })
    ).toBe(1000);
    expect(
      effectiveResetGuardAt({
        guardAt: 1000,
        guardUid: null,
        uid: "uid-b",
        libraryOwnerUid: "uid-a",
        lastUid: "uid-a",
      })
    ).toBe(0);
    expect(
      effectiveResetGuardAt({
        guardAt: 0,
        guardUid: null,
        uid: "uid-a",
        libraryOwnerUid: null,
        lastUid: null,
      })
    ).toBe(0);
  });
});

describe("decideRemoteApply (live sync merge decisions)", () => {
  const base = {
    localJson: "local",
    remoteJson: "remote",
    lastSyncedJson: "local",
    remoteUpdatedAt: 500,
    resetGuardAt: 0,
  };

  it("stale pre-reset snapshot is ignored even if it differs", () => {
    expect(
      decideRemoteApply({ ...base, remoteUpdatedAt: 100, resetGuardAt: 200 })
    ).toBe("ignore-stale-after-reset");
  });

  it("identical copies are already synced", () => {
    expect(
      decideRemoteApply({ ...base, remoteJson: "local" })
    ).toBe("already-synced");
  });

  it("clean local takes remote as-is (deletions propagate)", () => {
    expect(decideRemoteApply(base)).toBe("apply-remote");
  });

  it("both sides changed union-merges", () => {
    expect(
      decideRemoteApply({ ...base, lastSyncedJson: "older" })
    ).toBe("merge-both-changed");
    expect(
      decideRemoteApply({ ...base, lastSyncedJson: null })
    ).toBe("merge-both-changed");
  });

  it("merge result keeps both sides (start-fresh is the only replace)", () => {
    const local = makePayload({ collectionIds: ["local-game"] });
    const remote = makePayload({ collectionIds: ["cloud-game"] });
    expect(mergeVaultData(local, remote).collectionIds).toEqual([
      "local-game",
      "cloud-game",
    ]);
    // Start-fresh semantics: cloud replaces local wholesale.
    const fresh = remote;
    expect(fresh.collectionIds).toEqual(["cloud-game"]);
    expect(isLibraryEmpty(createEmptyVaultData())).toBe(true);
  });
});

describe("error log", () => {
  it("caps at 20, newest first", () => {
    let entries = [] as ReturnType<typeof appendErrorLog>;
    for (let i = 0; i < 30; i += 1) {
      entries = appendErrorLog(entries, {
        at: 1000 + i * 10_000,
        kind: "error",
        message: `boom ${i}`,
      });
    }
    expect(entries).toHaveLength(ERROR_LOG_CAP);
    expect(entries[0].message).toBe("boom 29");
    expect(entries[ERROR_LOG_CAP - 1].message).toBe("boom 10");
  });

  it("dedupes identical consecutive errors within 5s", () => {
    const first = appendErrorLog([], { at: 1000, kind: "error", message: "x" });
    const again = appendErrorLog(first, { at: 2000, kind: "error", message: "x" });
    expect(again).toHaveLength(1);
    const later = appendErrorLog(first, { at: 9000, kind: "error", message: "x" });
    expect(later).toHaveLength(2);
  });

  it("sanitizes malformed entries and truncates long text", () => {
    expect(sanitizeErrorLogEntry(null)).toBeNull();
    expect(sanitizeErrorLogEntry({ at: "nope", message: "x" })).toBeNull();
    expect(sanitizeErrorLogEntry({ at: 5, message: "  " })).toBeNull();
    const long = sanitizeErrorLogEntry({
      at: 5,
      kind: "error",
      message: "m".repeat(1000),
      stack: "s".repeat(2000),
    });
    expect(long?.message.length).toBeLessThanOrEqual(301);
    expect(long?.stack?.length).toBeLessThanOrEqual(601);
  });

  it("records, reads back and clears via storage", () => {
    const storage = createLocalStorageMock();
    recordError("unhandledrejection", new Error("kaput"), storage, 1234);
    const entries = readErrorLog(storage);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      at: 1234,
      kind: "unhandledrejection",
      message: "kaput",
    });
    clearErrorLog(storage);
    expect(readErrorLog(storage)).toEqual([]);
  });

  it("corrupt stored log reads as empty, record never throws on full storage", () => {
    const storage = createLocalStorageMock();
    storage.setItem("gamevault-error-log", "{broken");
    expect(readErrorLog(storage)).toEqual([]);
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => undefined,
    };
    expect(() => recordError("error", new Error("x"), full)).not.toThrow();
  });
});

describe("storage write failures are surfaced", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("classifies quota errors across browsers", () => {
    expect(isQuotaExceededError({ name: "QuotaExceededError" })).toBe(true);
    expect(isQuotaExceededError({ name: "NS_ERROR_DOM_QUOTA_REACHED" })).toBe(true);
    expect(isQuotaExceededError({ code: 22 })).toBe(true);
    expect(isQuotaExceededError(new Error("storage quota exceeded"))).toBe(true);
    expect(isQuotaExceededError(new Error("nope"))).toBe(false);
    expect(isQuotaExceededError(null)).toBe(false);
  });

  it("persist failure notifies subscribers with quota flag", () => {
    const quota = new Error("quota exceeded");
    quota.name = "QuotaExceededError";
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw quota;
      },
      removeItem: () => undefined,
    });
    const seen: StorageWriteError[] = [];
    const unsubscribe = onStorageWriteError((error) => seen.push(error));
    try {
      expect(persistVaultData(makePayload({ collectionIds: ["hades"] }))).toBe(
        false
      );
    } finally {
      unsubscribe();
      vi.unstubAllGlobals();
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0].isQuota).toBe(true);
    expect(seen[0].errorName).toBe("QuotaExceededError");
  });

  it("successful persist does not notify", () => {
    const storage = createLocalStorageMock();
    vi.stubGlobal("localStorage", storage);
    const seen: StorageWriteError[] = [];
    const unsubscribe = onStorageWriteError((error) => seen.push(error));
    try {
      expect(persistVaultData(makePayload())).toBe(true);
    } finally {
      unsubscribe();
      vi.unstubAllGlobals();
    }
    expect(seen).toEqual([]);
  });
});

describe("api rate limiting", () => {
  it("allows up to the limit per IP per endpoint, then blocks", () => {
    const store = new Map();
    const now = 1_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX; i += 1) {
      expect(
        checkRateLimit("search", "1.2.3.4", now + i, { store }).allowed
      ).toBe(true);
    }
    const blocked = checkRateLimit("search", "1.2.3.4", now + RATE_LIMIT_MAX, {
      store,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // Different IP and different endpoint have their own buckets.
    expect(checkRateLimit("search", "5.6.7.8", now, { store }).allowed).toBe(true);
    expect(checkRateLimit("artwork", "1.2.3.4", now, { store }).allowed).toBe(true);
    // Window slides: after a minute the same IP is allowed again.
    expect(
      checkRateLimit("search", "1.2.3.4", now + 61_000, { store }).allowed
    ).toBe(true);
  });

  it("reads the client IP from x-forwarded-for first hop", () => {
    expect(
      clientIp({ headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } })
    ).toBe("1.2.3.4");
    expect(clientIp({ headers: {}, socket: { remoteAddress: "9.9.9.9" } })).toBe(
      "9.9.9.9"
    );
    expect(clientIp({ headers: {} })).toBe("unknown");
  });

  it("enforceRateLimit answers 429 JSON with Retry-After when over", () => {
    const headers: Record<string, string> = {};
    let status = 0;
    let body: unknown = null;
    const res = {
      setHeader: (key: string, value: string) => {
        headers[key] = value;
      },
      status: (code: number) => {
        status = code;
        return {
          json: (payload: unknown) => {
            body = payload;
          },
        };
      },
    };
    const req = { headers: { "x-forwarded-for": "203.0.113.99" } };
    // Unique endpoint name so the shared in-memory store starts empty.
    const endpoint = `test-${Date.now()}`;
    for (let i = 0; i < RATE_LIMIT_MAX; i += 1) {
      expect(enforceRateLimit(req, res, endpoint, { items: [] })).toBe(true);
    }
    expect(enforceRateLimit(req, res, endpoint, { items: [] })).toBe(false);
    expect(status).toBe(429);
    expect(headers["Retry-After"]).toBeTruthy();
    expect(body).toMatchObject({ code: "rate_limited", items: [] });
  });
});
