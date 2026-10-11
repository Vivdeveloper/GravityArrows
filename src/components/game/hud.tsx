import { Image as ExpoImage } from 'expo-image';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeOut } from 'react-native-reanimated';

import { panelSlam } from '@/components/animations';
import { BubbleText } from '@/components/bubble-text';
import { INK } from '@/components/comic-button';
import { createHoldRunner, MIN_SWIPE } from '@/components/game/hold-runner';
import { formatTime } from '@/components/game/overlays';
import { BLOCK_RATIO, TILES, WALL_TILES } from '@/components/game/tile-images';
import { ArrowIcon, FootprintsIcon, StarIcon, StopwatchIcon } from '@/components/icons';
import { Fonts, Palette } from '@/constants/theme';
import { BLOCKED_TEXT, type BlockedReason } from '@/game/blocked';
import type { Direction } from '@/game/types';
import { useArrowKeys } from '@/input/arrow-keys';

/* Pieces of the play screen around the board: input, level sign, moves/time panel and tips. */

/**
 * Swiping on the maze moves the hero; swipe and hold keeps running (walk levels). Arrow keys and
 * WASD on a hardware keyboard work the same way: press to move, hold to keep running.
 */
export function SwipeArea({
  onSwipe,
  repeat,
  onHoldRun,
  active,
  children,
}: {
  onSwipe: (dir: Direction, held?: boolean) => number | null;
  repeat: boolean;
  /** Called for each step made by keeping the finger down. */
  onHoldRun: () => void;
  /** No popup is open: the keyboard belongs to the game (popups leave it to Tab and Enter). */
  active: boolean;
  children: ReactNode;
}) {
  const [runner] = useState(createHoldRunner);
  useEffect(() => {
    runner.configure(onSwipe, repeat, onHoldRun);
  });
  useEffect(() => runner.stop, [runner]);
  useArrowKeys((dir, down) => (down ? runner.press(dir) : runner.release(dir)), active);

  const swipe = Gesture.Pan()
    .runOnJS(true)
    .minDistance(MIN_SWIPE)
    .onUpdate((e) => runner.update(e.translationX, e.translationY))
    .onEnd((e) => runner.end(e.translationX, e.translationY))
    .onFinalize(() => runner.stop());
  return <GestureDetector gesture={swipe}>{children}</GestureDetector>;
}

