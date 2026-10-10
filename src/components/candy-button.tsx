import { useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { playSound, TAP_GAP_MS } from '@/audio/feedback';
import { ButtonColors, Fonts, type ButtonColor } from '@/constants/theme';
import { useGame } from '@/save/game-provider';

type Props = {
  onPress?: () => void;
  /** Fires after a long hold, for actions a child shouldn't trigger by accident. */
  onLongPress?: () => void;
  color?: ButtonColor;
  label?: string;
  icon?: ReactNode;
  /** Round button when no label is given. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Play the default click sound (off for buttons that play their own). */
  clickSound?: boolean;
  children?: ReactNode;
  depth?: number;
  radius?: number;
};

/** A glossy, chunky 3D button that squishes when pressed. */
export function CandyButton({
  onPress,
  onLongPress,
  color = 'blue',
  label,
  icon,
  size,
  disabled,
  style,
  accessibilityLabel,
  accessibilityHint,
  clickSound = true,
  children,
  depth = 6,
  radius,
}: Props) {
  const { save, reduceMotion } = useGame();
  const pressed = useSharedValue(0);
  const lastPress = useRef(0);
  const c = ButtonColors[disabled ? 'locked' : color];
  const round = size !== undefined && !label && !children;
  const borderRadius = radius ?? (round ? size! / 2 : 22);

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pressed.value * (depth - 1) }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => {
        pressed.set(reduceMotion ? 1 : withSpring(1, { duration: 120 }));
      }}
      onPressOut={() => {
        pressed.set(reduceMotion ? 0 : withSpring(0, { duration: 200 }));
      }}
      onPress={
        onPress
          ? () => {
              // Ignore a quick double tap, so the action and its sound only happen once.
              const now = Date.now();
              if (now - lastPress.current < TAP_GAP_MS) return;
              lastPress.current = now;
              if (clickSound) playSound('tap', save.settings);
              onPress();
            }
          : undefined
      }
      onLongPress={
        onLongPress
          ? () => {
              if (clickSound) playSound('tap', save.settings);
              onLongPress();
            }
          : undefined
      }
      delayLongPress={1200}
      style={[round && { width: size, height: size + depth }, style]}>
      <View style={[styles.edge, { backgroundColor: c.edge, borderRadius, top: depth }]} />
      <Animated.View
        style={[
          styles.face,
          { backgroundColor: c.face, borderRadius },
          round && { width: size, height: size },
          faceStyle,
        ]}>
        <View style={[styles.gloss, { borderTopLeftRadius: borderRadius, borderTopRightRadius: borderRadius }]} />
        {icon}
        {label ? <Text style={[styles.label, { color: c.text }]}>{label}</Text> : null}
        {children}
      </Animated.View>
      <View style={{ height: depth }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  edge: {
    ...StyleSheet.absoluteFill,
  },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 14,
    minHeight: 48,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  gloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  label: {
    fontFamily: Fonts.heavy,
    fontSize: 22,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 0,
  },
});
