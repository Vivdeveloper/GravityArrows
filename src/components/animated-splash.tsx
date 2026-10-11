import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { INK } from '@/components/comic-button';
import { SPRITES } from '@/components/game/tile-images';
import { Palette } from '@/constants/theme';

const LOGO = require('@/assets/images/splash-logo.png');
const LOGO_RATIO = 720 / 614;
/** How long the intro plays before the splash may leave, even if the app is ready sooner. */
const INTRO_MS = 1900;
const EXIT_MS = 520;
const RAYS = 14;
/** The bar creeps to here during the intro and finishes once the app is ready. */
const INTRO_FILL = 0.85;
const FINISH_MS = 260;
/** Hand over from the native splash after this long even if the logo image hasn't reported loading. */
const LOGO_WAIT_MS = 800;

type Props = {
  /** True once fonts and the save file are loaded. */
  ready: boolean;
  reduceMotion: boolean;
  /** Called once the logo is on screen, so the native (plain blue) splash can hand over. */
  onShown: () => void;
  onDone: () => void;
};

/** Comic sunburst: alternate light wedges radiating from the centre. */
function Sunburst({ size }: { size: number }) {
  const c = size / 2;
  const wedges = Array.from({ length: RAYS }, (_, i) => {
    const a0 = (i * 2 * Math.PI) / RAYS;
    const a1 = a0 + Math.PI / RAYS;
    return `M${c} ${c} L${c + c * Math.cos(a0)} ${c + c * Math.sin(a0)} L${c + c * Math.cos(a1)} ${c + c * Math.sin(a1)} Z`;
  }).join(' ');
  return (
    <Svg width={size} height={size}>
      <Path d={wedges} fill="rgba(255,255,255,0.16)" />
    </Svg>
  );
}

const STAR_SPOTS = [
  { angle: -150, dist: 0.62, size: 34, delay: 0 },
  { angle: -30, dist: 0.66, size: 40, delay: 90 },
  { angle: 160, dist: 0.6, size: 28, delay: 180 },
  { angle: 25, dist: 0.64, size: 30, delay: 260 },
  { angle: -90, dist: 0.7, size: 26, delay: 340 },
];

