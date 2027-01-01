# The Café Between Armageddons — Music

Static site for the music of **The Café Between Armageddons** (TCBA).
Tracks, covers, mixes, and catalog metadata live under `public/music/`.
Listener likes, playlists, and play history stay in the browser.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173/`).
Use the header controls for theme (light/dark) and language (Russian/English).

In development, **Manage music** lets you publish tracks, the album of the week
and its vinyl center-label artwork, daily mixes, and header notifications into
`public/music/`. That admin UI is not available in production builds.

## Build and preview

```sh
npm run build
npm run preview
```

Deploy the contents of `dist/` to any static host at the domain root.

## Project scripts

- `npm run dev` — Vite dev server with local catalog publishing
- `npm run build` — production static site in `dist/`
- `npm run preview` — serve the production build locally
