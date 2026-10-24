# Ads (switched off)

Ads are **off** today: `ADS_ENABLED = false` in `src/ads/config.ts`. Google AdMob (`react-native-google-mobile-ads`) is installed and connected in `src/ads/rewarded.ts`, but it never starts or requests an ad while the switch is off. It still needs your own AdMob IDs (it uses Google's test IDs now) before going live.

How it works:

- The SDK is imported only in `src/ads/admob.android.ts`, so the web build and tests never bundle it (`admob.ts` is their stand-in). It starts on the first tap of an ad button.
- Before starting, it sets child-safe request settings: max rating G, child-directed, under the age of consent, non-personalised ads only.
- It loads one rewarded video, shows it, and reports the reward only if the child watched to the end. If nothing loads within `AD_LOAD_TIMEOUT_MS` (15 s), it gives up quietly. One video at a time.
- A video that finishes loading after the child closed the offer, left the screen or switched apps is dropped, never shown mid-game.
- Debug builds and an empty `REWARDED_AD_UNIT` always use Google's test unit, so live ads can't show by mistake.
- AdMob has native code, so it doesn't run in Expo Go: test with a development build (`npx expo run:android` or `eas build --profile development`).

Don't change the Play Console ads or Data safety answers until the build with ads is released.

## The design (Google Play Families Policy)

| Rule for kids' apps | How Gravity Arrows does it |
|---|---|
| No full-screen ads that interrupt play, none at app launch | **No interstitials and no banners.** Only opt-in rewarded videos. |
| Ads must be clearly different from the game | Purple button with a gold **AD** badge; screen readers hear "Advertisement". |
| One ad placement per screen | See *Rewards* below: one video offer per screen, always next to a free choice. |
| Opt-in ads must be closeable after 5 seconds | AdMob rewarded ads with child-directed treatment follow this. |
| No personalised or interest-based ads | Every request: child-directed, under age of consent, max rating **G**, non-personalised only (`CHILD_SAFE_REQUEST`). |
| No advertising ID (AAID) in child-only apps | `com.google.android.gms.permission.AD_ID` is blocked in `app.json`. |
| Only Families self-certified ad SDKs | Google AdMob is self-certified. Don't add mediation networks unless they are too. |
| Coins must not look like real money | There are no purchases; coins are only earned in the game. |

## Rewards

All amounts are in `src/ads/config.ts`. Every offer is a tap on a purple button with the gold **AD** badge; nothing plays on its own, and a child can always carry on without watching. With `ADS_ENABLED = false` none of these offers show.

| Where | Without a video | With an opt-in video |
|---|---|---|
| Play screen, hint button | `FREE_HINTS` (1) hint per level visit; restarting doesn't refill them. A badge on the bulb shows how many are left. Only a real arrow uses one up. | When it's used, a *More hints?* popup offers `HINTS_PER_VIDEO` (1) more per video, or *Keep playing*. With ads off, hints are unlimited and there is no badge. |
| Home screen, treasure chest | Once per local day: `CHEST_COINS` (20) coins. | *Double it!*: twice as many. |
| Skins screen | Coin skins as before. | Video-only skins (`videos` in `src/game/skins.ts`: Star Kitty 3, Gold Dino 4, Sea Robo 5). Each tap on the card plays one video; the last one unlocks and wears the skin. Hidden while ads are off, unless already owned. |
| Skins screen, top | | *Watch a video +30 coins* (`REWARDED_COINS`). |
| Level Complete | Coins for new stars. | *Double coins*, once per level. |

Each video watched to the end sends the `ad_reward` analytics event with its placement (see [firebase.md](firebase.md)).

## Go-live steps

1. **AdMob console**
   - Create an AdMob account and add the Android app (`com.vivlab.gravityarrow`).
   - App settings → mark the app as **directed to children** (child-directed treatment for all requests).
   - Blocking controls → set **Max ad content rating: G**; block sensitive categories.
   - Create one **Rewarded** ad unit. Copy the **App ID** (`ca-app-pub-…~…`) and the **ad unit ID** (`ca-app-pub-…/…`).

2. **Your AdMob IDs** (the SDK is already installed and connected)
   - App ID → `ADMOB_ANDROID_APP_ID` in `app.config.js` (now Google's sample ID, which only serves test ads).
   - Rewarded ad unit ID → `REWARDED_AD_UNIT` in `src/ads/config.ts`.
   - Keep `com.google.android.gms.permission.AD_ID` and the `android.permission.ACCESS_ADSERVICES_*` permissions (AD_ID, ATTRIBUTION, TOPICS: the AdMob SDK adds them for interest-based ads) in `android.blockedPermissions` in `app.json`. After a build, check the merged manifest still has none of them.
   - Changing the App ID needs a new build; an over-the-air update can't change it.

3. **Test**: in a development build, tap each ad button (Skins +30, Double coins, More hints, the daily chest's Double it!, a video skin) with `ADS_ENABLED = true`. Debug builds always get Google's test ads.

4. **Switch on**: set `ADS_ENABLED = true` in `src/ads/config.ts`. The ad buttons, the hint limit, the video skins and the ads wording in Settings appear automatically.

5. **Privacy policy**: the live policy (https://vivdeveloper.github.io/gravityarrows_pages/privacy/, copy in `store/privacy-policy.html`) already describes the opt-in AdMob videos. Check it still matches what ships, and make sure Play Console uses that URL.

6. **Play Console** (before releasing the build with ads):
   - *App content → Ads*: **Yes, my app contains ads**.
   - *Data safety*: update it using Google's "Google Mobile Ads SDK — Data disclosure" page (AdMob collects things like IP-based approximate location, app interactions, diagnostics and device/app set IDs for advertising and fraud prevention, shared with Google). Answer for the SDK version you ship.
   - *Target audience*: unchanged. Google reviews kids' apps with ads closely, so keep the design above.

7. **Test** with the debug build (`__DEV__` uses Google's test ads), then an internal testing track, before production. Never tap your own live ads.
