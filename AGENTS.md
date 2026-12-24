# AGENTS.md — pomodoro-timer

Instructions for AI agents working in this repository.

## What this project is

A fully client-side Pomodoro web app: focus/short/long break timer, task list with
per-task focus time, daily streaks, daily challenge, local music player, statistics,
settings and keyboard shortcuts. No backend, no account, no analytics, no external
APIs, no CDN tools. Everything is stored locally in the browser.

## Stack rules

- Vite + React + TypeScript. No server-side framework.
- Persistence: localStorage (settings, timer state, tasks, history, challenge) and
  IndexedDB (audio blobs, background image). Never add a server or database.
- CSS without frameworks. Animations via CSS only.
- Vitest for timer logic (deadline tick, streak, per-task rollup). Keep these tests
  passing; add tests for new non-trivial logic.
- Do not add dependencies for a few lines of logic. Use what is already there.
- PWA is hand-rolled (`public/manifest.webmanifest`, `public/sw.js`). Do not introduce
  vite-plugin-pwa or similar tooling.
- No telemetry, no analytics, no external data transfer. Alarm sounds are synthesized
  with WebAudio; do not fetch audio files.

## Commands

```bash
npm install
npm run dev      # development server
npm run test     # Vitest
npm run build    # tsc + vite build
npm run preview  # serve dist
```

`npm run build` must pass (strict TypeScript, `noUnusedLocals`) and `npm run test`
must be green before committing.

## Release and GitHub Pages

- Merges to `main` run CI (test + build) only; they never deploy to GitHub Pages.
- GitHub Pages is deployed exclusively from published releases: the
  `release: published` event in `.github/workflows/ci.yml` builds the tagged
  commit and deploys it. The live site therefore always matches the latest
  released version, and online users only see changes after a release.
- Release procedure (do this deliberately, at a chosen time — never as part of
  ordinary merges):
  1. Merge the desired changes to `main` and keep CI green.
  2. Bump the version in `package.json` and add a `CHANGELOG.md` entry
     (Keep a Changelog format).
  3. Commit (`chore: release v<x.y.z>`), tag `v<x.y.z>`, push the tag.
  4. Publish the release (`gh release create v<x.y.z>`); this triggers the
     Pages deploy.
- Never bump versions or create releases without explicit user instruction.

## Language conventions

- UI text: Dutch.
- Code, comments, commit messages, docs: English.
- Commit messages: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).

## Data and safety

- Never commit secrets, tokens, or machine-specific values; there are none by design.
- `.env*` is ignored; this project needs no environment variables.
- Keep the app idempotent and reproducible: one install command, no undocumented steps.
