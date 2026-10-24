import { LEVEL_COUNT } from '@/game/levels';
import { CHEST_COINS } from '@/ads/config';
import { FREE_SKIN_IDS, SKINS } from '@/game/skins';

export type Settings = {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  /** Turns off sliding/pulsing animations (also honoured automatically when the OS asks for it). */
  reducedMotion: boolean;
  /** Daytime "come back and play" notifications (see docs/notifications.md). */
  reminders: boolean;
};

export type SaveData = {
  version: 1;
  /**
   * Highest level the player may start. Can be LEVEL_COUNT + 1 once the last level is beaten,
   * so levels added in a later app update open straight away. Clamp it before showing it.
   */
  unlockedLevel: number;
  /** Best 1–3 star rating per level id. */
  levelStars: Record<number, number>;
  /** Fewest moves used per level id. */
  bestMoves: Record<number, number>;
  coins: number;
  ownedSkins: string[];
  selectedSkin: string;
  /** Level ids whose "new idea" tip has been shown. */
  seenIntros: number[];
  /** Whether Android's notification permission has been asked for (asked once, after the first level). */
  remindersAsked: boolean;
  /** Level id → local day ("2026-10-11") its replay bonus was last paid. Only today's entries are kept. */
  replayBonusDay: Record<number, string>;
  /** Local day the daily treasure chest was last opened, or null if never. */
  chestDay: string | null;
  /** Video-only skin id → opt-in videos watched towards it (removed once the skin is unlocked). */
  skinVideos: Record<string, number>;
  settings: Settings;
};

export const COINS_PER_STAR = 10;
/** Coins for replaying a finished level without new stars: once per level per day, so it can't be farmed. */
export const REPLAY_BONUS = 5;

/** The player's local calendar day, e.g. "2026-10-11". */
export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  music: true,
  vibration: true,
  reducedMotion: false,
  reminders: true,
};

export const DEFAULT_SAVE: SaveData = {
  version: 1,
  unlockedLevel: 1,
  levelStars: {},
  bestMoves: {},
  coins: 0,
  ownedSkins: FREE_SKIN_IDS,
  selectedSkin: 'leo',
  seenIntros: [],
  remindersAsked: false,
  replayBonusDay: {},
  chestDay: null,
  skinVideos: {},
  settings: DEFAULT_SETTINGS,
};

export type LevelResult = {
  save: SaveData;
  /** New-star coins plus any replay bonus. */
  coinsEarned: number;
  /** True when the coins are today's replay bonus for this level. */
  replayBonus: boolean;
  newBestStars: boolean;
  unlockedNext: boolean;
};

/**
 * Records a completed level: unlocks the next one, keeps the best rating and pays coins for new
 * stars. Replaying a finished level without new stars pays REPLAY_BONUS, once per level per day.
 */
export function applyLevelResult(save: SaveData, levelId: number, stars: number, moves: number, today = localDay()): LevelResult {
  const previousStars = save.levelStars[levelId] ?? 0;
  const bestStars = Math.max(previousStars, stars);
  const starCoins = (bestStars - previousStars) * COINS_PER_STAR;
  const replayBonus = starCoins === 0 && previousStars > 0 && save.replayBonusDay[levelId] !== today;
  const coinsEarned = starCoins + (replayBonus ? REPLAY_BONUS : 0);
  // Keep only today's entries, so the record never grows.
  const replayBonusDay = replayBonus
    ? { ...Object.fromEntries(Object.entries(save.replayBonusDay).filter(([, day]) => day === today)), [levelId]: today }
    : save.replayBonusDay;
  const previousBest = save.bestMoves[levelId];
  const nextUnlocked = Math.min(LEVEL_COUNT + 1, Math.max(save.unlockedLevel, levelId + 1));

  return {
    save: {
      ...save,
      unlockedLevel: nextUnlocked,
      levelStars: { ...save.levelStars, [levelId]: bestStars },
      bestMoves: { ...save.bestMoves, [levelId]: previousBest === undefined ? moves : Math.min(previousBest, moves) },
      coins: save.coins + coinsEarned,
      replayBonusDay,
    },
    coinsEarned,
    replayBonus,
    newBestStars: bestStars > previousStars,
    unlockedNext: nextUnlocked > save.unlockedLevel,
  };
}

export function canBuySkin(save: SaveData, skinId: string): boolean {
  const skin = SKINS.find((s) => s.id === skinId);
  // Video-only skins are never sold for coins (their price is 0).
  return !!skin && !skin.videos && !save.ownedSkins.includes(skinId) && save.coins >= skin.price;
}

/**
 * Counts one watched video towards a video-only skin. The last one unlocks it and puts it on.
 * Returns the save unchanged for any other skin or one already owned.
 */
export function watchSkinVideo(save: SaveData, skinId: string): SaveData {
  const skin = SKINS.find((s) => s.id === skinId);
  if (!skin?.videos || save.ownedSkins.includes(skinId)) return save;
  const watched = (save.skinVideos[skinId] ?? 0) + 1;
  if (watched < skin.videos) return { ...save, skinVideos: { ...save.skinVideos, [skinId]: watched } };
  const { [skinId]: _done, ...skinVideos } = save.skinVideos;
  return { ...save, ownedSkins: [...save.ownedSkins, skinId], selectedSkin: skinId, skinVideos };
}

