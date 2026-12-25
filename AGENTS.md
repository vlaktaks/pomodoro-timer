# AGENTS.md — pomodoro-timer

Instructions for AI agents working in this repository.

## What this project is

A fully client-side Pomodoro app: focus/short/long break timer, task list with
per-task focus time, daily streaks, daily challenge, local music player, statistics,
settings and keyboard shortcuts. No backend, no account, no analytics, no external
APIs, no CDN tools. One shared React + TypeScript + Vite frontend ships as:

- the existing web app / PWA on GitHub Pages (`dist/`, hand-rolled manifest and
  service worker), and
- a standalone Tauri 2 desktop application on Linux (`src-tauri/`), which embeds
  `dist/` and stores data in its own WebKitGTK app data directory.

## Stack rules

- Vite + React + TypeScript. No server-side framework.
- Persistence: localStorage (settings, timer state, tasks, history, challenge,
  focus task, language, track metadata) and IndexedDB (audio blobs, background
  image, DB `pomodoro-files`). Never add a server or database.
- CSS without frameworks. Animations via CSS only.
- Vitest for timer logic (deadline tick, streak, per-task rollup), backup
  parsing/base64 and other non-trivial logic. Keep these tests passing; add
  tests for new non-trivial logic.
- Do not add dependencies for a few lines of logic. Use what is already there.
- PWA is hand-rolled (`public/manifest.webmanifest`, `public/sw.js`). Do not
  introduce vite-plugin-pwa or similar tooling. Service worker registration is
  skipped when `isTauri()` is true.
- No telemetry, no analytics, no external data transfer. Alarm sounds are
  synthesized with WebAudio; do not fetch audio files.

## Desktop wrapper (Tauri 2)

- Keep the frontend shared; no separate desktop UI implementation.
- `src-tauri/` contains the minimal Rust wrapper. Tauri identifier/app ID and
  Wayland app ID: `io.github.vlaktaks.pomodoro`. Product name: `Pomodoro Timer`.
  On Linux `glib::set_prgname` is used so Hyprland/Wayland sees the identifier.
- Production embeds `dist/`; no local HTTP server, Python, browser or
  localhost port. `bundle.active` is false; packaging is done in `aur/PKGBUILD`.
- Permitted Tauri plugins/capabilities are deliberately minimal:
  - `tauri-plugin-single-instance` (focus existing `main` window),
  - `tauri-plugin-notification` (capability: `notification:allow-is-permission-granted`,
    `notification:allow-request-permission`, `notification:allow-notify`),
  - `tauri-plugin-opener` (capability: `opener:allow-open-url` scoped only to
    `https://github.com/vlaktaks/pomodoro-timer`),
  - a custom `local-only` navigation plugin allowing only embedded
    `tauri://localhost` / `http://tauri.localhost` (and `http://localhost:5173`
    in debug builds),
  - a custom Rust command `save_export` that writes backup JSON to the fixed
    `pomodoro-export.json` name(s) in Downloads with `create_new` (no arbitrary
    paths) because WebKitGTK downloads of blob URLs do not work reliably.
  Do not add filesystem, shell, upload, updater, tray, autostart or HTTP
  plugins/capabilities. Keep capabilities and CSP at least as strict as in
  `src-tauri/tauri.conf.json` and `src-tauri/capabilities/default.json`.
- `src-tauri/tauri.conf.json` has `freezePrototype: true`, no global Tauri API,
  and a restrictive CSP. Do not disable CSP/Tauri protections to fix issues.
- WebKitGTK notes: media elements cannot load custom URI schemes; `Music.tsx`
  fetches bundled tracks into blob URLs and preserves audio MIME types (IDB may
  drop `Blob.type`). Do not revert to `audio.src = './music/...'` directly.
- The timer credit guard in `App.tsx` (`finishedRef`) makes an expired session
  credit at most once across boot/tick/suspend paths; preserve it.
- Desktop staleness/update safety: app data lives under
  `$XDG_DATA_HOME/io.github.vlaktaks.pomodoro`; never reset it on startup,
  upgrades or uninstall. Never scan browser profiles automatically.
- Alarm/notification only fire while the process is running; an expired session
  while closed is credited silently on next launch. Do not add a daemon, tray
  or autostart behavior without explicit approval.

## Commands

```bash
npm install
npm run dev      # web development server
npm run test     # Vitest
npm run build    # tsc + vite build (web/PWA)
npm run preview  # serve dist (web/PWA)
npm run tauri build -- --no-bundle   # native desktop binary in src-tauri/target/release/pomodoro-timer
```

Rust checks (after touching `src-tauri/`):

```bash
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
```

`npm run build` and `npm run test` must pass (strict TypeScript,
`noUnusedLocals`) before committing. Rust fmt/clippy must pass for desktop
changes. Do not commit `src-tauri/target/` or `src-tauri/gen/schemas/`;
`src-tauri/Cargo.lock` and `package-lock.json` must be committed.

## Versioning, release and GitHub Pages

