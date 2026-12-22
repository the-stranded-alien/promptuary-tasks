# Promptuary Tasks

A focus timer with a task list: [tasks.promptuary.in](https://tasks.promptuary.in).
Part of [Promptuary](https://promptuary.in). Tasks and history are saved in your browser; nothing is uploaded.

```bash
npm install
npm run dev                      # http://localhost:3000
npm run lint && npm run typecheck && npm test
npm run build && npm run check   # static export to out/, then real-Chrome checks
```

- Next.js static export, Tailwind v4 with the Promptuary tokens (`src/styles/`), IconPark icons through `src/icons.tsx`.
- Data is saved in localStorage (`src/lib/data.ts`). `CLAUDE.md` lists the names that must not change.
- `npm run build` also writes the service worker, so Tasks works offline.
- Every release needs a version bump in `package.json` and an entry in `src/lib/releases.ts`.
- Pushing to `main` runs every check, then deploys to GitHub Pages. Domain: `public/CNAME`.
