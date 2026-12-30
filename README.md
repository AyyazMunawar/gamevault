# GameVault — Personal Gaming Library

A personal gaming library web app: browse a 5,300+ game Steam catalog, build your collection, track progress and hours, rank games in tier lists, keep a gaming journal, and see statistics — all offline-ready as an installable PWA. Your data stays in your browser (localStorage) with JSON backup export/import.

## Features

- **Explore** a 5,317-game catalog with search, genre filters, and sorting
- **Collection** tracking: playing / completed / backlog / on-hold / dropped, progress, hours, notes, favorites, custom shelves, milestones, yearly goal
- **Tier lists** (S–D) with shareable canvas export
- **Journal & reviews** per game
- **Statistics** and a "Vault Wrapped" summary
- **Discover tools**: random picker and game comparison
- Command palette, three themes (light, dark, PlayStation), mobile navigation
- PWA: installable, offline caching of app shell and artwork

## Tech

React 19, TypeScript (strict), Vite, Motion, Lucide icons, custom CSS design tokens, vite-plugin-pwa (Workbox).

## Run locally

Prerequisites: Node.js 20+

```bash
npm install
npm run dev      # http://localhost:3000
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build to `dist/`
- `npm run preview` — preview the production build
- `npm run lint` — TypeScript check (`tsc --noEmit`)

No API keys or environment variables are required.
