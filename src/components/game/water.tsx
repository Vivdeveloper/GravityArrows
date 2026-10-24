import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, type ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Level } from '@/game/types';

import { BLOCK_RATIO, SPRITES, TILES } from './tile-images';

/**
 * Animated water. Each lake is one deep-blue gradient (shallow and bright at the top left, deep at
 * the bottom right) with two layers of caustics, the shimmering light net on the bottom of a pool,
 * drifting in different directions at different sizes so they never line up the same way twice.
 * Sun glints twinkle, the shore has a pale band of shallows, rocks and lilies bob in spreading
 * ripples, and a lake on the board's bottom edge pours over it as a waterfall. Every layer is laid
 * out in board coordinates, so neighbouring cells join into one seamless lake.
 */

const BORDER = 3;
/** One loop of the water. Each caustic layer moves a whole number of its own periods per loop, so the loop never jumps. */
const FLOW_MS = 14000;
const TAU = Math.PI * 2;
/** Caustic layer sizes, in tiles: the image is a 3×3 sheet of one period. Both must be at least a tile. */
const NEAR = 1.7;
const FAR = 1.15;

const C = {
  ink: '#13202E',
  shallow: '#45C2EE',
  water: '#1C86D2',
  deep: '#0B4C9C',
  shore: 'rgba(214,244,255,0.6)',
  glint: '#FFFFFF',
  fallTop: '#3FA8E8',
  fallBottom: '#0E57A8',
};

type Bounds = { top: number; left: number; rows: number; cols: number };
type Edges = { up: boolean; down: boolean; left: boolean; right: boolean };

/** The bounding box of each lake (joined water cells), so a lake's gradient runs across the whole lake. */
function lakeBounds(level: Level): Map<number, Bounds> {
  const isWater = (r: number, c: number) => level.grid[r]?.[c] === '~';
  const out = new Map<number, Bounds>();
  for (let row = 0; row < level.rows; row++) {
    for (let col = 0; col < level.cols; col++) {
      if (!isWater(row, col) || out.has(row * level.cols + col)) continue;
      const lake = [{ row, col }];
      const seen = new Set([row * level.cols + col]);
      for (let i = 0; i < lake.length; i++) {
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const r = lake[i].row + dr;
          const c = lake[i].col + dc;
          if (!isWater(r, c) || seen.has(r * level.cols + c)) continue;
          seen.add(r * level.cols + c);
          lake.push({ row: r, col: c });
        }
      }
      const rows = lake.map((p) => p.row);
      const cols = lake.map((p) => p.col);
      const box = {
        top: Math.min(...rows),
        left: Math.min(...cols),
        rows: Math.max(...rows) - Math.min(...rows) + 1,
        cols: Math.max(...cols) - Math.min(...cols) + 1,
      };
      for (const k of seen) out.set(k, box);
    }
  }
  return out;
}

/** A four-point glint centred on (x, y). */
function glintPath(x: number, y: number, r: number): string {
  const k = r * 0.18;
  return `M ${x} ${y - r} L ${x + k} ${y - k} L ${x + r} ${y} L ${x + k} ${y + k} L ${x} ${y + r} L ${x - k} ${y + k} L ${x - r} ${y} L ${x - k} ${y - k} Z`;
}

function sides({ up, down, left, right }: Edges, w: number) {
  return { borderTopWidth: up ? 0 : w, borderBottomWidth: down ? 0 : w, borderLeftWidth: left ? 0 : w, borderRightWidth: right ? 0 : w };
}

function corners({ up, down, left, right }: Edges, radius: number) {
  return {
    borderTopLeftRadius: up || left ? 0 : radius,
    borderTopRightRadius: up || right ? 0 : radius,
    borderBottomLeftRadius: down || left ? 0 : radius,
    borderBottomRightRadius: down || right ? 0 : radius,
  };
}

/**
 * One caustic layer for the cell at board position (x, y): the 3×3 sheet, placed so the cell shows
 * the part of the pattern at its own board position, sliding `turns` periods per loop along (dx, dy).
 */
function Caustics({ flow, x, y, period, turns, dx, dy, opacity }: {
  flow: SharedValue<number>;
  x: number;
  y: number;
  period: number;
  turns: number;
  dx: 1 | -1;
  dy: 1 | -1;
  opacity: number;
}) {
  // Start one period up and left when sliding right/down, so the sheet always covers the cell.
  const left = -(x % period) - (dx > 0 ? period : 0);
  const top = -(y % period) - (dy > 0 ? period : 0);
  const style = useAnimatedStyle(() => {
    const s = ((flow.value * turns) % 1) * period;
    return { transform: [{ translateX: s * dx }, { translateY: s * dy }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left, top, width: period * 3, height: period * 3, opacity }, style]}>
      <Image source={TILES.waterCaustics} style={styles.fill} fadeDuration={0} />
    </Animated.View>
  );
}

