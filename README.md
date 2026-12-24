# Pomodoro Timer

Fully client-side Pomodoro web app: focus / short / long break timer, task list
with per-task focus time, daily streaks, daily challenge with a reward fact,
local music player, statistics, settings and keyboard shortcuts. No backend, no
account, no analytics, no external APIs or CDN tools — everything is stored
locally in the browser (localStorage + IndexedDB).

[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/vlaktaks/pomodoro-timer/actions/workflows/ci.yml/badge.svg)](https://github.com/vlaktaks/pomodoro-timer/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-github%20pages-2ea44f.svg)](https://vlaktaks.github.io/pomodoro-timer/)

---

### Run

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173). One install command is
enough; the app is idempotent and safe to rerun.

> [!TIP]
> The app keeps working offline after the first load: the hand-rolled service
> worker caches the app shell, so it is installable as a PWA.

### Install via AUR

On Arch Linux, install the `pomodoro-timer-web` package from the AUR so it launches
app-style from your app menu:

```bash
# with an AUR helper (yay / paru):
yay -S pomodoro-timer-web

# or manually:
git clone ssh://aur@aur.archlinux.org/pomodoro-timer-web.git
cd pomodoro-timer-web
makepkg -si
```

> [!NOTE]
> The AUR package name is `pomodoro-timer-web` (a distinct name — the unscoped
> `pomodoro-timer` AUR package is a different, Electron-based project by another
> author).

The package builds the app and installs a desktop entry plus a launcher that
serves the built app locally and opens it chrome-less, so it works like a native
app on your computer. The app also supports PWA install in the browser. Updates
follow releases: when a new version is published, the PKGBUILD version is bumped
and resubmitted to AUR (see AGENTS.md).

### Verify

```bash
npm run test    # Vitest: timer deadline logic, streak, per-task rollup
npm run build   # TypeScript check + production bundle
npm run preview # serve the built bundle
```

Manual checks:

- Start a focus session, reload the page: the timer resumes on its wall-clock
  deadline and keeps running in background tabs.
- Let a session finish while the tab is closed, then reopen: the focused time
  is still credited to today.
- "Focussen op deze taak": the focused-time chip on that task grows when a
  focus session ends.
- Streak in the header updates after the first focused session of the day.
- Alarm fires at session end (settings > alarm sound, with a preview button).

### Install as PWA

In Chromium/Edge, open the app via `npm run dev` or `npm run preview` and use the
browser's install button (address bar icon). The service worker caches the app
shell, so it keeps working offline after the first load.

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| Space | Start / pause |
| 1 / 2 / 3 | Focus / short break / long break mode |
| ? | Help overlay |
| Esc | Close overlays |

### Release & GitHub Pages

- Every merge to `main` runs CI (tests + build) but does not change the live site.
- The live site (GitHub Pages) updates only when a release is published: the
  release workflow builds the tagged version and deploys it, so users always see
  the latest released version.
- To release: bump the version in `package.json`, add a CHANGELOG entry, commit,
  tag `v<version>`, push the tag, then publish the release
  (`gh release create v<version>`). That publish is what updates the site.

### Contributing

Contributions are welcome — bug fixes and design changes alike. Please read the
[contributing docs](CONTRIBUTING.md) before opening a pull request. `main` is
branch-protected: everyone except the owner must submit changes via a PR.

### Code of Conduct

This project follows [The FOSS Code of Conduct](CODE_OF_CONDUCT.md).

### Data

- localStorage: settings, timer state, tasks, daily history, challenge, track metadata.
- IndexedDB: audio blobs and the custom background image.
- Settings > "Exporteer alle data (JSON)" downloads everything except media blobs.
- Settings > "Reset tellers van vandaag" clears today's counters (asks for confirmation).

### Music

Three relaxing background tracks are bundled under `public/music/` — "Morning",
"Evening" and "Dreamer" by Kevin MacLeod (incompetech.com), licensed under
CC BY 4.0 and credited in the app. Your own mp3/ogg files can still be added in
the Music panel; they stay in your browser (IndexedDB) and are never uploaded.

### Fonts

JetBrains Mono (400/700, latin subset) is vendored under `src/fonts/` from Google
Fonts v24 (https://fonts.google.com/specimen/JetBrains+Mono), licensed under the
SIL Open Font License 1.1. It is served locally via `@font-face`, so the app
never fetches fonts at runtime.

### License

Licensed under the MIT license. See [LICENSE](LICENSE).
Copyright (c) 2026 J.P. Ramackers.

### Rollback

```bash
rm -rf pomodoro-timer   # removes the app and its local data references in the repo
```

Browser data lives in the site's own storage; clearing site data in the browser
removes tasks, history and streaks. There is no remote state to restore.