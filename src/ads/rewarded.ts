import { ADS_ENABLED } from './config';

/** Whether opt-in rewarded videos can be offered at all. */
export function rewardedAdsAvailable(): boolean {
  return ADS_ENABLED;
}

/**
 * Shows an opt-in rewarded video. Resolves true only when the player watched it to
 * the end and earned the reward; false if ads are off, unavailable or skipped.
 */
export async function showRewardedAd(): Promise<boolean> {
  if (!ADS_ENABLED) return false;
  // AdMob is connected here when ads go live — see docs/ads.md, step 3.
  return false;
}
