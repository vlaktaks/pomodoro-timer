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

The repository on `main` contains the next release's desktop integration; the
currently published AUR package and GitHub Pages site still serve the latest
published release (v0.2.1) until a release is deliberately created.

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
(`pomodoro-timer-web 0.2.1`). `npm run tauri dev` starts the desktop app against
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
> **Release status:** the currently published AUR package (v0.2.1) still
> contains the previous launcher (Python HTTP server + Chromium/Edge app
> window). The native Tauri packaging in this repository is unreleased and
> becomes available from the same `yay -S pomodoro-timer-web` command only
> after the next release is published. The current live GitHub Pages site is
> likewise still v0.2.1.

After that future release the package builds the Tauri binary from source and
installs it as `/usr/bin/pomodoro-timer-web` with a desktop entry and icons
under `/usr/share`. No Python server, browser profile, localhost port or manual
PWA installation is involved. Package upgrades and removal never delete
personal data.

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
- Tested on x86_64 Omarchy/Hyprland (Wayland) including 1.25 fractional
  scaling. `aarch64` is declared in the AUR package but is not verified on
  hardware in this repository's test environment.

### Verify

```bash
npm ci
npm run test    # Vitest: timer logic, streak, task rollup, backup parsing/base64
npm run build   # TypeScript check + web/PWA bundle
npm run preview # serve the built web bundle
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
- Legacy v0.2.1 browser exports contain settings, tasks, history, challenge
  and track metadata, but **no media blobs, timer state, focus task or
  language**. Importing one restores the available fields; re-add imported
  music and the custom background image manually because the old export
  cannot contain them.
- **Migrating from the old AUR launcher:** the old launcher stored data in a
  browser profile under the origin `http://127.0.0.1:4173`. The desktop app
  does not read browser profiles automatically. Before upgrading, open the old
  app, export its JSON via Settings, install the new desktop app, use Import
  and re-add any music/background media (as noted above). After the next
  release, the updated web/PWA app can also export a full backup including
  media. Do not delete the old browser profile until the import is verified.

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

1. Bump the version in `package.json` and `src-tauri/Cargo.toml` (update
   `src-tauri/Cargo.lock` with `cargo check`), add a `CHANGELOG.md` entry and
   commit.
2. Tag `v<version>` and push the tag.
3. Publish the GitHub release (`gh release create v<version>`); this triggers
   the Pages build/deploy from the tagged commit.
4. Update `aur/PKGBUILD` (`pkgver`, tag source URL, new archive `sha256sums`)
   and regenerate `aur/.SRCINFO` with `makepkg --printsrcinfo`, then push to
   the AUR repository using the dedicated key. The current PKGBUILD/SRCINFO
   keep the v0.2.1 source URL and checksum until that release step; do not
   update them without a release.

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
