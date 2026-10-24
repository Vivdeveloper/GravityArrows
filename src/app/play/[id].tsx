import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { AccessibilityInfo, BackHandler, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FREE_HINTS, HINTS_PER_VIDEO } from '@/ads/config';
import { rewardedAdsAvailable } from '@/ads/rewarded';
import { playMoveFeedback } from '@/audio/feedback';
import { BubbleText } from '@/components/bubble-text';
import { ComicButton, INK } from '@/components/comic-button';
import { Board, pathDuration, PORTAL_ENTER_MS, type LastMove } from '@/components/game/board';
import { LevelSign, Notice, type NoticeInfo, StatsPanel, SwipeArea } from '@/components/game/hud';
import { BLOCK_RATIO, SCENERY } from '@/components/game/tile-images';
import { IntroOverlay, LevelCompleteOverlay, MoreHintsOverlay, PauseOverlay, StuckOverlay } from '@/components/game/overlays';
import { ArrowIcon, BackIcon, KeyIcon, LightbulbIcon, PauseIcon } from '@/components/icons';
import { InkIcon } from '@/components/ink-icon';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { BLOCKED_TEXT, blockedReason } from '@/game/blocked';
import { countBits, createInitialState, move, rateMoves } from '@/game/engine';
import { getLevel, LEVEL_COUNT } from '@/game/levels';
import { getSkin } from '@/game/skins';
import { canStillWin, nextHint, nextHintAsync } from '@/game/solver';
import type { Direction, GameState, Level } from '@/game/types';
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

type Overlay = 'none' | 'intro' | 'pause' | 'complete' | 'stuck' | 'hints';
/**
 * A hint direction, 'thinking' while a long search runs, 'stuck' when no way to win is left, or
 * 'unsure' when the level is too big to work out from here (it may well still be winnable).
 */
