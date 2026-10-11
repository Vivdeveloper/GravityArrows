import { memo, useEffect, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  FlipOutYLeft,
  type SharedValue,
} from 'react-native-reanimated';

import { crackCrumble, keyCollect, starCollect, tileSwapIn, tileSwapOut } from '@/components/animations';
import { Avatar } from '@/components/avatar';
import { INK } from '@/components/comic-button';
import { ArrowIcon } from '@/components/icons';
import {
  allStarsMask,
  isCrackBroken,
  isDoorLocked,
  isGateClosed,
  isKeyTaken,
  isStarCollected,
  spikesUpNext,
} from '@/game/engine';
import { wallKind } from '@/game/blocked';
import type { Skin } from '@/game/skins';
import {
  DIRECTIONS,
  type Bee,
  type Crate,
  type Direction,
  type GameState,
  type Level,
  type PathStep,
  type Position,
} from '@/game/types';

import { BLOCK_RATIO, PAD_TILES, SPRITES, TILES, WALL_TILES } from './tile-images';

/** Milliseconds per tile when walking / sliding. */
export const STEP_MS = { walk: 130, gravity: 70 } as const;

/** Long slides speed up so no single move animates for more than ~1.2s. */
function stepMs(path: PathStep[], mode: 'walk' | 'gravity'): number {
  return Math.min(STEP_MS[mode], 1200 / Math.max(1, path.length));
}

/** How long the hero animation for a path takes, so the UI can wait before the level ends. */
export function pathDuration(path: PathStep[], mode: 'walk' | 'gravity'): number {
  const step = stepMs(path, mode);
  return path.reduce((ms, p) => ms + (p.jump ? step * 2 : step), 0);
}

/** How long the hero takes to spin into the portal after reaching it. */
export const PORTAL_ENTER_MS = 600;

export type LastMove = { seq: number; dir: Direction; path: PathStep[]; from: Position; facingLeft: boolean };

type Props = {
  level: Level;
  state: GameState;
  tile: number;
  skin: Skin;
  lastMove: LastMove | null;
  reduceMotion: boolean;
  /** Lets screen-reader users move without swiping. */
  onMove?: (dir: Direction) => void;
  /** Direction of the next good move, shown as a bouncing arrow next to the hero. */
  hint?: Direction | null;
  /** Training coach for the first levels: a hand that shows the swipe (and the hold, to run fast). */
  coach?: { dir: Direction; hold: boolean } | null;
};

const A11Y_ACTIONS = DIRECTIONS.map((d) => ({ name: d, label: `Move ${d}` }));

/** The block that stands on a cell right now, or null for open water / a broken crack. */
function blockFor(level: Level, state: GameState, row: number, col: number, goalActive: boolean): ImageSourcePropType | null {
  const ch = level.grid[row][col];
  switch (ch) {
    case '#':
      return WALL_TILES[wallKind(row, col)];
    case '~':
      return null;
    case 'c':
      return isCrackBroken(level, state, row, col) ? null : TILES.crack;
    case 'I':
      return TILES.ice;
    case '!':
      return spikesUpNext(state) ? TILES.spikesUp : TILES.spikesDown;
    case 'J':
      return TILES.spring;
    case 'G':
      return goalActive ? TILES.goalOn : TILES.goalOff;
    case 'b':
      return state.gatesFlipped ? TILES.buttonDown : TILES.buttonUp;
    case 'X':
    case 'x':
      return isGateClosed(level, state, row, col) ? TILES.gateClosed : TILES.gateOpen;
    default:
      if (ch in PAD_TILES) return PAD_TILES[ch];
      // Every walkable tile is grass (a few flower variations), so floor never looks like a special tile.
      return [TILES.grass0, TILES.grass1, TILES.grass2][(row * 7 + col * 11) % 3];
  }
}

/**
 * Blocks are drawn row by row so each row's top covers the cliff side of the row above;
 * the sides only show where the next row is open water, like islands in a lake.
 */
type TerrainProps = {
  level: Level;
  tile: number;
  reduceMotion: boolean;
  goalActive: boolean;
  // Only the bits of game state that change how tiles look, so moving the hero
  // doesn't redraw ~100 block images.
  cracksBroken: number;
  doorsOpened: number;
  gatesFlipped: boolean;
  spikesUp: boolean;
};