/** A star that shoots out from behind the logo after it lands, then keeps twinkling. */
function BurstStar({ angle, dist, size, delay, radius, still }: (typeof STAR_SPOTS)[number] & { radius: number; still: boolean }) {
  const out = useSharedValue(still ? 1 : 0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    const land = 820 + delay;
    out.set(withDelay(land, withTiming(1, { duration: 420, easing: Easing.out(Easing.back(2)) })));
    spin.set(withDelay(land, withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [out, spin, delay, still]);

  const rad = (angle * Math.PI) / 180;
  const x = Math.cos(rad) * radius * dist;
  const y = Math.sin(rad) * radius * dist;

  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, out.get() * 1.5),
    transform: [
      { translateX: x * out.get() },
      { translateY: y * out.get() },
      { rotate: `${-18 + spin.get() * 36}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.center, style]} pointerEvents="none">
      <Image source={SPRITES.star} style={{ width: size, height: size }} contentFit="contain" />
    </Animated.View>
  );
}

type Size = { width: number; height: number };

/**
 * In-app splash that takes over from the static native one: the logo is there from the first
 * frame and does a gravity hop, rays turn behind it, stars pop out, then the curtain lifts.
 * It measures itself first, so the scene is always sized to the real screen.
 */
export function AnimatedSplash({ ready, reduceMotion, onShown, onDone }: Props) {
  const [size, setSize] = useState<Size | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [handedOver, setHandedOver] = useState(false);
  const exit = useSharedValue(0);
  const progress = useSharedValue(0);
  const height = size?.height ?? 0;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (!size) progress.set(withTiming(INTRO_FILL, { duration: reduceMotion ? 600 : INTRO_MS, easing: Easing.out(Easing.quad) }));
    setSize({ width: w, height: h });
  };

  // Keep the native splash until the logo has loaded, so the hand-over goes straight from blue to
  // the full scene (no empty frame). A timeout makes sure a slow image never holds the app.
  useEffect(() => {
    if (!size || handedOver) return;
    const handOver = () => {
      setHandedOver(true);
      onShown();
    };
    if (logoLoaded) return handOver();
    const t = setTimeout(handOver, LOGO_WAIT_MS);
    return () => clearTimeout(t);
  }, [size, logoLoaded, handedOver, onShown]);

  useEffect(() => {
    if (!ready || !introDone) return;
    // Top the bar up, then lift the curtain.
    progress.set(withTiming(1, { duration: FINISH_MS, easing: Easing.out(Easing.quad) }));
    exit.set(withDelay(FINISH_MS + 80, withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) })));
    const t = setTimeout(onDone, FINISH_MS + 80 + EXIT_MS);
    return () => clearTimeout(t);
  }, [ready, introDone, exit, progress, onDone]);

  const curtain = useAnimatedStyle(() =>
    reduceMotion ? { opacity: 1 - exit.get() } : { transform: [{ translateY: -height * exit.get() }] },
  );

  return (
    <Animated.View style={[styles.root, curtain]} onLayout={onLayout} accessibilityLabel="Gravity Arrows is loading">
      {size ? (
        <>
          <SplashScene
            size={size}
            reduceMotion={reduceMotion}
            start={handedOver}
            onLogoLoaded={() => setLogoLoaded(true)}
            onIntroDone={() => setIntroDone(true)}
          />
          <ProgressBar width={Math.min(size.width * 0.64, 280)} progress={progress} />
        </>
      ) : null}
    </Animated.View>
  );
}

/** Chunky comic loading bar: ink outline, gold fill with a shine stripe. */
function ProgressBar({ width, progress }: { width: number; progress: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View
      style={[styles.bar, { width }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading">
      <Animated.View style={[styles.fill, fill]}>
        <View style={styles.shine} />
      </Animated.View>
    </View>
  );
}

function SplashScene({
  size,
  reduceMotion,
  start,
  onLogoLoaded,
  onIntroDone,
}: {
  size: Size;
  reduceMotion: boolean;
  /** True once the native splash has handed over: the intro plays from then on. */
  start: boolean;
  onLogoLoaded: () => void;
  onIntroDone: () => void;
}) {
  const { width, height } = size;
  const logoW = Math.min(width * 0.78, 340);
  const logoH = logoW * LOGO_RATIO;
  const burst = Math.hypot(width, height) * 1.1;

  // The logo is in place from the very first frame (no empty blue screen), then hops.
  const drop = useSharedValue(0);
  const tilt = useSharedValue(0);
  const rays = useSharedValue(0);

  useEffect(() => {
    if (!start) return;
    const t = setTimeout(onIntroDone, reduceMotion ? 600 : INTRO_MS);
    if (!reduceMotion) {
      // A gravity hop: jump up, fall back and land with two shrinking bounces.
      drop.set(
        withSequence(
          withTiming(-logoH * 0.3, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) }),
          withTiming(-logoH * 0.1, { duration: 180, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 180, easing: Easing.in(Easing.quad) }),
          withTiming(-logoH * 0.03, { duration: 110, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 110, easing: Easing.in(Easing.quad) }),
        ),
      );
      tilt.set(
        withSequence(
          withTiming(-6, { duration: 280 }),
          withTiming(4, { duration: 300 }),
          withTiming(-2, { duration: 180 }),
          withTiming(0, { duration: 240 }),
        ),
      );
      rays.set(withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1, false));
    }
    return () => clearTimeout(t);
    // Runs once, when the scene takes over from the native splash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drop.get() }, { rotate: `${tilt.get()}deg` }],
  }));
  const raysStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rays.get() * 360}deg` }] }));

  return (
    <>
      <Animated.View style={[styles.center, raysStyle]} pointerEvents="none">
        <Sunburst size={burst} />
      </Animated.View>
      {start
        ? STAR_SPOTS.map((s) => <BurstStar key={s.angle} {...s} radius={logoW} still={reduceMotion} />)
        : null}
      <Animated.View style={logoStyle}>
        <Image source={LOGO} style={{ width: logoW, height: logoH }} contentFit="contain" onLoad={onLogoLoaded} transition={0} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    backgroundColor: Palette.skyTop,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bar: {
    position: 'absolute',
    bottom: 72,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: INK,
    backgroundColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 10, backgroundColor: Palette.gold, borderRightWidth: 3, borderRightColor: Palette.goldDark },
  shine: { position: 'absolute', top: 3, left: 8, right: 8, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
});