type Hint = Direction | 'thinking' | 'stuck' | 'unsure' | null;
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
  /**
   * Hints left on this level visit (restarting doesn't refill them). Only counted while ads are on:
   * with ads off there is no way to get more, so hints stay unlimited. See docs/ads.md.
   */
  const hintsLimited = rewardedAdsAvailable();
  const [hintsLeft, setHintsLeft] = useState(FREE_HINTS);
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
  /** A dead end was found while another popup (like Pause) was open: show "stuck" when it closes. */
  const deadEndPending = useRef(false);
  /** An undo-to-safety search is running. */
  const undoing = useRef(false);
  /** The overlay as of the last render, for checks that finish later. */
  const overlayNow = useRef(overlay);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const coachTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deadEndTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    overlayNow.current = overlay;
  }, [overlay]);

  useEffect(() => {
    const now = Date.now();
    startedAt.current = now;
    trackLevelStart(level.id);
    if (overlay === 'intro') pausedAt.current = now;
    return () => {
      for (const timer of [endTimer, noticeTimer, coachTimer, fastTimer, deadEndTimer]) {
        if (timer.current) clearTimeout(timer.current);
      }
      // Stop background searches: leaving the level must not finish them (or touch the next level).
      hintToken.current += 1;
      deadEndToken.current += 1;
    };
    // Mount only: the opening overlay decides whether the clock starts paused.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pause = (kind: Overlay) => {
    if (pausedAt.current === null) pausedAt.current = Date.now();
    setOverlay(kind);
  };

  const announceStuck = () =>
    AccessibilityInfo.announceForAccessibility("Oops, stuck! The portal can't be reached from here. Undo or restart.");

  const resume = () => {
    if (deadEndPending.current) {
      // A dead end was found while this popup was open: show it now (the clock stays paused).
      deadEndPending.current = false;
      setOverlay('stuck');
      announceStuck();
      return;
    }
    if (pausedAt.current !== null) pausedTotal.current += Date.now() - pausedAt.current;
    pausedAt.current = null;
    setOverlay('none');
  };

  const clock = useCallback(() => Date.now() - startedAt.current - pausedTotal.current, []);

  const restart = () => {
    for (const timer of [endTimer, noticeTimer, coachTimer, fastTimer, deadEndTimer]) {
      if (timer.current) clearTimeout(timer.current);
    }
    setNotice(null);
    setCoachShown(true);
    setRanFast(false);
    deadEndPending.current = false;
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

  /** Puts the board back to an earlier position; the hero and crates jump there. */
  const goBack = (to: GameState) => {
    deadEndToken.current += 1;
    deadEndPending.current = false;
    if (deadEndTimer.current) clearTimeout(deadEndTimer.current);
    hintToken.current += 1;
    setHint(null);
    setNotice(null);
    seq.current += 1;
    // An empty path makes the hero (and crates) jump straight back instead of walking.
    setLastMove({ seq: seq.current, dir: 'down', path: [], from: state.player, facingLeft: lastMove?.facingLeft ?? false });
    setState(to);
  };

  /** The Undo button: one move back. */
  const undo = () => {
    if (overlay !== 'none' || state.status !== 'playing') return;
    const previous = history.current.pop();
    if (!previous) return;
    goBack(previous);
    checkDeadEnd(previous, 0);
  };

  /**
   * Undo from the "stuck" popup: goes back as many moves as needed to reach a position the
   * level can still be won from. (After a fast run, the move that jammed things may be a few
   * steps back, so one step could still be stuck.)
   */
  const undoToSafety = async () => {
    // A second tap (or Back) while still searching is ignored, so no history is skipped.
    if (undoing.current) return;
    undoing.current = true;
    const token = ++deadEndToken.current;
    try {
      // Look back without removing anything until a good position is found.
      for (let i = history.current.length - 1; i >= 0; i--) {
        const target = history.current[i];
        const ok = await canStillWin(level, target, () => deadEndToken.current !== token);
        if (ok === undefined) return; // the player did something else meanwhile
        if (ok) {
          history.current.length = i;
          goBack(target);
          resume();
          return;
        }
      }
      restart();
    } finally {
      undoing.current = false;
    }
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
        undoToSafety();
        return true;
      }
      if (overlay === 'hints') {
        resume();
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
    deadEndPending.current = false;
    if (deadEndTimer.current) clearTimeout(deadEndTimer.current);
    deadEndTimer.current = setTimeout(async () => {
      if (deadEndToken.current !== token) return;
      const ok = await canStillWin(level, after, () => deadEndToken.current !== token);
      if (ok !== false || deadEndToken.current !== token) return;
      if (overlayNow.current !== 'none') {
        // Pause menu or a tip is open: keep the news until it closes (see resume).
        deadEndPending.current = true;
        return;
      }
      pause('stuck');
      announceStuck();
    }, delay);
  };

  const showNotice = (info: NoticeInfo, ms: number) => {
    setNotice(info);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  };

  /** Plays a swipe. Returns how long its animation runs, or null if nothing moved (or the level ended). */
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
    if (fastTimer.current) clearTimeout(fastTimer.current);
    fastTimer.current = setTimeout(() => setRanFast(false), 2500);
  };

  const askHint = async () => {
    if (overlay !== 'none' || state.status !== 'playing' || hint === 'thinking') return;
    // The arrow for this position is already showing: tapping again never costs another hint.
    if (hint && hint !== 'stuck' && hint !== 'unsure') return;
    if (hintsLimited && hintsLeft <= 0) {
      pause('hints');
      return;
    }
    const token = ++hintToken.current;
    // Only say "thinking" if the answer isn't instant (it almost always is).
    const slow = setTimeout(() => {
      if (hintToken.current === token) setHint('thinking');
    }, 150);
    const found = await nextHintAsync(level, state, () => hintToken.current !== token);
    clearTimeout(slow);
    if (found === undefined || hintToken.current !== token) return;
    const next = found === null ? 'stuck' : found === 'unknown' ? 'unsure' : found;
    setHint(next);
    // Only a real arrow uses up a hint, not "try another way" or "start again".
    if (hintsLimited && next !== 'stuck' && next !== 'unsure') setHintsLeft((n) => n - 1);
    hintsUsed.current += 1;
    trackHint(level.id, next === 'stuck');
    AccessibilityInfo.announceForAccessibility(
      next === 'stuck' ? "Let's start again. Open the menu and tap restart." : next === 'unsure' ? 'Try another way, or undo.' : `Hint: swipe ${next}`,
    );
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setArea({ width: w, height: h });
  };

  /** The line under the board: hint state first, then the training lesson, then the default. */
  const helpText = (() => {
    if (hint === 'stuck') return "Let's start again! Tap ⏸ then Restart";
    if (hint === 'unsure') return 'Try another way, or undo!';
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

  // Blocks show a cliff side below the last row, so leave room for it.
  const tile = Math.floor(Math.min(area.width / level.cols, area.height / (level.rows + BLOCK_RATIO - 1), 76));
  const starsGot = countBits(state.starsCollected);
  const canUndo = state.moves > 0 && state.status === 'playing' && overlay === 'none';

  return (
    <View style={styles.root}>
      <ExpoImage source={SCENERY.background} style={styles.background} contentFit="cover" contentPosition="center" transition={0} />
      {/* While a popup is open, TalkBack must not reach the buttons and board behind it. */}
      <SafeAreaView style={styles.safe} importantForAccessibility={overlay === 'none' ? 'auto' : 'no-hide-descendants'}>
        <View style={styles.topBar}>
          <ComicButton face="#2F8CEB" edge="#1A5DB0" radius={28} depth={5} accessibilityLabel="Pause" onPress={() => pause('pause')} faceStyle={styles.round}>
            <InkIcon render={(c) => <PauseIcon size={26} color={c} />} />
          </ComicButton>
          <View style={styles.signSlot}>
            <LevelSign id={level.id} starsGot={starsGot} starsTotal={level.stars.length} />
          </View>
          {/* Undo is safer than a one-tap Restart for small fingers; Restart is in the pause menu. */}
          <ComicButton
            face="#8E5CF0"
            edge="#6438C2"
            radius={28}
            depth={5}
            accessibilityLabel="Undo last move"
            disabled={!canUndo}
            onPress={undo}
            style={canUndo ? undefined : styles.dim}
            faceStyle={styles.round}>
            <InkIcon render={(c) => <BackIcon size={28} color={c} />} />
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

        <SwipeArea onSwipe={onMove} repeat={level.mode === 'walk'} onHoldRun={onHoldRun} active={overlay === 'none'}>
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
                hint={hint === 'stuck' || hint === 'thinking' || hint === 'unsure' ? null : hint}
                coach={coachDir ? { dir: coachDir, hold: training === 'hold' } : null}
              />
            ) : null}
            {notice ? <Notice key={notice.seq} notice={notice} reduceMotion={reduceMotion} /> : null}
          </View>
        </SwipeArea>

        <View style={styles.hint}>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.hintText}>
            <BubbleText size={20} stroke={3} outline={INK} color={hint === 'stuck' || hint === 'unsure' ? '#FFD21F' : '#FFFFFF'}>
              {helpText}
            </BubbleText>
          </View>
          <View>
            <ComicButton
              face="#FFD21F"
              edge="#D9A400"
              radius={28}
              depth={5}
              accessibilityLabel={!hintsLimited ? 'Hint' : hintsLeft > 0 ? `Hint, ${hintsLeft} left` : 'Hint, watch a video for more'}
              onPress={askHint}
              faceStyle={styles.round}>
              <InkIcon render={(c) => <LightbulbIcon size={28} color={c} />} />
            </ComicButton>
            {hintsLimited ? (
              <View style={[styles.hintBadge, hintsLeft <= 0 && styles.hintBadgeAd]} pointerEvents="none">
                <Text style={styles.hintBadgeText}>{hintsLeft > 0 ? hintsLeft : 'AD'}</Text>
              </View>
            ) : null}
          </View>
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
        />
      ) : null}
      {overlay === 'stuck' ? <StuckOverlay skin={skin} onUndo={undoToSafety} onRestart={restart} /> : null}
      {overlay === 'hints' ? (
        <MoreHintsOverlay
          skin={skin}
          onReward={() => {
            setHintsLeft((n) => n + HINTS_PER_VIDEO);
            // Never close a different popup (say, a dead end found meanwhile).
            if (overlayNow.current === 'hints') resume();
          }}
          onClose={resume}
        />
      ) : null}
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
          onLevels={() => router.dismissTo('/levels')}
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
  dim: { opacity: 0.45 },
  // Pause and undo share one shape and size; the sign sits centred between them.
  signSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  hint: { paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  hintText: { flexShrink: 1 },
  hintBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 5,
    backgroundColor: Palette.blue,
    borderWidth: 2.5,
    borderColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintBadgeAd: { backgroundColor: Palette.purple },
  hintBadgeText: { fontFamily: Fonts.heavy, fontSize: 12, color: Palette.white },
});
