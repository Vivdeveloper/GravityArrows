import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { AccessibilityInfo, BackHandler, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playMoveFeedback } from '@/audio/feedback';
import { panelSlam } from '@/components/animations';
import { BubbleText } from '@/components/bubble-text';
import { ComicButton, INK } from '@/components/comic-button';
import { Board, pathDuration, PORTAL_ENTER_MS, type LastMove } from '@/components/game/board';
import { createHoldRunner, MIN_SWIPE } from '@/components/game/hold-runner';
import { BLOCK_RATIO, SCENERY, TILES, WALL_TILES } from '@/components/game/tile-images';
import { IntroOverlay, LevelCompleteOverlay, PauseOverlay, StuckOverlay } from '@/components/game/overlays';
import { ArrowIcon, FootprintsIcon, KeyIcon, LightbulbIcon, PauseIcon, RestartIcon, StarIcon, StopwatchIcon } from '@/components/icons';
import { InkIcon } from '@/components/ink-icon';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { BLOCKED_TEXT, blockedReason, type BlockedReason } from '@/game/blocked';
import { countBits, createInitialState, move, rateMoves } from '@/game/engine';
import { getLevel, LEVEL_COUNT } from '@/game/levels';
import { getSkin } from '@/game/skins';
import { canStillWin, nextHint, nextHintAsync } from '@/game/solver';
import type { Direction, GameState, Level } from '@/game/types';
import { useArrowKeys } from '@/input/arrow-keys';
import { useGame } from '@/save/game-provider';
import { askReminderPermission } from '@/notifications/reminders';
import { trackHint, trackLevelComplete, trackLevelStart } from '@/telemetry/firebase';

export default function PlayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { save } = useGame();
  const level = getLevel(Number(id));

  if (!level || level.id > save.unlockedLevel) return <Redirect href="/levels" />;
  // Keyed so moving to the next level starts completely fresh.
  return <Game key={level.id} level={level} />;
}

type Overlay = 'none' | 'intro' | 'pause' | 'complete' | 'stuck';
/** A hint direction, 'thinking' while a long search runs, or 'stuck' when the level needs a restart. */
type Hint = Direction | 'thinking' | 'stuck' | null;
type Result = { stars: number; coinsEarned: number; replayBonus: boolean; timeMs: number };

/** The first levels teach the controls with a coach hand on the board (until finished once). */
type Training = 'swipe' | 'keep' | 'hold';
const TRAINING: Partial<Record<number, Training>> = { 1: 'swipe', 2: 'keep', 3: 'hold' };
const COACH_TEXT: Record<Training, string> = {
  swipe: 'Swipe this way to move!',
  keep: 'Swipe again and again to run!',
  hold: 'Swipe and HOLD to run fast!',
};
/** How long the player is left alone before the hand shows again. */
const COACH_IDLE_MS: Record<Training, number> = { swipe: 0, keep: 3000, hold: 1500 };
/** Level 1's hand guides this many moves, then lets the child explore. */
const SWIPE_LESSON_MOVES = 3;

/**
 * Swiping on the maze moves the hero; swipe and hold keeps running (walk levels). Arrow keys and
 * WASD on a hardware keyboard work the same way: press to move, hold to keep running.
 */
