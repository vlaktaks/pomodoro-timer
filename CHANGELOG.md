# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] — 2026-12-25

### Added

- Native standalone desktop application built with Tauri 2 under `src-tauri/`
  (identifier `io.github.vlaktaks.pomodoro`), using the same React/Vite
  frontend as the web/PWA build. The production binary embeds the frontend and
  needs no browser, Python server, localhost port or internet connection.
- Desktop integration: application entry and icons, matching Wayland/Hyprland
  app ID, single-instance focus, native timer-end notifications, and opening
  the GitHub link in the system browser instead of the webview.
- Full JSON backup/import: export now also contains timer state, focused task,
  language and media blobs (imported music and background image); importing is
  validated, confirmed by the user, persists text with rollback on failure and
  replaces media in one IndexedDB transaction, then reloads. A failed import
  preserves the existing text and media instead of leaving a partial state;
  imports are bounded in size/count. Legacy media-less exports are still
  accepted. In the desktop app export is
  written to Downloads without overwriting existing files.
- Tests for backup parsing and base64 media round-tripping; Rust CLI
  `--version` reporting preserved as `pomodoro-timer-web <version>`.

### Changed

- AUR package now builds the native Tauri binary from source (`x86_64`) and
  installs `/usr/bin/pomodoro-timer-web`, PNG icons in `hicolor` and an
  `io.github.vlaktaks.pomodoro.desktop` entry in place of the Python/browser
  launcher. `aarch64` is not advertised in this release because it has not been
  verified on hardware or a supported build environment.
- CI additionally builds and checks the desktop target on Linux; GitHub Pages
  continues to deploy only from published releases.
- README/AGENTS/CONTRIBUTING document desktop build requirements, security and
  privacy boundaries, data locations, migration (including recovery of v0.2.1
  browser data), and the release/AUR procedure.

### Fixed

- Expired timer sessions are credited at most once across boot, tick and
  resume paths (`claimSession` guard in `src/lib/credit.ts` / `App.tsx`).
- Break sessions no longer add their duration to the focused task's focused
  time (only focus-mode sessions count).
- Desktop music playback works around WebKitGTK's rejection of custom URI
  schemes by loading bundled tracks through local blob URLs and preserving
  audio MIME types for IndexedDB blobs.
- Desktop backup export uses a native fixed-name Downloads write because
  WebKitGTK blob downloads were not delivered.

