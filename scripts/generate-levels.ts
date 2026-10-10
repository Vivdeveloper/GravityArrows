/**
 * Builds levels 51+ (1000 of them) and proves each one with the real solver.
 *
 *   npx tsx scripts/generate-levels.ts            # all, using every CPU core
 *   npx tsx scripts/generate-levels.ts 51 75      # one range (prints JSON)
 *
 * Every level is deterministic (seeded by its id), so re-running gives the same game.
 * Output: src/game/generated-levels.json
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createInitialState, move } from '../src/game/engine';
import { parseLevel } from '../src/game/parse';
import { solve } from '../src/game/solver';
import type { Direction, GameMode, Level, LevelData, Mechanic } from '../src/game/types';

export const FIRST_ID = 51;
export const COUNT = 1000;
const PER_WORLD = 25;
const MAX_STATES = 40_000;

// ------------------------------------------------------------------ worlds

type Theme = { name: string; mode: GameMode; features: Mechanic[] };

/** The first six worlds each introduce one new challenge; later worlds mix them. */
const INTRO_THEMES: Theme[] = [
  { name: 'Ice Rink', mode: 'walk', features: ['ice'] },
  { name: 'Crumble Cliffs', mode: 'walk', features: ['cracks'] },
  { name: 'Arrow Alley', mode: 'walk', features: ['pads'] },
  { name: 'Spike Garden', mode: 'walk', features: ['spikes'] },
  { name: 'Spring Meadow', mode: 'walk', features: ['springs'] },
  { name: 'Bee Hive', mode: 'walk', features: ['bees'] },
];

const MIXED: [GameMode, Mechanic[]][] = [
  ['walk', ['ice', 'cracks']],
  ['walk', ['pads', 'keys']],
  ['gravity', ['pads']],
  ['walk', ['spikes', 'switches']],
  ['walk', ['springs', 'teleporters']],
  ['gravity', ['crates', 'spikes']],
  ['walk', ['bees', 'ice']],
  ['walk', ['cracks', 'pads']],
  ['gravity', ['bees']],
  ['walk', ['keys', 'spikes']],
  ['walk', ['ice', 'teleporters']],
  ['gravity', ['cracks', 'pads']],
  ['walk', ['springs', 'cracks']],
  ['walk', ['crates', 'ice']],
  ['gravity', ['keys', 'spikes']],
  ['walk', ['bees', 'switches']],
  ['walk', ['pads', 'springs']],
  ['gravity', ['pads', 'crates']],
  ['walk', ['ice', 'spikes', 'keys']],
  ['walk', ['cracks', 'bees']],
  ['gravity', ['teleporters', 'cracks']],
  ['walk', ['springs', 'bees']],
  ['walk', ['pads', 'cracks', 'switches']],
  ['gravity', ['bees', 'pads']],
  ['walk', ['ice', 'pads', 'spikes']],
  ['walk', ['crates', 'cracks']],
  ['gravity', ['switches', 'pads']],
  ['walk', ['bees', 'spikes']],
  ['walk', ['springs', 'ice', 'keys']],
  ['gravity', ['crates', 'bees']],
  ['walk', ['teleporters', 'pads', 'cracks']],
  ['walk', ['ice', 'bees', 'springs']],
  ['gravity', ['spikes', 'pads', 'keys']],
  ['walk', ['cracks', 'spikes', 'teleporters']],
];

export const WORLD_NAMES = [
  'Ice Rink', 'Crumble Cliffs', 'Arrow Alley', 'Spike Garden', 'Spring Meadow', 'Bee Hive',
  'Frosty Ford', 'Treasure Trail', 'Windy Heights', 'Thorny Thicket', 'Bouncy Bay', 'Cloud Crates',
  'Honey Lake', 'Wobbly Bridge', 'Rocket Ridge', 'Key Kingdom', 'Glacier Gate', 'Pebble Peaks',
  'Bumble Bluffs', 'Prickle Palace', 'Swirl Springs', 'Candy Cove', 'Drift Dunes', 'Echo Isles',
  'Frozen Falls', 'Buzzing Brook', 'Moonlit Maze', 'Pinwheel Plains', 'Snowball Summit', 'Lantern Lagoon',
  'Rainbow Reef', 'Starlight Steps', 'Thunder Tops', 'Whirlwind Woods', 'Crystal Crags', 'Dragon Dunes',
  'Galaxy Gardens', 'Mystic Marsh', 'Volcano Vale', 'Sky Castle',
];

