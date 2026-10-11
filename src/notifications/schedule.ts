/**
 * When play reminders go out and what they say (pure, so it's unit tested).
 * Rules for a kids' app — see docs/notifications.md before changing them.
 */

/** Hours between reminders, counted from when the player last left the game. */
export const REMINDER_EVERY_HOURS = 3;
/** Reminders only go out between these local hours (never at night). */
export const FIRST_HOUR = 9;
export const LAST_HOUR = 20;
/** Stop reminding after this many days without play, so the game never nags. */
export const STOP_AFTER_DAYS = 3;

const HOUR = 60 * 60 * 1000;

function atHour(day: Date, hour: number): Date {
  const d = new Date(day);
  d.setHours(hour, 0, 0, 0);
  return d;
}

/** Reminder times after the player left the game at `lastPlayed`. */
export function reminderTimes(lastPlayed: Date): Date[] {
  const end = lastPlayed.getTime() + STOP_AFTER_DAYS * 24 * HOUR;
  const times: Date[] = [];
  let t = new Date(lastPlayed.getTime() + REMINDER_EVERY_HOURS * HOUR);
  while (t.getTime() <= end) {
    const tooEarly = t.getHours() < FIRST_HOUR;
    const tooLate = t.getHours() > LAST_HOUR || (t.getHours() === LAST_HOUR && t.getMinutes() > 0);
    if (tooEarly) t = atHour(t, FIRST_HOUR);
    else if (tooLate) t = atHour(new Date(t.getTime() + 24 * HOUR), FIRST_HOUR);
    if (t.getTime() > end) break;
    times.push(t);
    t = new Date(t.getTime() + REMINDER_EVERY_HOURS * HOUR);
  }
  return times;
}

/** Friendly, no-pressure messages (no guilt, no "you'll lose", no countdowns). */
const MESSAGES = [
  '⭐ {hero} found a new puzzle! Level {level} is waiting.',
  '🧩 Can you solve Level {level}? {hero} thinks you can!',
  '🌟 New stars are shining on Level {level}.',
  '🚀 {hero} is ready for the next adventure!',
  '🍀 Time for a puzzle break? Level {level} is ready.',
  '🎈 Swipe, slide and find the portal on Level {level}!',
];

/** For a player who has beaten every level: no level number (there is no next one yet). */
const ALL_DONE_MESSAGES = [
  '🏆 Can {hero} get 3 stars on every level?',
  '🚀 {hero} is ready for another adventure!',
  '🌟 Puzzle time! Help {hero} beat a best score.',
];

/** `level` is the next level to play, or null when every level is already beaten. */
export function reminderMessage(index: number, hero: string, level: number | null): { title: string; body: string } {
  const list = level === null ? ALL_DONE_MESSAGES : MESSAGES;
  const body = list[index % list.length].replaceAll('{hero}', hero).replaceAll('{level}', String(level));
  return { title: 'Gravity Arrows', body };
}
