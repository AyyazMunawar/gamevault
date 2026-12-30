import type { Game } from "../types/gamevault";
import { formatCompactCount } from "../utils/analytics";
import {
  displayDeveloper,
  displayPublisher,
} from "../utils/catalogDisplay";

export const FEATURED_GAME_IDS: string[] = [
  "elden-ring",
  "baldurs-gate-3",
  "red-dead-redemption-2",
  "hades",
  "steam-2358720", // Black Myth: Wukong
  "steam-413150", // Stardew Valley
];

export const GENRE_OPTIONS: string[] = [
  "All Games",
  "Action",
  "Adventure",
  "RPG",
  "Shooter",
  "Horror",
  "Strategy",
  "Platformer",
  "Simulation",
  "Racing",
  "Sports",
  "Indie",
];

interface CompactCatalogRow {
  a: number; // Steam App ID
  t: string; // Title
  g: string; // Genre
  y: number; // Release year
  r: number; // Star rating
  c: number; // Total community reviews
  d: string; // Developer
  p: string; // Publisher
}

const PUBLISHERS_BY_ID: Record<string, string> = {
  "red-dead-redemption-2": "Rockstar Games",
  "bioshock-infinite": "2K Games",
  "the-witcher-3": "CD PROJEKT RED",
  "grand-theft-auto-v": "Rockstar Games",
  "batman-arkham-city": "Warner Bros. Interactive Entertainment",
  "far-cry-3": "Ubisoft",
  "elden-ring": "Bandai Namco Entertainment",
  hades: "Supergiant Games",
  "hollow-knight": "Team Cherry",
  "portal-2": "Valve",
  "resident-evil-2": "CAPCOM",
  "dead-space": "Electronic Arts",
  "cyberpunk-2077": "CD PROJEKT RED",
  "baldurs-gate-3": "Larian Studios",
  sekiro: "Activision",
  "god-of-war": "Sony Interactive Entertainment",
  "forza-horizon-5": "Xbox Game Studios",
  "civilization-vi": "2K Games",
  "doom-eternal": "Bethesda Softworks",
  "ori-and-the-blind-forest": "Xbox Game Studios",
  celeste: "Maddy Makes Games",
  stray: "Annapurna Interactive",
  "it-takes-two": "Electronic Arts",
  "assassins-creed-odyssey": "Ubisoft",
  "monster-hunter-world": "CAPCOM",
  "resident-evil-4": "CAPCOM",
  "dirt-rally-2-0": "Codemasters",
  "rocket-league": "Psyonix",
  "age-of-empires-iv": "Xbox Game Studios",
};