/** A sun glint that flashes now and then. */
function Glint({ flow, tile, x, y, phase }: { flow: SharedValue<number>; tile: number; x: number; y: number; phase: number }) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.sin(flow.value * TAU * 9 + phase)) ** 6;
    return { opacity: t, transform: [{ scale: 0.3 + t * 0.7 }] };
  });
  const r = tile * 0.07;
  return (
    <Animated.View style={[styles.glint, { left: x * tile - r, top: y * tile - r, width: r * 2, height: r * 2 }, style]}>
      <Svg width={r * 2} height={r * 2}>
        <Path d={glintPath(r, r, r)} fill={C.glint} />
      </Svg>
    </Animated.View>
  );
}

/** One water cell. Only the lake's outer sides get ink and shallows, so neighbouring cells join up. */
const LakeCell = memo(function LakeCell({
  row,
  col,
  tile,
  edges,
  lake,
  flow,
}: {
  row: number;
  col: number;
  tile: number;
  edges: Edges;
  lake: Bounds;
  flow: SharedValue<number>;
}) {
  const radius = tile * 0.16;
  // Offset by the border so the layers line up seamlessly with the next cell.
  const ox = edges.left ? 0 : BORDER;
  const oy = edges.up ? 0 : BORDER;
  const x = col * tile;
  const y = row * tile;
  // A block in the row above hides the top of the cell under its cliff: glints sit below it.
  const glintY = row === 0 || edges.up ? 0.3 : 0.64;
  return (
    <View style={[styles.water, { left: x, top: y, width: tile, height: tile }, sides(edges, BORDER), corners(edges, radius)]}>
      <LinearGradient
        colors={[C.shallow, C.water, C.deep]}
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 1 }}
        style={{
          position: 'absolute',
          left: -(col - lake.left) * tile - ox,
          top: -(row - lake.top) * tile - oy,
          width: lake.cols * tile,
          height: lake.rows * tile,
        }}
      />
      <View style={{ position: 'absolute', left: -ox, top: -oy, width: tile, height: tile }}>
        <Caustics flow={flow} x={x} y={y} period={tile * FAR} turns={3} dx={-1} dy={1} opacity={0.22} />
        <Caustics flow={flow} x={x} y={y} period={tile * NEAR} turns={2} dx={1} dy={1} opacity={0.38} />
        {(row * 3 + col * 5) % 3 === 0 && <Glint flow={flow} tile={tile} x={0.7} y={glintY} phase={row * 2.1 + col * 1.3} />}
        {(row * 7 + col * 2) % 4 === 1 && <Glint flow={flow} tile={tile} x={0.3} y={glintY + 0.18} phase={row * 0.7 + col * 3.1} />}
      </View>
      {/* Shallows: a pale band of light water along the shore. */}
      <View style={[styles.shore, sides(edges, tile * 0.05), corners(edges, Math.max(0, radius - BORDER))]} />
    </View>
  );
});

/** A bottom-row lake's front face: water spilling over the edge, so the lake ends level with the blocks' cliffs. */
const Waterfall = memo(function Waterfall({ col, top, tile, left, right, flow }: { col: number; top: number; tile: number; left: boolean; right: boolean; flow: SharedValue<number> }) {
  const h = tile * (BLOCK_RATIO - 1);
  const edges = { up: true, down: false, left, right };
  // The streaks repeat every h, so sliding down whole periods per loop never jumps.
  const fall = useAnimatedStyle(() => ({ transform: [{ translateY: (((flow.value * 14) % 1) - 1) * h }] }));
  const mist = useAnimatedStyle(() => ({ opacity: 0.8 + Math.sin(flow.value * TAU * 20) * 0.15 }));
  const streaks = [0.08, 0.2, 0.31, 0.45, 0.57, 0.7, 0.83, 0.94].map((x, k) => ({
    x: x + (((col * 5 + k * 3) % 5) - 2) * 0.012,
    len: 0.3 + ((col + k) % 3) * 0.18,
    opacity: 0.25 + ((col * 3 + k) % 4) * 0.12,
  }));
  return (
    <View
      style={[styles.water, { left: col * tile, top, width: tile, height: h }, sides(edges, BORDER), corners(edges, tile * 0.16)]}>
      <LinearGradient colors={[C.fallTop, C.fallBottom]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[{ position: 'absolute', left: left ? 0 : -BORDER, top: 0, width: tile, height: h * 2 }, fall]}>
        <Svg width={tile} height={h * 2}>
          {streaks.map(({ x, len, opacity }, k) => (
            <Path
              key={k}
              d={`M ${x * tile} 0 L ${x * tile} ${h * 2}`}
              stroke="#FFFFFF"
              strokeOpacity={opacity}
              strokeWidth={tile * 0.025}
              strokeLinecap="round"
              strokeDasharray={[h * len, h * (1 - len)]}
              strokeDashoffset={k * h * 0.37}
            />
          ))}
        </Svg>
      </Animated.View>
      {/* Spray and mist where the water lands. */}
      <Animated.View style={[styles.mist, mist]}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(240,250,255,0.95)']} locations={[0, 0.7]} style={styles.fill} />
      </Animated.View>
    </View>
  );
});