[0.3.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.3.0

## [0.2.1] — 2026-12-24

### Added

- PWA icons: PNG app icons (192x192, 512x512) and an Apple touch icon
  (180x180) so the installed app shows an icon on Android and iOS home screens.

### Fixed

- Mobile layout: the app no longer scrolls horizontally in the installed PWA;
  settings number inputs no longer widen the grid, and controls/header wrap on
  narrow screens.

[0.2.1]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.2.1

## [0.2.0] — 2026-12-24

### Added

- Music player: three bundled relaxing background tracks ("Morning", "Evening"
  and "Dreamer" by Kevin MacLeod, CC BY 4.0) are playable out of the box;
  adding your own mp3/ogg files remains supported.
- Christmas theme: every content panel now gets a garland with hanging baubles
  when the Christmas theme is active.

[0.2.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.2.0

## [0.1.3] — 2026-12-24

### Added

- Version number shown in the app footer (`v0.1.3`).
- `pomodoro-timer-web --version` (also `-v` / `version`) prints the version in the terminal.
- AUR package `pomodoro-timer-web` (Arch Linux): installs the app app-style
  (desktop entry, chrome-less launcher), PWA-compatible; updates follow releases.

[0.1.3]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.1.3

## [0.1.2] — 2026-12-24

### Added

- `CODE_OF_CONDUCT.md`: The FOSS Code of Conduct (Derek Taylor), adopted for this
  project.
- `CONTRIBUTING.md`: contribution rules — bug fixes and design changes welcome, the
  current design is preserved (incremental tweaks, no redesign), AI assistance is
  allowed but a pull request is mandatory.
- `main` branch protection via a repository ruleset: changes must be submitted via
  a pull request; the owner can bypass and merge directly.

### Changed

- GitHub Pages now deploys only from published releases instead of every push to
  `main`; merges to `main` run CI (test + build) without touching the live site.
- README restyled (badge row, section anchors, Tip callouts); all content kept.

[0.1.2]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.1.2

## [0.1.0] — 2026-12-21

### Added

- Christmas theme: a tree button in the header (next to shortcuts) toggles a
  Christmas theme with falling snow and festive decorations; hover gives it a
  Christmas-colored look. A settings toggle turns the feature on/off (off hides
  the button and restores the normal theme). The choice persists in localStorage.
  Pure CSS/JS, no new dependencies or CDN assets; respects prefers-reduced-motion.
- MIT license: LICENSE file, package.json `license` field, and a README section.

[0.1.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v0.1.0

## [1.2.2] — 2026-12-21

### Fixed

- The custom background layer no longer blocks clicks: it had no `pointer-events:
  none`, so with an own image active it painted above the content and ate pointer
  events, making tabs, settings and other menus unresponsive.

[1.2.2]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.2.2

## [1.2.1] — 2026-12-21

### Changed

- Header is a three-column grid: brand left, streak centered, shortcuts button right.
- The Tasks / Statistics / Settings tab row moved below the header line, right-aligned
  under the shortcuts button, instead of sitting atop the right column.

[1.2.1]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.2.1

## [1.2.0] — 2026-12-21

### Added

- Vendored JetBrains Mono (400/700, latin subset from Google Fonts v24, OFL license)
  as the UI typeface via `@font-face`; the app stays offline-first, no CDN at runtime.
- Brand logo in the header (ring + hand + leaf, accent-colored) with an Omarchy-style
  hover effect: lift, glow, and the hand swings; respects prefers-reduced-motion.

### Changed

- Default ambient effect is rain.

[1.2.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.2.0

## [1.1.1] — 2026-12-21

### Changed

- Default UI language is English (previously Dutch). The language dropdown in
  settings still switches between English and Dutch; the header shortcut button
  and all UI text follow the selected language.

[1.1.1]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.1.1

## [1.1.0] — 2026-12-21

### Added

- Language dropdown in settings (Nederlands / English) with persisted choice and
  full UI translation via a typed dictionary (`src/lib/i18n.ts` + React context).
- GitHub footer link (octocat icon, target `_blank`) with hover glow and underline
  animation, respecting prefers-reduced-motion.

[1.1.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.1.0

## [1.0.0] — 2026-12-21

### Added

- Wall-clock deadline timer with focus / short break / long break modes, daily
  per-mode counters, ring progress and digits-only variants, adjustable durations,
  sessions-before-long-break, auto-start, stop/reset. Sessions survive refresh and
  background tabs; a session that ended while the tab was closed is still credited.
- Task list: add/edit/delete, priority, deadline, subtasks, labels, status;
  search and filters (open only, high, overdue); per-task focus mode with growing
  focused-time totals.
- Daily streak based on focused time (current and best).
- Daily challenge: goal in hours/minutes, accept, auto-complete with a reward fact,
  give up with confirmation; resets at day rollover.
- Local music player: user-added mp3/ogg files via IndexedDB, play/pause, next
  track, volume. No external streams.
- Statistics: focused time today / last 7 days / last 30 days, per day, per task.
- Settings: timer style, accent color, background (pattern or own image via
  IndexedDB), ambient effect (motes/stars/rain), alarm sound (WebAudio), auto-start,
  session durations, reset today's counters, JSON export of all data.
- Keyboard shortcuts: Space (start/pause), 1/2/3 (modes), ? (help overlay), Esc.
- PWA: manifest, hand-rolled cache-first service worker, installable in Chromium/Edge.
- Vitest suite for timer deadline logic, streak computation and per-task rollup.
- CI workflow (test + build) and GitHub Pages deploy; Dependabot for npm and actions.

[1.0.0]: https://github.com/vlaktaks/pomodoro-timer/releases/tag/v1.0.0
