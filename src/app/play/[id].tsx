import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playMoveFeedback } from '@/audio/feedback';
import { BubbleText } from '@/components/bubble-text';
import { ComicButton, INK } from '@/components/comic-button';
import { Board, pathDuration, type LastMove } from '@/components/game/board';
import { BLOCK_RATIO, SCENERY } from '@/components/game/tile-images';
import { IntroOverlay, LevelCompleteOverlay, OutOfMovesOverlay, PauseOverlay } from '@/components/game/overlays';
import { ArrowIcon, FootprintsIcon, KeyIcon, PauseIcon, RestartIcon, StarIcon, StopwatchIcon } from '@/components/icons';
import { InkIcon } from '@/components/ink-icon';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { countBits, createInitialState, move, rateMoves } from '@/game/engine';
import { getLevel, LEVEL_COUNT } from '@/game/levels';
import { getSkin } from '@/game/skins';
import type { Direction, Level } from '@/game/types';
import { useGame } from '@/save/game-provider';

export default function PlayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { save } = useGame();
  const level = getLevel(Number(id));

  if (!level || level.id > save.unlockedLevel) return <Redirect href="/levels" />;
  // Keyed so moving to the next level starts completely fresh.
  return <Game key={level.id} level={level} />;
}

type Overlay = 'none' | 'intro' | 'pause' | 'complete' | 'out-of-moves';
type Result = { stars: number; coinsEarned: number; timeMs: number };

const MIN_SWIPE = 24;

/** Swiping on the maze works like tapping an arrow. */
function SwipeArea({ onSwipe, children }: { onSwipe: (dir: Direction) => void; children: ReactNode }) {
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .minDistance(MIN_SWIPE)
    .onEnd((e) => {
      const { translationX: dx, translationY: dy } = e;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < MIN_SWIPE) return;
      onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    });
  return <GestureDetector gesture={swipe}>{children}</GestureDetector>;
}

function formatClock(ms: number): string {
  const sec = Math.floor(ms / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

/** Wooden sign: "Level 12" with the stars found so far. */
function LevelSign({ id, starsGot, starsTotal }: { id: number; starsGot: number; starsTotal: number }) {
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

type StatsProps = { moves: number; limit: number; warn: boolean; running: boolean; clock: () => number };

/**
 * Navy panel with footprints + moves and a stopwatch + time, like a comic game HUD.
 * The clock ticks here, so the once-a-second update never re-renders the board.
 */
function StatsPanel({ moves, limit, warn, running, clock }: StatsProps) {
  const [timeMs, setTimeMs] = useState(0);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setTimeMs(clock()), 500);
    return () => clearInterval(tick);
  }, [running, clock]);
  return (
    <View style={styles.stats}>
      <View style={styles.stat} accessible accessibilityLabel={`${moves} moves of ${limit}`}>
        <FootprintsIcon size={26} />
        <View style={styles.statText}>
          <Text style={styles.statLabel}>Moves</Text>
          <Text style={[styles.statValue, warn && styles.statWarn]}>
            {moves}
            <Text style={styles.statLimit}>/{limit}</Text>
          </Text>
        </View>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.stat} accessible accessibilityLabel={`Time ${formatClock(timeMs)}`}>
        <StopwatchIcon size={26} />
        <View style={styles.statText}>
          <Text style={styles.statLabel}>Time</Text>
          <Text style={styles.statValue}>{formatClock(timeMs)}</Text>
        </View>
      </View>
    </View>
  );
}

