import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import type { GameEvent } from '@/game/types';
import type { Settings } from '@/save/progress';

const SOURCES = {
  tap: require('@/assets/sounds/tap.wav'),
  move: require('@/assets/sounds/move.wav'),
  slide: require('@/assets/sounds/slide.wav'),
  bump: require('@/assets/sounds/bump.wav'),
  push: require('@/assets/sounds/push.wav'),
  star: require('@/assets/sounds/star.wav'),
  key: require('@/assets/sounds/key.wav'),
  door: require('@/assets/sounds/door.wav'),
  switch: require('@/assets/sounds/switch.wav'),
  win: require('@/assets/sounds/win.wav'),
  crack: require('@/assets/sounds/crack.wav'),
  boing: require('@/assets/sounds/boing.wav'),
  zip: require('@/assets/sounds/zip.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

const MUSIC_SOURCE = require('@/assets/sounds/music.m4a');

/** Taps closer together than this are treated as one (no double actions or double sounds). */
export const TAP_GAP_MS = 450;

/**
 * Players live on globalThis so a development reload reuses them instead of starting a second
 * copy of the music (or leaving an old one playing). In release builds this module loads once.
 */
type AudioStore = { players: Map<SoundName, AudioPlayer>; music: AudioPlayer | null };
const store: AudioStore = ((globalThis as { __gravityArrowsAudio?: AudioStore }).__gravityArrowsAudio ??= {
  players: new Map(),
  music: null,
});
const players = store.players;
let audioMode: Promise<void> | null = null;

/**
 * Sets up the audio session once. `playsInSilentMode` makes sounds and music play even when
 * the iPhone's ring/silent switch is on silent (the in-game Sound and Music toggles still apply).
 */
export function initAudio(): Promise<void> {
  audioMode ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' })
    .catch(() => {})
    .then(preloadSounds);
  return audioMode;
}

function playerFor(name: SoundName): AudioPlayer {
  let player = players.get(name);
  if (!player) {
    player = createAudioPlayer(SOURCES[name]);
    player.volume = 0.8;
    players.set(name, player);
  }
  return player;
}

/** Loads every effect up front, so the first star or bump of a session doesn't stutter. */
function preloadSounds() {
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    try {
      playerFor(name);
    } catch {
      // A sound that fails to load just stays silent.
    }
  }
}

function ensureAudioMode() {
  void initAudio();
}

export function playSound(name: SoundName, settings: Settings) {
  if (!settings.sound) return;
  try {
    ensureAudioMode();
    const player = playerFor(name);
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Audio is a nice-to-have; never let it break gameplay.
  }
}

type Buzz = 'light' | 'medium' | 'success' | 'warning';

export function buzz(kind: Buzz, settings: Settings) {
  if (!settings.vibration || Platform.OS === 'web') return;
  const run =
    kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === 'warning'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => {});
}

/** Picks the single most important sound/haptic for a move's events. */
export function playMoveFeedback(events: GameEvent[], mode: 'walk' | 'gravity', settings: Settings) {
  const has = (e: GameEvent) => events.includes(e);
  if (has('win')) {
    playSound('win', settings);
    buzz('success', settings);
  } else if (has('portal-locked')) {
    playSound('bump', settings);
    buzz('light', settings);
  } else if (has('bump')) {
    playSound('bump', settings);
    buzz('medium', settings);
  } else if (has('door')) {
    playSound('door', settings);
    buzz('medium', settings);
  } else if (has('key')) {
    playSound('key', settings);
    buzz('light', settings);
  } else if (has('star')) {
    playSound('star', settings);
    buzz('light', settings);
  } else if (has('jump')) {
    playSound('boing', settings);
    buzz('medium', settings);
  } else if (has('pad')) {
    playSound('zip', settings);
    buzz('light', settings);
  } else if (has('crack')) {
    playSound('crack', settings);
    buzz('medium', settings);
  } else if (has('ice')) {
    playSound('slide', settings);
    buzz('light', settings);
  } else if (has('switch')) {
    playSound('switch', settings);
    buzz('medium', settings);
  } else if (has('push')) {
    playSound('push', settings);
    buzz('light', settings);
  } else {
    playSound(mode === 'gravity' ? 'slide' : 'move', settings);
    buzz('light', settings);
  }
}

export function setMusicPlaying(playing: boolean) {
  try {
    if (playing) {
      ensureAudioMode();
      if (!store.music) {
        store.music = createAudioPlayer(MUSIC_SOURCE);
        store.music.loop = true;
        store.music.volume = 0.35;
      }
      // Only start it if it isn't already going, so repeated calls never layer the music.
      if (!store.music.playing) store.music.play();
    } else {
      store.music?.pause();
    }
  } catch {
    // Ignore audio failures.
  }
}
