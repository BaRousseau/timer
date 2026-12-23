# Timer

A minimal countdown timer: pick a number of minutes, it counts down to zero and
plays a soft sound once. No clock face, no seconds: only the minutes left.

- **Desktop** (Tauri v2): small floating pill, always on top.
- **Phone** (PWA on GitHub Pages): full screen, installable from the browser.

The version number (e.g. `v1.9.0`) is shown faintly on the start screen
(on desktop, on hover) to check that a device is up to date.

## Use

| | Desktop | Phone |
|---|---|---|
| Start | type minutes + Enter, or a preset (90, 60, 25, 5) | type minutes + ▶, or a preset |
| Pause / resume | Space | tap |
| Reset | Esc | long-press |
| Dismiss the end | any key or click | tap |
| Sound on / off | speaker button | speaker button |
| Kids mode on / off | star button | star button |
| Move | drag the digits | – |
| Pin / un-pin on top | double-click | – |
| Quit | Esc when idle, or ✕ | – |

- **Display:** whole minutes only, rounded up (`25`, then `1` through the last
  minute, `0` at the end). The `0` pulses until dismissed.
- **End sound:** a "soft Rhodes", three warm electric-piano notes rising slowly as
  a major chord (208.5 Hz, the third, the fifth), played **once**: a gentle
  signal, not an alarm. Generated in
  code (`src/chime.js`), no audio file.
- **Sound off** silences everything (end sound and kids voice). Remembered.
- **Phone:** the screen stays awake while counting. If the phone is locked, the
  sound can't play. On iPhone it plays even in silent mode, at media volume.

### Kids mode

For children who can't read the time yet. Turned on with the star button
(remembered), or by opening the page with `#kids` at the end of the address.

- Sky-blue background and a bar that empties as time passes.
- **5 minutes left:** turns apricot, two soft notes, then a voice says it.
- **1 minute left:** turns coral, three soft notes, then a voice says it.
- **At zero:** the voice says « C'est fini ! », then the end sound.
- Each warning can be switched off with the round `5` and `1` buttons on the
  start screen (both on by default). A warning longer than the timer is skipped.
- The voice is pre-recorded (`src/public/voice/*.wav`, French). See `IDEES.md`
  for ideas for a more natural voice.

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

## Tests

```sh
npm test                          # unit tests (Vitest): src/logic.js
npx playwright install chromium   # once
npm run test:e2e                  # end-to-end (Playwright) on the web build
```

End-to-end tests run on a simulated clock (`page.clock`), so a 6-minute kids
timer takes under a second, and spy on Web Audio to check which voice files
and whether the end sound plays (once). They do not judge how it sounds, nor test the
desktop window (drag, pin) or iPhone specifics (silent switch, wake lock).
Pushing to `main` runs both suites; the site is only deployed if they pass.

## Docs

- `docs/adr/`: architecture decisions (in French): why Tauri, one shared web
  code base, GitHub Pages, generated sound, iPhone silent mode, recorded voice.
- `IDEES.md`: ideas not done yet.
- Listening page used to choose the sounds (private Claude artifact):
  <https://claude.ai/artifact/MY18KPkZLRFrFJ45TB1oZr>