/** Tiles whose look changes during play: gates, buttons, spikes and the portal. */
const SWAPPING = new Set(['X', 'x', 'b', '!', 'G']);
/** Tile art → its name, for stable keys (image sources aren't plain values on every platform). */
const TILE_NAME = new Map<ImageSourcePropType, string>(Object.entries(TILES).map(([name, src]) => [src, name]));

const Terrain = memo(function Terrain({ level, tile, reduceMotion, goalActive, cracksBroken, doorsOpened, gatesFlipped, spikesUp }: TerrainProps) {
  const state = { cracksBroken, doorsOpened, gatesFlipped, moves: spikesUp ? 2 : 0 } as GameState;
  const h = tile * BLOCK_RATIO;
  const cells: ReactNode[] = [];
  // Water goes underneath everything, so the cliff sides of the blocks above hang over the lake.
  const isWater = (row: number, col: number) => level.grid[row]?.[col] === '~';
  level.grid.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      if (!isWater(row, col)) continue;
      // Neighbouring water cells join into one lake: ink and round only the lake's outer edges.
      const up = isWater(row - 1, col);
      const down = isWater(row + 1, col);
      const left = isWater(row, col - 1);
      const right = isWater(row, col + 1);
      const r = tile * 0.2;
      cells.push(
        <View
          key={`water-${row}-${col}`}
          style={[
            styles.water,
            {
              left: col * tile,
              top: row * tile,
              width: tile,
              height: tile,
              borderTopWidth: up ? 0 : 3,
              borderBottomWidth: down ? 0 : 3,
              borderLeftWidth: left ? 0 : 3,
              borderRightWidth: right ? 0 : 3,
              borderTopLeftRadius: up || left ? 0 : r,
              borderTopRightRadius: up || right ? 0 : r,
              borderBottomLeftRadius: down || left ? 0 : r,
              borderBottomRightRadius: down || right ? 0 : r,
            },
          ]}>
          {/* Offset by the border so the texture lines up seamlessly with the next cell. */}
          <Image source={TILES.water} style={{ position: 'absolute', left: left ? 0 : -3, top: up ? 0 : -3, width: tile, height: tile }} fadeDuration={0} />
        </View>,
      );
      // A lily pad on some cells, sitting low so the cliff above never hides it.
      const v = (row * 7 + col * 3) % 5;
      if (v === 0 || v === 2) {
        cells.push(
          <Image
            key={`lily-${row}-${col}`}
            source={v === 0 ? SPRITES.lily : SPRITES.lilyPad}
            style={{ position: 'absolute', left: col * tile + tile * 0.2, top: row * tile + tile * 0.36, width: tile * 0.62, height: tile * 0.62 }}
            fadeDuration={0}
          />,
        );
      }
    }
  });
  level.grid.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      const pos = { position: 'absolute' as const, left: col * tile, top: row * tile, width: tile, height: h };
      const ch = line[col];
      const src = blockFor(level, state, row, col, goalActive);
      if (ch === 'c') {
        // Mounted only while intact, so breaking plays the crumble.
        if (src) {
          cells.push(
            <Animated.View key={`crack-${row}-${col}`} style={pos} exiting={reduceMotion ? undefined : crackCrumble}>
              <Image source={src} style={styles.fill} fadeDuration={0} />
            </Animated.View>,
          );
        }
      } else if (src && SWAPPING.has(ch)) {
        // Keyed by the current look, so each change slides the new look in over the old one.
        cells.push(
          <Animated.View
            key={`${row}-${col}-${TILE_NAME.get(src)}`}
            style={pos}
            entering={reduceMotion ? undefined : tileSwapIn}
            exiting={reduceMotion ? undefined : tileSwapOut}>
            <Image source={src} style={styles.fill} fadeDuration={0} />
          </Animated.View>,
        );
      } else if (src) {
        cells.push(<Image key={`${row}-${col}`} source={src} style={pos} fadeDuration={0} />);
      }
      if (ch === 'D' && isDoorLocked(level, state, row, col)) {
        cells.push(
          <Animated.View key={`door-${row}-${col}`} style={pos} exiting={reduceMotion ? undefined : FlipOutYLeft.duration(380)}>
            <Image source={TILES.door} style={styles.fill} fadeDuration={0} />
          </Animated.View>,
        );
      }
    }
  });
  return <>{cells}</>;
});

