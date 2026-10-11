import { useId, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { playSound, TAP_GAP_MS } from '@/audio/feedback';
import { useGame } from '@/save/game-provider';

export const INK = '#13202E';

type Props = {
  onPress: () => void;
  face: string;
  edge: string;
  children: ReactNode;
  radius: number;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  depth?: number;
  /** Greyed-out look is up to the caller (`style`); this only blocks taps and tells TalkBack. */
  disabled?: boolean;
};

/** Comic-book dot shading laid over a button face or panel. */
export function Halftone({ radius, opacity = 0.22 }: { radius: number; opacity?: number }) {
  const id = `dots-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} patternUnits="userSpaceOnUse" width={9} height={9}>
            <Circle cx={2.5} cy={2.5} r={1.5} fill="#FFFFFF" opacity={opacity} />
            <Circle cx={7} cy={7} r={1.5} fill="#FFFFFF" opacity={opacity} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A chunky button with a thick ink outline, gloss and halftone dots, like a comic panel. */
export function ComicButton({ onPress, face, edge, children, radius, accessibilityLabel, style, faceStyle, depth = 8, disabled }: Props) {
  const { save, reduceMotion } = useGame();
  const pressed = useSharedValue(0);
  const lastPress = useRef(0);
  const faceAnim = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * (depth - 2) }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPressIn={() => pressed.set(reduceMotion ? 1 : withSpring(1, { duration: 120 }))}
      onPressOut={() => pressed.set(reduceMotion ? 0 : withSpring(0, { duration: 200 }))}
      onPress={() => {
        // A quick double tap would run the action (and its sound) twice, e.g. open a level twice.
        const now = Date.now();
        if (now - lastPress.current < TAP_GAP_MS) return;
        lastPress.current = now;
        playSound('tap', save.settings);
        onPress();
      }}
      style={style}>
      <View style={[styles.edge, { backgroundColor: edge, borderRadius: radius, top: depth }]} />
      <Animated.View style={[styles.face, { backgroundColor: face, borderRadius: radius }, faceStyle, faceAnim]}>
        <Halftone radius={radius} />
        <View style={[styles.gloss, { borderRadius: radius }]} pointerEvents="none" />
        {children}
      </Animated.View>
      <View style={{ height: depth }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 4,
    borderColor: INK,
  },
  face: {
    borderWidth: 4,
    borderColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gloss: {
    position: 'absolute',
    top: 4,
    left: 10,
    right: 10,
    height: '38%',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
});
