# Music catalog (local only)

Catalog data and media files live on your machine and are **not** tracked by git.

| Path | Purpose |
|------|---------|
| `library.json` | Tracks, featured album, mixes, notifications |
| `tracks/` | Audio files |
| `covers/` | Cover images |

## First setup

```bash
cp public/music/library.example.json public/music/library.json
```

Or just open **Manage music** while `npm run dev` is running — the first publish creates `library.json` automatically.

## Day to day

- Add / edit / remove music only through **Manage music** in the local dev server.
- Files are written under `public/music/` on this computer.
- `git pull` / `git push` do not touch your catalog or media.

## Deploy

If you host a static build that should include music, copy your local `library.json`, `tracks/`, and `covers/` into the deployment package after `npm run build` (or serve them from another storage). They are intentionally excluded from the repository.