/** Whether today's treasure chest is still waiting on the home screen. */
export function chestReady(save: SaveData, today = localDay()): boolean {
  return save.chestDay !== today;
}

/** Opens today's chest: CHEST_COINS, or twice that after an opt-in video. Once per local day. */
export function openChest(save: SaveData, doubled: boolean, today = localDay()): SaveData {
  if (!chestReady(save, today)) return save;
  return { ...save, coins: save.coins + CHEST_COINS * (doubled ? 2 : 1), chestDay: today };
}

/** Spends earned coins on a skin and wears it. Returns null if not affordable. */
export function buySkin(save: SaveData, skinId: string): SaveData | null {
  if (!canBuySkin(save, skinId)) return null;
  const skin = SKINS.find((s) => s.id === skinId)!;
  return {
    ...save,
    coins: save.coins - skin.price,
    ownedSkins: [...save.ownedSkins, skinId],
    selectedSkin: skinId,
  };
}

/** Adds bonus coins (e.g. from an opt-in rewarded video). Only whole, positive amounts count. */
export function addCoins(save: SaveData, amount: number): SaveData {
  const coins = Math.floor(amount);
  return coins > 0 ? { ...save, coins: save.coins + coins } : save;
}

export function selectSkin(save: SaveData, skinId: string): SaveData {
  return save.ownedSkins.includes(skinId) ? { ...save, selectedSkin: skinId } : save;
}

export function totalStars(save: SaveData): number {
  return Object.values(save.levelStars).reduce((sum, n) => sum + n, 0);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function numberMap(v: unknown, min: number, max: number): Record<number, number> {
  const out: Record<number, number> = {};
  if (!isRecord(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    const id = Number(k);
    if (Number.isInteger(id) && id >= 1 && id <= LEVEL_COUNT && typeof n === 'number' && n >= min && n <= max) {
      out[id] = Math.floor(n);
    }
  }
  return out;
}

function dayMap(v: unknown): Record<number, string> {
  const out: Record<number, string> = {};
  if (!isRecord(v)) return out;
  for (const [k, day] of Object.entries(v)) {
    const id = Number(k);
    if (Number.isInteger(id) && id >= 1 && id <= LEVEL_COUNT && typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) out[id] = day;
  }
  return out;
}

/** Videos watched per video-only skin that isn't owned yet. */
function videoMap(v: unknown, owned: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(v)) return out;
  for (const [id, n] of Object.entries(v)) {
    const skin = SKINS.find((s) => s.id === id);
    if (skin?.videos && !owned.includes(id) && typeof n === 'number' && n >= 1) out[id] = Math.min(Math.floor(n), skin.videos - 1);
  }
  return out;
}

/** Turns whatever is in storage into a valid save, falling back to defaults for anything broken. */
export function sanitizeSave(raw: unknown): SaveData {
  if (!isRecord(raw)) return DEFAULT_SAVE;
  const skinIds = new Set(SKINS.map((s) => s.id));
  const owned = Array.isArray(raw.ownedSkins) ? raw.ownedSkins.filter((s): s is string => typeof s === 'string' && skinIds.has(s)) : [];
  const ownedSkins = Array.from(new Set([...FREE_SKIN_IDS, ...owned]));
  const selected = typeof raw.selectedSkin === 'string' && ownedSkins.includes(raw.selectedSkin) ? raw.selectedSkin : 'leo';
  const levelStars = numberMap(raw.levelStars, 1, 3);
  // Older saves capped this at the last level, so also unlock past the highest level ever beaten.
  const highestBeaten = Math.max(0, ...Object.keys(levelStars).map(Number));
  const storedUnlocked = typeof raw.unlockedLevel === 'number' && Number.isFinite(raw.unlockedLevel) ? Math.floor(raw.unlockedLevel) : 1;
  const unlocked = Math.max(storedUnlocked, highestBeaten + 1);
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const flag = (key: keyof Settings) => (typeof settings[key] === 'boolean' ? (settings[key] as boolean) : DEFAULT_SETTINGS[key]);

  return {
    version: 1,
    unlockedLevel: Math.min(LEVEL_COUNT + 1, Math.max(1, unlocked)),
    levelStars,
    bestMoves: numberMap(raw.bestMoves, 1, 10_000),
    coins: typeof raw.coins === 'number' && raw.coins >= 0 ? Math.floor(raw.coins) : 0,
    ownedSkins,
    selectedSkin: selected,
    seenIntros: Array.isArray(raw.seenIntros) ? raw.seenIntros.filter((n): n is number => typeof n === 'number') : [],
    remindersAsked: raw.remindersAsked === true,
    replayBonusDay: dayMap(raw.replayBonusDay),
    chestDay: typeof raw.chestDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.chestDay) ? raw.chestDay : null,
    skinVideos: videoMap(raw.skinVideos, ownedSkins),
    settings: {
      sound: flag('sound'),
      music: flag('music'),
      vibration: flag('vibration'),
      reducedMotion: flag('reducedMotion'),
      reminders: flag('reminders'),
    },
  };
}
