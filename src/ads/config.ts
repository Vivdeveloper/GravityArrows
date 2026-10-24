/**
 * Ad setup. The AdMob SDK (react-native-google-mobile-ads) is installed, but ads are OFF.
 *
 * Before turning this on, follow docs/ads.md (AdMob IDs, publish the ads privacy policy,
 * update the Play Console ads + Data safety answers).
 */
export const ADS_ENABLED = false;

/** Coins for watching an opt-in video on the Skins screen. */
export const REWARDED_COINS = 30;

/**
 * Hints per level visit before the hint button offers a video. Only while ads are on:
 * with ads off, hints stay unlimited, so a child is never left without help.
 */
export const FREE_HINTS = 1;
/** Hints added by one opt-in video. */
export const HINTS_PER_VIDEO = 1;

/** Coins in the daily treasure chest on the home screen (doubled by an opt-in video). */
export const CHEST_COINS = 20;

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

/**
 * AdMob rewarded ad unit for Android (AdMob console → Ad units). While empty, and always in
 * development builds, Google's test rewarded unit is used, so a missing ID never shows live ads.
 */
export const REWARDED_AD_UNIT = '';

/** How long to wait for a video to load before giving up quietly (the button just stops spinning). */
export const AD_LOAD_TIMEOUT_MS = 15_000;
