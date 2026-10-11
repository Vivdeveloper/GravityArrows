import { describe, expect, it } from '@jest/globals';

import { FIRST_HOUR, LAST_HOUR, REMINDER_EVERY_HOURS, reminderMessage, reminderTimes, STOP_AFTER_DAYS } from '../schedule';

const at = (h: number, m = 0) => new Date(2026, 9, 12, h, m); // a Monday in local time

describe('reminderTimes', () => {
  it('first reminder comes 3 hours after the player leaves', () => {
    const [first] = reminderTimes(at(10));
    expect(first).toEqual(at(10 + REMINDER_EVERY_HOURS));
  });

  it('only sends in the daytime', () => {
    for (const start of [at(7), at(12, 30), at(19, 45), at(23, 10)]) {
      for (const t of reminderTimes(start)) {
        const hour = t.getHours() + t.getMinutes() / 60;
        expect(hour).toBeGreaterThanOrEqual(FIRST_HOUR);
        expect(hour).toBeLessThanOrEqual(LAST_HOUR);
      }
    }
  });

  it('moves a night-time reminder to the next morning', () => {
    const times = reminderTimes(at(19)); // 19 + 3 = 22:00 → next day 09:00
    expect(times[0]).toEqual(new Date(2026, 9, 13, FIRST_HOUR));
  });

  it('keeps at least 3 hours between reminders and stops after 3 days', () => {
    const start = at(9);
    const times = reminderTimes(start);
    for (let i = 1; i < times.length; i++) expect(times[i].getTime() - times[i - 1].getTime()).toBeGreaterThanOrEqual(REMINDER_EVERY_HOURS * 3600_000);
    expect(times.at(-1)!.getTime() - start.getTime()).toBeLessThanOrEqual(STOP_AFTER_DAYS * 24 * 3600_000);
    expect(times.length).toBeLessThanOrEqual(STOP_AFTER_DAYS * 5);
  });
});

describe('reminderMessage', () => {
  it('fills in the hero and level and stays friendly', () => {
    const { title, body } = reminderMessage(0, 'Mia', 13);
    expect(title).toBe('Gravity Arrows');
    expect(body).toContain('Mia');
    expect(body).toContain('13');
    for (let i = 0; i < 6; i++) expect(reminderMessage(i, 'Leo', 5).body).not.toMatch(/\{|lose|miss|hurry|last chance/i);
  });

  it('never names a level that does not exist once every level is beaten', () => {
    for (let i = 0; i < 6; i++) {
      const { body } = reminderMessage(i, 'Leo', null);
      expect(body).toContain('Leo');
      expect(body).not.toMatch(/Level \d|null|\{|lose|miss|hurry|last chance/i);
    }
  });
});
