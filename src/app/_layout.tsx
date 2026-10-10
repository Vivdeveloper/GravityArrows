import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { initAudio, setMusicPlaying } from '@/audio/feedback';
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

function AppStack() {
  const { loaded } = useGame();
  const [fontsLoaded] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  const ready = loaded && fontsLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" />
      <MusicController />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: Palette.skyBottom },
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="play/[id]" options={{ gestureEnabled: false }} />
      </Stack>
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
