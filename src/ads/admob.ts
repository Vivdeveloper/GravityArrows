/**
 * Web and tests: AdMob has no web version, and importing it breaks the web bundle, so this
 * stand-in never loads it. Android uses admob.android.ts.
 */
export function loadAdMob(): Promise<typeof import('react-native-google-mobile-ads')> {
  return Promise.reject(new Error('AdMob only runs on Android'));
}
