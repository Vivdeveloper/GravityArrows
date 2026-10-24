import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import {
  addCoins,
  applyLevelResult,
  buySkin as buySkinPure,
  DEFAULT_SAVE,
  openChest as openChestPure,
  watchSkinVideo as watchSkinVideoPure,
  selectSkin as selectSkinPure,
  type LevelResult,
  type SaveData,
  type Settings,
} from './progress';
import { clearSave, loadSave, writeSave } from './storage';

type GameContextValue = {
  loaded: boolean;
  save: SaveData;
  /** True when either the in-game setting or the OS asks for less motion. */
  reduceMotion: boolean;
  completeLevel: (levelId: number, stars: number, moves: number) => LevelResult;
  buySkin: (skinId: string) => boolean;
  selectSkin: (skinId: string) => void;
  earnCoins: (amount: number) => void;
  /** Opens today's treasure chest (double coins after an opt-in video). */
  openChest: (doubled: boolean) => void;
  /** Counts a watched opt-in video towards a video-only skin; the last one unlocks and wears it. */
  watchSkinVideo: (skinId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  markIntroSeen: (levelId: number) => void;
  markRemindersAsked: () => void;
  resetProgress: () => Promise<void>;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<SaveData>(DEFAULT_SAVE);
  const [loaded, setLoaded] = useState(false);
  const systemReduceMotion = useReducedMotion();
  // Synchronous mirror so completeLevel can return its result immediately.
  const saveRef = useRef(save);

  useEffect(() => {
    let cancelled = false;
    loadSave().then((data) => {
      if (cancelled) return;
      saveRef.current = data;
      setSave(data);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const commit = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next);
  }, []);

  const completeLevel = useCallback(
    (levelId: number, stars: number, moves: number) => {
      const result = applyLevelResult(saveRef.current, levelId, stars, moves);
      commit(result.save);
      return result;
    },
    [commit],
  );

  const buySkin = useCallback(
    (skinId: string) => {
      const next = buySkinPure(saveRef.current, skinId);
      if (next) commit(next);
      return !!next;
    },
    [commit],
  );

  const selectSkin = useCallback((skinId: string) => commit(selectSkinPure(saveRef.current, skinId)), [commit]);

  const earnCoins = useCallback((amount: number) => commit(addCoins(saveRef.current, amount)), [commit]);

  const openChest = useCallback((doubled: boolean) => commit(openChestPure(saveRef.current, doubled)), [commit]);

  const watchSkinVideo = useCallback((skinId: string) => commit(watchSkinVideoPure(saveRef.current, skinId)), [commit]);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => commit({ ...saveRef.current, settings: { ...saveRef.current.settings, ...patch } }),
    [commit],
  );

  const markIntroSeen = useCallback(
    (levelId: number) => {
      if (saveRef.current.seenIntros.includes(levelId)) return;
      commit({ ...saveRef.current, seenIntros: [...saveRef.current.seenIntros, levelId] });
    },
    [commit],
  );

  const markRemindersAsked = useCallback(() => {
    if (!saveRef.current.remindersAsked) commit({ ...saveRef.current, remindersAsked: true });
  }, [commit]);

  const resetProgress = useCallback(async () => {
    await clearSave();
    // Keep the player's sound/motion preferences.
    commit({ ...DEFAULT_SAVE, settings: saveRef.current.settings });
  }, [commit]);

  const value = useMemo<GameContextValue>(
    () => ({
      loaded,
      save,
      reduceMotion: save.settings.reducedMotion || systemReduceMotion,
      completeLevel,
      buySkin,
      selectSkin,
      earnCoins,
      openChest,
      watchSkinVideo,
      updateSettings,
      markIntroSeen,
      markRemindersAsked,
      resetProgress,
    }),
    [
      loaded,
      save,
      systemReduceMotion,
      completeLevel,
      buySkin,
      selectSkin,
      earnCoins,
      openChest,
      watchSkinVideo,
      updateSettings,
      markIntroSeen,
      markRemindersAsked,
      resetProgress,
    ],
  );

  return <GameContext value={value}>{children}</GameContext>;
}

export function useGame(): GameContextValue {
  const ctx = use(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}
