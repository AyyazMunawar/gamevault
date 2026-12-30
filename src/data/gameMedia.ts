import type { Game, GameMediaEntry } from "../types/gamevault";

export function getMediaForGame(game: Game): GameMediaEntry {
  const appId =
    game.steamAppId?.toString() || game.cover.match(/apps\/(\d+)/)?.[1];

  if (!appId) {
    return {
      screenshots: [{ src: game.cover, alt: `${game.title} cover artwork` }],
    };
  }

  return {
    appId,
    screenshots: [
      {
        src: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
        alt: `${game.title} key artwork`,
      },
      {
        src: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_616x353.jpg`,
        alt: `${game.title} promotional artwork`,
      },
      {
        src: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_hero.jpg`,
        alt: `${game.title} widescreen hero banner`,
      },
      {
        src: game.cover,
        alt: `${game.title} vertical box artwork`,
      },
    ],
  };
}
