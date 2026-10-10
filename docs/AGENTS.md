This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

### Lock file (EAS builds run `npm ci`)

- EAS runs `npm ci`, which fails if `package-lock.json` doesn't match `package.json` exactly. npm 10 and npm 11 write optional WebAssembly packages (`@emnapi/*`) differently, so a lock written by one can break the other.
- Node is pinned to **24.13.0** (npm 11.6.2) in `.nvmrc`, `package.json` → `engines` and `eas.json` → `build.base.node`. Use that version locally and change all three together.
- After adding, removing or upgrading any package, run `npm run check:lock`. It does a dry-run clean install with npm 11 and npm 10; both must pass before you commit or build.
- `npx expo install` (npm 11) drops the `@emnapi/*` entries every time. If `check:lock` fails with "Missing: @emnapi/... from lock file", run `npm run fix:lock` (rewrites only the lock file with npm 10, no version changes), then `npm run check:lock` again.
- Commit `package-lock.json` together with `package.json`; never build with an uncommitted lock file.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Documentation

- `README.md` is the only Markdown file at the project root. Keep it short: what the app is, getting started, commands, project structure and a table linking to every guide in `docs/`.
- Every other Markdown file goes in `docs/`, including this one. Use lowercase kebab-case names (`play-store.md`); `AGENTS.md` is the exception.
- One topic per file, starting with a single `#` title. Update the guide that already covers a topic instead of making a new one.
- When you add, rename or remove a file in `docs/`, update the Docs table in `README.md` in the same change.
- When you change code, scripts or commands that a guide describes, update that guide in the same change. Code comments link to guides by path (for example `see docs/ads.md`); fix those links if a guide moves.
- Link between guides with relative paths (`[ads.md](ads.md)` inside `docs/`, `[docs/ads.md](docs/ads.md)` from the README).
- Pointer files in `.claude/`, `.github/` and `.cursor/` only send agents here. Put rules in this file, not in those.