/** A ring of ripples spreading out from something floating, fading as it grows. */
function Ripple({ flow, size, phase }: { flow: SharedValue<number>; size: number; phase: number }) {
  const style = useAnimatedStyle(() => {
    const t = (flow.value * 7 + phase) % 1;
    return { opacity: (1 - t) * 0.7, transform: [{ scaleX: 0.55 + t * 0.75 }, { scaleY: 0.55 + t * 0.75 }] };
  });
  return <Animated.View style={[styles.ripple, { left: 0, top: size * 0.42, width: size, height: size * 0.36, borderRadius: size }, style]} />;
}

/** Rocks and lilies bob gently on the water inside spreading ripples, each a little out of step. */
function Floating({ source, x, y, size, flow, phase }: { source: ImageSourcePropType; x: number; y: number; size: number; flow: SharedValue<number>; phase: number }) {
  const bob = useAnimatedStyle(() => {
    const t = flow.value * TAU * 5 + phase;
    return { transform: [{ translateY: Math.sin(t) * size * 0.03 }, { rotate: `${Math.sin(t * 0.5) * 3}deg` }] };
  });
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: size, height: size }}>
      <Ripple flow={flow} size={size} phase={0} />
      <Ripple flow={flow} size={size} phase={0.5} />
      <Animated.View style={[styles.fill, bob]}>
        <Image source={source} style={styles.fill} fadeDuration={0} />
      </Animated.View>
    </View>
  );
}

/**
 * A rock or lily on about a quarter of the water cells, never two touching, even diagonally.
 * A block in the row above hides the top of the cell under its cliff, so items sit low there.
 */
function waterDecoration(row: number, col: number, up: boolean, down: boolean) {
  if ((2 * row + col) % 4 !== 1) return null;
  const source = [SPRITES.waterRock, SPRITES.lilyPad, SPRITES.waterRock, SPRITES.lily][(row + Math.floor(col / 4)) % 4];
  const spot = [
    { x: 0.22, y: 0.42 },
    { x: 0.3, y: 0.38 },
    { x: 0.16, y: 0.44 },
  ][(row + 2 * col) % 3];
  let y = up ? spot.y : Math.max(spot.y, 0.45);
  if (!down) y = up ? Math.min(y, 0.4) : 0.45;
  // A one-row strip: keep the item clear of the bottom shore.
  const size = (source === SPRITES.waterRock ? 0.62 : 0.56) - (!up && !down ? 0.06 : 0);
  return { source, x: spot.x, y, size };
}

/** Every lake on the board. Drawn under the blocks, so the cliffs of the blocks above hang over the water. */
export const Water = memo(function Water({ level, tile, reduceMotion }: { level: Level; tile: number; reduceMotion: boolean }) {
  const flow = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(flow);
      flow.set(0);
      return;
    }
    flow.set(withRepeat(withTiming(1, { duration: FLOW_MS, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(flow);
  }, [reduceMotion, flow]);

  const isWater = (row: number, col: number) => level.grid[row]?.[col] === '~';
  const lakes = lakeBounds(level);
  const cells: ReactNode[] = [];
  const decorations: ReactNode[] = [];
  level.grid.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) {
      if (!isWater(row, col)) continue;
      const edges = { up: isWater(row - 1, col), down: isWater(row + 1, col), left: isWater(row, col - 1), right: isWater(row, col + 1) };
      // On the bottom row the lake pours straight into its waterfall, with no ink between them.
      const spills = row === level.rows - 1;
      cells.push(
        <LakeCell
          key={`water-${row}-${col}`}
          row={row}
          col={col}
          tile={tile}
          edges={spills ? { ...edges, down: true } : edges}
          lake={lakes.get(row * level.cols + col)!}
          flow={flow}
        />,
      );
      if (spills) {
        cells.push(
          <Waterfall key={`fall-${col}`} col={col} top={(row + 1) * tile} tile={tile} left={edges.left} right={edges.right} flow={flow} />,
        );
      }
      const deco = waterDecoration(row, col, edges.up, edges.down);
      if (deco) {
        decorations.push(
          <Floating
            key={`deco-${row}-${col}`}
            source={deco.source}
            x={col * tile + tile * deco.x}
            y={row * tile + tile * deco.y}
            size={tile * deco.size}
            flow={flow}
            phase={row * 1.3 + col}
          />,
        );
      }
    }
  });
  return (
    <>
      {cells}
      {decorations}
    </>
  );
});

const styles = StyleSheet.create({
  water: { position: 'absolute', overflow: 'hidden', backgroundColor: C.water, borderColor: C.ink },
  shore: { ...StyleSheet.absoluteFill, borderColor: C.shore },
  glint: { position: 'absolute' },
  ripple: { position: 'absolute', borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' },
  mist: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  fill: { width: '100%', height: '100%' },
});
