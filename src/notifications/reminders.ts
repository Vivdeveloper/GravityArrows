import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

import { reminderMessage, reminderTimes } from './schedule';

type NotificationsModule = typeof import('expo-notifications');

/**
 * Local "come back and play" notifications, scheduled on the phone (no server, no data sent).
 * Android development/release builds only; a no-op elsewhere. See docs/notifications.md.
 *
 * expo-notifications is loaded on demand: since SDK 53, just importing it inside Expo Go on
 * Android throws (its push-token setup runs at import), which crashed the whole app there.
 */
let loaded: NotificationsModule | null | undefined;

function notifications(): NotificationsModule | null {
  if (loaded !== undefined) return loaded;
  if (Platform.OS !== 'android' || isRunningInExpoGo()) return (loaded = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('expo-notifications') as NotificationsModule;
  } catch {
    loaded = null;
  }
  return loaded;
}

const CHANNEL = 'reminders';

let setup: Promise<void> | null = null;

function ensureSetup(Notifications: NotificationsModule) {
  setup ??= (async () => {
    // Reminders are for when the game is closed; never pop one over gameplay.
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Play reminders',
      description: 'A friendly nudge to come back and solve a puzzle',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  })();
  return setup;
}

/** Asks for Android's notification permission (Android 13+ shows a prompt). Resolves true if allowed. */
export async function askReminderPermission(): Promise<boolean> {
  const Notifications = notifications();
  if (!Notifications) return false;
  try {
    await ensureSetup(Notifications);
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Clears every pending reminder (the player is here, or reminders are off). */
export async function cancelReminders() {
  const Notifications = notifications();
  if (!Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}

/**
 * Replaces pending reminders with a fresh set counted from now. Does nothing without permission.
 * `level` is the next level to play, or null when every level is beaten.
 */
export async function scheduleReminders(hero: string, level: number | null) {
  const Notifications = notifications();
  if (!Notifications) return;
  try {
    await ensureSetup(Notifications);
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    const times = reminderTimes(new Date());
    for (const [i, date] of times.entries()) {
      await Notifications.scheduleNotificationAsync({
        content: reminderMessage(i, hero, level),
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
      });
    }
  } catch {
    // A failed reminder must never affect the game.
  }
}
