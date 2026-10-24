# Releasing on Google Play

Gravity Arrows is built to meet Google Play's **Families Policy** (target age 5–10).

## Already handled in the app

- No ads, in-app purchases, accounts, sign-in, chat or links out of the app.
- No personal data collected; progress is stored only on the device (AsyncStorage). Android Auto Backup is off (`android.allowBackup: false` in `app.json`), so it isn't copied to Google Drive and is deleted with the app, as the privacy policy says.
- Firebase Analytics and Crashlytics send anonymous game stats and crash reports, with the advertising ID and ad personalisation switched off (see [firebase.md](firebase.md)).
- Permissions in the final app (check with `npx expo config --type introspect` plus the library manifests):

  | Permission | Why |
  |---|---|
  | `INTERNET`, `ACCESS_NETWORK_STATE` | React Native, images, Firebase, update check |
  | `VIBRATE` | Haptic feedback |
  | `MODIFY_AUDIO_SETTINGS` | Sound effects and music (`expo-audio`) |
  | `WAKE_LOCK` | Firebase Analytics sends events in the background |
  | `POST_NOTIFICATIONS` | Play reminders (Android 13+ asks once, after the first level) |
  | `RECEIVE_BOOT_COMPLETED` | Keeps scheduled reminders after the phone restarts |

  Blocked in `app.json` → `blockedPermissions`: microphone, storage, overlay, foreground services, the advertising ID (`AD_ID`) and the Privacy Sandbox ad permissions (`ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`). No exact-alarm permission: reminders use inexact timing.
- Privacy summary shown in-app under Settings → For grown-ups.
- Play reminders: local notifications every 3 hours in the daytime, stopping after 3 days without play; permission asked once after the first level; switch in Settings (see [notifications.md](notifications.md)).
- Forced updates: when Google Play has a newer version, a popup blocks the game until the player updates (Google Play In-App Updates, immediate flow, in `src/components/update-gate.tsx`).
- "Reset progress" needs a press-and-hold, so children can't erase progress by accident.
- The Android back button pauses the game instead of quitting the level.
- Content stays clear of the Android navigation bar (edge-to-edge).
- Builds target the latest Android API level (Expo SDK 57). EAS raises `versionCode` on each production build.

## Supported Android versions

Set by Expo SDK 57 / React Native 0.86 (check again after an SDK upgrade):

| Setting | Value | Meaning |
|---|---|---|
| `minSdkVersion` | 24 | Runs on **Android 7.0 (2016) and newer**, nearly every phone still in use |
| `targetSdkVersion` | 36 | Built for **Android 16**, which meets Google Play's target-API rule for new apps and updates |
| `compileSdkVersion` | 36 | Uses the Android 16 SDK |

Behaviour that differs by version is handled: the Android 12+ splash screen, Android 13+ themed icon and notification permission, Android 15+ edge-to-edge layout and predictive back (turned off in `app.json`). React Native 0.86 supports the 16 KB memory page size Google Play requires for Android 15+ devices.

Test on at least one old phone (Android 8–10) and one new one (Android 14–16), or use the Pre-launch report, which runs the build on a range of real devices.

## App size

| Build | What's inside | Size a player downloads |
|---|---|---|
| `preview` (`.apk` for testing) | 64-bit ARM only (`arm64-v8a`), compressed native libraries | Roughly 25–35 MB |
| `production` (`.aab` for Play) | All four CPU types, so every device can install it | Google Play sends each phone only its own CPU type: roughly 25–35 MB |

- The settings live in `app.config.js` (via `expo-build-properties`), switched by `APP_VARIANT=preview` from `eas.json`.
- Both builds use R8 and resource shrinking, which removes unused Java code and resources. If a release build behaves differently from development (for example a native feature stops working), check R8 first: turn `enableMinifyInReleaseBuilds` off in `app.config.js` and rebuild to compare.
- Most of the size is native code (React Native, Hermes, Reanimated, Firebase); images and sounds are only about 5 MB.
- A universal APK with every CPU type is about 4× bigger. Don't share that one; use the `preview` profile.
- Play Console → **App bundle explorer** shows the real download size per device after you upload.