/** Floats gently up and down while swaying like it's hanging in the breeze. */
function Bobbing({ children, bob, phase, tile }: { children: ReactNode; bob: SharedValue<number>; phase: number; tile: number }) {
  const style = useAnimatedStyle(() => {
    const t = bob.value * Math.PI * 2 + phase;
    return { transform: [{ translateY: Math.sin(t) * tile * 0.06 }, { rotate: `${Math.cos(t) * 7}deg` }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Once every star is collected, the portal glows and sparkles orbit around it. */
function GoalGlow({ bob, tile, active, won, delay }: { bob: SharedValue<number>; tile: number; active: boolean; won: boolean; delay: number }) {
  /** 0 → 1 once the hero has reached the portal: a bright flash and sparkles bursting out. */
  const burst = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(burst);
    burst.set(won && active ? withDelay(delay, withTiming(1, { duration: 750, easing: Easing.out(Easing.quad) })) : 0);
  }, [won, active, delay, burst]);

  const glow = useAnimatedStyle(() => {
    if (!active) return { opacity: 0 };
    const idle = 0.35 + Math.sin(bob.value * Math.PI * 2) * 0.25;
    const b = burst.value;
    // Flash to full brightness as the hero arrives, then fade.
    return { opacity: b > 0 ? (b < 0.25 ? idle + (1 - idle) * (b / 0.25) : 1 - (b - 0.25) / 0.75) : idle };
  });
  const orbit = useAnimatedStyle(() => ({ opacity: active && burst.value === 0 ? 1 : 0, transform: [{ rotate: `${bob.value * 360}deg` }] }));
  const dot = tile * 0.14;
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.glow, { borderRadius: tile * 0.3 }, glow]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, orbit]}>
        {[0, 90, 180, 270].map((deg) => (
          <View
            key={deg}
            style={[
              styles.sparkle,
              {
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                left: tile / 2 - dot / 2 + Math.cos((deg * Math.PI) / 180) * tile * 0.42,
                top: tile / 2 - dot / 2 + Math.sin((deg * Math.PI) / 180) * tile * 0.42,
              },
            ]}
          />
        ))}
      </Animated.View>
      {won && active
        ? BURST_ANGLES.map((deg) => <BurstSparkle key={deg} deg={deg} burst={burst} tile={tile} />)
        : null}
    </>
  );
}

const BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/** One sparkle flying out of the portal when the hero arrives. */
function BurstSparkle({ deg, burst, tile }: { deg: number; burst: SharedValue<number>; tile: number }) {
  const size = tile * (deg % 90 === 0 ? 0.18 : 0.12);
  const a = (deg * Math.PI) / 180;
  const style = useAnimatedStyle(() => {
    const d = burst.value * tile * 0.95;
    return {
      opacity: burst.value === 0 ? 0 : 1 - burst.value,
      transform: [{ translateX: Math.cos(a) * d }, { translateY: Math.sin(a) * d }, { rotate: `${burst.value * 180}deg` }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.sparkle, styles.burst, { width: size, height: size, borderRadius: size * 0.3, left: tile / 2 - size / 2, top: tile / 2 - size / 2 }, style]}
    />
  );
}

/** Gold arrow bobbing above the open portal: "go here!" */
function PortalPointer({ goal, tile, bob, reduceMotion }: { goal: Position; tile: number; bob: SharedValue<number>; reduceMotion: boolean }) {
  const size = tile * 0.55;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion ? 0 : Math.abs(Math.sin(bob.value * Math.PI * 3)) * -tile * 0.14 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.pointer, { left: goal.col * tile + (tile - size) / 2, top: goal.row * tile - size * 0.85, width: size, height: size }, style]}>
      <ArrowIcon direction="down" size={size} color="#FFD21F" stroke={INK} strokeWidth={4} />
    </Animated.View>
  );
}