function Game({ level }: { level: Level }) {
  const { save, reduceMotion, completeLevel, markIntroSeen } = useGame();
  const skin = getSkin(save.selectedSkin);

  const [state, setState] = useState(() => createInitialState(level));
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(() =>
    level.intro && !save.seenIntros.includes(level.id) ? 'intro' : 'none',
  );
  const [result, setResult] = useState<Result | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  /** Bumped on restart so the HUD clock starts again from zero. */
  const [run, setRun] = useState(0);

  // Play time, not counting time spent paused or reading tips.
  const startedAt = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const pausedTotal = useRef(0);
  const seq = useRef(0);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = Date.now();
    startedAt.current = now;
    if (overlay === 'intro') pausedAt.current = now;
    return () => {
      if (endTimer.current) clearTimeout(endTimer.current);
    };
    // Mount only: the opening overlay decides whether the clock starts paused.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pause = (kind: Overlay) => {
    if (pausedAt.current === null) pausedAt.current = Date.now();
    setOverlay(kind);
  };

  const resume = () => {
    if (pausedAt.current !== null) pausedTotal.current += Date.now() - pausedAt.current;
    pausedAt.current = null;
    setOverlay('none');
  };

  const clock = useCallback(() => Date.now() - startedAt.current - pausedTotal.current, []);

  const restart = () => {
    if (endTimer.current) clearTimeout(endTimer.current);
    setRun((n) => n + 1);
    setState(createInitialState(level));
    setLastMove(null);
    setResult(null);
    startedAt.current = Date.now();
    pausedAt.current = null;
    pausedTotal.current = 0;
    setOverlay('none');
  };

  const onMove = (dir: Direction) => {
    if (overlay !== 'none' || state.status !== 'playing') return;
    const res = move(level, state, dir);
    playMoveFeedback(res.events, level.mode, save.settings);
    if (!res.moved) return;

    seq.current += 1;
    setLastMove({
      seq: seq.current,
      dir,
      path: res.path,
      from: state.player,
      facingLeft: dir === 'left' ? true : dir === 'right' ? false : (lastMove?.facingLeft ?? false),
    });
    setState(res.state);

    if (res.state.status === 'won') {
      const timeMs = Date.now() - startedAt.current - pausedTotal.current;
      const stars = rateMoves(level, res.state.moves);
      const outcome = completeLevel(level.id, stars, res.state.moves);
      setResult({ stars, coinsEarned: outcome.coinsEarned, timeMs });
      endTimer.current = setTimeout(() => pause('complete'), reduceMotion ? 250 : pathDuration(res.path, level.mode) + 650);
    } else if (res.state.status === 'out-of-moves') {
      endTimer.current = setTimeout(() => pause('out-of-moves'), reduceMotion ? 250 : pathDuration(res.path, level.mode) + 300);
    }
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setArea({ width: w, height: h });
  };

  // Blocks show a cliff side below the last row, so leave room for it.
  const tile = Math.floor(Math.min(area.width / level.cols, area.height / (level.rows + BLOCK_RATIO - 1), 76));
  const starsGot = countBits(state.starsCollected);
  const movesLeft = level.movesLimit - state.moves;
  const celebrating = state.status === 'won';

  return (
    <View style={styles.root}>
      <ExpoImage source={SCENERY.background} style={styles.background} contentFit="cover" contentPosition="center" transition={0} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <ComicButton face="#2F8CEB" edge="#1A5DB0" radius={28} depth={5} accessibilityLabel="Pause" onPress={() => pause('pause')} faceStyle={styles.round}>
            <InkIcon render={(c) => <PauseIcon size={26} color={c} />} />
          </ComicButton>
          <View style={styles.signSlot}>
            <LevelSign id={level.id} starsGot={starsGot} starsTotal={level.stars.length} />
          </View>
          <ComicButton face="#FF9F1C" edge="#D46A0C" radius={28} depth={5} accessibilityLabel="Restart level" onPress={restart} faceStyle={styles.round}>
            <InkIcon render={(c) => <RestartIcon size={28} color={c} />} />
          </ComicButton>
        </View>

        <View style={styles.chips}>
          <StatsPanel
            key={run}
            moves={state.moves}
            limit={level.movesLimit}
            warn={movesLeft <= 3}
            running={overlay === 'none' && state.status === 'playing'}
            clock={clock}
          />
        </View>
        {level.mechanics.includes('keys') || level.mode === 'gravity' ? (
          <View style={styles.extraChips}>
          {level.mechanics.includes('keys') ? (
            <View style={styles.chip} accessible accessibilityLabel={`${state.keysHeld} keys`}>
              <KeyIcon size={22} />
              <Text style={styles.chipText}>×{state.keysHeld}</Text>
            </View>
          ) : null}
          {level.mode === 'gravity' ? (
            <View style={[styles.chip, styles.gravityChip]} accessible accessibilityLabel={`Gravity ${state.gravity ?? 'not set'}`}>
              <Text style={[styles.chipLabel, styles.gravityLabel]}>Gravity</Text>
              {state.gravity ? <ArrowIcon direction={state.gravity} size={20} /> : <Text style={[styles.chipText, styles.gravityLabel]}>?</Text>}
            </View>
          ) : null}
          </View>
        ) : null}

        <SwipeArea onSwipe={onMove}>
          <View style={styles.boardArea} onLayout={onLayout}>
            {tile > 0 ? (
              <Board
                level={level}
                state={state}
                tile={tile}
                skin={skin}
                lastMove={lastMove}
                reduceMotion={reduceMotion}
                celebrating={celebrating}
                onMove={onMove}
              />
            ) : null}
          </View>
        </SwipeArea>

        <View style={styles.hint} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <BubbleText size={20} stroke={3} outline={INK}>
            {level.mode === 'gravity' ? 'Swipe to flip gravity!' : 'Swipe to move!'}
          </BubbleText>
        </View>
      </SafeAreaView>

      {overlay === 'intro' ? (
        <IntroOverlay
          level={level}
          skin={skin}
          onClose={() => {
            markIntroSeen(level.id);
            resume();
          }}
        />
      ) : null}
      {overlay === 'pause' ? (
        <PauseOverlay
          level={level}
          onResume={resume}
          onRestart={restart}
          onLevels={() => router.dismissTo('/levels')}
          onHome={() => router.dismissTo('/')}
        />
      ) : null}
      {overlay === 'out-of-moves' ? (
        <OutOfMovesOverlay skin={skin} onRetry={restart} onLevels={() => router.dismissTo('/levels')} />
      ) : null}
      {overlay === 'complete' && result ? (
        <LevelCompleteOverlay
          level={level}
          stars={result.stars}
          moves={state.moves}
          timeMs={result.timeMs}
          coinsEarned={result.coinsEarned}
          skin={skin}
          hasNext={level.id < LEVEL_COUNT}
          onHome={() => router.dismissTo('/')}
          onReplay={restart}
          onNext={() => router.replace({ pathname: '/play/[id]', params: { id: String(level.id + 1) } })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#2E8FD8' },
  // Explicit size so the picture always covers the whole screen (on web an Image can
  // otherwise keep its own aspect ratio and leave a strip uncovered).
  background: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  safe: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
  topBar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    gap: 8,
  },
  round: { width: 56, height: 56 },
  // Pause and restart share one shape and size; the sign sits centred between them.
  signSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  statLabel: { fontFamily: Fonts.bold, color: '#C9D6F0', fontSize: 12, marginBottom: -4 },
  statValue: { fontFamily: Fonts.heavy, color: '#FFFFFF', fontSize: 22 },
  statLimit: { fontFamily: Fonts.bold, color: '#9FB3D8', fontSize: 14 },
  statWarn: { color: '#FFB347' },
  statDivider: { width: 2.5, alignSelf: 'stretch', backgroundColor: '#3B5486', borderRadius: 2 },
  chips: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  extraChips: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF8E7',
    borderRadius: 14,
    borderWidth: 3,
    borderColor: INK,
    paddingHorizontal: 10,
    paddingVertical: 2,
    minHeight: 34,
  },
  gravityChip: { backgroundColor: Palette.purple },
  gravityLabel: { color: Palette.white },
  chipLabel: { fontFamily: Fonts.bold, fontSize: 14, color: Palette.inkSoft },
  chipText: { fontFamily: Fonts.heavy, fontSize: 18, color: Palette.ink },
  boardArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  hint: { paddingBottom: 10, alignItems: 'center' },
});
