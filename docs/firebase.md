# Firebase

The app is registered in the Firebase project **gravityarrows** as the Android app `com.vivlab.gravityarrow` (`google-services.json` must be downloaded for that package; the app was first registered as `com.vivgame.gravityarrows`), and uses **Google Analytics for Firebase** and **Firebase Crashlytics** (React Native Firebase v26).

## Files

| File | What it does |
|---|---|
| `google-services.json` | Firebase config from the Firebase console → Project settings → Your apps. `app.json` → `expo.android.googleServicesFile` points to it. |
| `firebase.json` | Child-safe settings read at build time (see below). |
| `app.json` → `plugins` | `@react-native-firebase/app`, `analytics` and `crashlytics` config plugins add the Gradle plugins for you. Don't edit Gradle files. |
| `src/telemetry/firebase.ts` | The only place the app calls Firebase. |

- `package_name` in `google-services.json` must match `expo.android.package`. If you change the package name, add it in the Firebase console and download a fresh file.
- The `api_key` isn't a secret (it ships in every Android app), but restrict it in Google Cloud console → APIs & Services → Credentials to the Android app.
- Firebase is native code, so it needs a development or release build, not Expo Go.

## Child-safe settings (`firebase.json`)

Gravity Arrows targets children (Google Play Families Policy, COPPA), so:

- `google_analytics_adid_collection_enabled: false`: never collect the advertising ID. The `AD_ID` permission is also blocked in `app.json`.
- `google_analytics_ssaid_collection_enabled: false`: no Android device ID.
- `analytics_default_allow_ad_personalization_signals`, `analytics_default_allow_ad_storage`, `analytics_default_allow_ad_user_data`: all `false` (ad consent denied by default).

Use exactly these key names: React Native Firebase reads them in `node_modules/@react-native-firebase/analytics/android/build.gradle`, and a misspelt key is silently ignored, leaving the setting at its default (on). Note the ad-consent keys have no `google_` prefix, while the ID and screen-reporting keys do. After changing the file, check the merged `AndroidManifest.xml` of a release build.
- `google_analytics_automatic_screen_reporting_enabled: false`: only the events below are sent.
- `crashlytics_auto_collection_enabled: true`: crashes are reported automatically.

In the Firebase console, also:

- Analytics → Admin → Data settings → **Data retention: 2 months** (the privacy policy says so).
- Analytics → Admin → Data collection: leave **Google signals** and **ads personalisation** off.
- Project settings → Integrations: don't link AdMob or Google Ads for personalisation.

## What is sent

Only the Play Store (production) build sends anything. `src/telemetry/firebase.ts`:

- does nothing in Expo Go, on web or in tests;
- in development builds and **preview (test) APKs** switches collection off natively (`setAnalyticsCollectionEnabled(false)`, `setCrashlyticsCollectionEnabled(false)`), so testers don't count as real players. Preview builds are recognised by `extra.appVariant`, set in `app.config.js` from `APP_VARIANT` in `eas.json`. Firebase starts before the app's code, so a test build's very first launch may still send `first_open`/`session_start`; later launches send nothing. The setting is saved on the phone, so the production build always switches collection back on.

In production builds Analytics also sends its automatic events (`first_open`, `session_start`, `user_engagement`), and the game sends:

| Event | When | Parameters |
|---|---|---|
| `level_start` | A level opens or restarts | `level` |
| `level_end` | A level is finished | `level`, `success` |
| `level_result` | A level is finished | `level`, `stars`, `moves`, `hints` |
| `hint_used` | The hint button is tapped | `level`, `stuck` |
| `ad_reward` | An opt-in video was watched to the end (ads are off today, see [ads.md](ads.md)) | `placement`: `skins_coins`, `double_coins`, `hints`, `chest` or `skin` |

Crashlytics gets uncaught JavaScript and native crashes automatically, the current `level` as a crash attribute, a short log ("Level 12 started"), and save-file errors via `reportError`.

Never send names, free text or anything a child types.

## Where to look

- Firebase console → **Analytics → Events**: level funnel and hint use (events can take up to 24 hours; use DebugView while testing).
- Firebase console → **Crashlytics**: crashes grouped by error, with the level attribute.

## Privacy and Play Console

Firebase changes the Play Console answers. When you change what's collected, update:

- `store/privacy-policy.html` and the live page it copies (see [play-store.md](play-store.md)).
- The Settings → Privacy text in `src/app/settings.tsx`.
- The **Data safety** answers in [play-store.md](play-store.md).
