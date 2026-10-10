/**
 * Ad setup. Ads are OFF: the app ships with no ad SDK.
 *
 * Before turning this on, follow docs/ads.md (install AdMob, publish the ads
 * privacy policy, update the Play Console ads + Data safety answers).
 */
export const ADS_ENABLED = false;

/** Coins for watching an opt-in video on the Skins screen. */
export const REWARDED_COINS = 30;

/**
 * Every ad request is marked as for children (Google Play Families policy + COPPA):
 * no personalised ads, family-safe (G) content only.
 */
export const CHILD_SAFE_REQUEST = {
  tagForChildDirectedTreatment: true,
  tagForUnderAgeOfConsent: true,
  maxAdContentRating: 'G',
  requestNonPersonalizedAdsOnly: true,
} as const;

/** AdMob rewarded ad unit for Android (from the AdMob console). */
export const REWARDED_AD_UNIT = '';
