// Vercel serverless proxy for Steam store prices.
// GET /api/price?appId=1245620 ->
//   { price: { isFree, currency, initial, final, discountPercent,
//              initialFormatted, finalFormatted, region } | null }
// Amounts are minor units (paisa/cents). Region: Pakistan (cc=PK,
// prices in PKR) is tried first; if Steam returns no price there
// (region pricing missing / blocked), fall back to cc=US (USD). The
// response says which region actually answered so the UI never
// mislabels a currency. Cached 6h at the edge.

import { enforceRateLimit } from "./_rate-limit.js";
import { parseSteamPrice } from "./_price.js";

async function fetchPrice(appId, cc) {
  const upstream = await fetch(
    `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=${cc}&filters=price_overview,basic`,
    {
      headers: { "User-Agent": "GameVault/1.0 (+https://gamevault-liard.vercel.app)" },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!upstream.ok) return null;
  return parseSteamPrice(await upstream.json(), appId);
}

export default async function handler(req, res) {
  if (!enforceRateLimit(req, res, "price", { price: null })) return;
  const appId = String(req.query?.appId ?? "");
  if (!/^\d{1,10}$/.test(appId)) {
    res.status(400).json({ error: "appId must be numeric", price: null });
    return;
  }

  let price = null;
  let region = null;
  try {
    price = await fetchPrice(appId, "PK");
    if (price) region = "PK";
  } catch {
    price = null;
  }
  if (!price) {
    try {
      price = await fetchPrice(appId, "US");
      if (price) region = "US";
    } catch {
      price = null;
    }
  }

  res.setHeader(
    "Cache-Control",
    price
      ? "public, s-maxage=21600, stale-while-revalidate=86400"
      : "public, s-maxage=3600, stale-while-revalidate=86400"
  );
  res.status(200).json({ price: price ? { ...price, region } : null });
}