const RAW_CURATED_GAMES: Omit<Game, "publisher" | "platforms" | "steamAppId" | "headerImage">[] = [
  {
    id: "red-dead-redemption-2",
    title: "Red Dead Redemption 2",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1174180/library_600x900_2x.jpg",
    releaseYear: 2018,
    genre: "Action",
    rating: 4.9,
    reviewCount: 642000,
    status: "playing",
    progress: 64,
    hoursPlayed: 82,
    dateAdded: "",
    developer: "Rockstar Games",
    description:
      "Arthur Morgan and the Van der Linde gang are outlaws on the run across a vast and living American frontier.",
    inCollection: true,
  },
  {
    id: "bioshock-infinite",
    title: "BioShock Infinite",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/8870/library_600x900_2x.jpg",
    releaseYear: 2013,
    genre: "Shooter",
    rating: 4.8,
    reviewCount: 148000,
    status: "completed",
    progress: 100,
    hoursPlayed: 22,
    dateAdded: "",
    developer: "Irrational Games",
    description:
      "Booker DeWitt enters the floating city of Columbia to rescue a mysterious woman from its impossible rulers.",
    inCollection: true,
  },
  {
    id: "the-witcher-3",
    title: "The Witcher 3: Wild Hunt",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/292030/library_600x900_2x.jpg",
    releaseYear: 2015,
    genre: "RPG",
    rating: 4.9,
    reviewCount: 785000,
    status: "backlog",
    progress: 28,
    hoursPlayed: 18,
    dateAdded: "",
    developer: "CD PROJEKT RED",
    description:
      "Become Geralt of Rivia, a professional monster hunter, and search a war-torn world for a child of prophecy.",
    inCollection: true,
  },
  {
    id: "grand-theft-auto-v",
    title: "Grand Theft Auto V",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/271590/library_600x900_2x.jpg",
    releaseYear: 2013,
    genre: "Action",
    rating: 4.7,
    reviewCount: 1820000,
    status: "completed",
    progress: 100,
    hoursPlayed: 45,
    dateAdded: "",
    developer: "Rockstar Games",
    description:
      "Explore Los Santos through the intersecting stories of three very different criminals.",
    inCollection: true,
  },
  {
    id: "batman-arkham-city",
    title: "Batman: Arkham City",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/200260/library_600x900_2x.jpg",
    releaseYear: 2011,
    genre: "Action",
    rating: 4.8,
    reviewCount: 74000,
    status: "completed",
    progress: 100,
    hoursPlayed: 31,
    dateAdded: "",
    developer: "Rocksteady Studios",
    description:
      "Step into the shadows of Arkham City and become Batman in the definitive Gotham adventure.",
    inCollection: true,
  },
  {
    id: "far-cry-3",
    title: "Far Cry 3",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/220240/library_600x900_2x.jpg",
    releaseYear: 2012,
    genre: "Action",
    rating: 4.6,
    reviewCount: 112000,
    status: "backlog",
    progress: 36,
    hoursPlayed: 8,
    dateAdded: "",
    developer: "Ubisoft Montreal",
    description:
      "Survive a lawless tropical island where every choice shapes your fight for freedom.",
    inCollection: true,
  },
  {
    id: "elden-ring",
    title: "Elden Ring",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/library_600x900_2x.jpg",
    releaseYear: 2022,
    genre: "RPG",
    rating: 4.9,
    reviewCount: 765000,
    status: "playing",
    progress: 38,
    hoursPlayed: 40,
    dateAdded: "",
    developer: "FromSoftware",
    description:
      "Enter the Lands Between and seek the Elden Ring in a sprawling dark-fantasy world.",
    inCollection: true,
  },
  {
    id: "hades",
    title: "Hades",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1145360/library_600x900_2x.jpg",
    releaseYear: 2020,
    genre: "Action",
    rating: 4.9,
    reviewCount: 274000,
    status: "backlog",
    progress: 12,
    hoursPlayed: 5,
    dateAdded: "",
    developer: "Supergiant Games",
    description:
      "Defy the god of the dead as you hack and slash your way out of the Underworld.",
    inCollection: true,
  },
  {
    id: "hollow-knight",
    title: "Hollow Knight",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/367520/library_600x900_2x.jpg",
    releaseYear: 2017,
    genre: "Platformer",
    rating: 4.9,
    reviewCount: 365000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Team Cherry",
    description:
      "Descend into a hauntingly beautiful kingdom of insects and heroes beneath the fading town of Dirtmouth.",
    inCollection: false,
  },
  {
    id: "portal-2",
    title: "Portal 2",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/620/library_600x900_2x.jpg",
    releaseYear: 2011,
    genre: "Strategy",
    rating: 4.9,
    reviewCount: 412000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Valve",
    description:
      "Use a highly experimental portal device to solve puzzles in a darkly comic science facility.",
    inCollection: false,
  },
  {
    id: "resident-evil-2",
    title: "Resident Evil 2",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/883710/library_600x900_2x.jpg",
    releaseYear: 2019,
    genre: "Horror",
    rating: 4.8,
    reviewCount: 162000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "CAPCOM",
    description:
      "Raccoon City is overrun. Navigate its ruined police station and survive a modern horror classic.",
    inCollection: false,
  },
  {
    id: "dead-space",
    title: "Dead Space",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1693980/library_600x900_2x.jpg",
    releaseYear: 2023,
    genre: "Horror",
    rating: 4.7,
    reviewCount: 54000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Motive Studio",
    description:
      "Engineer Isaac Clarke fights through the abandoned USG Ishimura in a faithful sci-fi horror remake.",
    inCollection: false,
  },
  {
    id: "cyberpunk-2077",
    title: "Cyberpunk 2077",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/library_600x900_2x.jpg",
    releaseYear: 2020,
    genre: "RPG",
    rating: 4.7,
    reviewCount: 745000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "CD PROJEKT RED",
    description:
      "Become a cyberpunk mercenary in Night City, a metropolis obsessed with power, glamour, and body modification.",
    inCollection: false,
  },
  {
    id: "baldurs-gate-3",
    title: "Baldur's Gate 3",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1086940/library_600x900_2x.jpg",
    releaseYear: 2023,
    genre: "RPG",
    rating: 4.9,
    reviewCount: 684000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Larian Studios",
    description:
      "Gather your party and return to the Forgotten Realms in a story-rich adventure shaped by every decision.",
    inCollection: false,
  },
  {
    id: "sekiro",
    title: "Sekiro: Shadows Die Twice",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/814380/library_600x900_2x.jpg",
    releaseYear: 2019,
    genre: "Action",
    rating: 4.9,
    reviewCount: 256000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "FromSoftware",
    description:
      "Carve a path through Sengoku-era Japan as a shinobi bound to protect a young lord.",
    inCollection: false,
  },
  {
    id: "god-of-war",
    title: "God of War",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1593500/library_600x900_2x.jpg",
    releaseYear: 2018,
    genre: "Adventure",
    rating: 4.9,
    reviewCount: 138000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Santa Monica Studio",
    description:
      "Kratos and Atreus journey through a world of gods and monsters in a deeply personal Norse saga.",
    inCollection: false,
  },
  {
    id: "forza-horizon-5",
    title: "Forza Horizon 5",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1551360/library_600x900_2x.jpg",
    releaseYear: 2021,
    genre: "Racing",
    rating: 4.6,
    reviewCount: 218000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Playground Games",
    description:
      "Race across the vibrant landscapes of Mexico in the ultimate open-world driving experience.",
    inCollection: false,
  },
  {
    id: "civilization-vi",
    title: "Civilization VI",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/289070/library_600x900_2x.jpg",
    releaseYear: 2016,
    genre: "Strategy",
    rating: 4.7,
    reviewCount: 284000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Firaxis Games",
    description:
      "Build an empire to stand the test of time through exploration, diplomacy, and strategic conquest.",
    inCollection: false,
  },
  {
    id: "doom-eternal",
    title: "DOOM Eternal",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/782330/library_600x900_2x.jpg",
    releaseYear: 2020,
    genre: "Shooter",
    rating: 4.8,
    reviewCount: 206000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "id Software",
    description:
      "Rip and tear through Hell's armies with relentless speed, precision, and an arsenal built for demons.",
    inCollection: false,
  },
  {
    id: "ori-and-the-blind-forest",
    title: "Ori and the Blind Forest",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/261570/library_600x900_2x.jpg",
    releaseYear: 2015,
    genre: "Platformer",
    rating: 4.8,
    reviewCount: 68000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Moon Studios",
    description:
      "A guardian spirit embarks on a heartfelt journey to restore light to a forest in decay.",
    inCollection: false,
  },
  {
    id: "celeste",
    title: "Celeste",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/504230/library_600x900_2x.jpg",
    releaseYear: 2018,
    genre: "Platformer",
    rating: 4.9,
    reviewCount: 118000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Maddy Makes Games",
    description:
      "Help Madeline reach the summit of Celeste Mountain in a precise and intimate platforming adventure.",
    inCollection: false,
  },
  {
    id: "stray",
    title: "Stray",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1332010/library_600x900_2x.jpg",
    releaseYear: 2022,
    genre: "Adventure",
    rating: 4.8,
    reviewCount: 145000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "BlueTwelve Studio",
    description:
      "Lost and alone, a stray cat unravels an ancient mystery in a decaying cybercity.",
    inCollection: false,
  },
  {
    id: "it-takes-two",
    title: "It Takes Two",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1426210/library_600x900_2x.jpg",
    releaseYear: 2021,
    genre: "Adventure",
    rating: 4.9,
    reviewCount: 214000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Hazelight Studios",
    description:
      "A genre-bending co-op adventure built purely for two, where cooperation is the only way forward.",
    inCollection: false,
  },
  {
    id: "assassins-creed-odyssey",
    title: "Assassin's Creed Odyssey",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/812140/library_600x900_2x.jpg",
    releaseYear: 2018,
    genre: "Adventure",
    rating: 4.6,
    reviewCount: 158000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Ubisoft Quebec",
    description:
      "Write your own legendary odyssey across an ancient Greece shaped by your choices.",
    inCollection: false,
  },
  {
    id: "monster-hunter-world",
    title: "Monster Hunter: World",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/582010/library_600x900_2x.jpg",
    releaseYear: 2018,
    genre: "Action",
    rating: 4.7,
    reviewCount: 412000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "CAPCOM",
    description:
      "Track and hunt colossal monsters in a living ecosystem where every encounter becomes a hunt.",
    inCollection: false,
  },
  {
    id: "resident-evil-4",
    title: "Resident Evil 4",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/2050650/library_600x900_2x.jpg",
    releaseYear: 2023,
    genre: "Horror",
    rating: 4.9,
    reviewCount: 136000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "CAPCOM",
    description:
      "Leon S. Kennedy heads into rural Europe to rescue the president's daughter in a reimagined survival horror classic.",
    inCollection: false,
  },
  {
    id: "dirt-rally-2-0",
    title: "DiRT Rally 2.0",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/690790/library_600x900_2x.jpg",
    releaseYear: 2019,
    genre: "Racing",
    rating: 4.6,
    reviewCount: 52000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Codemasters",
    description:
      "Master authentic rally stages across the world with precision driving and high-stakes competition.",
    inCollection: false,
  },
  {
    id: "rocket-league",
    title: "Rocket League",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/252950/library_600x900_2x.jpg",
    releaseYear: 2015,
    genre: "Sports",
    rating: 4.7,
    reviewCount: 492000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Psyonix",
    description:
      "Football meets rocket-powered cars in a competitive sport that is easy to learn and hard to master.",
    inCollection: false,
  },
  {
    id: "age-of-empires-iv",
    title: "Age of Empires IV",
    cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/1466860/library_600x900_2x.jpg",
    releaseYear: 2021,
    genre: "Strategy",
    rating: 4.5,
    reviewCount: 68000,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    dateAdded: "",
    developer: "Relic Entertainment",
    description:
      "Build civilizations, command armies, and shape the medieval world across defining historical campaigns.",
    inCollection: false,
  },
];