/** Wooden sign: "Level 12" with the stars found so far. */
export function LevelSign({ id, starsGot, starsTotal }: { id: number; starsGot: number; starsTotal: number }) {
  return (
    <View accessible accessibilityLabel={`Level ${id}, ${starsGot} of ${starsTotal} stars`}>
      <View style={styles.sign}>
        <View style={[styles.grain, { top: 14 }]} />
        <View style={[styles.grain, { top: 34, left: 30 }]} />
        <View style={[styles.nail, { left: 6 }]} />
        <View style={[styles.nail, { right: 6 }]} />
        <View style={styles.signTitle}>
          <BubbleText size={22} outline={INK} stroke={2.5}>
            Level
          </BubbleText>
          <BubbleText size={24} color="#FFD21F" outline={INK} stroke={2.5}>
            {String(id)}
          </BubbleText>
        </View>
        <View style={styles.starPill}>
          <StarIcon size={18} />
          <Text style={styles.starPillText}>
            {starsGot}/{starsTotal}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** A short tip over the board; `seq` restarts its pop-in each time. Never blocks swiping. */
export type NoticeInfo =
  | { seq: number; kind: 'stars'; left: number }
  | { seq: number; kind: 'portal-open' }
  | { seq: number; kind: 'blocked'; reason: BlockedReason; dir: Direction };

/** Popup in the middle of the board: stars still missing at the portal, or why a move didn't work. */
export function Notice({ notice, reduceMotion }: { notice: NoticeInfo; reduceMotion: boolean }) {
  let icon: ReactNode;
  let title: string;
  let tip: string;
  if (notice.kind === 'stars') {
    icon = <StarIcon size={30} />;
    title = 'Collect all the stars first!';
    tip = `${notice.left} ${notice.left === 1 ? 'star' : 'stars'} left, then the portal opens`;
  } else if (notice.kind === 'portal-open') {
    icon = (
      <View style={styles.noticeTile}>
        <ExpoImage source={TILES.goalOn} style={styles.noticeTileImage} contentFit="cover" />
      </View>
    );
    title = 'All stars found!';
    tip = 'Now go to the portal. Follow the gold arrow!';
  } else {
    const r = notice.reason;
    // Show the very thing in the way (rock, bush, tree), so the words and the board match.
    icon =
      r === 'rock' || r === 'bush' || r === 'tree' ? (
        <View style={styles.noticeTile}>
          <ExpoImage source={WALL_TILES[r]} style={styles.noticeTileImage} contentFit="cover" />
        </View>
      ) : (
        <View style={styles.noticeArrow}>
          <ArrowIcon direction={notice.dir} size={26} />
        </View>
      );
    ({ title, tip } = BLOCKED_TEXT[r]);
  }
  return (
    <Animated.View
      pointerEvents="none"
      // Tips during play sit at the top so they never hide the hero; the stars reminder stays centred.
      style={[styles.notice, notice.kind !== 'stars' && styles.noticeTop]}
      entering={reduceMotion ? undefined : panelSlam}
      exiting={reduceMotion ? undefined : FadeOut.duration(200)}>
      {icon}
      <View style={styles.noticeText}>
        <Text style={styles.noticeTitle}>{title}</Text>
        <Text style={styles.noticeSub}>{tip}</Text>
      </View>
    </Animated.View>
  );
}

type StatsProps = { moves: number; running: boolean; clock: () => number };

/**
 * Navy panel with footprints + moves and a stopwatch + time, like a comic game HUD.
 * The clock ticks here, so the once-a-second update never re-renders the board.
 */
export function StatsPanel({ moves, running, clock }: StatsProps) {
  const [timeMs, setTimeMs] = useState(0);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setTimeMs(clock()), 500);
    return () => clearInterval(tick);
  }, [running, clock]);
  return (
    <View style={styles.stats}>
      <View style={styles.stat} accessible accessibilityLabel={`${moves} moves`}>
        <FootprintsIcon size={26} />
        <View style={styles.statText}>
          <Text style={styles.statLabel}>Moves</Text>
          <Text style={styles.statValue}>{moves}</Text>
        </View>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat} accessible accessibilityLabel={`Time ${formatTime(timeMs)}`}>
        <StopwatchIcon size={26} />
        <View style={styles.statText}>
          <Text style={styles.statLabel}>Time</Text>
          <Text style={styles.statValue}>{formatTime(timeMs)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    backgroundColor: '#B8763A',
    borderWidth: 4,
    borderColor: INK,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 6,
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: INK,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  grain: { position: 'absolute', left: 10, right: 10, height: 2.5, borderRadius: 2, backgroundColor: '#9A5E2B' },
  nail: { position: 'absolute', top: 6, width: 7, height: 7, borderRadius: 4, backgroundColor: '#5B6273', borderWidth: 1.5, borderColor: INK },
  signTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  starPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#22355E',
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: INK,
    paddingHorizontal: 10,
    paddingVertical: 1,
    marginTop: -2,
  },
  starPillText: { fontFamily: Fonts.heavy, color: '#FFFFFF', fontSize: 16 },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1F3358',
    borderWidth: 4,
    borderColor: INK,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: 10,
    shadowColor: INK,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { alignItems: 'flex-start' },
  statLabel: { fontFamily: Fonts.bold, color: '#C9D6F0', fontSize: 14, marginBottom: -4 },
  statValue: { fontFamily: Fonts.heavy, color: '#FFFFFF', fontSize: 22 },
  statDivider: { width: 2.5, alignSelf: 'stretch', backgroundColor: '#3B5486', borderRadius: 2 },
  // Absolute without offsets: the board area's centring puts it in the middle of the maze.
  notice: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: '92%',
    zIndex: 20,
    elevation: 6,
  },
  noticeTop: { top: 0 },
  noticeText: { flexShrink: 1 },
  noticeTile: { width: 36, height: 36, borderRadius: 9, overflow: 'hidden', borderWidth: 2, borderColor: INK },
  // The tile art is a block (top face + cliff); show just the top face.
  noticeTileImage: { width: 32, height: 32 * BLOCK_RATIO },
  noticeArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTitle: { fontFamily: Fonts.heavy, fontSize: 17, color: Palette.ink },
  noticeSub: { fontFamily: Fonts.bold, fontSize: 15, color: Palette.inkSoft },
});
