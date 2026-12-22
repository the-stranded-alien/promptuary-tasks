# Promptuary Tasks

A focus timer with a task list at tasks.promptuary.in. Colour: coral, and teal during breaks. Next.js static export, Tailwind v4.
Follow `../CLAUDE.md` and the `promptuary` skill at the root. Notes (`../notes`) is the sister app: Settings, Help, ⌘K, offline and theme code are the same shape, so fix a bug in both.

- **Saved data** is in localStorage, all through `src/lib/data.ts` and `src/lib/store.ts`. These names can't change, because they hold people's work: `pm-tasks`, `pm-history`, `pm-settings`. Also in use: `pm-timer`, `pm-theme` and `pm-contrast` (`src/lib/look.ts`, and the script in `src/app/layout.tsx`: change both), `pm-last-version`, `pm-last-backup`, `<name>-unreadable`.
- **Always change data with `update`**, which reads what is saved first. Keeping a copy in React state would let one tab overwrite another.
- **One timer for every tab**, saved as `pm-timer`. It ends by the clock (`endAt`). Only the tab that holds the `tasks-timer` lock ends a session, ticks and chimes (`src/components/useTimer.ts`).
- **Backups** say `"app": "Promptuary Tasks", "version": 1`, and must always restore. Restoring adds what is missing and never changes what is here.
- Anything that deletes returns a `Removed`, so Undo can `putBack` exactly what was there.
- **Offline:** `scripts/offline.mjs` runs after the build and writes `out/sw.js` from `src/sw.js`.
- New actions also go in the `commands` list in `TasksApp.tsx`; new features and shortcuts in `HelpDialog.tsx`.
- Todos has a small Pomodoro too. Keep both simple, and don't build the same feature twice.
- Release: bump `package.json`, and `APP_VERSION` and `RELEASES` in `src/lib/releases.ts` (four notes at most).
- Before calling anything done: `npm run lint && npm run typecheck && npm test && npm run build && npm run check`, then look at `e2e/out/`.
