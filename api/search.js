// Vercel serverless proxy for Steam store search.
// The built-in catalog is a snapshot, so games missing from it (new
// releases, delisted classics still searchable, long-tail titles) are
// found live via Steam. Steam sends no CORS headers, hence this proxy.
// GET /api/search?q=vice+city -> { items: [{id, name, tiny_image, price}] }

import { enforceRateLimit } from "./_rate-limit.js";

export default async function handler(req, res) {
  if (!enforceRateLimit(req, res, "search", { items: [] })) return;
  const q = String(req.query?.q ?? "").trim();
  if (q.length < 2 || q.length > 80) {
    res.status(400).json({ error: "q must be 2-80 characters", items: [] });
    return;
  }

  let items = [];
  try {
    const upstream = await fetch(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=en&cc=US`,
      {
        headers: { "User-Agent": "GameVault/1.0 (+https://gamevault-liard.vercel.app)" },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (upstream.ok) {
      const data = await upstream.json();
      if (Array.isArray(data?.items)) {
        items = data.items
          .filter(
            (item) =>
              Number.isInteger(item?.id) &&
              typeof item?.name === "string" &&
              item.name.trim().length > 0
          )
          .slice(0, 12)
          .map((item) => ({
            id: item.id,
            name: item.name,
            tiny_image:
              typeof item.tiny_image === "string" && item.tiny_image.startsWith("https://")
                ? item.tiny_image
                : null,
            price:
              item.price && typeof item.price.final === "number"
                ? { final: item.price.final, currency: String(item.price.currency || "USD") }
                : null,
          }));
      }
    }
  } catch {
    // Fall through with empty results; client shows local results only.
  }

  res.setHeader(
    "Cache-Control",
    items.length > 0
      ? "public, s-maxage=3600, stale-while-revalidate=86400"
      : "public, s-maxage=600, stale-while-revalidate=3600"
  );
  res.status(200).json({ items });
}