function themeFor(world: number): Theme {
  if (world < INTRO_THEMES.length) return INTRO_THEMES[world];
  const [mode, features] = MIXED[(world - INTRO_THEMES.length) % MIXED.length];
  return { name: WORLD_NAMES[world], mode, features };
}

const INTROS: Partial<Record<Mechanic, string>> = {
  ice: 'Slippery ice! Step on it and you slide until something stops you.',
  cracks: 'Cracked floor breaks after you walk off it. You can only cross it once!',
  pads: 'Arrow pads push you the way they point. Plan where you will land!',
  spikes: 'Spikes pop up on every 3rd move. Step back and forth to wait for them to drop.',
  springs: 'Springs bounce you over the next tile, even over water!',
  bees: 'Bees buzz left and right after every move. Wait for them to fly out of your way.',
};

const ADJECTIVES = [
  'Sunny', 'Sleepy', 'Giggly', 'Sparkly', 'Wiggly', 'Breezy', 'Cozy', 'Fizzy', 'Jolly', 'Zippy',
  'Misty', 'Snowy', 'Bubbly', 'Dizzy', 'Lucky', 'Rusty', 'Golden', 'Tiny', 'Mighty', 'Secret',
];
const NOUNS = [
  'Path', 'Puzzle', 'Corner', 'Island', 'Bridge', 'Hollow', 'Lane', 'Loop', 'Maze', 'Hideout',
  'Garden', 'Pond', 'Tower', 'Trail', 'Steps', 'Nook', 'Square', 'Crossing', 'Den', 'Patch',
];

// ------------------------------------------------------------------ helpers

function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

type Rand = ReturnType<typeof rng>;
const pick = <T,>(r: Rand, list: readonly T[]) => list[Math.floor(r() * list.length)];
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

type Grid = string[][];

function emptyCells(g: Grid): [number, number][] {
  const out: [number, number][] = [];
  g.forEach((row, r) => row.forEach((ch, c) => ch === '.' && out.push([r, c])));
  return out;
}

function placeOn(g: Grid, r: Rand, ch: string, n = 1) {
  for (let i = 0; i < n; i++) {
    const cells = emptyCells(g);
    if (!cells.length) return;
    const [y, x] = pick(r, cells);
    g[y][x] = ch;
  }
}

/** Removes one mechanic from a level (special tiles become plain floor or walls). */
export function strip(level: LevelData, mechanic: Mechanic): LevelData {
  const f: Partial<Record<Mechanic, (ch: string) => string>> = {
    keys: (ch) => (ch === 'D' ? '#' : ch === 'k' ? '.' : ch),
    switches: (ch) => (ch === 'X' || ch === 'x' ? '#' : ch === 'b' ? '.' : ch),
    teleporters: (ch) => (/[1-4]/.test(ch) ? '.' : ch),
    crates: (ch) => (ch === 'C' ? '.' : ch),
    ice: (ch) => (ch === 'I' ? '.' : ch),
    cracks: (ch) => (ch === 'c' ? '.' : ch),
    pads: (ch) => ('^v<>'.includes(ch) ? '.' : ch),
    spikes: (ch) => (ch === '!' ? '.' : ch),
    springs: (ch) => (ch === 'J' ? '.' : ch),
    bees: (ch) => (ch === 'B' ? '.' : ch),
  };
  const fn = f[mechanic];
  if (!fn) return level;
  return { ...level, grid: level.grid.map((row) => [...row].map(fn).join('')) };
}

// ------------------------------------------------------------------ candidate builder

