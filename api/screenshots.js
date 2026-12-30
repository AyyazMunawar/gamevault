// Vercel serverless proxy for Steam store screenshots.
// Steam's appdetails API sends no CORS headers, so the browser cannot
// call it directly. GET /api/screenshots?appId=730 ->
// { screenshots: [{ full, thumb }] } with 1920x1080 full images.

import { enforceRateLimit } from "./_rate-limit.js";

export default async function handler(req, res) {
  if (!enforceRateLimit(req, res, "screenshots", { screenshots: [] })) return;
  const appId = String(req.query?.appId ?? "");
  if (!/^\d{1,10}$/.test(appId)) {
    res.status(400).json({ error: "appId must be numeric", screenshots: [] });
    return;
  }

  let screenshots = [];
  try {
    const upstream = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=screenshots`,
      {
        headers: { "User-Agent": "GameVault/1.0 (+https://gamevault-liard.vercel.app)" },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (upstream.ok) {
      const data = await upstream.json();
      const entry = data?.[appId];
      const list = entry?.success ? entry?.data?.screenshots : null;
      if (Array.isArray(list)) {
        screenshots = list
          .filter(
            (shot) =>
              typeof shot?.path_full === "string" &&
              shot.path_full.startsWith("https://")
          )
          .map((shot) => ({
            full: shot.path_full,
            thumb:
              typeof shot.path_thumbnail === "string"
                ? shot.path_thumbnail
                : shot.path_full,
          }));
      }
    }
  } catch {
    screenshots = [];
  }

  // Screenshots rarely change; cache hard at the edge, serve stale while
  // revalidating. Empty results get a shorter cache in case Steam was
  // briefly unreachable or the game later gets store media.
  res.setHeader(
    "Cache-Control",
    screenshots.length > 0
      ? "public, s-maxage=86400, stale-while-revalidate=604800"
      : "public, s-maxage=3600, stale-while-revalidate=86400"
  );
  res.status(200).json({ screenshots });
}