## Build and upload

```bash
npx eas-cli@latest build -p android --profile preview      # installable .apk for testing
npx eas-cli@latest build -p android --profile production   # .aab for the store
npx eas-cli@latest submit -p android --profile production  # upload it (or upload the .aab by hand)
```

Before building, run `npm run check:lock` and commit `package-lock.json`. EAS installs with `npm ci` on Node 24.13.0 (pinned in `eas.json`), and a lock file that doesn't match stops the build (see [AGENTS.md](AGENTS.md)).

Release to an **Internal testing** track first to catch crashes before the public launch.

## Play Console setup (first release)

1. **Privacy policy**: `store/privacy-policy.html` is a copy of the live policy at **https://vivdeveloper.github.io/gravityarrows_pages/privacy/** (repo: github.com/Vivdeveloper/gravityarrows_pages, which also has the Terms of Use at `/terms/`). Paste this URL in *App content → Privacy policy*. To change it, edit `privacy/index.html` in that repo and this copy together. It already describes the optional child-safe AdMob videos, so it stays correct when ads are switched on.
2. **Target audience and content**: choose ages **5 and under**, **6–8** and/or **9–12**. Answer that the app does not contain ads.
3. **Data safety** (because of Firebase Analytics and Crashlytics):
   - Does your app collect or share any of the required user data types? **Yes**.
   - Is all data encrypted in transit? **Yes**. Can users request deletion? **Yes** (by email, see the privacy policy).
   - Data types, each **Collected** (not shared: Google processes it as a service provider), **not processed ephemerally**, **required** (no opt-out):
     - *App activity → App interactions*: purpose **Analytics**.
     - *App info and performance → Crash logs* and *Diagnostics*: purposes **App functionality**, **Analytics**.
     - *Device or other IDs* (Firebase app-instance and installation IDs, not the advertising ID): purposes **Analytics**, **App functionality**.
   - Check Google's "Data disclosure" pages for Google Analytics for Firebase and Crashlytics for the SDK version you ship.
4. **Content rating**: fill in the IARC questionnaire (category: Game; no violence, no user interaction, no sharing of location, no purchases). Expected rating: Everyone / PEGI 3.
5. **Ads declaration**: **No, my app does not contain ads**.
6. **Store listing**:
   - App icon: `store/icon-512.png`
   - Feature graphic: `store/feature-graphic-1024x500.png`
   - Phone screenshots: at least 2, taken on a device (1080×1920 or similar)
   - Short description (80 characters max), for example: *Swipe, flip gravity and solve 1000+ colourful arrow puzzles!*
7. **Contact details**: developer email choudharyvivek195@gmail.com.

## Releasing an update (forced update)

1. Build and submit the new version as above. EAS raises the `versionCode` for you.
2. Once Google Play publishes it, players on an older version see the **New Update!** popup at launch and must update to keep playing.
3. To test it: upload a build to *Internal app sharing* or an internal testing track, install it, then upload a newer build. Open the older app and the popup should appear. It never appears in Expo Go or development builds.
4. If the player is offline, or Google Play can't run the update, the game isn't blocked; it asks again next time.

## Crash reports

Crashes are reported in two places:

- **Firebase Crashlytics** (Firebase console → Crashlytics): JavaScript and native crashes with the level being played. See [firebase.md](firebase.md).
- **Google Play Android vitals**, with no setup:
  - Where: Play Console → **Monitor and improve → Android vitals → Crashes and ANRs**.
  - Release builds include native debug symbols (`plugins/with-native-debug-symbols.js`), so native stack traces are readable.
  - JavaScript errors appear as `JavascriptException` with the error message.
  - Reports appear a few hours after a crash, from users who allow "Usage & diagnostics".

## Adding ads later

Ads are designed in but switched off. Follow [ads.md](ads.md), and don't change the Play Console ads or Data safety answers until the build with ads is released.
