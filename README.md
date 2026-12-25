# Pomodoro Timer

Fully client-side Pomodoro app: focus / short / long break timer, task list
with per-task focus time, daily streaks, daily challenge with a reward fact,
local music player, statistics, settings and keyboard shortcuts. No backend, no
account, no analytics, no external APIs or CDN tools.

One shared React + TypeScript + Vite frontend ships in two forms:

- **Web / PWA:** the existing GitHub Pages application with its hand-rolled
  service worker and manifest.
- **Desktop:** a standalone Tauri 2 application for Linux (Arch/Omarchy). The
  production build embeds the frontend and data lives in a dedicated app data
  directory, so it needs no browser, local HTTP server, Python or internet
  connection.

Current release: **v0.3.0** (2026-12-25). The GitHub Pages site serves the same
shared web/PWA build, and the AUR package `pomodoro-timer-web` installs the
standalone desktop application. Users upgrading from the browser-based v0.2.1
AUR launcher should follow the migration instructions below before clearing
the old localhost site data from their browser.

[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/vlaktaks/pomodoro-timer/actions/workflows/ci.yml/badge.svg)](https://github.com/vlaktaks/pomodoro-timer/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-github%20pages-2ea44f.svg)](https://vlaktaks.github.io/pomodoro-timer/)

---

### Web development

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173). One install command is
enough; the app is idempotent and safe to rerun.

> [!TIP]
> In the browser the app keeps working offline after the first load: the
> hand-rolled service worker caches the app shell, so it is installable as a
> PWA.

### Desktop development and build

Requirements on Arch Linux (Omarchy): `nodejs`, `npm`, `rust` (provides
`cargo`), `pkgconf`, `gtk3`, `webkit2gtk-4.1`, `libsoup3` and `dbus`.

```bash
npm ci
npm run tauri build -- --no-bundle
```

The native binary is written to `src-tauri/target/release/pomodoro-timer`.
Run it with `--version` for the command-line version report
(`pomodoro-timer-web 0.3.0`). `npm run tauri dev` starts the desktop app against
the Vite dev server; that development server is not used by the installed
production build.

Rust checks:

```bash
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
```

The desktop configuration lives in `src-tauri/tauri.conf.json`; capabilities
are in `src-tauri/capabilities/default.json`.

### Install via AUR

On Arch Linux the package is `pomodoro-timer-web`:

```bash
yay -S pomodoro-timer-web
```

