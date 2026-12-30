// Vercel serverless proxy for a public Steam library (no API key).
// GET /api/steam-library?profile=<steamid64|vanity|profile URL>
//   -> { games: [{ appId, name, hours }], count, totalHours, profile }
//   -> { error, code } with 400 invalid_input / 403 profile_private /
//      404 profile_not_found / 502 upstream_error|upstream_blocked
//
// Steam's community XML feed (games/?tab=all&xml=1) only exposes the
// library when the profile AND game details are public, and Steam
// currently sign-in-walls that page for anonymous datacenter requests
// (verified 2026-12-30 against a public profile). If a STEAM_API_KEY
// env var is configured on the server, the official GetOwnedGames API
// is used instead; no key is ever asked from the user or sent to the
// browser. The upstream
// URL is built here from a strictly validated id/vanity, never taken
// from the caller, so this cannot be used as an open proxy (no SSRF).

import { enforceRateLimit } from "./_rate-limit.js";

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

/**
 * Parse the profile XML (?xml=1): resolves vanity -> steamID64 and
 * reports privacyState, so a private profile is distinguished from
 * Steam blocking the anonymous games page.
 */
export function parseSteamProfileXml(xml) {
  if (typeof xml !== "string" || !xml.trim()) {
    return { steamId64: null, privacyState: null, error: "profile_not_found" };
  }
  if (tagValue(xml, "error")) {
    return { steamId64: null, privacyState: null, error: "profile_not_found" };
  }
  const steamId64 = tagValue(xml, "steamID64");
  const privacyState = tagValue(xml, "privacyState");
  if (!steamId64 || !STEAM_ID_RE.test(steamId64)) {
    return { steamId64: null, privacyState, error: "profile_not_found" };
  }
  return { steamId64, privacyState, error: null };
}

/**
 * Fallback parser for the HTML games page, which embeds the library
 * as `var rgGames = [...]` (appid / name / hours_forever). Used when
 * Steam serves HTML instead of the XML feed.
 */