Semantic versioning with the major digit pinned at `0` until the user says the
app is at 100% of its real version:

- Bug fix: bump the patch digit (`0.y.z` → `0.y.z+1`).
- Heavy design changes or other large changes: bump the minor digit
  (`0.y.z` → `0.y+1.0`).
- Never bump the major digit (`0`) for now.
- Never bump versions, create tags/releases or publish to AUR/Pages without
  explicit user instruction.

Version declarations to bump together on a release: `package.json`,
`package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, and the AUR
`pkgver` (with the archive checksum finalized after the tag exists).
`tauri.conf.json` intentionally omits version so Cargo.toml is used; the CLI
`--version` reports `pomodoro-timer-web <Cargo package version>`.

- Merges to `main` run CI (tests + web build + desktop build) only; they never
  deploy to GitHub Pages or publish anything.
- GitHub Pages is deployed exclusively from published releases: the
  `release: published` event in `.github/workflows/ci.yml` builds the tagged
  commit and deploys `dist/`. The live site always matches the latest released
  version.
- Release procedure (deliberate, only on explicit user request):
  1. Verify `main` is clean/synchronized and CI green. Run `npm ci`,
     `npm run test`, `npm run build`, `npm audit`, Rust fmt/clippy/test,
     `npm run tauri build -- --no-bundle`, secret scanning, and a RustSec audit
     (`cargo audit`) plus independent security/code review; resolve
     release-blocking findings and document any non-blocking advisories.
  2. On a release branch, bump versions as above and move the `CHANGELOG.md`
     entry to the new version (Keep a Changelog format, English), update docs,
     commit (`chore(release): prepare v<x.y.z>`), open/merge a PR to `main` and
     keep required CI green.
  3. Tag `v<x.y.z>` on the verified `main` commit and push the tag.
  4. Publish the release (`gh release create v<x.y.z>`); this triggers the
     Pages deploy. Release notes are in English and include what's new,
     installation/upgrade and migration instructions.
  5. Download the actual published tag archive, compute its SHA-256, update
     `pkgver`, source URL, `sha256sums` and architecture in `aur/PKGBUILD` +
     `aur/.SRCINFO`, verify a full package build, commit/push the
     packaging-only commit and push to the AUR repository (see below).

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

- `aur/PKGBUILD` + `aur/.SRCINFO` define the AUR package `pomodoro-timer-web`
  (name is distinct; `pomodoro-timer` on AUR belongs to a different project).
- The package builds the native Tauri binary from source (`npm ci` +
  `npm run tauri build -- --no-bundle`) and installs
  `/usr/bin/pomodoro-timer-web`, icons under `hicolor`, and
  `/usr/share/applications/io.github.vlaktaks.pomodoro.desktop`. No Python,
  browser launcher, local server or PWA install step.
- `pkgver`/`pkgrel`, source URL and `sha256sums` are release metadata. Do not
  touch them without an explicit release request. Never fabricate checksums:
  after the GitHub tag is published, download the actual tag archive, compute
  its SHA-256 and update the metadata in a separate packaging-only commit.
  For local packaging tests use an isolated copy of the PKGBUILD outside the
  repository with a local source archive and its real checksum; never commit
  that temporary metadata.
- AUR updates mirror the Pages release flow: on each release (including when
  the user asks for a bump), bump `pkgver`, update source URL/sha256sums in
  `aur/PKGBUILD` + `aur/.SRCINFO` (regenerate with `makepkg --printsrcinfo`),
  verify with the actual published source archive, commit/push the packaging
  update, then push to the AUR repo
  (`ssh://aur@aur.archlinux.org/pomodoro-timer-web.git`) using the dedicated
  key `~/.ssh/pomodoro-timer-aur` — do this directly as part of the release.
  Verify with the AUR RPC (`Version` = `x.y.z-1`) and `yay -Qua`.
- Keep `PKGBUILD` and `.SRCINFO` synchronized. `arch` is `('x86_64')`; do not
  claim `aarch64` support without verification on a supported build
  environment and hardware.

## Language conventions

- UI text: Dutch (existing i18n dictionary has nl/en; keep both in sync).
- Code, comments, commit messages, docs: English.
- Commit messages: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).

## Data and safety

- Never commit secrets, tokens, or machine-specific values; there are none by design.
- `.env*` is ignored; this project needs no environment variables.
- Backup/import: full backups include media blobs as base64 (`format:
  pomodoro-backup`, `formatVersion: 1`); validation must reject malformed or
  unsupported input before writing anything. Legacy v0.2.1 exports have no
  `files` key: leave existing media untouched, restore available fields, and
  document that media/timer/language/focus task cannot be transferred from them.
- Never delete or overwrite user data on startup/upgrade. Import requires
  explicit confirmation and reloads after persisting. `applyBackup` must decode
  and validate everything before writing, restore previous localStorage keys if
  a write or the atomic IndexedDB media transaction fails, and keep legacy
  imports from touching media. Do not remove the rollback or size/count limits.
- Keep the app idempotent and reproducible: one install command, no
  undocumented steps.