function build(r: Rand, size: number, theme: Theme, d: number): Grid {
  const g: Grid = Array.from({ length: size }, () => Array.from({ length: size }, () => '.'));
  const walls = Math.round(size * size * (0.12 + 0.1 * d + r() * 0.06));
  placeOn(g, r, '#', walls);
  const hasSprings = theme.features.includes('springs');
  if (hasSprings || r() < 0.3) {
    for (let i = 0; i < int(r, 1, 2); i++) {
      const y = int(r, 0, size - 2);
      const x = int(r, 0, size - 2);
      g[y][x] = '~';
      if (r() < 0.6) g[y + (r() < 0.5 ? 1 : 0)][x + 1] = '~';
    }
  }
  for (const m of theme.features) {
    switch (m) {
      case 'ice': {
        for (let i = 0; i < int(r, 1, 2 + Math.round(d)); i++) {
          const h = int(r, 1, 3);
          const w = int(r, 2, 4);
          const y = int(r, 0, size - h);
          const x = int(r, 0, size - w);
          for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy][xx] = 'I';
        }
        break;
      }
      case 'cracks':
        placeOn(g, r, 'c', int(r, 3, 6));
        break;
      case 'pads':
        for (let i = 0; i < int(r, 2, 5); i++) placeOn(g, r, pick(r, ['^', 'v', '<', '>']));
        break;
      case 'spikes':
        placeOn(g, r, '!', int(r, 2, 5));
        break;
      case 'springs':
        for (let i = 0; i < int(r, 2, 3); i++) {
          const y = int(r, 0, size - 1);
          const x = int(r, 0, size - 3);
          if (r() < 0.5) {
            g[y][x] = 'J';
            g[y][x + 1] = '~';
            g[y][x + 2] = '.';
          } else if (y <= size - 3) {
            g[y][x] = 'J';
            g[y + 1][x] = '~';
            g[y + 2][x] = '.';
          }
        }
        break;
      case 'bees':
        for (let i = 0; i < int(r, 1, 2); i++) {
          const y = int(r, 1, size - 2);
          const x = int(r, 0, size - 4);
          for (let xx = x; xx < x + 4; xx++) g[y][xx] = '.';
          g[y][x] = 'B';
        }
        break;
      case 'keys': {
        const n = int(r, 1, 2);
        placeOn(g, r, 'k', n);
        placeOn(g, r, 'D', n);
        break;
      }
      case 'switches':
        placeOn(g, r, 'b', int(r, 1, 2));
        placeOn(g, r, 'X', int(r, 1, 3));
        placeOn(g, r, 'x', int(r, 0, 2));
        break;
      case 'teleporters':
        for (const digit of ['1', '2'].slice(0, int(r, 1, 2))) placeOn(g, r, digit, 2);
        break;
      case 'crates':
        placeOn(g, r, 'C', int(r, 1, 2));
        break;
    }
  }
  placeOn(g, r, '*', Math.min(4, 1 + Math.floor(d * 2.5) + int(r, 0, 1)));
  placeOn(g, r, 'S');
  placeOn(g, r, 'G');
  return g;
}

