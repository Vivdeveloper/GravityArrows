import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BubbleText } from '@/components/bubble-text';
import { ComicButton, INK } from '@/components/comic-button';
import { DailyChest } from '@/components/daily-chest';
import { GearIcon, PlayIcon, QuestionIcon, ShirtIcon, TrophyIcon } from '@/components/icons';
import { InkIcon } from '@/components/ink-icon';
import { MaxContentWidth } from '@/constants/theme';
import { LEVEL_COUNT } from '@/game/levels';
import { useGame } from '@/save/game-provider';

/** Logo, mascot and floating islands, painted as one comic illustration. */
const SCENE = require('@/assets/images/backgrounds/home-scene.jpg');
const SCENE_RATIO = 1024 / 1092;
const SKY_TOP = '#19A1FA';
const SKY_BOTTOM = '#96E1FD';

type MenuItem = {
  label: string;
  face: string;
  edge: string;
  href: '/settings' | '/skins' | '/levels' | '/how-to-play';
  icon: (color: string) => ReactNode;
};

const MENU: MenuItem[] = [
  { label: 'Settings', face: '#2F8CEB', edge: '#1A5DB0', href: '/settings', icon: (c) => <GearIcon size={38} color={c} /> },
  { label: 'Skins', face: '#FF9F1C', edge: '#D46A0C', href: '/skins', icon: (c) => <ShirtIcon size={38} color={c} /> },
  { label: 'Levels', face: '#9B5CF0', edge: '#6A33C2', href: '/levels', icon: (c) => <TrophyIcon size={38} color={c} /> },
  { label: 'Help', face: '#FF4FA3', edge: '#C92C78', href: '/how-to-play', icon: (c) => <QuestionIcon size={38} color={c} /> },
];

/** Yellow comic "action lines" bursting out beside the PLAY button. */
function ActionLines({ side }: { side: 'left' | 'right' }) {
  const lines = [
    { top: 14, rotate: 30, length: 30 },
    { top: 52, rotate: 0, length: 36 },
    { top: 90, rotate: -30, length: 30 },
  ];
  return (
    <View
      style={[styles.lines, side === 'left' ? { left: -4 } : { right: -4, transform: [{ scaleX: -1 }] }]}
      pointerEvents="none">
      {lines.map((l) => (
        <View key={l.top} style={[styles.line, { top: l.top, width: l.length, transform: [{ rotate: `${l.rotate}deg` }] }]} />
      ))}
    </View>
  );
}

function Hills({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 400 140" preserveAspectRatio="none" style={styles.hills}>
      <Path d="M0 50 Q70 10 150 40 T300 30 T400 35 V140 H0 Z" fill="#9BE07A" />
      <Path d="M0 80 Q90 45 190 70 T400 60 V140 H0 Z" fill="#5CC43E" />
      <Path d="M0 110 Q120 85 230 102 T400 96 V140 H0 Z" fill="#3FA62E" />
    </Svg>
  );
}

export default function HomeScreen() {
  const { save, reduceMotion } = useGame();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(pulse);
      pulse.set(0);
      return;
    }
    pulse.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1, false));
  }, [reduceMotion, pulse]);

  // A quick "hey, tap me!" wiggle every few seconds, then rest.
  const playPulse = useAnimatedStyle(() => {
    const t = pulse.value;
    const wiggle = t < 0.25 ? Math.sin(t * Math.PI * 16) * (1 - t * 4) * 3.5 : 0;
    return { transform: [{ rotate: `${wiggle}deg` }] };
  });

  const contentWidth = Math.min(width, MaxContentWidth);
  const menuSize = Math.floor((contentWidth - 32 - 3 * 10) / 4);
  // Keep room for the PLAY button and the menu row below the illustration.
  const controlsHeight = 150 + menuSize + 40;
  const sceneHeight = Math.max(180, Math.min(contentWidth / SCENE_RATIO, height - insets.top - insets.bottom - controlsHeight));
  const sceneWidth = sceneHeight * SCENE_RATIO;
  const nextLevel = Math.min(save.unlockedLevel, LEVEL_COUNT);

  return (
    <View style={styles.root}>
      <LinearGradient colors={[SKY_TOP, SKY_BOTTOM]} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
      <Hills width={width} height={Math.min(200, height * 0.22)} />

      <View style={{ height: insets.top }} />
      <Image
        source={SCENE}
        style={{ width: sceneWidth, height: sceneHeight, alignSelf: 'center' }}
        contentFit="cover"
        accessible
        accessibilityRole="header"
        accessibilityLabel="Gravity Arrows"
      />

      <View style={[styles.controls, { width: contentWidth, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.playRow}>
          <ActionLines side="left" />
          <Animated.View style={[styles.playWrap, playPulse]}>
            <ComicButton
              face="#4CD137"
              edge="#2A8A1F"
              radius={56}
              depth={9}
              accessibilityLabel={`Play level ${nextLevel}`}
              onPress={() => router.push({ pathname: '/play/[id]', params: { id: String(nextLevel) } })}
              faceStyle={styles.playFace}>
              <View style={styles.playContent}>
                <InkIcon stroke={3} render={(c) => <PlayIcon size={50} color={c === INK ? INK : '#FFF8E7'} />} />
                <View style={styles.playText}>
                  <BubbleText size={50} color="#FFF8E7" outline={INK} stroke={4}>
                    PLAY
                  </BubbleText>
                  <View style={{ marginTop: -12 }}>
                    <BubbleText size={22} color="#FFD21F" outline={INK} stroke={2.5}>
                      {`Level ${nextLevel}`}
                    </BubbleText>
                  </View>
                </View>
              </View>
            </ComicButton>
          </Animated.View>
          <ActionLines side="right" />
        </View>

        <View style={styles.menu}>
          {MENU.map((m) => (
            <ComicButton
              key={m.label}
              face={m.face}
              edge={m.edge}
              radius={24}
              depth={7}
              accessibilityLabel={m.label}
              onPress={() => router.push(m.href)}
              style={{ width: menuSize }}
              faceStyle={{ height: menuSize * 0.95 }}>
              <InkIcon render={m.icon} />
              <View style={styles.menuLabel}>
                <BubbleText size={Math.min(18, menuSize * 0.2)} outline={INK} stroke={2.5}>
                  {m.label}
                </BubbleText>
              </View>
            </ComicButton>
          ))}
        </View>
      </View>
      {/* Last, so its popup covers the whole screen. */}
      <DailyChest top={insets.top + 10} right={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SKY_BOTTOM },
  hills: { position: 'absolute', bottom: 0, left: 0 },
  controls: { flex: 1, alignSelf: 'center', justifyContent: 'space-evenly', paddingHorizontal: 16 },
  playRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  playWrap: { width: '74%' },
  playFace: { height: 104 },
  playContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playText: { alignItems: 'center' },
  lines: { position: 'absolute', top: 0, width: 44, height: 120 },
  line: {
    position: 'absolute',
    left: 0,
    height: 9,
    borderRadius: 4,
    backgroundColor: '#FFD21F',
    borderWidth: 2.5,
    borderColor: INK,
  },
  menu: { flexDirection: 'row', justifyContent: 'space-between' },
  menuLabel: { marginTop: 2 },
});
