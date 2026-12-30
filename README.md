# GameVault — Personal Gaming Library

**Live:** https://gamevault-liard.vercel.app

A personal gaming library web app: browse a Steam game catalog, build your collection, track progress and hours, rank games in tier lists, keep a gaming journal, and see statistics — offline-ready as an installable PWA, with optional Google sign-in and cloud sync across devices.

## Screenshots

| Overview | Explore |
| --- | --- |
| ![Overview](https://gamevault-liard.vercel.app/screenshots/overview.jpg) | ![Explore](https://gamevault-liard.vercel.app/screenshots/explore.jpg) |
| **Collection** | **Tier list** |
| ![Collection](https://gamevault-liard.vercel.app/screenshots/collection.jpg) | ![Tier list](https://gamevault-liard.vercel.app/screenshots/tierlist.jpg) |

![Game details](https://gamevault-liard.vercel.app/screenshots/details.jpg)

## Features

- **Explore** the game catalog with search, genre/decade/minimum-rating filters, and sorting (catalog loads lazily in the background, so first paint stays fast; the grid renders at most 120 cards at a time and cover art uses responsive `srcSet` so cards download the 600px variant, heroes the 1200px one). Catalog entries only claim what the snapshot knows: PC platform, no placeholder studio names, and no invented added dates — "recently added" follows your real collection order
- **Collection** tracking: playing / completed / backlog / on-hold / dropped, progress, hours, notes, favorites, custom shelves, milestones, yearly goal, plus per-game 1–5 star rating, started/finished dates, owned platform, and tags (filterable in the collection)
- **Steam library import** (Data & Settings): paste a public Steam profile URL/vanity/SteamID64 to import your whole library with playtime hours — no Steam login needed and re-imports keep your statuses and never lower hours. Note: Steam currently blocks anonymous library reads from datacenter IPs, so for reliable imports set a free `STEAM_API_KEY` env var on the server (steamcommunity.com/dev/apikey) — the endpoint uses the official GetOwnedGames API when present and falls back to the public XML feed otherwise
- **Bulk edit** in Collection select mode: set status, favorite/unfavorite, add a tag, or remove many games at once, plus a favorites-only filter
- **Tier lists** (S–D) with drag-and-drop and shareable canvas export
- **Journal & reviews** per game
- **Statistics** and a "Vault Wrapped" summary
- **Discover tools**: a "For you" row personalized from your favorites, personal ratings, completions, and hours (falls back to clearly-labelled popular picks until you have taste data), a taste-weighted Play Next picker, and game comparison. Details pages show related games scored by genre, developer, era, and rating
- **URL routing**: every page and game has its own shareable link (`/collection`, `/game/elden-ring`, …)
- **Backlog time estimates**: rough genre-average hours-to-finish per game (details + collection cards) and a Statistics backlog panel (total hours, finish date at your hrs/day). These are labelled estimates, not HowLongToBeat data, and any game can carry your own override estimate
- **Steam prices & wishlist**: details pages show the live Steam price/discount/free status via `/api/price` (Pakistan region first — Steam prices the PK store in USD — US fallback, region/currency labelled, 6h cache, rate-limited). "Want to buy" wishlist with last-seen price; on load up to 20 wishlist prices are re-checked and drops are bannered on Overview. Explore has a wishlist-only filter
- **Release calendar** (Discover tab): catalog games dated this year or later, follow/unfollow with followed pinned first. Honest limit: the catalog knows release years only, so current-year games may already be out
- **Sharing**: copy a game link from its details page, copy a library summary from Data & Settings, or opt in to a public profile at `/u/<uid>` (display name, headline stats, top 12 games — never notes/journal/email). Public profiles need the Firestore rules below; until they are published, publishing fails with a clear error and nothing becomes public
- Command palette, three themes (light, dark, PlayStation), mobile navigation
- PWA: installable, offline caching of app shell and artwork
- **Reset library** in Data & Settings → Danger zone, guarded by a typed confirmation, a backup download offer, and an on-device safety copy
- **Account safety**: signing in with a different Google account on a device that already holds a library pauses sync and asks — merge into this account, start fresh from that account's cloud copy, or cancel — instead of silently merging. **Delete account** (Danger zone, type `DELETE`) removes the cloud document and the Firebase sign-in, with a keep-or-clear choice for the local library. Storage-full failures surface as a toast, and uncaught errors are kept in a capped on-device error log (Data & Settings, viewable/clearable, never sent anywhere). The Steam proxy endpoints are rate-limited per IP (best-effort, per serverless instance) with upstream timeouts

## Data & cloud sync

GameVault is local-first: your library lives in your browser's localStorage and the app works fully signed out and offline. JSON backup export/import (merge or replace, with a safety copy) is built in. Data schema is v2; v1 backups and cloud data still import and migrate automatically.

Sign in with Google to sync the same library across devices via Firebase (Firestore document `users/{uid}`, readable/writable only by that user). Local edits push after a short debounce; changes from another device arrive live. Sync failures never touch local data. New users start with an empty library — no demo data is seeded. The device remembers which account its library belongs to (`lastUid`/`libraryOwnerUid`, local only); a different account signing in over a non-empty library must explicitly choose merge / start fresh / cancel before anything syncs.

## Public profiles (Firestore rules)

Public profiles are **off by default** and do not work until these rules are published: Firebase console → Firestore Database → Rules. Keep your existing `users/{uid}` rule as-is and add the `publicProfiles` block inside the same `match /databases/{database}/documents`:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /publicProfiles/{uid} {
      // Anyone with the link can read the opt-in snapshot.
      allow read: if true;
      // Only the owner can publish, refresh, or remove it.
      allow create, update, delete: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Then sign in, open Data & Settings → Share → "Publish public profile", and share the `/u/<uid>` link. Unpublish deletes the snapshot. Re-publish to refresh it after library changes (it is a snapshot, not live).

## Tech

React 19, TypeScript (strict), Vite, Motion, Lucide icons, custom CSS design tokens (no CSS framework), vite-plugin-pwa (Workbox), Firebase Auth + Firestore (lazy-loaded on sign-in), Vitest.

## Run locally

Prerequisites: Node.js 20+

```bash
npm install
npm run dev      # http://localhost:3000
```

No API keys or environment variables are required to run the app. (The Firebase web config in `src/lib/firebase.ts` contains public project identifiers, not secrets; access is controlled by Firestore security rules and authorized domains.)

## Scripts

- `npm run dev` — development server
- `npm run build` — production build to `dist/`
- `npm run preview` — preview the production build
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest suite (storage/data-safety, routing, analytics)

## Deploy

Pushes to `main` auto-deploy to Vercel (framework: Vite, build: `npm run build`, output: `dist`). `vercel.json` contains the SPA rewrite so deep links like `/game/elden-ring` work on refresh.