> [!NOTE]
> The AUR package name is `pomodoro-timer-web` (a distinct name — the unscoped
> `pomodoro-timer` AUR package is a different project).
>
> v0.3.0 replaces the old launcher (Python HTTP server + Chromium/Edge app
> window) with a standalone Tauri desktop application. Existing v0.2.1 users
> should export their data before upgrading; see
> [Migrating from v0.2.1](#migrating-from-v021) below.

The package builds the Tauri binary from source and installs it as
`/usr/bin/pomodoro-timer-web` with a desktop entry and icons under
`/usr/share`. No Python server, browser profile, localhost port or manual PWA
installation is involved. Package upgrades and removal never delete personal
data.

### Desktop behaviour and platform support

- Window: 1120×780 initial size, 360×560 minimum, resizable/maximizable/
  minimizable/closable with normal decorations (no forced floating or
  fullscreen; tiling window managers can tile it).
- Stable application identifier/app ID: `io.github.vlaktaks.pomodoro`. On
  Wayland/Hyprland the window class/app ID matches the desktop entry filename.
- Single instance: launching again focuses the existing window.
- Native notifications via Tauri's notification plugin; alarm sounds use
  WebAudio; bundled and imported music use local/IndexedDB blobs.
- No local HTTP listener, no external browser on startup, no updater, no tray
  icon, no daemon and no autostart entry.
- Supported architecture: **x86_64** on Arch/Omarchy/Hyprland Wayland, tested
  including 1.25 fractional scaling. `aarch64`, Windows and macOS are not
  advertised or supported by this release (not verified on hardware or a
  supported build environment).
- Known limitations:
  - Native alarms and notifications only fire while the desktop process is
    running. If the app is fully closed, an expired session is credited once
    silently when it is started again.
  - There is no tray icon, autostart entry, background daemon or automatic
    updater; updates are handled by the system package manager / release flow.
  - Timer deadlines follow the system wall clock. Changing the system clock
    changes when a running deadline expires; no monotonic-clock override is
    implemented.
  - The application is a standalone Tauri wrapper around the existing web
    frontend using system WebKitGTK; it is not a native GTK rewrite.
  - Imported media blobs cannot be transferred by the legacy v0.2.1 JSON
    export; see migration below.

### Verify

```bash
npm ci
npm run test    # Vitest: timer logic, streak, task rollup, backup parsing/base64
npm run build   # TypeScript check + web/PWA bundle
npm run preview # serve the built web bundle
npm audit       # npm dependency audit against the committed lockfile
```

Desktop/Rust verification:

```bash
cd src-tauri
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
cd ..
npm run tauri build -- --no-bundle
```

Manual checks (web and desktop):

- Start a focus session and reload/restart: the timer resumes from its
  wall-clock deadline.
- Let a session expire while the app is closed, then reopen: the focused time
  is credited exactly once on startup (silently, without an alarm).
- "Focussen op deze taak": the focused-time chip on that task grows when a
  focus session ends.
- Streak in the header updates after the first focused session of the day.
- Alarm fires at session end (Settings > alarm sound, with a preview button).
- Desktop: hide the window on another workspace and let a session end — the
  timer finishes and a native notification appears while the process is
  running.
- Desktop: music playback (bundled and imported mp3/ogg) and both import
  buttons exercise the GTK file chooser.

### Install as PWA

In Chromium/Edge, open the app via `npm run dev`, `npm run preview` or the
GitHub Pages site and use the browser's install button. The service worker
caches the app shell, so it keeps working offline after the first load. The
service worker is intentionally not registered inside the Tauri desktop app,
where assets are already embedded.

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| Space | Start / pause |
| 1 / 2 / 3 | Focus / short break / long break mode |
| ? | Help overlay |
| Esc | Close overlays |

### Data, backup and migration

- `localStorage`: settings, timer state, tasks, daily history, challenge,
  language and track metadata.
- IndexedDB (`pomodoro-files`): imported audio blobs and the custom background
  image.
- **Desktop location:** WebKitGTK stores the app's local storage and IndexedDB
  under `$XDG_DATA_HOME/io.github.vlaktaks.pomodoro` (normally
  `~/.local/share/io.github.vlaktaks.pomodoro`). The identifier is stable across
  updates and uninstalling the package leaves this directory untouched.
- Settings > "Exporteer alle data (JSON)" downloads/exports a backup containing
  settings, timer state, tasks, history, challenge, focused task, language,
  track metadata and media blobs (imported music and custom background).
  In the desktop app the file is written to the user's Downloads directory
  (`pomodoro-export.json`, with ` (1)`, ` (2)` … suffixes instead of
  overwriting). In the browser it uses a normal download.
- Settings > "Importeer back-up (JSON)" validates the file, asks for
  confirmation, then replaces media and text data and reloads. A
  full backup replaces the stored media; importing a legacy media-less export
  leaves existing media files in place.
### Migrating from v0.2.1

The v0.2.1 AUR launcher stored its data in the user's existing default
Chromium/Edge profile under the origin `http://127.0.0.1:4173`; it did not
create a dedicated Pomodoro profile. The v0.3.0 desktop app does not read
browser profiles automatically and never deletes them. Do not delete your
everyday browser profile, because it contains unrelated browsing data.

**If you still have v0.2.1 installed (recommended):**

1. Open the existing v0.2.1 browser-based app.
2. Export your data via Settings > "Exporteer alle data (JSON)" **before**
   upgrading.
3. Upgrade the package (`yay -S pomodoro-timer-web`) and launch the new
   standalone desktop app.
4. Import the JSON in the desktop app via Settings > "Importeer back-up
   (JSON)".
5. Verify tasks, settings, statistics, streaks and challenge data.
6. Remove the imported legacy music entries that cannot play (using the `×`
   remove button next to each track), then re-add your own music files and
   your custom background image manually.

The v0.2.1 export contains tasks, settings, history, challenge and track
metadata, but **no media blobs, timer state, focus task or language**. Do not
expect v0.2.1 to export a full-media backup; the full-media format is new in
v0.3.0.

**If you already upgraded before exporting:**

Your old data remains in the browser profile that used
`http://127.0.0.1:4173`. Recover it safely without modifying the new app:

1. Obtain a trusted copy of the v0.2.1 source (for example the `v0.2.1` GitHub
   tag archive), install dependencies and build `dist/` locally (`npm ci`,
   `npm run build`).
2. Check whether the old launcher's temporary server is still listening on
   port 4173 (`ss -ltnp | grep ':4173'`). Upgrading the package does not stop
   that background Python process. If the listener is the verified old
   Pomodoro server (`python3 -m http.server 4173 --directory
   /usr/share/pomodoro-timer-web`), stop only that exact PID and confirm the
   port is free; do not stop any unrelated service or process.
3. Serve the old build **only on loopback** with the same origin the old
   launcher used, e.g. from the v0.2.1 source directory:
   `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist`.
4. Open `http://127.0.0.1:4173/` in the same browser profile/application that
   previously ran the old AUR launcher, and use Settings > Export JSON.
5. Stop the temporary server, import the JSON into v0.3.0, remove the stale
   legacy music entries with their `×` buttons, re-add your own media and your
   custom background image, and verify the data.
6. Do not delete the browser profile. After verifying the import, you may
   optionally clear site data for `http://127.0.0.1:4173` only.

This temporary server is only a recovery aid for old localhost-origin data; it
is not part of v0.3.0 and must never be bound to non-loopback interfaces.

**GitHub Pages / PWA users:** the web origin is unchanged, so existing browser
data stays in place after the v0.3.0 Pages deploy. The updated web app can
export a full backup including media, which can also be imported into the
desktop app. The desktop app does not automatically import browser data.

### Security and privacy architecture

- No telemetry, analytics, tracking, accounts, external API calls, CDN assets
  or automatic uploads. Fonts, icons and bundled music are local.
- The desktop production binary embeds the compiled frontend (`dist/`) and
  loads it from Tauri's local protocol only. A navigation hook rejects
  navigation away from local embedded content (and the Vite dev server in
  debug builds only).
- Strict CSP: `default-src 'self'`; scripts, styles, fonts, media and
  connections restricted to self plus local `blob:` (media/background images)
  and `data:` (background image fallback) where needed; `object-src 'none'`,
  `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
  `freezePrototype` is enabled.
- Minimal capabilities: only notification permission/notify commands and
  `opener:allow-open-url` restricted to the project's GitHub URL. No Tauri
  filesystem, shell, HTTP or global API access is exposed to the frontend.
- One tiny Rust command (`save_export`) writes backup JSON only to the fixed
  `pomodoro-export.json` name(s) in the user's Downloads directory using
  no-overwrite creation; it takes no path argument.
- Plugins: `tauri-plugin-notification` (timer-end notifications),
  `tauri-plugin-opener` (the footer GitHub link opens in the system browser
  instead of navigating the webview), `tauri-plugin-single-instance` (focus
  existing window). Nothing else.

### Release procedure (when explicitly requested)

Merges to `main` run CI only and never deploy or publish. To release:

1. Verify the tree on `main` is clean and CI is green; run `npm ci`,
   `npm run test`, `npm run build`, `npm audit`, the Rust fmt/clippy/test
   commands, `npm run tauri build -- --no-bundle`, and the release security
   checks (including RustSec/cargo audit) before publishing.
2. On a release branch, bump the version in `package.json`,
   `package-lock.json`, `src-tauri/Cargo.toml` and `src-tauri/Cargo.lock`,
   move the `CHANGELOG.md` entry to the new version, update docs, merge the
   release PR into `main`.
3. Tag `v<version>` on the verified `main` commit and push the tag.
4. Publish the GitHub release (`gh release create v<version>`); this triggers
   the Pages build/deploy from the tagged commit.
5. Download the **actual** published tag archive, compute its SHA-256, update
   `pkgver`, source URL, `sha256sums` and `arch` in `aur/PKGBUILD` plus
   `aur/.SRCINFO` (regenerated with `makepkg --printsrcinfo`), verify a full
   package build, commit/push the packaging-only commit to GitHub, then push
   the same `PKGBUILD`/`.SRCINFO` to the AUR repository using the dedicated
   key. Never fabricate or reuse a checksum.

### Contributing

Contributions are welcome — bug fixes and design changes alike. Please read the
[contributing docs](CONTRIBUTING.md) before opening a pull request. `main` is
branch-protected: everyone except the owner must submit changes via a PR.

### Music

Three relaxing background tracks are bundled under `public/music/` — "Morning",
"Evening" and "Dreamer" by Kevin MacLeod (incompetech.com), licensed under
CC BY 4.0 and credited in the app. Your own mp3/ogg files can still be added in
the Music panel; they stay in your browser/desktop app (IndexedDB) and are
never uploaded.

### Fonts

JetBrains Mono (400/700, latin subset) is vendored under `src/fonts/` from Google
Fonts v24 (https://fonts.google.com/specimen/JetBrains+Mono), licensed under the
SIL Open Font License 1.1. It is served locally via `@font-face`, so the app
never fetches fonts at runtime.

### License

Licensed under the MIT license. See [LICENSE](LICENSE).
Copyright (c) 2026 J.P. Ramackers.

### Rollback

- Browser/PWA: clearing site data in the browser removes tasks, history and
  streaks; there is no remote state.
- Desktop: uninstall the AUR package (`sudo pacman -Rns pomodoro-timer-web`).
  Your data remains in `~/.local/share/io.github.vlaktaks.pomodoro`; export a
  backup first if you also want to remove it manually.
