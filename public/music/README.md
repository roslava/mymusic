# Music catalog

This directory contains the static music catalog and its assets:

- `library.json` — published tracks, featured album, and daily mixes
- `tracks/` — audio files
- `covers/` — track, album, and mix covers

Manage these files through **Manage music** while running `npm run dev`. The
local development server writes uploaded files and catalog changes into this
directory. The deployed site only reads the catalog; it cannot publish or
change music.

After changing music, run `npm run build`, verify the result with
`npm run preview`, then deploy the contents of `dist/` to the static host. See
the project-root README for setup and deployment instructions.
