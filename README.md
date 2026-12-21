# Tempo

Tempo is a Vite-powered music library and player. The published site is static:
tracks, album metadata, mix definitions, and cover art are served from
`public/music/`. Listener likes, playlists, and play history are stored in that
listener's browser.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173/`). Use
the header theme button to switch between light and dark appearance and the
language button to switch between Russian and English. Both preferences are
saved in the browser. In development, **Manage music** is available from the
header and lets you add tracks, choose the album of the week, create daily
mixes, and publish notifications shown from the bell in the site header.
Uploaded audio, covers, notifications, and catalog changes are written to this
project under `public/music/`.
The development server's publishing endpoint is local-only; **Manage music** is
not available in a production build.

For each track, provide a title and artist. The album field is optional: tracks
with the same album name are grouped into that album, while a blank album marks
the track as a single. In the **Album of the week** tab, choose an existing
album or single from the track metadata. Its matching track or tracks are used
for the home-page album feature. **Daily mixes** are curated separately by
selecting tracks.

## Build and preview

After making music or code changes, build and test the production output:

```sh
npm run build
npm run preview
```

Open the preview URL printed by Vite and verify the site and music assets before
deployment. The build output is `dist/`.

## Deploy

There is no hosting-provider configuration or automated deployment workflow in
this repository. Deploy it as a static site:

1. Run `npm run build` and confirm it succeeds.
2. Upload the **contents** of `dist/` to the document root of a static web host
   (the host must serve `index.html` and the included `assets/` and `music/`
   paths).
3. Open the deployed site and verify that the player, tracks, covers, and mixes
   load.

Vite's base path is `/`, so the build is intended to be hosted at the domain
root, such as `https://example.com/`. If hosting under a path prefix instead,
configure Vite's `base` for that prefix before building and deploy the output
at the matching URL. Rebuild and redeploy after changing the music catalog or
assets: the deployed site is read-only and its music comes from the files
included in the build.

Notifications created in **Manage music** are saved in
`public/music/library.json`. Rebuild and redeploy after adding or removing
notifications for visitors to see the changes; the production site is static
and read-only.

## Project scripts

- `npm run dev` — start Vite and enable local music management.
- `npm run build` — create the production static site in `dist/`.
- `npm run preview` — serve the production build locally for verification.
