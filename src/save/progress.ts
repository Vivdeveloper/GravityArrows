import { LEVEL_COUNT } from '@/game/levels';
import { FREE_SKIN_IDS, SKINS } from '@/game/skins';

export type Settings = {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  /** Turns off sliding/pulsing animations (also honoured automatically when the OS asks for it). */
  reducedMotion: boolean;
};

export type SaveData = {
  version: 1;
  /** Highest level the player may start. */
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
  settings: Settings;
};

export const COINS_PER_STAR = 10;

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  music: true,
  vibration: true,
  reducedMotion: false,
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
  settings: DEFAULT_SETTINGS,
};

export type LevelResult = {
  save: SaveData;
  coinsEarned: number;
  newBestStars: boolean;
  unlockedNext: boolean;
};

/** Records a completed level: unlocks the next one, keeps the best rating and pays coins for new stars only. */
export function applyLevelResult(save: SaveData, levelId: number, stars: number, moves: number): LevelResult {
  const previousStars = save.levelStars[levelId] ?? 0;
  const bestStars = Math.max(previousStars, stars);
  const coinsEarned = (bestStars - previousStars) * COINS_PER_STAR;
  const previousBest = save.bestMoves[levelId];
  const nextUnlocked = Math.min(LEVEL_COUNT, Math.max(save.unlockedLevel, levelId + 1));

  return {
    save: {
      ...save,
      unlockedLevel: nextUnlocked,
      levelStars: { ...save.levelStars, [levelId]: bestStars },
      bestMoves: { ...save.bestMoves, [levelId]: previousBest === undefined ? moves : Math.min(previousBest, moves) },
      coins: save.coins + coinsEarned,
    },
    coinsEarned,
    newBestStars: bestStars > previousStars,
    unlockedNext: nextUnlocked > save.unlockedLevel,
  };
}

export function canBuySkin(save: SaveData, skinId: string): boolean {
  const skin = SKINS.find((s) => s.id === skinId);
  return !!skin && !save.ownedSkins.includes(skinId) && save.coins >= skin.price;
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

/** Turns whatever is in storage into a valid save, falling back to defaults for anything broken. */
export function sanitizeSave(raw: unknown): SaveData {
  if (!isRecord(raw)) return DEFAULT_SAVE;
  const skinIds = new Set(SKINS.map((s) => s.id));
  const owned = Array.isArray(raw.ownedSkins) ? raw.ownedSkins.filter((s): s is string => typeof s === 'string' && skinIds.has(s)) : [];
  const ownedSkins = Array.from(new Set([...FREE_SKIN_IDS, ...owned]));
  const selected = typeof raw.selectedSkin === 'string' && ownedSkins.includes(raw.selectedSkin) ? raw.selectedSkin : 'leo';
  const unlocked = typeof raw.unlockedLevel === 'number' ? Math.floor(raw.unlockedLevel) : 1;
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const flag = (key: keyof Settings) => (typeof settings[key] === 'boolean' ? (settings[key] as boolean) : DEFAULT_SETTINGS[key]);

  return {
    version: 1,
    unlockedLevel: Math.min(LEVEL_COUNT, Math.max(1, unlocked)),
    levelStars: numberMap(raw.levelStars, 1, 3),
    bestMoves: numberMap(raw.bestMoves, 1, 10_000),
    coins: typeof raw.coins === 'number' && raw.coins >= 0 ? Math.floor(raw.coins) : 0,
    ownedSkins,
    selectedSkin: selected,
    seenIntros: Array.isArray(raw.seenIntros) ? raw.seenIntros.filter((n): n is number => typeof n === 'number') : [],
    settings: {
      sound: flag('sound'),
      music: flag('music'),
      vibration: flag('vibration'),
      reducedMotion: flag('reducedMotion'),
    },
  };
}
