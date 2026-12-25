# Contributing

Thanks for your interest in contributing to Pomodoro Timer! Contributions are
welcome — both bug fixes and design changes.

## What you can contribute

- **Bug fixes.** Report and/or fix bugs. Include clear reproduction steps,
  expected vs. actual behavior, and your environment (browser, OS).
- **Design changes.** Visual and UX improvements are welcome. The project's
  current design should be preserved: make incremental improvements that keep the
  existing look and feel largely intact, rather than redesigning it. Small,
  focused design tweaks are preferred over wholesale changes.
- **Features.** New functionality is welcome when it fits the project's
  client-side, no-backend, no-analytics constraints.

## AI-assisted contributions

AI-assisted code is allowed. However, **a pull request is mandatory** for every
contribution — there are no direct pushes to `main` (the branch is protected).
The repository owner may bypass and merge directly; everyone else must open a PR.
Make sure AI-generated changes are reviewed, tested, and match the project's
conventions before submitting.

## How to contribute

1. Fork the repo and create a branch from `main`.
2. Make your changes. Keep commits small and focused.
3. Run the checks — they must pass before you open a PR:

   ```bash
   npm install
   npm run test
   npm run build
   ```

   For changes under `src-tauri/`, also run the Rust checks and the native
   build:

   ```bash
   cd src-tauri
   cargo fmt --check
   cargo clippy --all-targets -- -D warnings
   cd ..
   npm run tauri build -- --no-bundle
   ```

   Linux build prerequisites on Arch: `nodejs`, `npm`, `rust` (cargo),
   `pkgconf`, `gtk3`, `webkit2gtk-4.1`, `libsoup3`, `dbus`.

4. Open a pull request describing what changed and why.

## Before opening a pull request

- Search existing issues and PRs to avoid duplicates.
- Keep UI text in Dutch; code, comments, commit messages and docs in English.
- Follow Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
- No new dependencies for a few lines of logic; no telemetry, analytics, or
  external data transfer; alarm sounds are synthesized with WebAudio.
- Preserve the shared frontend: the desktop wrapper lives in `src-tauri/` and
  must not require a local server, browser or extra Tauri plugins/capabilities
  beyond the documented minimal set. Keep `aur/PKGBUILD` and `aur/.SRCINFO` in
  sync; version bumps and releases are maintainer-only.

## Code of Conduct

By participating, you agree to [The FOSS Code of Conduct](CODE_OF_CONDUCT.md).

## Security

If you find a security issue, please report it privately to the maintainer
rather than in a public issue.