// Vercel serverless proxy for Steam store artwork.
// Some games (new/upcoming releases especially) have no artwork at the
// predictable CDN paths (library_600x900_2x.jpg, header.jpg, ...); their
// images live at hashed store_item_assets paths only discoverable via the
// store API. Steam sends no CORS headers, so the browser calls this proxy.
// GET /api/artwork?appId=5041260 -> { header, capsule, screenshots }

import { enforceRateLimit } from "./_rate-limit.js";

export default async function handler(req, res) {
  if (
    !enforceRateLimit(req, res, "artwork", {
      header: null,
      capsule: null,
      screenshots: [],
    })
  )
    return;
  const appId = String(req.query?.appId ?? "");
  if (!/^\d{1,10}$/.test(appId)) {
    res
      .status(400)
      .json({ error: "appId must be numeric", header: null, capsule: null, screenshots: [] });
    return;
  }

  let header = null;
  let capsule = null;
  let screenshots = [];
  let info = null;
  try {
    const upstream = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}`,
      {
        headers: { "User-Agent": "GameVault/1.0 (+https://gamevault-liard.vercel.app)" },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (upstream.ok) {
      const data = await upstream.json();
      const entry = data?.[appId];
      const basic = entry?.success ? entry?.data : null;
      if (basic) {
        if (typeof basic.header_image === "string" && basic.header_image.startsWith("https://")) {
          header = basic.header_image;
        }
        if (typeof basic.capsule_image === "string" && basic.capsule_image.startsWith("https://")) {
          capsule = basic.capsule_image;
        }
        if (Array.isArray(basic.screenshots)) {
          screenshots = basic.screenshots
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
        info = {
          name: typeof basic.name === "string" ? basic.name : null,
          genre:
            Array.isArray(basic.genres) && basic.genres[0]?.description
              ? String(basic.genres[0].description)
              : null,
          releaseYear: (() => {
            const year = Number(String(basic.release_date?.date || "").match(/\d{4}/)?.[0]);
            return year >= 1970 && year <= 2035 ? year : null;
          })(),
          developer: Array.isArray(basic.developers) ? basic.developers[0] || null : null,
          publisher: Array.isArray(basic.publishers) ? basic.publishers[0] || null : null,
          description:
            typeof basic.short_description === "string" ? basic.short_description : null,
        };
      }
    }
  } catch {
    // Fall through with empty artwork; client keeps its placeholder.
  }

  const found = Boolean(header || capsule || screenshots.length > 0);
  res.setHeader(
    "Cache-Control",
    found
      ? "public, s-maxage=86400, stale-while-revalidate=604800"
      : "public, s-maxage=3600, stale-while-revalidate=86400"
  );
  res.status(200).json({ header, capsule, screenshots, info });
}