function SwipeArea({
  onSwipe,
  repeat,
  onHoldRun,
  children,
}: {
  onSwipe: (dir: Direction, held?: boolean) => number | null;
  repeat: boolean;
  /** Called for each step made by keeping the finger down. */
  onHoldRun: () => void;
  children: ReactNode;
}) {
  const [runner] = useState(createHoldRunner);
  useEffect(() => {
    runner.configure(onSwipe, repeat, onHoldRun);
  });
  useEffect(() => runner.stop, [runner]);
  useArrowKeys((dir, down) => (down ? runner.press(dir) : runner.release(dir)));

  const swipe = Gesture.Pan()
    .runOnJS(true)
    .minDistance(MIN_SWIPE)
    .onUpdate((e) => runner.update(e.translationX, e.translationY))
    .onEnd((e) => runner.end(e.translationX, e.translationY))
    .onFinalize(() => runner.stop());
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

/** Pops up when the hero reaches the portal before finding every star. Never blocks swiping. */
type NoticeInfo =
  | { seq: number; kind: 'stars'; left: number }
  | { seq: number; kind: 'portal-open' }
  | { seq: number; kind: 'blocked'; reason: BlockedReason; dir: Direction };

/** Popup in the middle of the board: stars still missing at the portal, or why a move didn't work. */
function Notice({ notice, reduceMotion }: { notice: NoticeInfo; reduceMotion: boolean }) {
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
function StatsPanel({ moves, running, clock }: StatsProps) {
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
  const { save, reduceMotion, completeLevel, markIntroSeen, markRemindersAsked } = useGame();
  const skin = getSkin(save.selectedSkin);

  const [state, setState] = useState(() => createInitialState(level));
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(() =>
    level.intro && !save.seenIntros.includes(level.id) ? 'intro' : 'none',
  );
  const [result, setResult] = useState<Result | null>(null);
  const [hint, setHint] = useState<Hint>(null);
  /** "Collect all the stars first" popup; seq restarts its pop-in each time. */
  const [notice, setNotice] = useState<NoticeInfo | null>(null);
  const [training] = useState<Training | null>(() => (save.levelStars[level.id] ? null : (TRAINING[level.id] ?? null)));
  /** Coach hand visible right now (hidden while moving, back after a short idle). */
  const [coachShown, setCoachShown] = useState(true);
  const [coachDone, setCoachDone] = useState(false);
  const [ranFast, setRanFast] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });
  /** Bumped on restart so the HUD clock starts again from zero. */
  const [run, setRun] = useState(0);

  // Play time, not counting time spent paused or reading tips.
  const startedAt = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const pausedTotal = useRef(0);
  const seq = useRef(0);
  /** Hints used in this attempt, for analytics. */
  const hintsUsed = useRef(0);
  /** Bumped by every move/restart so an unfinished hint search is dropped. */
  const hintToken = useRef(0);
  /** Game states before each move, for Undo. */
  const history = useRef<GameState[]>([]);
  /** Bumped on every move, undo and restart, so an older dead-end check is ignored. */
  const deadEndToken = useRef(0);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const coachTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = Date.now();
    startedAt.current = now;
    trackLevelStart(level.id);
    if (overlay === 'intro') pausedAt.current = now;
    return () => {
      if (endTimer.current) clearTimeout(endTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (coachTimer.current) clearTimeout(coachTimer.current);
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
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(null);
    if (coachTimer.current) clearTimeout(coachTimer.current);
    setCoachShown(true);
    setRun((n) => n + 1);
    setState(createInitialState(level));
    setLastMove(null);
    setResult(null);
    setHint(null);
    hintToken.current += 1;
    history.current = [];
    deadEndToken.current += 1;
    startedAt.current = Date.now();
    pausedAt.current = null;
    pausedTotal.current = 0;
    hintsUsed.current = 0;
    trackLevelStart(level.id);
    setOverlay('none');
  };

  /** Goes back one move (from the "stuck" popup). With nothing to undo it starts the level again. */
  const undo = () => {
    const previous = history.current.pop();
    if (!previous) return restart();
    deadEndToken.current += 1;
    hintToken.current += 1;
    setHint(null);
    setNotice(null);
    seq.current += 1;
    // An empty path makes the hero (and crates) jump straight back instead of walking.
    setLastMove({ seq: seq.current, dir: 'down', path: [], from: state.player, facingLeft: lastMove?.facingLeft ?? false });
    setState(previous);
    resume();
  };

  // Android back button: pauses mid-level, closes the pause menu or tip, and only leaves from end screens.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (overlay === 'none' && state.status === 'playing') {
        pause('pause');
        return true;
      }
      if (overlay === 'pause') {
        resume();
        return true;
      }
      if (overlay === 'intro') {
        markIntroSeen(level.id);
        resume();
        return true;
      }
      if (overlay === 'stuck') {
        undo();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  });

  /**
   * After the hero stops, checks in the background whether the portal can still be reached; if
   * every way is proven blocked, the "Oops, stuck!" popup offers Undo. Never runs mid-animation.
   */
  const checkDeadEnd = (after: GameState, delay: number) => {
    const token = ++deadEndToken.current;
    setTimeout(async () => {
      if (deadEndToken.current !== token) return;
      const ok = await canStillWin(level, after, () => deadEndToken.current !== token);
      if (ok !== false || deadEndToken.current !== token) return;
      if (pausedAt.current === null) pausedAt.current = Date.now();
      setOverlay((o) => (o === 'none' ? 'stuck' : o));
      AccessibilityInfo.announceForAccessibility("Oops, stuck! The portal can't be reached from here. Undo or restart.");
    }, delay);
  };

  /** Plays a swipe. Returns how long its animation runs, or null if nothing moved (or the level ended). */
  const showNotice = (info: NoticeInfo, ms: number) => {
    setNotice(info);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  };

  const onMove = (dir: Direction, held = false): number | null => {
    if (overlay !== 'none' || state.status !== 'playing') return null;
    const res = move(level, state, dir);
    playMoveFeedback(res.events, level.mode, save.settings);
    if (!res.moved) {
      // A fresh swipe that did nothing: say why. (Running into a wall at the end of a held run is normal.)
      if (!held) {
        const reason = blockedReason(level, state, dir);
        seq.current += 1;
        showNotice({ seq: seq.current, kind: 'blocked', reason, dir }, 1800);
        AccessibilityInfo.announceForAccessibility(`${BLOCKED_TEXT[reason].title} ${BLOCKED_TEXT[reason].tip}`);
      }
      return null;
    }

    setHint(null);
    hintToken.current += 1;
    history.current.push(state);
    seq.current += 1;
    if (training && !coachDone) {
      setCoachShown(false);
      if (coachTimer.current) clearTimeout(coachTimer.current);
      if (training === 'swipe' && res.state.moves >= SWIPE_LESSON_MOVES) {
        setCoachDone(true);
      } else {
        // Show the next step once the hero has arrived (and, after the first level, only if the child waits).
        const arrive = reduceMotion ? 0 : pathDuration(res.path, level.mode) + 120;
        coachTimer.current = setTimeout(() => setCoachShown(true), Math.max(arrive, COACH_IDLE_MS[training]));
      }
    }
    setLastMove({
      seq: seq.current,
      dir,
      path: res.path,
      from: state.player,
      facingLeft: dir === 'left' ? true : dir === 'right' ? false : (lastMove?.facingLeft ?? false),
    });
    setState(res.state);

    if (res.events.includes('portal-locked')) {
      const left = level.stars.length - countBits(res.state.starsCollected);
      showNotice({ seq: seq.current, kind: 'stars', left }, 2600);
      AccessibilityInfo.announceForAccessibility(`Collect all the stars first. ${left} left.`);
    }

    // The last star was just picked up and the level isn't over: point the way to the portal.
    const allNow = countBits(res.state.starsCollected) === level.stars.length;
    const allBefore = countBits(state.starsCollected) === level.stars.length;
    if (level.stars.length > 0 && allNow && !allBefore && res.state.status === 'playing') {
      showNotice({ seq: seq.current, kind: 'portal-open' }, 2600);
      AccessibilityInfo.announceForAccessibility('All stars found! Now go to the portal.');
    }

    if (res.state.status === 'won') {
      const timeMs = Date.now() - startedAt.current - pausedTotal.current;
      const stars = rateMoves(level, res.state.moves);
      const outcome = completeLevel(level.id, stars, res.state.moves);
      trackLevelComplete(level.id, stars, res.state.moves, hintsUsed.current);
      setResult({ stars, coinsEarned: outcome.coinsEarned, replayBonus: outcome.replayBonus, timeMs });
      const askReminders = !save.remindersAsked && save.settings.reminders;
      endTimer.current = setTimeout(() => {
        pause('complete');
        // Android 13+ needs permission for reminders: ask once, at a happy moment, never at launch.
        if (askReminders) {
          markRemindersAsked();
          askReminderPermission();
        }
      }, reduceMotion ? 250 : pathDuration(res.path, level.mode) + PORTAL_ENTER_MS + 250);
    }
    if (res.state.status === 'won') return null;
    const animMs = reduceMotion ? 0 : pathDuration(res.path, level.mode);
    checkDeadEnd(res.state, animMs + 250);
    return animMs;
  };

  const onHoldRun = () => {
    if (training !== 'hold' || coachDone) return;
    // Lesson learned: celebrate, then let them play.
    setCoachDone(true);
    setRanFast(true);
    if (coachTimer.current) clearTimeout(coachTimer.current);
    coachTimer.current = setTimeout(() => setRanFast(false), 2500);
  };

  const askHint = async () => {
    if (overlay !== 'none' || state.status !== 'playing' || hint === 'thinking') return;
    const token = ++hintToken.current;
    // Only say "thinking" if the answer isn't instant (it almost always is).
    const slow = setTimeout(() => {
      if (hintToken.current === token) setHint('thinking');
    }, 150);
    const found = await nextHintAsync(level, state, () => hintToken.current !== token);
    clearTimeout(slow);
    if (found === undefined || hintToken.current !== token) return;
    const next = found ?? 'stuck';
    setHint(next);
    hintsUsed.current += 1;
    trackHint(level.id, next === 'stuck');
    AccessibilityInfo.announceForAccessibility(next === 'stuck' ? "Let's start again. Tap restart." : `Hint: swipe ${next}`);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setArea({ width: w, height: h });
  };

  // Blocks show a cliff side below the last row, so leave room for it.
  /** The line under the board: hint state first, then the training lesson, then the default. */
  const helpText = (() => {
    if (hint === 'stuck') return "Let's start again! Tap ↻";
    if (hint === 'thinking') return 'Let me think…';
    if (hint) return 'Swipe this way!';
    if (ranFast) return 'Super fast! 🚀';
    if (training && !coachDone) return COACH_TEXT[training];
    if (state.status === 'playing' && level.stars.length > 0 && countBits(state.starsCollected) === level.stars.length) {
      return 'Go to the portal!';
    }
    return level.mode === 'gravity' ? 'Swipe to flip gravity!' : 'Swipe to move!';
  })();

  const coaching = !!training && !coachDone && coachShown && overlay === 'none' && state.status === 'playing' && !hint;
  const coachDir = coaching ? nextHint(level, state) : null;

  const tile = Math.floor(Math.min(area.width / level.cols, area.height / (level.rows + BLOCK_RATIO - 1), 76));
  const starsGot = countBits(state.starsCollected);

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

        <SwipeArea onSwipe={onMove} repeat={level.mode === 'walk'} onHoldRun={onHoldRun}>
          <View style={styles.boardArea} onLayout={onLayout}>
            {tile > 0 ? (
              <Board
                level={level}
                state={state}
                tile={tile}
                skin={skin}
                lastMove={lastMove}
                reduceMotion={reduceMotion}
                onMove={onMove}
                hint={hint === 'stuck' || hint === 'thinking' ? null : hint}
                coach={coachDir ? { dir: coachDir, hold: training === 'hold' } : null}
              />
            ) : null}
            {notice ? <Notice key={notice.seq} notice={notice} reduceMotion={reduceMotion} /> : null}
          </View>
        </SwipeArea>

        <View style={styles.hint}>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.hintText}>
            <BubbleText size={20} stroke={3} outline={INK} color={hint === 'stuck' ? '#FFD21F' : '#FFFFFF'}>
              {helpText}
            </BubbleText>
          </View>
          <ComicButton face="#FFD21F" edge="#D9A400" radius={28} depth={5} accessibilityLabel="Hint" onPress={askHint} faceStyle={styles.round}>
            <InkIcon render={(c) => <LightbulbIcon size={28} color={c} />} />
          </ComicButton>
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
          skin={skin}
          starsGot={starsGot}
          moves={state.moves}
          onResume={resume}
          onRestart={restart}
          onLevels={() => router.dismissTo('/levels')}
          onHome={() => router.dismissTo('/')}
        />
      ) : null}
      {overlay === 'stuck' ? <StuckOverlay skin={skin} onUndo={undo} onRestart={restart} /> : null}
      {overlay === 'complete' && result ? (
        <LevelCompleteOverlay
          level={level}
          stars={result.stars}
          moves={state.moves}
          timeMs={result.timeMs}
          coinsEarned={result.coinsEarned}
          replayBonus={result.replayBonus}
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
  noticeSub: { fontFamily: Fonts.bold, fontSize: 13, color: Palette.inkSoft },
  boardArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  hint: { paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  hintText: { flexShrink: 1 },
});
