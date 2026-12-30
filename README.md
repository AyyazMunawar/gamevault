# GameVault — Personal Gaming Library

**Live:** https://gamevault-liard.vercel.app

A personal gaming library web app: browse a 5,300+ game Steam catalog, build your collection, track progress and hours, rank games in tier lists, keep a gaming journal, and see statistics — offline-ready as an installable PWA, with optional Google sign-in and cloud sync across devices.

<!--
Screenshots live in docs/screenshots/ (overview.jpg, explore.jpg,
collection.jpg, tierlist.jpg, details.jpg). Once those files are in the
repository, uncomment this block to show them:

## Screenshots

| Overview | Explore |
| --- | --- |
| ![Overview](docs/screenshots/overview.jpg) | ![Explore](docs/screenshots/explore.jpg) |
| **Collection** | **Tier list** |
| ![Collection](docs/screenshots/collection.jpg) | ![Tier list](docs/screenshots/tierlist.jpg) |

![Game details](docs/screenshots/details.jpg)
-->

## Features

- **Explore** a 5,317-game catalog with search, genre filters, and sorting (catalog loads lazily in the background, so first paint stays fast)
- **Collection** tracking: playing / completed / backlog / on-hold / dropped, progress, hours, notes, favorites, custom shelves, milestones, yearly goal
- **Tier lists** (S–D) with drag-and-drop and shareable canvas export
- **Journal & reviews** per game
- **Statistics** and a "Vault Wrapped" summary
- **Discover tools**: random picker and game comparison
- **URL routing**: every page and game has its own shareable link (`/collection`, `/game/elden-ring`, …)
- Command palette, three themes (light, dark, PlayStation), mobile navigation
- PWA: installable, offline caching of app shell and artwork
- **Reset library** in Data & Settings → Danger zone, guarded by a typed confirmation, a backup download offer, and an on-device safety copy

## Data & cloud sync

GameVault is local-first: your library lives in your browser's localStorage and the app works fully signed out and offline. JSON backup export/import (merge or replace, with a safety copy) is built in.

Sign in with Google to sync the same library across devices via Firebase (Firestore document `users/{uid}`, readable/writable only by that user). Local edits push after a short debounce; changes from another device arrive live. Sync failures never touch local data. New users start with an empty library — no demo data is seeded.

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
