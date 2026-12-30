import type { Game, GameMediaEntry } from "../types/gamevault";
import { steamCoverCandidates, steamWideCandidates } from "../utils/gameImages";

/**
 * Artwork-only gallery used as a fallback when a game has no real Steam
 * screenshots (custom games, age-gated titles, local dev without the
 * /api/screenshots function). DetailsPage replaces this with real
 * per-game screenshots when they load.
 */
export function getMediaForGame(game: Game): GameMediaEntry {
  const appId =
    game.steamAppId?.toString() || game.cover.match(/apps\/(\d+)/)?.[1];

  if (!appId) {
    return {
      screenshots: game.cover
        ? [{ src: game.cover, alt: `${game.title} cover artwork` }]
        : [],
    };
  }

  const [hero, capsule, header] = steamWideCandidates(appId);
  const [cover] = steamCoverCandidates(appId);
  return {
    appId,
    screenshots: [
      { src: hero, alt: `${game.title} widescreen hero banner` },
      { src: capsule, alt: `${game.title} promotional artwork` },
      { src: header, alt: `${game.title} key artwork` },
      { src: game.cover || cover, alt: `${game.title} vertical box artwork` },
    ],
  };
}
