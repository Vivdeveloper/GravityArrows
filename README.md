# Gravity Arrows

A kid-friendly puzzle game for **Android** (ages 5–10). Swipe or tap arrows to walk the hero, or flip gravity so the hero and every crate slide, and collect the stars on 1000+ levels.

Built with Expo SDK 57, Expo Router and React Native. The web build is only for quick previews.

## Getting started

```bash
npm install
npm start            # dev server, then press "a" for Android
```

The app uses native modules that Expo Go doesn't include (for example `expo-in-app-updates`), so use a development build:

```bash
npx expo run:android                                        # local
npx eas-cli@latest build -p android --profile development   # cloud
```

`android/` and `ios/` are generated. Don't edit them by hand; change `app.json` or a config plugin in `plugins/` instead.

### Commands

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm run android` | Start and open on Android |
| `npm run web` | Start the web preview |
| `npm test` | Run the Jest tests (engine, levels, save data) |
| `npm run lint` | Lint |
| `npm run typecheck` | Typecheck |
| `npm run icons` | Rebuild icons, splash and store graphics |
| `npm run sounds` | Rebuild sound effects and music |
| `npm run solutions` | Store the shortest routes of the hand-made levels (for instant hints) |
| `npx expo install <pkg>` | Add a package (always use this, not `npm install <pkg>`) |
| `npm run check:lock` | Check `package-lock.json` installs cleanly with npm 11 and npm 10, as EAS runs it (run after any package change) |
| `npm run fix:lock` | Repair the lock file when `check:lock` reports missing `@emnapi/*` packages |

Run `npm run lint`, `npm run typecheck` and `npm test` before you commit.

## Project structure

```
src/
  app/              Screens (Expo Router): home, levels, play/[id], skins, settings, how-to-play
  components/       Shared UI; components/game/ has the board and overlays
  game/             Engine, solver, level data, skins (no React)
  save/             Progress saved on the device (AsyncStorage) and the game provider
  audio/            Sound effects, music and haptics
  ads/              Rewarded-ad hooks (switched off, see docs/ads.md)
  update/           Google Play forced updates
  telemetry/        Firebase Analytics and Crashlytics (no-ops outside release Android builds)
  notifications/    Local play reminders (see docs/notifications.md)
  constants/        Theme
assets/             Images (tiles, elements, backgrounds, avatars) and sounds
scripts/            Level, art and sound generators
plugins/            Expo config plugins (native debug symbols, no push auto-registration)
store/              Play Store graphics and privacy policies
google-services.json  Firebase config for Android (see docs/firebase.md)
firebase.json     Child-safe Firebase settings (no advertising ID)
app.config.js     Build settings per EAS profile (APK size); the config itself is app.json
```

## Docs

| Guide | What's in it |
|---|---|
| [docs/levels.md](docs/levels.md) | Hand-made and generated levels, regenerating them |
| [docs/art-and-sound.md](docs/art-and-sound.md) | Scripts that build icons, tiles, skins and sounds |
| [docs/controls.md](docs/controls.md) | Touch and keyboard controls, the arrow-keys native module |
| [docs/play-store.md](docs/play-store.md) | Families Policy, building, Play Console setup, updates, crash reports |
| [docs/play-store-checklist.md](docs/play-store-checklist.md) | Yes/No Google Play compliance checklist to run before every release (Claude Code skill: `play-store-check`) |
| [docs/ads.md](docs/ads.md) | Kid-safe rewarded-ads design and go-live steps (ads are off) |
| [docs/firebase.md](docs/firebase.md) | Firebase Analytics and Crashlytics: setup, child-safe settings, events |
| [docs/notifications.md](docs/notifications.md) | Play reminder notifications: timing, permission, Play policy |

Rules for AI coding agents, including how docs are organised, are in [docs/AGENTS.md](docs/AGENTS.md). Claude Code, GitHub Copilot and Cursor are pointed to it from `.claude/CLAUDE.md`, `.github/copilot-instructions.md` and `.cursor/rules/project.mdc`.
