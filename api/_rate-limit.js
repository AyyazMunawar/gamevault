// Best-effort in-memory rate limiting for the Steam proxy endpoints.
//
// Serverless honesty note: this counter lives in one function
// instance's memory. Vercel may run several instances (and recycles
// them), so the effective limit is per-instance, not a hard global
// cap. It still blunts runaway clients and casual abuse of the Steam
// proxies; a strict limit would need shared storage (e.g. Upstash /
// Vercel KV) which this personal app deliberately does not require.
//
// Default: 60 requests / minute / IP / endpoint. Over the limit the
// handler answers 429 with a JSON error and Retry-After, and does not
// call Steam at all.

export const RATE_LIMIT_MAX = 60;
export const RATE_LIMIT_WINDOW_MS = 60_000;

// endpoint -> Map<ip, number[]> request timestamps inside the window.
const buckets = new Map();

/** First hop of x-forwarded-for (Vercel sets it), else socket address. */
export function clientIp(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(",")[0].trim();
  }
  return req?.socket?.remoteAddress || req?.connection?.remoteAddress || "unknown";
}

/**
 * Pure-ish limiter core (injectable clock/store for tests).
 * Returns { allowed, remaining, retryAfterSeconds }.
 */
export function checkRateLimit(
  endpoint,
  ip,
  now = Date.now(),
  { max = RATE_LIMIT_MAX, windowMs = RATE_LIMIT_WINDOW_MS, store = buckets } = {}
) {
  let perIp = store.get(endpoint);
  if (!perIp) {
    perIp = new Map();
    store.set(endpoint, perIp);
  }
  const cutoff = now - windowMs;
  const hits = (perIp.get(ip) || []).filter((at) => at > cutoff);
  if (hits.length >= max) {
    perIp.set(ip, hits);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((hits[0] + windowMs - now) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  hits.push(now);
  perIp.set(ip, hits);
  // Opportunistic cleanup so a long-lived instance does not grow
  // unboundedly with one-off IPs.
  if (perIp.size > 5000) {
    for (const [key, stamps] of perIp) {
      if (stamps.every((at) => at <= cutoff)) perIp.delete(key);
    }
  }
  return { allowed: true, remaining: max - hits.length, retryAfterSeconds: 0 };
}

/**
 * Apply the limit for a handler. Returns true when the request may
 * proceed; when false, a 429 JSON response has already been sent.
 * `extra` fields are merged into the 429 body so each endpoint keeps
 * its usual response shape (e.g. { items: [] }).
 */
export function enforceRateLimit(req, res, endpoint, extra = {}) {
  const result = checkRateLimit(endpoint, clientIp(req));
  res.setHeader("X-RateLimit-Limit", String(RATE_LIMIT_MAX));
  res.setHeader("X-RateLimit-Remaining", String(result.remaining));
  if (result.allowed) return true;
  res.setHeader("Retry-After", String(result.retryAfterSeconds));
  res.setHeader("Cache-Control", "no-store");
  res.status(429).json({
    error: "Too many requests. Please wait a minute and try again.",
    code: "rate_limited",
    retryAfterSeconds: result.retryAfterSeconds,
    ...extra,
  });
  return false;
}

/** Test helper: forget all counters. */
export function resetRateLimits() {
  buckets.clear();
}
