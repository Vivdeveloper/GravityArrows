import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addCoins,
  applyLevelResult,
  buySkin,
  COINS_PER_STAR,
  DEFAULT_SAVE,
  sanitizeSave,
  selectSkin,
  totalStars,
} from '../progress';
import { LEVEL_COUNT } from '@/game/levels';
import { SKINS } from '@/game/skins';
import { clearSave, loadSave, SAVE_KEY, writeSave } from '../storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('level results', () => {
  it('unlocks the next level and pays coins for stars', () => {
    const r = applyLevelResult(DEFAULT_SAVE, 1, 2, 12);
    expect(r.save.unlockedLevel).toBe(2);
    expect(r.save.levelStars[1]).toBe(2);
    expect(r.save.bestMoves[1]).toBe(12);
    expect(r.coinsEarned).toBe(2 * COINS_PER_STAR);
    expect(r.unlockedNext).toBe(true);
  });

  it('keeps the best rating and only pays for new stars', () => {
    const first = applyLevelResult(DEFAULT_SAVE, 1, 2, 12).save;
    const worse = applyLevelResult(first, 1, 1, 20);
    expect(worse.save.levelStars[1]).toBe(2);
    expect(worse.save.bestMoves[1]).toBe(12);
    expect(worse.coinsEarned).toBe(0);
    const better = applyLevelResult(first, 1, 3, 8);
    expect(better.save.levelStars[1]).toBe(3);
    expect(better.save.bestMoves[1]).toBe(8);
    expect(better.coinsEarned).toBe(COINS_PER_STAR);
    expect(totalStars(better.save)).toBe(3);
  });

  it('replaying an old level never re-locks later levels', () => {
    const save = { ...DEFAULT_SAVE, unlockedLevel: 10 };
    expect(applyLevelResult(save, 3, 3, 10).save.unlockedLevel).toBe(10);
  });

  it('marks the game finished after the last level so new levels from an update open', () => {
    const save = { ...DEFAULT_SAVE, unlockedLevel: LEVEL_COUNT };
    expect(applyLevelResult(save, LEVEL_COUNT, 3, 10).save.unlockedLevel).toBe(LEVEL_COUNT + 1);
    const done = { ...DEFAULT_SAVE, unlockedLevel: LEVEL_COUNT + 1 };
    expect(applyLevelResult(done, LEVEL_COUNT, 3, 10).save.unlockedLevel).toBe(LEVEL_COUNT + 1);
  });
});

describe('skins', () => {
  it('buys and wears a skin when there are enough coins', () => {
    const rich = { ...DEFAULT_SAVE, coins: 150 };
    const after = buySkin(rich, 'max')!;
    expect(after.coins).toBe(50);
    expect(after.ownedSkins).toContain('max');
    expect(after.selectedSkin).toBe('max');
  });

  it('refuses when coins are short or the skin is owned', () => {
    expect(buySkin({ ...DEFAULT_SAVE, coins: 50 }, 'max')).toBeNull();
    expect(buySkin({ ...DEFAULT_SAVE, coins: 500 }, 'leo')).toBeNull();
    expect(buySkin({ ...DEFAULT_SAVE, coins: 500 }, 'nope')).toBeNull();
  });

  it('gives everyone the four free friends, boys and girls', () => {
    expect(DEFAULT_SAVE.ownedSkins).toEqual(['leo', 'mia', 'kofi', 'zara']);
    expect(selectSkin(DEFAULT_SAVE, 'zara').selectedSkin).toBe('zara');
  });

  it('has over 30 skins to earn with coins', () => {
    expect(SKINS.filter((s) => s.price > 0).length).toBeGreaterThanOrEqual(30);
  });

  it('only selects owned skins', () => {
    expect(selectSkin(DEFAULT_SAVE, 'robo').selectedSkin).toBe('leo');
  });
});

describe('bonus coins', () => {
  it('adds whole positive amounts only', () => {
    expect(addCoins({ ...DEFAULT_SAVE, coins: 10 }, 30).coins).toBe(40);
    expect(addCoins({ ...DEFAULT_SAVE, coins: 10 }, 12.9).coins).toBe(22);
    expect(addCoins({ ...DEFAULT_SAVE, coins: 10 }, 0).coins).toBe(10);
    expect(addCoins({ ...DEFAULT_SAVE, coins: 10 }, -50).coins).toBe(10);
  });
});

describe('reminder settings', () => {
  it('reminders default on, permission not yet asked, and survive a save round-trip', () => {
    expect(DEFAULT_SAVE.settings.reminders).toBe(true);
    expect(DEFAULT_SAVE.remindersAsked).toBe(false);
    const saved = sanitizeSave({ ...DEFAULT_SAVE, remindersAsked: true, settings: { ...DEFAULT_SAVE.settings, reminders: false } });
    expect(saved.remindersAsked).toBe(true);
    expect(saved.settings.reminders).toBe(false);
    expect(sanitizeSave({}).settings.reminders).toBe(true);
  });
});

describe('sanitizeSave', () => {
  it('falls back to defaults for garbage', () => {
    expect(sanitizeSave(null)).toEqual(DEFAULT_SAVE);
    expect(sanitizeSave('nope')).toEqual(DEFAULT_SAVE);
  });

  it('unlocks past the highest beaten level, repairing saves that capped it', () => {
    expect(sanitizeSave({ unlockedLevel: 3, levelStars: { 7: 2 } }).unlockedLevel).toBe(8);
    expect(sanitizeSave({ unlockedLevel: LEVEL_COUNT, levelStars: { [LEVEL_COUNT]: 1 } }).unlockedLevel).toBe(LEVEL_COUNT + 1);
  });

  it('drops invalid values but keeps valid ones', () => {
    const save = sanitizeSave({
      unlockedLevel: 99_999,
      levelStars: { 1: 3, 2: 7, abc: 2 },
      coins: -5,
      ownedSkins: ['robo', 'ghost'],
      selectedSkin: 'ghost',
      settings: { sound: false, music: 'yes' },
    });
    expect(save.unlockedLevel).toBe(LEVEL_COUNT + 1);
    expect(save.levelStars).toEqual({ 1: 3 });
    expect(save.coins).toBe(0);
    expect(save.ownedSkins).toEqual(['leo', 'mia', 'kofi', 'zara', 'robo']);
    expect(save.selectedSkin).toBe('leo');
    expect(save.settings).toEqual({ sound: false, music: true, vibration: true, reducedMotion: false, reminders: true });
  });
});

describe('storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('starts fresh when nothing is saved', async () => {
    expect(await loadSave()).toEqual(DEFAULT_SAVE);
  });

  it('round-trips progress', async () => {
    const save = applyLevelResult({ ...DEFAULT_SAVE, settings: { ...DEFAULT_SAVE.settings, music: false } }, 1, 3, 8).save;
    await writeSave(save);
    expect(await loadSave()).toEqual(save);
  });

  it('survives corrupted storage', async () => {
    await AsyncStorage.setItem(SAVE_KEY, '{not json');
    expect(await loadSave()).toEqual(DEFAULT_SAVE);
  });

  it('clears progress', async () => {
    await writeSave({ ...DEFAULT_SAVE, coins: 99 });
    await clearSave();
    expect(await loadSave()).toEqual(DEFAULT_SAVE);
  });
});
