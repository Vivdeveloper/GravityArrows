import { Platform } from 'react-native';

type InAppUpdates = typeof import('expo-in-app-updates');

/**
 * Google Play's in-app updates module only exists in real Android builds, not in
 * Expo Go, on web or in development, so it is loaded lazily and may be missing.
 */
function playUpdates(): InAppUpdates | null {
  if (Platform.OS !== 'android' || __DEV__) return null;
  try {
    // Loaded on demand: a top-level import would crash where the native module is missing.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-in-app-updates') as InAppUpdates;
  } catch {
    return null;
  }
}

/**
 * True when Google Play has a newer version that can be installed right now (or an
 * update was interrupted and should resume). Offline or Play errors never block play.
 */
export async function isUpdateRequired(): Promise<boolean> {
  const mod = playUpdates();
  if (!mod) return false;
  try {
    const result = await mod.checkForUpdate();
    return !!result.updateInProgress || (result.updateAvailable && !!result.immediateAllowed);
  } catch {
    return false;
  }
}

/** Opens Google Play's full-screen update. Resolves false if it could not start. */
export async function startForcedUpdate(): Promise<boolean> {
  const mod = playUpdates();
  if (!mod) return false;
  try {
    return await mod.startUpdate(true);
  } catch {
    return false;
  }
}
