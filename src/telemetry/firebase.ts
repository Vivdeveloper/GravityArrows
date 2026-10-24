import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

type AnalyticsModule = typeof import('@react-native-firebase/analytics');
type CrashlyticsModule = typeof import('@react-native-firebase/crashlytics');

/**
 * Firebase native modules only exist in real Android builds, not in Expo Go, on web or in tests,
 * so they're loaded on demand and every call is a no-op without them.
 * Child-safe settings (no advertising ID, no ad personalisation) live in firebase.json — see docs/firebase.md.
 */
function load<T>(name: 'analytics' | 'crashlytics'): T | null {
  if (Platform.OS !== 'android' || isRunningInExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (name === 'analytics' ? require('@react-native-firebase/analytics') : require('@react-native-firebase/crashlytics')) as T;
  } catch {
    return null;
  }
}

/** Runs a telemetry call; telemetry must never break the game. */
function safely(call: () => unknown) {
  try {
    const result = call();
    if (result instanceof Promise) result.catch(() => {});
  } catch {
    // ignore
  }
}

/**
 * Only real players count. Development builds and preview (test) APKs use the same Firebase
 * project, so they switch collection off natively and send nothing themselves. Firebase starts
 * before this code runs, so a test build's very first launch may still send first_open.
 * The switch is saved on the phone, so a production build always switches it back on.
 */
const collect = !__DEV__ && Constants.expoConfig?.extra?.appVariant !== 'preview';

const analyticsModule = load<AnalyticsModule>('analytics');
const crashlyticsModule = load<CrashlyticsModule>('crashlytics');
if (analyticsModule) safely(() => analyticsModule.setAnalyticsCollectionEnabled(analyticsModule.getAnalytics(), collect));
if (crashlyticsModule) safely(() => crashlyticsModule.setCrashlyticsCollectionEnabled(crashlyticsModule.getCrashlytics(), collect));
const analytics = collect ? analyticsModule : null;
const crashlytics = collect ? crashlyticsModule : null;

export function trackLevelStart(level: number) {
  if (analytics) safely(() => analytics.logLevelStart(analytics.getAnalytics(), { level }));
  if (crashlytics) {
    safely(() => crashlytics.setAttribute(crashlytics.getCrashlytics(), 'level', String(level)));
    safely(() => crashlytics.log(crashlytics.getCrashlytics(), `Level ${level} started`));
  }
}

export function trackLevelComplete(level: number, stars: number, moves: number, hints: number) {
  if (analytics) {
    safely(() => analytics.logLevelEnd(analytics.getAnalytics(), { level, success: true }));
    safely(() => analytics.logEvent(analytics.getAnalytics(), 'level_result', { level, stars, moves, hints }));
  }
  if (crashlytics) safely(() => crashlytics.log(crashlytics.getCrashlytics(), `Level ${level} complete`));
}

export function trackHint(level: number, stuck: boolean) {
  if (analytics) safely(() => analytics.logEvent(analytics.getAnalytics(), 'hint_used', { level, stuck }));
}

/** Where an opt-in rewarded video was watched to the end (see docs/ads.md). */
export type AdPlacement = 'skins_coins' | 'double_coins' | 'hints' | 'chest' | 'skin';

export function trackAdReward(placement: AdPlacement) {
  if (analytics) safely(() => analytics.logEvent(analytics.getAnalytics(), 'ad_reward', { placement }));
}

/** Sends a caught error to Crashlytics (uncaught JS errors are reported automatically). */
export function reportError(error: unknown) {
  if (!crashlytics) return;
  const err = error instanceof Error ? error : new Error(String(error));
  safely(() => crashlytics.recordError(crashlytics.getCrashlytics(), err));
}
