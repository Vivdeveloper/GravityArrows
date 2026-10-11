# Play reminders (notifications)

Gravity Arrows sends friendly "come back and play" notifications. They are **local**: scheduled on the phone with `expo-notifications`, with no server, no push token and no data sent.

## How they work

| Rule | Value (in `src/notifications/schedule.ts`) |
|---|---|
| Every | `REMINDER_EVERY_HOURS` = 3 hours after the player leaves the game |
| Only between | `FIRST_HOUR` 9:00 and `LAST_HOUR` 20:00 local time; a later time moves to 9:00 next day |
| Stop after | `STOP_AFTER_DAYS` = 3 days without play |

- Opening the game cancels every pending reminder; leaving it schedules a fresh set from that moment (`ReminderController` in `src/app/_layout.tsx`).
- Messages rotate through friendly lines with the hero's name and next level ("⭐ Mia found a new puzzle! Level 13 is waiting."). Once every level is beaten there is no next level, so a separate set of lines without a level number is used. No guilt, pressure or countdowns, which Google Play's Families policy forbids.
- Android 13+ needs the notification permission. The game asks **once, after the first finished level** (never at launch). On Android 12 and older notifications are allowed by default.
- Parents can turn them off in **Settings → Play reminders** or in Android's app notification settings (channel "Play reminders").
- Reminders use inexact timing (they may arrive a few minutes late), so the app doesn't need the sensitive exact-alarm permission.

## Files

- `src/notifications/schedule.ts`: timing and messages (pure, tested in `src/notifications/__tests__/`).
- `src/notifications/reminders.ts`: permission, channel and scheduling. Loads `expo-notifications` on demand, Android development/release builds only; a no-op in Expo Go and on web.
- `app.json` → `expo-notifications` plugin: status-bar icon `assets/images/notification-icon.png` (96×96 white, made by `npm run icons`) and colour.
- `plugins/with-no-push-auto-init.js`: `expo-notifications` bundles Firebase Cloud Messaging; this turns off its automatic push registration, because only local reminders are used.

## Google Play

- Notifications don't change the Data safety answers (nothing leaves the phone).
- A 3-hour interval is frequent for a kids' app. If Google Play review or parents push back, raise `REMINDER_EVERY_HOURS` (for example to 24 for one a day). Keep the daytime window and the 3-day stop.
- If you later add server push (Firebase Cloud Messaging), that creates a device token: update the privacy policy and Data safety, and remove `plugins/with-no-push-auto-init.js`.

## Testing

Reminders are switched off in Expo Go: since SDK 53, importing `expo-notifications` there on Android crashes the app, so `src/notifications/reminders.ts` only loads it in development and release builds. To see one quickly in a development build, temporarily set `REMINDER_EVERY_HOURS` to a small value such as `0.02` (about a minute), leave the app, and wait. Remember to change it back.
