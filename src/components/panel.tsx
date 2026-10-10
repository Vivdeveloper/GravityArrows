import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { panelSlam } from '@/components/animations';

import { Palette } from '@/constants/theme';
import { useGame } from '@/save/game-provider';

/** A cream card with a chunky outline, used for menus and popups. */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

/** Dimmed full-screen layer with a popping card in the middle. */
export function Overlay({ children }: { children: ReactNode }) {
  const { reduceMotion } = useGame();
  return (
    <Animated.View
      style={styles.backdrop}
      entering={reduceMotion ? undefined : FadeIn.duration(180)}
      exiting={reduceMotion ? undefined : FadeOut.duration(150)}
      accessibilityViewIsModal>
      <Animated.View style={styles.center} entering={reduceMotion ? undefined : panelSlam}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: Palette.cream,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: Palette.white,
    padding: 18,
    shadowColor: '#0B2545',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11,37,69,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    zIndex: 10,
  },
  center: { width: '100%', maxWidth: 420, alignItems: 'center' },
});
