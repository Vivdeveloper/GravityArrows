import { requireOptionalNativeModule, type NativeModule } from 'expo';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import type { Direction } from '@/game/types';

type Listener = (dir: Direction, down: boolean) => void;

type ArrowKeysEvents = { onArrowKey: (event: { direction: Direction; down: boolean }) => void };
declare class ArrowKeysModule extends NativeModule<ArrowKeysEvents> {
  start(): void;
  stop(): void;
}

/**
 * Hardware keyboard movement: arrow keys and WASD (Chromebooks, Bluetooth keyboards, web previews).
 * Android uses the local native module in modules/arrow-keys (development and release builds; it
 * is missing in Expo Go, where this does nothing). See docs/controls.md.
 */
const native = Platform.OS === 'android' ? requireOptionalNativeModule<ArrowKeysModule>('ArrowKeys') : null;

const WEB_KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

function subscribe(listener: Listener): () => void {
  if (native) {
    const sub = native.addListener('onArrowKey', (e) => listener(e.direction, e.down));
    native.start();
    return () => {
      sub.remove();
      native.stop();
    };
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const handle = (down: boolean) => (e: KeyboardEvent) => {
      const dir = WEB_KEYS[e.code];
      if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); // don't scroll the page
      if (down && e.repeat) return; // auto-repeat: the hold runner keeps running instead
      listener(dir, down);
    };
    const onDown = handle(true);
    const onUp = handle(false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }
  return () => {};
}

/**
 * Calls `listener` with `down = true` when a movement key is pressed and `false` when it's released.
 * Each time `active` turns true (play resumes after a popup), the game takes keyboard focus back on
 * Android, so a keyboard player can Tab to popup buttons and still move afterwards.
 */
export function useArrowKeys(listener: Listener, active = true) {
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => subscribe((dir, down) => latest.current(dir, down)), []);
  useEffect(() => {
    if (active) native?.start();
  }, [active]);
}
