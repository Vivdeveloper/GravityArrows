import { Platform } from 'react-native';

type AnalyticsModule = typeof import('@react-native-firebase/analytics');
type CrashlyticsModule = typeof import('@react-native-firebase/crashlytics');

/**
 * Firebase native modules only exist in real Android builds, not in Expo Go, on web, in
 * development or in tests, so they're loaded on demand and every call is a no-op without them.
 * Child-safe settings (no advertising ID, no ad personalisation) live in firebase.json — see docs/firebase.md.
 */
function load<T>(name: 'analytics' | 'crashlytics'): T | null {
  if (Platform.OS !== 'android' || __DEV__) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (name === 'analytics' ? require('@react-native-firebase/analytics') : require('@react-native-firebase/crashlytics')) as T;
  } catch {
    return null;
  }
}

const analytics = load<AnalyticsModule>('analytics');
const crashlytics = load<CrashlyticsModule>('crashlytics');

/** Runs a telemetry call; telemetry must never break the game. */
function safely(call: () => unknown) {
  try {
    const result = call();
    if (result instanceof Promise) result.catch(() => {});
  } catch {
    // ignore
  }
}

export function trackLevelStart(level: number) {
  if (analytics) safely(() => analytics.logLevelStart(analytics.getAnalytics(), { level }));
  if (crashlytics) {
    const c = crashlytics.getCrashlytics();
    safely(() => crashlytics.setAttribute(c, 'level', String(level)));
    safely(() => crashlytics.log(c, `Level ${level} started`));
  }
}

export function trackLevelComplete(level: number, stars: number, moves: number, hints: number) {
  if (analytics) {
    const a = analytics.getAnalytics();
    safely(() => analytics.logLevelEnd(a, { level, success: true }));
    safely(() => analytics.logEvent(a, 'level_result', { level, stars, moves, hints }));
  }
  if (crashlytics) safely(() => crashlytics.log(crashlytics.getCrashlytics(), `Level ${level} complete`));
}

export function trackHint(level: number, stuck: boolean) {
  if (analytics) safely(() => analytics.logEvent(analytics.getAnalytics(), 'hint_used', { level, stuck }));
}

/** Sends a caught error to Crashlytics (uncaught JS errors are reported automatically). */
export function reportError(error: unknown) {
  if (!crashlytics) return;
  const err = error instanceof Error ? error : new Error(String(error));
  safely(() => crashlytics.recordError(crashlytics.getCrashlytics(), err));
}