function mutate(g: Grid, r: Rand): Grid {
  const out = g.map((row) => [...row]);
  const n = 1 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const y = Math.floor(r() * out.length);
    const x = Math.floor(r() * out[0].length);
    const ch = out[y][x];
    if (ch === '.' || ch === '#' || ch === '~') {
      out[y][x] = ch === '.' ? (r() < 0.8 ? '#' : '~') : '.';
    } else if (r() < 0.6) {
      const cells = emptyCells(out);
      if (cells.length) {
        const [yy, xx] = pick(r, cells);
        out[yy][xx] = ch;
        out[y][x] = '.';
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ evaluation

type Eval = { score: number; par: number; solution?: Direction[] };

function evaluate(data: LevelData, theme: Theme, lo: number, hi: number): Eval {
  let level: Level;
  try {
    level = parseLevel(data);
  } catch {
    return { score: -1e9, par: -1 };
  }
  const sol = solve(level, MAX_STATES);
  if (!sol) return { score: -1000, par: -1 };
  const par = sol.moves.length;
  let score = 0;
  if (par < lo) score -= (lo - par) * 12;
  if (par > hi) score -= (par - hi) * 12;
  theme.features.forEach((m, i) => {
    const weight = i === 0 ? 300 : 60;
    if (!level.mechanics.includes(m)) {
      score -= weight;
      return;
    }
    if (m === 'crates' && level.mode === 'walk') {
      let s = createInitialState(level);
      let pushed = false;
      for (const dir of sol.moves) {
        const res = move(level, s, dir, { ignoreMoveLimit: true });
        pushed ||= res.events.includes('push');
        s = res.state;
      }
      if (!pushed) score -= weight;
      return;
    }
    const alt = solve(parseLevel(strip(data, m)), MAX_STATES);
    if (alt && alt.moves.length === par) score -= weight;
  });
  return { score, par, solution: sol.moves };
}

function limitFor(mode: GameMode, par: number) {
  return par + (mode === 'walk' ? Math.max(6, Math.ceil(par * 0.5)) : Math.max(4, Math.ceil(par * 0.6)));
}

export function generateLevel(id: number): LevelData {
  const index = id - FIRST_ID;
  const world = Math.floor(index / PER_WORLD);
  const theme = themeFor(world);
  const d = index / (COUNT - 1);
  const size = Math.min(10, 7 + Math.floor(d * 3.6));
  const lo = theme.mode === 'walk' ? Math.round(9 + d * 16) : Math.round(5 + d * 8);
  const hi = lo + (theme.mode === 'walk' ? 12 : 6);
  const r = rng(id);
  const name = `${pick(r, ADJECTIVES)} ${pick(r, NOUNS)}`;

  let best: { grid: Grid; ev: Eval } | null = null;
  for (let attempt = 0; attempt < 24; attempt++) {
    let grid = build(r, size, theme, d);
    let ev = evaluate({ id, name, mode: theme.mode, grid: grid.map((x) => x.join('')), par: 0, movesLimit: 0 }, theme, lo, hi);
    for (let i = 0; i < 300 && ev.score < 0; i++) {
      const cand = mutate(grid, r);
      const ce = evaluate({ id, name, mode: theme.mode, grid: cand.map((x) => x.join('')), par: 0, movesLimit: 0 }, theme, lo, hi);
      if (ce.score >= ev.score) {
        grid = cand;
        ev = ce;
      }
    }
    if (!best || ev.score > best.ev.score) best = { grid, ev };
    if (best.ev.score >= -60) break; // primary feature matters and par is in range
  }
  if (!best || !best.ev.solution) throw new Error(`Could not build level ${id}`);

  const firstOfWorld = index % PER_WORLD === 0 && world < INTRO_THEMES.length;
  const par = best.ev.par;
  return {
    id,
    name,
    mode: theme.mode,
    grid: best.grid.map((x) => x.join('')),
    par,
    movesLimit: limitFor(theme.mode, par),
    solution: best.ev.solution.map((dir) => dir[0]).join(''),
    ...(firstOfWorld ? { intro: INTROS[theme.features[0]] } : {}),
  };
}

// ------------------------------------------------------------------ CLI

type Packed = { n: string; m: 'w' | 'g'; g: string; p: number; l: number; s: string; i?: string };

function pack(l: LevelData): Packed {
  return {
    n: l.name,
    m: l.mode === 'walk' ? 'w' : 'g',
    g: l.grid.join('|'),
    p: l.par,
    l: l.movesLimit,
    s: l.solution!,
    ...(l.intro ? { i: l.intro } : {}),
  };
}

async function main() {
  const [from, to] = process.argv.slice(2).map(Number);
  if (from && to) {
    const out: Packed[] = [];
    for (let id = from; id <= to; id++) out.push(pack(generateLevel(id)));
    process.stdout.write(JSON.stringify(out));
    return;
  }

  const workers = Math.max(1, cpus().length - 1);
  const ids = Array.from({ length: COUNT }, (_, i) => FIRST_ID + i);
  const chunks: [number, number][] = [];
  for (let i = 0; i < ids.length; i += PER_WORLD) chunks.push([ids[i], ids[Math.min(ids.length - 1, i + PER_WORLD - 1)]]);
  const results: Packed[][] = new Array(chunks.length);
  let next = 0;
  let done = 0;
  const tsx = join(__dirname, '..', 'node_modules', '.bin', 'tsx');

  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < chunks.length) {
        const k = next++;
        const [a, b] = chunks[k];
        const json = await new Promise<string>((resolve, reject) => {
          const child = spawn(tsx, [__filename, String(a), String(b)]);
          let buf = '';
          child.stdout.on('data', (c) => (buf += c));
          child.stderr.on('data', (c) => process.stderr.write(c));
          child.on('close', (code) => (code === 0 ? resolve(buf) : reject(new Error(`levels ${a}-${b} failed`))));
        });
        results[k] = JSON.parse(json);
        done++;
        process.stderr.write(`world ${k + 1}/${chunks.length} done (${done} finished)\n`);
      }
    }),
  );

  const file = join(__dirname, '..', 'src', 'game', 'generated-levels.json');
  writeFileSync(file, JSON.stringify({ firstId: FIRST_ID, perWorld: PER_WORLD, worlds: WORLD_NAMES, levels: results.flat() }) + '\n');
  process.stderr.write(`wrote ${results.flat().length} levels to ${file}\n`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