/**
 * Factual catalog blurb built only from fields the snapshot actually
 * knows. Placeholder studios are never named, and games with no
 * review data make no rating/review claim at all.
 */
export function buildCatalogDescription(row: {
  t: string;
  g: string;
  y: number;
  r: number;
  c: number;
  d: string;
  p: string;
}): string {
  const developer = displayDeveloper(row.d);
  const publisher = displayPublisher(row.p);
  const studio =
    developer && publisher && developer !== publisher
      ? ` Developed by ${developer} and published by ${publisher}.`
      : developer
        ? ` Developed by ${developer}.`
        : publisher
          ? ` Published by ${publisher}.`
          : "";
  const article = /^[aeiou]/i.test(row.g) || row.g === "RPG" ? "an" : "a";
  const base = `${row.t} is ${article} ${row.g} game released in ${row.y} for PC.${studio}`;
  if (!row.c) return base;
  return `${base} Rated ★ ${row.r.toFixed(1)} across ${formatCompactCount(
    row.c
  )} player reviews on Steam.`;
}

const CURATED_GAMES: Game[] = RAW_CURATED_GAMES.map((game) => {
  const appId = Number(game.cover.match(/apps\/(\d+)/)?.[1]) || undefined;
  return {
    ...game,
    steamAppId: appId,
    headerImage: appId
      ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`
      : game.cover,
    publisher: PUBLISHERS_BY_ID[game.id] || game.developer,
    // Steam catalog snapshot: PC is the only platform this data
    // actually verifies, so it is the only one claimed.
    platforms: ["PC"],
  };
});

function mapCatalogRow(row: CompactCatalogRow): Game {
  return {
    id: `steam-${row.a}`,
    title: row.t,
    steamAppId: row.a,
    reviewCount: row.c,
    cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${row.a}/library_600x900_2x.jpg`,
    headerImage: `https://cdn.cloudflare.steamstatic.com/steam/apps/${row.a}/header.jpg`,
    releaseYear: row.y,
    genre: row.g,
    rating: row.r,
    status: "catalog",
    progress: 0,
    hoursPlayed: 0,
    // Not in the user's collection: no added date exists. Empty
    // means unknown; "recently added" sorts use collection order.
    dateAdded: "",
    developer: row.d,
    publisher: row.p,
    platforms: ["PC"],
    description: buildCatalogDescription(row),
    inCollection: false,
  };
}

/**
 * Curated games ship in the main bundle so the app renders instantly.
 * The full 5,300+ game catalog lives in a separate chunk that is
 * fetched in the background after first paint (see loadCatalogGames).
 */
export const CURATED_GAMES_LIST: Game[] = CURATED_GAMES;

let catalogPromise: Promise<Game[]> | null = null;

/** Load the full Steam catalog chunk once; subsequent calls reuse it. */
export function loadCatalogGames(): Promise<Game[]> {
  if (!catalogPromise) {
    catalogPromise = import("./catalogGames.json")
      .then((mod) => (mod.default as CompactCatalogRow[]).map(mapCatalogRow))
      .catch((error: unknown) => {
        // Allow a later retry instead of caching the failure forever.
        catalogPromise = null;
        throw error;
      });
  }
  return catalogPromise;
}
