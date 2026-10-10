import AsyncStorage from '@react-native-async-storage/async-storage';

import { reportError } from '@/telemetry/firebase';

import { DEFAULT_SAVE, sanitizeSave, type SaveData } from './progress';

export const SAVE_KEY = 'gravity-arrows/save/v1';

export async function loadSave(): Promise<SaveData> {
  try {
    const json = await AsyncStorage.getItem(SAVE_KEY);
    return json ? sanitizeSave(JSON.parse(json)) : DEFAULT_SAVE;
  } catch (error) {
    reportError(error);
    return DEFAULT_SAVE;
  }
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (error) {
    reportError(error);
    // Progress stays in memory for this session; nothing useful to show a child here.
  }
}

export async function clearSave(): Promise<void> {
  await AsyncStorage.removeItem(SAVE_KEY);
}
