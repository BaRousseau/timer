# Timer

A minimal countdown timer: type minutes, it counts to zero and plays a soft chime.

- **Desktop** (Tauri v2): small floating pill, always on top.
- **Phone** (PWA on GitHub Pages): full screen, installable from the browser.

## Use

| | Desktop | Phone |
|---|---|---|
| Start | type minutes, Enter | type minutes, tap ▶ |
| Pause / resume | Space | tap |
| Reset | Esc | long-press |
| Stop the chime | any key or click | tap |
| Move | drag the digits | – |
| Pin / un-pin on top | double-click | – |
| Quit | Esc when idle, or ✕ | – |

On the phone the screen stays awake while counting; if the phone is locked, the chime can't play.

## Build

```sh
npm install
npm run dev          # desktop app with live reload
npm run build        # desktop installers -> src-tauri/target/release/bundle/
npm run web:dev      # web version in the browser
npm run web:build    # web/PWA build -> dist/
```

Desktop builds need Rust (stable) plus the platform prerequisites from
<https://v2.tauri.app/start/prerequisites/>. On Windows, run the build from
PowerShell or cmd, not Git Bash (Git's `link` shadows the MSVC linker).
macOS and Linux installers must be built on those systems with the same `npm run build`.

Pushing to `main` deploys the web version via `.github/workflows/pages.yml`
(enable it once: repo **Settings → Pages → Source: GitHub Actions**).
