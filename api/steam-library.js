// Vercel serverless proxy for a public Steam library (no API key).
// GET /api/steam-library?profile=<steamid64|vanity|profile URL>
//   -> { games: [{ appId, name, hours }], count, totalHours, profile }
//   -> { error, code } with 400 invalid_input / 403 profile_private /
//      404 profile_not_found / 502 upstream_error
//
// Steam's community XML feed (games/?tab=all&xml=1) only exposes the
// library when the profile AND game details are public. The upstream
// URL is built here from a strictly validated id/vanity, never taken
// from the caller, so this cannot be used as an open proxy (no SSRF).

const STEAM_ID_RE = /^\d{17}$/;
const VANITY_RE = /^[A-Za-z0-9_-]{2,32}$/;

/**
 * Parse user input into { kind: "steamid" | "vanity", value } or null.
 * Accepts a bare steamid64, a bare vanity name, or a full
 * steamcommunity.com profile URL (/profiles/<id>/... or /id/<vanity>/...).
 */
export function parseSteamProfileInput(raw) {
  if (typeof raw !== "string") return null;
  const input = raw.trim();
  if (!input || input.length > 200) return null;

  if (STEAM_ID_RE.test(input)) return { kind: "steamid", value: input };
  if (VANITY_RE.test(input)) return { kind: "vanity", value: input };

  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.hostname !== "steamcommunity.com" && url.hostname !== "www.steamcommunity.com") {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  if (parts[0] === "profiles" && STEAM_ID_RE.test(parts[1])) {
    return { kind: "steamid", value: parts[1] };
  }
  if (parts[0] === "id" && VANITY_RE.test(parts[1])) {
    return { kind: "vanity", value: parts[1] };
  }
  return null;
}

function decodeXmlEntities(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) =>
      String.fromCodePoint(parseInt(code, 16))
    )
    .replace(/&amp;/g, "&")
    .trim();
}

function tagValue(block, tag) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return match ? decodeXmlEntities(match[1]) : null;
}

/**
 * Parse Steam's games XML into { games, error }.
 * error is "profile_private" | "profile_not_found" | null.
 * Games are deduped by appId (max hours wins) and sorted by hours desc.
 */
export function parseSteamGamesXml(xml) {
  if (typeof xml !== "string" || !xml.trim()) {
    return { games: [], error: "profile_not_found" };
  }

  const errorText = tagValue(xml, "error");
  if (errorText) {
    // Steam answers private / friends-only libraries and unknown
    // profiles with the same generic error element; the wording is
    // the only signal available without an API key.
    const lower = errorText.toLowerCase();
    if (lower.includes("private") || lower.includes("not public")) {
      return { games: [], error: "profile_private" };
    }
    return { games: [], error: "profile_not_found" };
  }

  if (!xml.includes("<gamesList") && !xml.includes("<games>")) {
    // A profile page without a games list means game details are not
    // public (or the profile does not exist).
    return { games: [], error: "profile_private" };
  }

  const byAppId = new Map();
  const gameBlocks = xml.match(/<game>[\s\S]*?<\/game>/g) || [];
  for (const block of gameBlocks) {
    const appId = Number(tagValue(block, "appID"));
    const name = tagValue(block, "name");
    if (!Number.isInteger(appId) || appId <= 0 || !name) continue;
    const hoursRaw = tagValue(block, "hoursOnRecord");
    const hours = hoursRaw ? Number(hoursRaw.replace(/,/g, "")) : 0;
    const cleanHours = Number.isFinite(hours) && hours > 0 ? hours : 0;
    const existing = byAppId.get(appId);
    if (!existing || cleanHours > existing.hours) {
      byAppId.set(appId, { appId, name, hours: cleanHours });
    }
  }

  const games = [...byAppId.values()].sort(
    (a, b) => b.hours - a.hours || a.name.localeCompare(b.name)
  );
  return { games, error: null };
}

export default async function handler(req, res) {
  const profile = parseSteamProfileInput(String(req.query?.profile ?? ""));
  if (!profile) {
    res.status(400).json({
      error:
        "Enter a Steam profile URL, vanity name, or 17-digit SteamID64.",
      code: "invalid_input",
      games: [],
      count: 0,
    });
    return;
  }

  const upstreamUrl =
    profile.kind === "steamid"
      ? `https://steamcommunity.com/profiles/${profile.value}/games/?tab=all&xml=1`
      : `https://steamcommunity.com/id/${encodeURIComponent(profile.value)}/games/?tab=all&xml=1`;

  let xml;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": "GameVault/1.0 (+https://gamevault-liard.vercel.app)",
        Accept: "application/xml, text/xml",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (upstream.status === 404) {
      res.status(404).json({
        error: "That Steam profile could not be found.",
        code: "profile_not_found",
        games: [],
        count: 0,
      });
      return;
    }
    if (!upstream.ok) {
      res.status(502).json({
        error: `Steam answered with HTTP ${upstream.status}. Try again in a minute.`,
        code: "upstream_error",
        games: [],
        count: 0,
      });
      return;
    }
    xml = await upstream.text();
  } catch {
    res.status(502).json({
      error: "Could not reach Steam. Check the profile and try again.",
      code: "upstream_error",
      games: [],
      count: 0,
    });
    return;
  }

  const { games, error } = parseSteamGamesXml(xml);
  if (error === "profile_private") {
    res.setHeader("Cache-Control", "no-store");
    res.status(403).json({
      error:
        "This Steam profile's game details are not public, so the library cannot be read.",
      code: "profile_private",
      games: [],
      count: 0,
    });
    return;
  }
  if (error === "profile_not_found") {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).json({
      error:
        "That Steam profile could not be found, or its game details are private.",
      code: "profile_not_found",
      games: [],
      count: 0,
    });
    return;
  }

  const totalHours =
    Math.round(games.reduce((sum, game) => sum + game.hours, 0) * 10) / 10;
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=1800"
  );
  res.status(200).json({ games, count: games.length, totalHours, profile });
}
