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
     Pages deploy. Release notes are in English and include what's new
     ("What's new in v<x.y.z>").
  5. Update and push the AUR package (see "AUR package" below).
- Never bump versions or create releases without explicit user instruction.
- When the user asks for a bump, run the full release flow directly without
  asking routine confirmation questions.

### Versioning

Semantic versioning with the major digit pinned at `0` until the user says the
app is at 100% of its real version:

- Bug fix: bump the patch digit (`0.y.z` → `0.y.z+1`).
- Heavy design changes or other large changes: bump the minor digit
  (`0.y.z` → `0.y+1.0`).
- Never bump the major digit (`0`) for now.

## Branch protection

- `main` is protected by a repository ruleset: all changes must be submitted via a
  pull request. Direct pushes to `main` are rejected for everyone except the owner
  (`vlaktaks`), a bypass actor who can push/merge directly (e.g. via an AI agent).
- Contributors and other collaborators must open a PR; the owner reviews and merges.
- The ruleset targets `refs/heads/main` only, so feature and dependabot branches are
  not affected. No approving-review count is enforced (PR existence is the gate).

## Community files

- `CODE_OF_CONDUCT.md`: The FOSS Code of Conduct (Derek Taylor), adopted for this
  project.
- `CONTRIBUTING.md`: contribution rules. Bug fixes and design changes are welcome;
  the current design should be preserved (incremental tweaks, no redesign). AI
  assistance is allowed but a pull request is mandatory for every contribution.

## AUR package

- `aur/PKGBUILD` + `aur/.SRCINFO` define the AUR package `pomodoro-timer-web` (name is distinct; `pomodoro-timer` on AUR belongs to a different project).
- The package builds the app from source (npm ci + build) and installs it
  app-style: a desktop entry plus a launcher that serves the built app locally
  and opens it chrome-less. The app also supports PWA install in the browser.
- AUR updates mirror the Pages release flow: on each release (including when
  the user asks for a bump), bump `pkgver` + `sha256sums` in the PKGBUILD and
  `.SRCINFO` and push to the AUR repo
  (`ssh://aur@aur.archlinux.org/pomodoro-timer-web.git`) using the dedicated
  key `~/.ssh/pomodoro-timer-aur` — do this directly as part of the release.
  Verify with the AUR RPC (`Version` = `x.y.z-1`) and `yay -Qua`.
- Never bump the version or resubmit to AUR except as part of an explicit user
  request to bump/release.

## Language conventions

- UI text: Dutch.
- Code, comments, commit messages, docs: English.
- Commit messages: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).

## Data and safety

- Never commit secrets, tokens, or machine-specific values; there are none by design.
- `.env*` is ignored; this project needs no environment variables.
- Keep the app idempotent and reproducible: one install command, no undocumented steps.