export function parseSteamGamesHtml(html) {
  if (typeof html !== "string") return { games: [], error: "upstream_blocked" };
  const match = html.match(/var rgGames\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) {
    const blocked =
      html.includes("Steam Community :: Sign In") ||
      html.includes("/login/home") ||
      html.includes("Sign in with account name");
    return { games: [], error: blocked ? "upstream_blocked" : "profile_private" };
  }
  let rows;
  try {
    rows = JSON.parse(match[1]);
  } catch {
    return { games: [], error: "upstream_blocked" };
  }
  if (!Array.isArray(rows)) return { games: [], error: "upstream_blocked" };
  const byAppId = new Map();
  for (const row of rows) {
    const appId = Number(row?.appid);
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    if (!Number.isInteger(appId) || appId <= 0 || !name) continue;
    const hours = Number(String(row?.hours_forever ?? "0").replace(/,/g, ""));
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


/**
 * Parse IPlayerService/GetOwnedGames JSON (playtime_forever is
 * minutes). An empty response object means game details are private.
 */
export function parseOwnedGamesResponse(data) {
  const games = data?.response?.games;
  if (!Array.isArray(games)) return { games: [], error: "profile_private" };
  const byAppId = new Map();
  for (const row of games) {
    const appId = Number(row?.appid);
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    if (!Number.isInteger(appId) || appId <= 0 || !name) continue;
    const minutes = Number(row?.playtime_forever);
    const hours =
      Number.isFinite(minutes) && minutes > 0
        ? Math.round((minutes / 60) * 10) / 10
        : 0;
    const existing = byAppId.get(appId);
    if (!existing || hours > existing.hours) {
      byAppId.set(appId, { appId, name, hours });
    }
  }
  return {
    games: [...byAppId.values()].sort(
      (a, b) => b.hours - a.hours || a.name.localeCompare(b.name)
    ),
    error: null,
  };
}

const BROWSER_HEADERS = {
  // Steam serves the anonymous games page to browsers but redirects
  // obvious bots to sign-in; identify as a desktop browser and pass
  // the age-gate cookies Steam itself sets.
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  Cookie: "birthtime=631152000; lastagecheckage=1-January-1990; wants_mature_content=1",
};

async function fetchSteamText(url) {
  const upstream = await fetch(url, {
    headers: BROWSER_HEADERS,
    signal: AbortSignal.timeout(10000),
  });
  return { status: upstream.status, ok: upstream.ok, text: await upstream.text() };
}

function sendError(res, status, code, error) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json({ error, code, games: [], count: 0 });
}

export default async function handler(req, res) {
  if (
    !enforceRateLimit(req, res, "steam-library", {
      games: [],
      count: 0,
    })
  )
    return;
  const profile = parseSteamProfileInput(String(req.query?.profile ?? ""));
  if (!profile) {
    sendError(
      res,
      400,
      "invalid_input",
      "Enter a Steam profile URL, vanity name, or 17-digit SteamID64."
    );
    return;
  }

  const profilePath =
    profile.kind === "steamid"
      ? `profiles/${profile.value}`
      : `id/${encodeURIComponent(profile.value)}`;

  // 1) Profile XML: existence + privacy + vanity resolution.
  let steamId64 = profile.kind === "steamid" ? profile.value : null;
  try {
    const profileRes = await fetchSteamText(
      `https://steamcommunity.com/${profilePath}/?xml=1`
    );
    if (profileRes.status === 404) {
      sendError(res, 404, "profile_not_found", "That Steam profile could not be found.");
      return;
    }
    if (profileRes.ok) {
      const parsed = parseSteamProfileXml(profileRes.text);
      if (parsed.error) {
        sendError(
          res,
          404,
          "profile_not_found",
          "That Steam profile could not be found, or it is private."
        );
        return;
      }
      steamId64 = parsed.steamId64;
      if (parsed.privacyState && parsed.privacyState !== "public") {
        sendError(
          res,
          403,
          "profile_private",
          "This Steam profile is not public, so the library cannot be read."
        );
        return;
      }
    }
  } catch {
    sendError(res, 502, "upstream_error", "Could not reach Steam. Try again in a minute.");
    return;
  }

  // 2) Official API when a server key is configured (see header).
  const apiKey = process.env.STEAM_API_KEY;
  if (apiKey && steamId64) {
    try {
      const apiRes = await fetch(
        `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId64}&include_appinfo=1&include_played_free_games=1&format=json`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (apiRes.ok) {
        const parsed = parseOwnedGamesResponse(await apiRes.json());
        if (parsed.error) {
          sendError(
            res,
            403,
            "profile_private",
            "This Steam profile's game details are not public, so the library cannot be read."
          );
          return;
        }
        const totalHours =
          Math.round(parsed.games.reduce((sum, g) => sum + g.hours, 0) * 10) / 10;
        res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=1800");
        res.status(200).json({
          games: parsed.games,
          count: parsed.games.length,
          totalHours,
          profile: { ...profile, steamId64 },
        });
        return;
      }
      // Fall through to the keyless feed on API errors.
    } catch {
      // Fall through to the keyless feed.
    }
  }

  // 3) Keyless games feed for the resolved profile.
  const gamesPath = steamId64 ? `profiles/${steamId64}` : profilePath;
  let body;
  try {
    const gamesRes = await fetchSteamText(
      `https://steamcommunity.com/${gamesPath}/games/?tab=all&xml=1`
    );
    if (gamesRes.status === 404) {
      sendError(res, 404, "profile_not_found", "That Steam profile could not be found.");
      return;
    }
    if (!gamesRes.ok) {
      sendError(
        res,
        502,
        "upstream_error",
        `Steam answered with HTTP ${gamesRes.status}. Try again in a minute.`
      );
      return;
    }
    body = gamesRes.text;
  } catch {
    sendError(res, 502, "upstream_error", "Could not reach Steam. Try again in a minute.");
    return;
  }

  let { games, error } = parseSteamGamesXml(body);
  if (error && !body.includes("<gamesList")) {
    // Steam sometimes serves the HTML games page (or a sign-in page)
    // instead of XML; try the embedded rgGames data before failing.
    const htmlResult = parseSteamGamesHtml(body);
    if (!htmlResult.error) {
      games = htmlResult.games;
      error = null;
    } else if (htmlResult.error === "upstream_blocked") {
      error = "upstream_blocked";
    }
  }

  if (error === "profile_private") {
    sendError(
      res,
      403,
      "profile_private",
      "This Steam profile's game details are not public, so the library cannot be read."
    );
    return;
  }
  if (error === "profile_not_found") {
    sendError(
      res,
      404,
      "profile_not_found",
      "That Steam profile could not be found, or its game details are private."
    );
    return;
  }
  if (error) {
    sendError(
      res,
      502,
      "upstream_blocked",
      "Steam is not serving this library to anonymous requests right now. Make sure the profile and game details are public, then try again in a few minutes."
    );
    return;
  }

  const totalHours =
    Math.round(games.reduce((sum, game) => sum + game.hours, 0) * 10) / 10;
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=1800"
  );
  res.status(200).json({
    games,
    count: games.length,
    totalHours,
    profile: { ...profile, steamId64 },
  });
}
