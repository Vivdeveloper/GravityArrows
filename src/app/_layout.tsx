import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { initAudio, setMusicPlaying } from '@/audio/feedback';
import { AnimatedSplash } from '@/components/animated-splash';
import { UpdateGate } from '@/components/update-gate';
import { LEVEL_COUNT } from '@/game/levels';
import { getSkin } from '@/game/skins';
import { cancelReminders, scheduleReminders } from '@/notifications/reminders';
import { Palette } from '@/constants/theme';
import { GameProvider, useGame } from '@/save/game-provider';

SplashScreen.preventAutoHideAsync();

/** Plays the background loop while the app is in the foreground and music is on. */
function MusicController() {
  const { loaded, save } = useGame();
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    // Wait for the audio session (silent-switch friendly) before the first note plays.
    let cancelled = false;
    initAudio().then(() => {
      if (!cancelled) setMusicPlaying(loaded && active && save.settings.music);
    });
    return () => {
      cancelled = true;
    };
  }, [loaded, active, save.settings.music]);

  return null;
}

/** Play reminders: cleared while the game is open, scheduled again when the player leaves. */
function ReminderController() {
  const { loaded, save } = useGame();
  const enabled = save.settings.reminders;
  const hero = getSkin(save.selectedSkin).name;
  // unlockedLevel goes one past the last level once everything is beaten: no "Level 1051".
  const level = save.unlockedLevel > LEVEL_COUNT ? null : save.unlockedLevel;

  useEffect(() => {
    if (!loaded) return;
    const sync = (state: AppStateStatus) => {
      if (!enabled || state === 'active') cancelReminders();
      else scheduleReminders(hero, level);
    };
    sync(AppState.currentState);
    const sub = AppState.addEventListener('change', sync);
    return () => sub.remove();
  }, [loaded, enabled, hero, level]);

  return null;
}

function AppStack() {
  const { loaded, reduceMotion } = useGame();
  const [fontsLoaded] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  const ready = loaded && fontsLoaded;
  const [splashDone, setSplashDone] = useState(false);
  /** The forced-update popup is open: screen readers must not reach the screens behind it. */
  const [updateBlocking, setUpdateBlocking] = useState(false);

  // The native splash stays up only until the animated one has drawn its first frame.
  const hideNativeSplash = useCallback(() => SplashScreen.hide(), []);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  return (
    <>
      <StatusBar style="light" />
      {ready ? (
        <>
          <MusicController />
          <ReminderController />
          <View style={{ flex: 1 }} importantForAccessibility={updateBlocking ? 'no-hide-descendants' : 'auto'}>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'fade',
                contentStyle: { backgroundColor: Palette.skyBottom },
              }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="play/[id]" options={{ gestureEnabled: false }} />
            </Stack>
          </View>
          <UpdateGate onBlockingChange={setUpdateBlocking} />
        </>
      ) : null}
      {splashDone ? null : (
        <AnimatedSplash ready={ready} reduceMotion={reduceMotion} onShown={hideNativeSplash} onDone={finishSplash} />
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GameProvider>
        <AppStack />
      </GameProvider>
    </GestureHandlerRootView>
  );
}
