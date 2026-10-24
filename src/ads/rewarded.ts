import { AppState, Platform } from 'react-native';

import { reportError } from '@/telemetry/firebase';

import { loadAdMob } from './admob';
import { AD_LOAD_TIMEOUT_MS, ADS_ENABLED, CHILD_SAFE_REQUEST, REWARDED_AD_UNIT } from './config';

/** Whether opt-in rewarded videos can be offered at all (Android only: web is just for previews). */
export function rewardedAdsAvailable(): boolean {
  return ADS_ENABLED && Platform.OS === 'android';
}

type Ads = typeof import('react-native-google-mobile-ads');

/** The SDK, loaded only when an ad is first wanted (admob.android.ts; web and tests get a stand-in). */
let sdk: Promise<Ads> | null = null;

/** Child-safe settings must be set before the SDK starts (Google Play Families policy, COPPA). */
function start(): Promise<Ads> {
  sdk ??= loadAdMob().then(async (ads) => {
    await ads
      .default()
      .setRequestConfiguration({
        maxAdContentRating: ads.MaxAdContentRating.G,
        tagForChildDirectedTreatment: CHILD_SAFE_REQUEST.tagForChildDirectedTreatment,
        tagForUnderAgeOfConsent: CHILD_SAFE_REQUEST.tagForUnderAgeOfConsent,
      });
    await ads.default().initialize();
    return ads;
  });
  // A failed start is retried on the next tap instead of being cached.
  sdk.catch(() => (sdk = null));
  return sdk;
}

/** One video at a time: a second tap while one is loading or playing is ignored. */
let showing = false;

/**
 * Shows an opt-in rewarded video. Resolves true only when the player watched it to
 * the end and earned the reward; false if ads are off, unavailable, failed or skipped.
 *
 * `wanted` is checked when the video has loaded: if the child has since closed the offer or left
 * the screen (or the app is in the background), the video is dropped instead of popping up mid-game.
 */
export async function showRewardedAd(wanted: () => boolean = () => true): Promise<boolean> {
  if (!rewardedAdsAvailable() || showing) return false;
  showing = true;
  try {
    const ads = await start();
    const unit = __DEV__ || !REWARDED_AD_UNIT ? ads.TestIds.REWARDED : REWARDED_AD_UNIT;
    const ad = ads.RewardedAd.createForAdRequest(unit, {
      requestNonPersonalizedAdsOnly: CHILD_SAFE_REQUEST.requestNonPersonalizedAdsOnly,
    });
    return await new Promise<boolean>((resolve) => {
      let earned = false;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        subs.forEach((unsubscribe) => unsubscribe());
        // Frees the native ad, and cancels a load that is still running after a timeout.
        ad.destroy();
        resolve(earned);
      };
      // No video in time (offline, no fill): give up quietly.
      const timer = setTimeout(finish, AD_LOAD_TIMEOUT_MS);
      const subs = [
        ad.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
          if (!wanted() || AppState.currentState !== 'active') {
            finish();
            return;
          }
          // Showing now: the timeout must never drop a video that is about to play.
          clearTimeout(timer);
          ad.show().catch(finish);
        }),
        ad.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => {
          earned = true;
        }),
        ad.addAdEventListener(ads.AdEventType.CLOSED, finish),
        ad.addAdEventListener(ads.AdEventType.ERROR, finish),
      ];
      ad.load();
    });
  } catch (error) {
    reportError(error);
    return false;
  } finally {
    showing = false;
  }
}
