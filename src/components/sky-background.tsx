import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { Palette } from '@/constants/theme';
import { useGame } from '@/save/game-provider';

function Cloud({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.5} viewBox="0 0 120 60">
      <Ellipse cx={60} cy={40} rx={52} ry={18} fill="#fff" />
      <Ellipse cx={42} cy={30} rx={22} ry={20} fill="#fff" />
      <Ellipse cx={72} cy={24} rx={26} ry={22} fill="#fff" />
    </Svg>
  );
}

function DriftingCloud({ top, width, duration, delay }: { top: number; width: number; duration: number; delay: number }) {
  const { reduceMotion } = useGame();
  const { width: screen } = useWindowDimensions();
  const x = useSharedValue(delay);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(x);
      return;
    }
    x.set(withRepeat(withTiming(1 + delay, { duration, easing: Easing.linear }), -1, false));
  }, [reduceMotion, duration, delay, x]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: ((x.value % 1) * (screen + width * 2)) - width }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', top, opacity: 0.9 }, style]}>
      <Cloud width={width} />
    </Animated.View>
  );
}

/** Floating grassy island used as scenery. */
/** Sky gradient with drifting clouds and soft hills, shared by every screen. */
export function SkyBackground({ hills = true }: { hills?: boolean }) {
  const { width, height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[Palette.skyTop, Palette.skyBottom]} style={StyleSheet.absoluteFill} />
      <DriftingCloud top={height * 0.06} width={120} duration={60000} delay={0.1} />
      <DriftingCloud top={height * 0.2} width={90} duration={80000} delay={0.6} />
      <DriftingCloud top={height * 0.42} width={70} duration={70000} delay={0.35} />
      {hills ? (
        <Svg width={width} height={height * 0.28} style={styles.hills} viewBox="0 0 400 120" preserveAspectRatio="none">
          <Path d="M0 60 Q80 10 170 50 T400 40 V120 H0 Z" fill="#8BDB6A" />
          <Path d="M0 85 Q110 45 220 80 T400 70 V120 H0 Z" fill={Palette.grass} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hills: { position: 'absolute', bottom: 0, left: 0 },
});
