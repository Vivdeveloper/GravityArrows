# Ads (switched off)

Ads are **off** today: `ADS_ENABLED = false` in `src/ads/config.ts`, and no ad SDK is installed. The app is already designed for ads, so turning them on is a small change.

Don't change the Play Console ads or Data safety answers until the build with ads is released.

## The design (Google Play Families Policy)

| Rule for kids' apps | How Gravity Arrows does it |
|---|---|
| No full-screen ads that interrupt play, none at app launch | **No interstitials and no banners.** Only opt-in rewarded videos. |
| Ads must be clearly different from the game | Purple button with a gold **AD** badge; screen readers hear "Advertisement". |
| One ad placement per screen | Skins screen: *Watch a video +30 coins*. Level Complete: *Double coins* (once per level). |
| Opt-in ads must be closeable after 5 seconds | AdMob rewarded ads with child-directed treatment follow this. |
| No personalised or interest-based ads | Every request: child-directed, under age of consent, max rating **G**, non-personalised only (`CHILD_SAFE_REQUEST`). |
| No advertising ID (AAID) in child-only apps | `com.google.android.gms.permission.AD_ID` is blocked in `app.json`. |
| Only Families self-certified ad SDKs | Google AdMob is self-certified. Don't add mediation networks unless they are too. |
| Coins must not look like real money | There are no purchases; coins are only earned in the game. |

## Go-live steps

1. **AdMob console**
   - Create an AdMob account and add the Android app (`com.vivgame.gravityarrows`).
   - App settings → mark the app as **directed to children** (child-directed treatment for all requests).
   - Blocking controls → set **Max ad content rating: G**; block sensitive categories.
   - Create one **Rewarded** ad unit. Copy the **App ID** (`ca-app-pub-…~…`) and the **ad unit ID** (`ca-app-pub-…/…`).

2. **Install the SDK**
   ```bash
   npx expo install react-native-google-mobile-ads
   ```
   Add the plugin to `app.json` → `expo.plugins`:
   ```json
   ["react-native-google-mobile-ads", { "androidAppId": "ca-app-pub-XXXXXXXX~XXXXXXXX" }]
   ```
   Keep `com.google.android.gms.permission.AD_ID` in `android.blockedPermissions`.

3. **Connect AdMob in `src/ads/rewarded.ts`**: set `REWARDED_AD_UNIT` in `src/ads/config.ts`, then replace `showRewardedAd`:
   ```ts
   import mobileAds, { AdEventType, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';

   import { ADS_ENABLED, CHILD_SAFE_REQUEST, REWARDED_AD_UNIT } from './config';

   let ready: Promise<unknown> | null = null;

   /** Child-safe settings must be set before the SDK starts. */
   function init() {
     ready ??= mobileAds()
       .setRequestConfiguration({
         maxAdContentRating: MaxAdContentRating.G,
         tagForChildDirectedTreatment: CHILD_SAFE_REQUEST.tagForChildDirectedTreatment,
         tagForUnderAgeOfConsent: CHILD_SAFE_REQUEST.tagForUnderAgeOfConsent,
       })
       .then(() => mobileAds().initialize());
     return ready;
   }

   export async function showRewardedAd(): Promise<boolean> {
     if (!ADS_ENABLED) return false;
     await init();
     const ad = RewardedAd.createForAdRequest(__DEV__ ? TestIds.REWARDED : REWARDED_AD_UNIT, {
       requestNonPersonalizedAdsOnly: CHILD_SAFE_REQUEST.requestNonPersonalizedAdsOnly,
     });
     return new Promise((resolve) => {
       let earned = false;
       const subs = [
         ad.addAdEventListener(RewardedAdEventType.LOADED, () => ad.show().catch(finish)),
         ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => (earned = true)),
         ad.addAdEventListener(AdEventType.CLOSED, finish),
         ad.addAdEventListener(AdEventType.ERROR, finish),
       ];
       function finish() {
         subs.forEach((unsubscribe) => unsubscribe());
         resolve(earned);
       }
       ad.load();
     });
   }
   ```
   Check the library's docs at the time; its API can change between versions.

4. **Switch on**: set `ADS_ENABLED = true` in `src/ads/config.ts`. The ad buttons and the ads wording in Settings appear automatically.

5. **Privacy policy**: publish `store/privacy-policy-with-ads.html` (update its date to the release day) as the live policy, replacing `index.html` in the `gravity-arrows-privacy` repo. Also copy it over `store/privacy-policy.html`.

6. **Play Console** (before releasing the build with ads):
   - *App content → Ads*: **Yes, my app contains ads**.
   - *Data safety*: update it using Google's "Google Mobile Ads SDK — Data disclosure" page (AdMob collects things like IP-based approximate location, app interactions, diagnostics and device/app set IDs for advertising and fraud prevention, shared with Google). Answer for the SDK version you ship.
   - *Target audience*: unchanged. Google reviews kids' apps with ads closely, so keep the design above.

7. **Test** with the debug build (`__DEV__` uses Google's test ads), then an internal testing track, before production. Never tap your own live ads.
