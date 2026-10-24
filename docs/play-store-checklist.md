# Google Play compliance checklist

Run this before every release. Gravity Arrows targets children (ages 5–10), so Google Play's **Families policy** applies on top of the normal rules. Mark each line **Yes**, **No** (fix it before releasing), **Manual** (done in Play Console or outside the code) or **N/A**.

To have Claude Code run it, ask for the `play-store-check` skill ("run the Play Store check").

## 1. Families: ads and identifiers

| # | Rule | How to check |
|---|---|---|
| 1.1 | No Android advertising ID (AAID) collected or sent; `AD_ID` permission not requested | `app.json` → `android.blockedPermissions` has `com.google.android.gms.permission.AD_ID`, `ACCESS_ADSERVICES_AD_ID` and `ACCESS_ADSERVICES_ATTRIBUTION`; `firebase.json` has `google_analytics_adid_collection_enabled: false` |
| 1.2 | Ads only from Families self-certified SDKs, or no ads | `src/ads/config.ts` → `ADS_ENABLED`; the only ad SDK is Google AdMob (`react-native-google-mobile-ads`, Families self-certified), never started while ads are off (see [ads.md](ads.md)) |
| 1.3 | No interest-based ads, remarketing or ad personalisation | `firebase.json` has `analytics_default_allow_ad_personalization_signals`, `analytics_default_allow_ad_storage` and `analytics_default_allow_ad_user_data` all `false` (exact names, see [firebase.md](firebase.md)); Google signals off in Firebase console |
| 1.4 | No location permission or precise location | `npx expo config --type introspect` → permissions |
| 1.5 | Every SDK is suitable for child-directed apps and set up for children | Firebase Analytics + Crashlytics with child-safe `firebase.json`; Play In-App Updates; `expo-notifications` with push auto-init off (`plugins/with-no-push-auto-init.js`) |

## 2. Privacy

| # | Rule | How to check |
|---|---|---|
| 2.1 | Privacy policy is live at a public URL and matches `store/privacy-policy.html` | Open https://vivdeveloper.github.io/gravityarrows_pages/privacy/ |
| 2.2 | Policy describes everything collected and sent (Firebase events, crash reports, IDs, update check, reminders) and retention | Compare with [firebase.md](firebase.md) "What is sent" and [notifications.md](notifications.md) |
| 2.3 | Policy covers children's privacy and gives a contact and a way to ask for deletion | "Children's privacy", "Your choices", "Contact" sections |
| 2.4 | In-app privacy text (Settings → For grown-ups) matches the policy | `src/app/settings.tsx` |
| 2.5 | Play Console **Data safety** answers match the code | [play-store.md](play-store.md) → Data safety |
| 2.6 | Save data really stays on the device | `app.json` → `android.allowBackup: false` |

## 3. Permissions

| # | Rule | How to check |
|---|---|---|
| 3.1 | Final permissions are minimal and each has a reason | `npx expo config --type introspect`, plus permissions that libraries add (for example `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` from `expo-notifications`) |
| 3.2 | No sensitive permissions: SMS, call log, contacts, location, camera, microphone, all-files storage, exact alarm, foreground service, overlay, query all packages | Same as 3.1; blocked ones show `tools:node="remove"` |
| 3.3 | Notification permission is asked in context (after the first finished level), never at launch | `src/app/play/[id].tsx` → `askReminderPermission` |

## 4. Engagement and monetisation

| # | Rule | How to check |
|---|---|---|
| 4.1 | Notifications aren't spammy or manipulative: daytime only, friendly wording, they stop, parents can turn them off | `src/notifications/schedule.ts`, Settings → Play reminders |
| 4.2 | No deceptive monetisation; coins are clearly in-game only; no in-app purchases | No billing library in `package.json` |
| 4.3 | No links out of the app, social features or chat (or they sit behind a parental gate) | Search `src/` for `Linking`, `openURL`, `WebBrowser` |
| 4.4 | Forced updates use Google Play In-App Updates and don't lock out offline players | `src/update/play-update.ts`, `src/components/update-gate.tsx` |

## 5. Content and store listing

| # | Rule | How to check |
|---|---|---|
| 5.1 | Content suits ages 5–10 (no violence, scary content or gambling-like mechanics) | Play the game; rating questionnaire answers |
| 5.2 | Icon, name and graphics are original (no Expo/React logos, no other brands) | `assets/images/`, `store/` |
| 5.3 | Store assets ready: 512×512 icon, 1024×500 feature graphic, at least 2 phone screenshots | `store/`, screenshots from a device |
| 5.4 | Target audience, content rating and ads declaration answered and consistent | [play-store.md](play-store.md) → Play Console setup |

## 6. Technical

| # | Rule | How to check |
|---|---|---|
| 6.1 | `targetSdkVersion` meets Google Play's requirement (currently API 35+) | [play-store.md](play-store.md) → Supported Android versions |
| 6.2 | Released as an Android App Bundle with an increasing `versionCode` | `eas.json` → `production` (`app-bundle`, `autoIncrement`) |
| 6.3 | 64-bit and 16 KB memory page size support | Comes with React Native 0.86 / Expo SDK 57; recheck after upgrades |
| 6.4 | Package name the same everywhere | `app.json`, `google-services.json`, Play Console |
| 6.5 | No crash on launch in release builds; Android back button works | Native modules loaded lazily; Pre-launch report; Android vitals |
| 6.6 | Accessibility basics: labelled buttons, readable text, nothing under the system bars | Pre-launch report accessibility section |

## Before you press "Release"

- `npm run lint`, `npm run typecheck`, `npm test` all pass.
- Internal testing build installed and played on an old (Android 8–10) and a new (Android 14–16) phone.
- Pre-launch report shows no crashes or policy warnings.
- If anything collected or sent changed, the privacy policy (live page), the in-app text and Data safety were updated together.
