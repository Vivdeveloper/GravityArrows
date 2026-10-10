import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { playSound } from '@/audio/feedback';
import { ButtonColors, Fonts, type ButtonColor } from '@/constants/theme';
import { useGame } from '@/save/game-provider';

type Props = {
  onPress?: () => void;
  color?: ButtonColor;
  label?: string;
  icon?: ReactNode;
  /** Round button when no label is given. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Play the default click sound (off for buttons that play their own). */
  clickSound?: boolean;
  children?: ReactNode;
  depth?: number;
  radius?: number;
};

/** A glossy, chunky 3D button that squishes when pressed. */
export function CandyButton({
  onPress,
  color = 'blue',
  label,
  icon,
  size,
  disabled,
  style,
  accessibilityLabel,
  clickSound = true,
  children,
  depth = 6,
  radius,
}: Props) {
  const { save, reduceMotion } = useGame();
  const pressed = useSharedValue(0);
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
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => {
        pressed.set(reduceMotion ? 1 : withSpring(1, { duration: 120 }));
      }}
      onPressOut={() => {
        pressed.set(reduceMotion ? 0 : withSpring(0, { duration: 200 }));
      }}
      onPress={() => {
        if (clickSound) playSound('tap', save.settings);
        onPress?.();
      }}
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