function AnimatedCrate({
  crate,
  tile,
  mode,
  reduceMotion,
  snap,
}: {
  crate: Crate;
  tile: number;
  mode: 'walk' | 'gravity';
  reduceMotion: boolean;
  /** Restart or undo: jump into place, like the hero, instead of sliding back. */
  snap: boolean;
}) {
  const x = useSharedValue(crate.col * tile);
  const y = useSharedValue(crate.row * tile);
  const wobble = useSharedValue(0);

  useEffect(() => {
    const tx = crate.col * tile;
    const ty = crate.row * tile;
    // Only a crate that actually moved slides and rocks (not every crate after an undo).
    if (!snap && tx === x.value && ty === y.value) return;
    if (reduceMotion || snap) {
      cancelAnimation(wobble);
      wobble.set(0);
      x.set(tx);
      y.set(ty);
      return;
    }
    const tiles = Math.max(Math.abs(tx - x.value), Math.abs(ty - y.value)) / tile;
    const duration = Math.max(1, tiles) * STEP_MS[mode];
    x.set(withTiming(tx, { duration, easing: Easing.out(Easing.quad) }));
    y.set(withTiming(ty, { duration, easing: Easing.out(Easing.quad) }));
    // Thunk! The crate rocks when it lands.
    wobble.set(
      withSequence(
        withTiming(0, { duration }),
        withTiming(7, { duration: 70 }),
        withTiming(-5, { duration: 90 }),
        withTiming(0, { duration: 120 }),
      ),
    );
  }, [crate.col, crate.row, tile, mode, reduceMotion, snap, x, y, wobble]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${wobble.value}deg` }],
  }));
  return (
    <Animated.View style={[styles.cell, style]}>
      <Image source={SPRITES.crate} style={{ width: tile, height: tile, marginTop: -tile * 0.1 }} fadeDuration={0} />
    </Animated.View>
  );
}

/** A bee buzzing along its lane: glides tile to tile, bobbing and facing where it flies. */
function AnimatedBee({ bee, tile, reduceMotion, bob, snap }: { bee: Bee; tile: number; reduceMotion: boolean; bob: SharedValue<number>; snap: boolean }) {
  const x = useSharedValue(bee.col * tile);

  useEffect(() => {
    x.set(reduceMotion || snap ? bee.col * tile : withTiming(bee.col * tile, { duration: 260, easing: Easing.inOut(Easing.quad) }));
  }, [bee.col, tile, reduceMotion, snap, x]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: bee.row * tile - tile * 0.18 + Math.sin(bob.value * Math.PI * 6) * tile * 0.06 },
      { rotate: `${Math.sin(bob.value * Math.PI * 8) * 6}deg` },
      { scaleX: bee.dir === 1 ? -1 : 1 },
    ],
  }));
  return (
    <Animated.View style={[styles.cell, style]} pointerEvents="none">
      <Image source={SPRITES.bee} style={{ width: tile, height: tile }} fadeDuration={0} />
    </Animated.View>
  );
}

function AnimatedHero({
  state,
  tile,
  skin,
  lastMove,
  mode,
  reduceMotion,
  bob,
}: {
  state: GameState;
  tile: number;
  skin: Skin;
  lastMove: LastMove | null;
  mode: 'walk' | 'gravity';
  reduceMotion: boolean;
  bob: SharedValue<number>;
}) {
  const x = useSharedValue(state.player.col * tile);
  const y = useSharedValue(state.player.row * tile);
  /** 0..1 height of the little hop on each walking step. */
  const hop = useSharedValue(0);
  /** Lean in degrees while whooshing along in gravity mode. */
  const lean = useSharedValue(0);
  const flip = useSharedValue(1);
  /** 0 → 1 as the hero spins into the portal at the end of a level. */
  const portal = useSharedValue(0);

  // Snap into place when the level restarts or the board is resized.
  // (The animation effect below runs afterwards and takes over for real moves.)
  const restarted = lastMove === null;
  useEffect(() => {
    for (const v of [x, y, hop, lean, portal]) cancelAnimation(v);
    x.set(state.player.col * tile);
    y.set(state.player.row * tile);
    hop.set(0);
    lean.set(0);
    portal.set(0);
    if (restarted) flip.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restarted, tile]);

  useEffect(() => {
    if (!lastMove) return;
    flip.set(lastMove.facingLeft ? -1 : 1);
    const end = lastMove.path[lastMove.path.length - 1];
    if (reduceMotion || !end) {
      // Undo (empty path) can come mid-move: stop the hop and lean too, not just the slide.
      for (const v of [x, y, hop, lean]) cancelAnimation(v);
      x.set(state.player.col * tile);
      y.set(state.player.row * tile);
      hop.set(0);
      lean.set(0);
      return;
    }
    const step = stepMs(lastMove.path, mode);
    type Key = { v: number; d: number };
    const xs: Key[] = [];
    const ys: Key[] = [];
    const hs: Key[] = [];
    for (const p of lastMove.path) {
      if (p.jump) {
        // Boing! A big arc over the tile in between.
        xs.push({ v: p.col * tile, d: step * 2 });
        ys.push({ v: p.row * tile, d: step * 2 });
        hs.push({ v: 3, d: step }, { v: 0, d: step });
      } else {
        xs.push({ v: p.col * tile, d: step });
        ys.push({ v: p.row * tile, d: step });
        // A little hop for a single step; ice/pad chains glide instead of bouncing every tile.
        if (mode === 'walk' && lastMove.path.length === 1) hs.push({ v: 1, d: step / 2 }, { v: 0, d: step / 2 });
        else hs.push({ v: 0, d: step });
      }
    }
    // Glide at constant speed between tiles and only ease out at the very end, so long
    // slides read as one smooth motion instead of stop-start steps.
    const seq = (keys: Key[], last = Easing.out(Easing.quad)) =>
      withSequence(...keys.map((k, i) => withTiming(k.v, { duration: k.d, easing: i === keys.length - 1 ? last : Easing.linear })));
    // Start from wherever the hero is right now (no snapping back if the last move was still animating).
    x.set(seq(xs));
    y.set(seq(ys));
    hop.set(withSequence(...hs.map((k) => withTiming(k.v, { duration: k.d, easing: Easing.out(Easing.quad) }))));

    if (mode === 'gravity') {
      // Lean into horizontal slides, then rock back upright when stopping.
      const target = lastMove.dir === 'right' ? 12 : lastMove.dir === 'left' ? -12 : 0;
      const total = pathDuration(lastMove.path, mode);
      lean.set(
        withSequence(
          withTiming(target, { duration: 90 }),
          withTiming(target, { duration: Math.max(0, total - 90) }),
          withTiming(-target * 0.5, { duration: 110 }),
          withTiming(0, { duration: 160, easing: Easing.out(Easing.back(3)) }),
        ),
      );
    }
    if (state.status === 'won') {
      // Reached the portal: once the walk ends, spin into it and vanish.
      portal.set(withDelay(pathDuration(lastMove.path, mode), withTiming(1, { duration: PORTAL_ENTER_MS, easing: Easing.in(Easing.quad) })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMove?.seq]);

  const style = useAnimatedStyle(() => {
    return {
      opacity: 1 - portal.value,
      transform: [
        { translateX: x.value },
        { translateY: y.value - hop.value * tile * 0.22 + portal.value * tile * 0.12 },
        { rotate: `${lean.value + portal.value * 720}deg` },
        { scaleX: flip.value },
      ],
    };
  });

  return (
    <Animated.View style={[styles.cell, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.heroGlow, { width: tile * 0.9, height: tile * 0.9, left: tile * 0.05, top: tile * 0.08, borderRadius: tile * 0.2 }]} />
      <View style={{ padding: tile * 0.08, marginTop: -tile * 0.12 }}>
        <Avatar skin={skin} size={tile * 0.84} />
      </View>
    </Animated.View>
  );
}

export function Board({ level, state, tile, skin, lastMove, reduceMotion, onMove, hint, coach }: Props) {
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(bob);
      bob.set(0);
      return;
    }
    bob.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(bob);
  }, [reduceMotion, bob]);

  const goalActive = state.starsCollected === allStarsMask(level);
  const won = state.status === 'won';
  /** Restart (no last move) or undo (a move with an empty path): everything jumps into place. */
  const snap = !lastMove || lastMove.path.length === 0;
  /** When the hero's last walk ends (the portal bursts then). */
  const arriveMs = won && lastMove ? pathDuration(lastMove.path, level.mode) : 0;
  const items: ReactNode[] = [];
  const sprite = tile * 0.8;

  level.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      const key = `${row}-${col}`;
      const pos = {
        position: 'absolute' as const,
        left: col * tile + (tile - sprite) / 2,
        top: row * tile + (tile - sprite) / 2 - tile * 0.1,
        width: sprite,
        height: sprite,
      };
      if (ch === '*' && !isStarCollected(level, state, row, col)) {
        items.push(
          <Animated.View key={key} style={pos} exiting={reduceMotion ? undefined : starCollect}>
            <Bobbing bob={bob} phase={(row + col) * 0.8} tile={tile}>
              <Image source={SPRITES.star} style={{ width: sprite, height: sprite }} fadeDuration={0} />
            </Bobbing>
          </Animated.View>,
        );
      } else if (ch === 'k' && !isKeyTaken(level, state, row, col)) {
        items.push(
          <Animated.View key={key} style={pos} exiting={reduceMotion ? undefined : keyCollect}>
            <Bobbing bob={bob} phase={(row + col) * 0.8} tile={tile}>
              <Image source={SPRITES.key} style={{ width: sprite, height: sprite }} fadeDuration={0} />
            </Bobbing>
          </Animated.View>,
        );
      } else if (ch === 'G') {
        items.push(
          <View key={key} style={{ position: 'absolute', left: col * tile, top: row * tile, width: tile, height: tile }} pointerEvents="none">
            <GoalGlow bob={bob} tile={tile} active={goalActive && !reduceMotion} won={won} delay={arriveMs} />
          </View>,
        );
      }
    });
  });

  return (
    <View
      style={[styles.board, { width: tile * level.cols, height: tile * (level.rows + BLOCK_RATIO - 1) }]}
      accessible
      accessibilityLabel={describeBoard(level, state)}
      accessibilityHint="Swipe up, down, left or right to move"
      accessibilityActions={A11Y_ACTIONS}
      onAccessibilityAction={(e) => onMove?.(e.nativeEvent.actionName as Direction)}>
      <Terrain
        level={level}
        tile={tile}
        reduceMotion={reduceMotion}
        goalActive={goalActive}
        cracksBroken={state.cracksBroken}
        doorsOpened={state.doorsOpened}
        gatesFlipped={state.gatesFlipped}
        spikesUp={spikesUpNext(state)}
      />
      {items}
      {state.crates.map((c) => (
        <AnimatedCrate key={c.id} crate={c} tile={tile} mode={level.mode} reduceMotion={reduceMotion} snap={snap} />
      ))}
      {state.bees.map((b) => (
        <AnimatedBee key={b.id} bee={b} tile={tile} reduceMotion={reduceMotion} bob={bob} snap={snap} />
      ))}
      <AnimatedHero
        state={state}
        tile={tile}
        skin={skin}
        lastMove={lastMove}
        mode={level.mode}
        reduceMotion={reduceMotion}
        bob={bob}
      />
      {goalActive && !won ? <PortalPointer goal={level.goal} tile={tile} bob={bob} reduceMotion={reduceMotion} /> : null}
      {hint ? <HintArrow dir={hint} from={state.player} tile={tile} reduceMotion={reduceMotion} /> : null}
      {coach && !hint ? (
        <CoachHand key={`${coach.dir}-${coach.hold}`} dir={coach.dir} hold={coach.hold} from={state.player} tile={tile} reduceMotion={reduceMotion} />
      ) : null}
    </View>
  );
}

const HINT_STEP: Record<Direction, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** A big glowing arrow on the tile next to the hero, nudging the way to swipe. */
function HintArrow({ dir, from, tile, reduceMotion }: { dir: Direction; from: Position; tile: number; reduceMotion: boolean }) {
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    nudge.set(withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(nudge);
  }, [nudge, reduceMotion]);
  const [dx, dy] = HINT_STEP[dir];
  const size = tile * 0.9;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx * nudge.get() * tile * 0.16 }, { translateY: dy * nudge.get() * tile * 0.16 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.hintArrow,
        { left: (from.col + dx * 0.72) * tile + (tile - size) / 2, top: (from.row + dy * 0.72) * tile + (tile - size) / 2 - tile * 0.1, width: size, height: size },
        style,
      ]}>
      <View style={[styles.hintGlow, { borderRadius: size / 2 }]} />
      {/* Own layer so the arrow always paints above the glow (web stacks absolute views on top). */}
      <View style={styles.hintIcon}>
        <ArrowIcon direction={dir} size={size * 0.86} color="#FFD21F" stroke="#1D3557" strokeWidth={3.5} />
      </View>
    </Animated.View>
  );
}

/**
 * Training hand: appears on the hero and swipes the way to go. With `hold` it keeps the finger
 * down at the end of the swipe, with a pulsing ring, to show "hold to run fast".
 */
function CoachHand({ dir, hold, from, tile, reduceMotion }: { dir: Direction; hold: boolean; from: Position; tile: number; reduceMotion: boolean }) {
  const t = useSharedValue(reduceMotion ? 0.55 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    t.set(withRepeat(withTiming(1, { duration: hold ? 2000 : 1300, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(t);
  }, [t, hold, reduceMotion]);

  const [dx, dy] = HINT_STEP[dir];
  const travel = tile * 1.1;
  const size = tile * 0.8;
  const hand = useAnimatedStyle(() => {
    const p = t.get();
    // 0–15%: finger appears on the hero; 15–55%: swipe; then lift away, or (hold) stay pressed.
    const swipe = Math.min(1, Math.max(0, (p - 0.15) / 0.4));
    const eased = 1 - (1 - swipe) * (1 - swipe);
    const fadeIn = Math.min(1, p / 0.15);
    const fadeOut = hold ? (p > 0.9 ? (1 - p) / 0.1 : 1) : p > 0.6 ? Math.max(0, 1 - (p - 0.6) / 0.2) : 1;
    return {
      opacity: fadeIn * fadeOut,
      transform: [{ translateX: dx * travel * eased }, { translateY: dy * travel * eased }],
    };
  });
  const ring = useAnimatedStyle(() => {
    const p = t.get();
    if (!hold || p < 0.55) return { opacity: 0 };
    // Three quick pulses while the finger stays down.
    const pulse = ((p - 0.55) * 6.6) % 1;
    return { opacity: 0.85 * (1 - pulse) };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.coach,
        { left: from.col * tile + (tile - size) / 2 + tile * 0.12, top: from.row * tile + tile * 0.2, width: size, height: size },
        hand,
      ]}>
      <Animated.View
        style={[styles.coachRing, { width: size * 0.7, height: size * 0.7, borderRadius: size * 0.35, top: -size * 0.15 }, ring]}
      />
      <Text style={{ fontSize: size * 0.72 }}>👆</Text>
    </Animated.View>
  );
}

function describeBoard(level: Level, state: GameState): string {
  const left = level.stars.length - countCollected(level, state);
  return `Maze, ${level.rows} by ${level.cols}. You are at row ${state.player.row + 1}, column ${state.player.col + 1}. ${
    left === 0 ? 'All stars collected, go to the portal.' : `${left} star${left === 1 ? '' : 's'} left.`
  }`;
}

function countCollected(level: Level, state: GameState): number {
  return level.stars.filter((s) => isStarCollected(level, state, s.row, s.col)).length;
}

const styles = StyleSheet.create({
  coach: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-start', zIndex: 6 },
  coachRing: { position: 'absolute', borderWidth: 4, borderColor: '#FFD21F' },
  hintArrow: { position: 'absolute', alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  hintIcon: { position: 'relative', zIndex: 1 },
  hintGlow: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 3, borderColor: '#FFD21F' },
  board: {
    position: 'relative',
  },
  fill: { width: '100%', height: '100%' },
  water: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: '#3496E2',
    borderColor: '#13202E',
  },
  heroGlow: {
    position: 'absolute',
    backgroundColor: 'rgba(255,244,170,0.7)',
  },
  glow: {
    position: 'absolute',
    left: '12%',
    top: '12%',
    right: '12%',
    bottom: '12%',
    backgroundColor: '#E6FCFF',
  },
  pointer: { position: 'absolute', zIndex: 4 },
  burst: { backgroundColor: '#FFE66D', borderColor: '#F2A30F' },
  sparkle: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#1E9FE8',
  },
  cell: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
