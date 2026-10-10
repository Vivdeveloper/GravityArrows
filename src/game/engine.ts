import type { Bee, Direction, GameEvent, GameState, Level, MoveResult, PathStep, Position } from './types';

export const DELTAS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export const PAD_DIRECTION: Record<string, Direction> = { '^': 'up', v: 'down', '<': 'left', '>': 'right' };

/** Safety net so teleporter / arrow-pad loops can never hang the game. */
const MAX_GRAVITY_TICKS = 256;
const MAX_CHAIN = 64;

export function createInitialState(level: Level): GameState {
  return {
    player: { ...level.start },
    crates: level.crates.map((p, id) => ({ id, row: p.row, col: p.col })),
    bees: level.bees.map((p, id) => ({ id, row: p.row, col: p.col, dir: 1 })),
    cracksBroken: 0,
    starsCollected: 0,
    keysTaken: 0,
    doorsOpened: 0,
    keysHeld: 0,
    gatesFlipped: false,
    gravity: null,
    moves: 0,
    status: 'playing',
  };
}

export function allStarsMask(level: Level): number {
  return level.stars.length === 0 ? 0 : (1 << level.stars.length) - 1;
}

export function countBits(mask: number): number {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
}

function bit(level: Level, row: number, col: number): number {
  return 1 << level.itemIndex[row * level.cols + col];
}

function inBounds(level: Level, row: number, col: number): boolean {
  return row >= 0 && col >= 0 && row < level.rows && col < level.cols;
}

export function crateAt(state: GameState, row: number, col: number): number {
  return state.crates.findIndex((c) => c.row === row && c.col === col);
}

export function beeAt(state: GameState, row: number, col: number): number {
  return state.bees.findIndex((b) => b.row === row && b.col === col);
}

export function isGateClosed(level: Level, state: GameState, row: number, col: number): boolean {
  const ch = level.grid[row][col];
  if (ch === 'X') return !state.gatesFlipped;
  if (ch === 'x') return state.gatesFlipped;
  return false;
}

export function isDoorLocked(level: Level, state: GameState, row: number, col: number): boolean {
  return level.grid[row][col] === 'D' && (state.doorsOpened & bit(level, row, col)) === 0;
}

export function isStarCollected(level: Level, state: GameState, row: number, col: number): boolean {
  return (state.starsCollected & bit(level, row, col)) !== 0;
}

export function isKeyTaken(level: Level, state: GameState, row: number, col: number): boolean {
  return (state.keysTaken & bit(level, row, col)) !== 0;
}

export function isCrackBroken(level: Level, state: GameState, row: number, col: number): boolean {
  return level.grid[row][col] === 'c' && (state.cracksBroken & bit(level, row, col)) !== 0;
}

/** Spikes pop up every 3rd move (3, 6, 9…). `moveNumber` is the move being made (moves + 1). */
export const SPIKE_PERIOD = 3;

export function spikesUpOnMove(moveNumber: number): boolean {
  return moveNumber % SPIKE_PERIOD === 0;
}

/** What the spikes will do on the player's *next* move — this is what the board shows. */
export function spikesUpNext(state: GameState): boolean {
  return spikesUpOnMove(state.moves + 1);
}

/** Crates only rest on plain ground, never on items, gates or special tiles. */
function crateCanEnter(level: Level, state: GameState, row: number, col: number): boolean {
  if (!inBounds(level, row, col)) return false;
  const ch = level.grid[row][col];
  if (ch !== '.' && ch !== 'S' && ch !== 'C' && ch !== 'B') return false;
  if (crateAt(state, row, col) >= 0 || beeAt(state, row, col) >= 0) return false;
  return !(state.player.row === row && state.player.col === col);
}

/** Bees patrol plain ground and ice. */
function beeCanEnter(level: Level, state: GameState, row: number, col: number): boolean {
  if (!inBounds(level, row, col)) return false;
  const ch = level.grid[row][col];
  if (ch !== '.' && ch !== 'S' && ch !== 'B' && ch !== 'I') return false;
  if (crateAt(state, row, col) >= 0 || beeAt(state, row, col) >= 0) return false;
  return !(state.player.row === row && state.player.col === col);
}

type Ctx = {
  level: Level;
  s: GameState;
  events: GameEvent[];
  path: PathStep[];
  /** The move being made, for spike timing. */
  moveNumber: number;
};

/**
 * Tries to put the hero on (row, col), arriving while travelling in `dir`.
 * Handles every tile rule. Mutates the context's private state copy.
 */
function enter(ctx: Ctx, row: number, col: number, dir: Direction, canPush: boolean, jump = false): boolean {
  const { level, s, events, path } = ctx;
  if (!inBounds(level, row, col)) return false;

  const ch = level.grid[row][col];
  if (ch === '#' || ch === '~') return false;
  if (isGateClosed(level, s, row, col)) return false;
  if (isCrackBroken(level, s, row, col)) return false;
  if (ch === '!' && spikesUpOnMove(ctx.moveNumber)) return false;
  if (beeAt(s, row, col) >= 0) return false;

  const crate = crateAt(s, row, col);
  if (crate >= 0) {
    const [dr, dc] = DELTAS[dir];
    if (!canPush || !crateCanEnter(level, s, row + dr, col + dc)) return false;
    s.crates = s.crates.map((c, i) => (i === crate ? { ...c, row: row + dr, col: col + dc } : c));
    events.push('push');
  }

  if (ch === 'D' && isDoorLocked(level, s, row, col)) {
    if (s.keysHeld === 0) return false;
    s.keysHeld -= 1;
    s.doorsOpened |= bit(level, row, col);
    events.push('door');
  }

  // Leaving a cracked tile breaks it.
  const from = s.player;
  if (level.grid[from.row][from.col] === 'c' && !isCrackBroken(level, s, from.row, from.col)) {
    s.cracksBroken |= bit(level, from.row, from.col);
    events.push('crack');
  }

  s.player = { row, col };
  path.push(jump ? { row, col, jump: true } : { row, col });

  switch (ch) {
    case '*':
      if (!isStarCollected(level, s, row, col)) {
        s.starsCollected |= bit(level, row, col);
        events.push('star');
      }
      break;
    case 'k':
      if (!isKeyTaken(level, s, row, col)) {
        s.keysTaken |= bit(level, row, col);
        s.keysHeld += 1;
        events.push('key');
      }
      break;
    case 'b':
      s.gatesFlipped = !s.gatesFlipped;
      events.push('switch');
      break;
    case '1':
    case '2':
    case '3':
    case '4': {
      const twin = level.twinOf[row * level.cols + col];
      const target: Position = { row: Math.floor(twin / level.cols), col: twin % level.cols };
      s.player = target;
      path.push({ ...target, teleport: true });
      events.push('teleport');
      break;
    }
    case 'G':
      if (s.starsCollected === allStarsMask(level)) {
        s.status = 'won';
        events.push('win');
      }
      break;
  }
  return true;
}

function step(ctx: Ctx, dir: Direction, canPush: boolean): boolean {
  const [dr, dc] = DELTAS[dir];
  return enter(ctx, ctx.s.player.row + dr, ctx.s.player.col + dc, dir, canPush);
}

/**
 * Walk mode: one step, then keep going while the tile underfoot says so —
 * ice keeps you sliding, arrow pads push you, springs bounce you over a tile.
 */
function walk(ctx: Ctx, dir: Direction): boolean {
  if (!step(ctx, dir, true)) return false;
  let d = dir;
  for (let i = 0; i < MAX_CHAIN && ctx.s.status === 'playing'; i++) {
    const last = ctx.path[ctx.path.length - 1];
    if (last?.teleport) break;
    const ch = ctx.level.grid[ctx.s.player.row][ctx.s.player.col];
    if (ch in PAD_DIRECTION) {
      d = PAD_DIRECTION[ch];
      ctx.events.push('pad');
      if (!step(ctx, d, false)) break;
    } else if (ch === 'I') {
      if (!step(ctx, d, false)) break;
      ctx.events.push('ice');
    } else if (ch === 'J') {
      const [dr, dc] = DELTAS[d];
      if (!enter(ctx, ctx.s.player.row + dr * 2, ctx.s.player.col + dc * 2, d, false, true)) break;
      ctx.events.push('jump');
    } else {
      break;
    }
  }
  return true;
}

/**
 * Gravity mode: gravity points in `dir`; the hero and all crates slide until blocked.
 * Arrow pads redirect the hero's slide. Each tick, movers nearest the leading edge
 * go first so a crate in front clears the way for whatever is behind it.
 */
function fall(ctx: Ctx, dir: Direction): boolean {
  const { level, s } = ctx;
  const [dr, dc] = DELTAS[dir];
  let heroDir = dir;
  let movedAny = false;
  for (let tick = 0; tick < MAX_GRAVITY_TICKS && s.status === 'playing'; tick++) {
    const movers: { crate: number; lead: number }[] = s.crates.map((c, i) => ({
      crate: i,
      lead: c.row * dr + c.col * dc,
    }));
    movers.push({ crate: -1, lead: s.player.row * dr + s.player.col * dc });
    movers.sort((a, b) => b.lead - a.lead);

    let movedThisTick = false;
    for (const m of movers) {
      if (m.crate < 0) {
        if (step(ctx, heroDir, false)) {
          movedThisTick = true;
          const ch = level.grid[s.player.row][s.player.col];
          if (ch in PAD_DIRECTION && !ctx.path[ctx.path.length - 1]?.teleport) {
            heroDir = PAD_DIRECTION[ch];
            ctx.events.push('pad');
          }
        }
        if (s.status !== 'playing') break;
      } else {
        const c = s.crates[m.crate];
        if (crateCanEnter(level, s, c.row + dr, c.col + dc)) {
          s.crates = s.crates.map((cr, i) => (i === m.crate ? { ...cr, row: c.row + dr, col: c.col + dc } : cr));
          movedThisTick = true;
        }
      }
    }
    if (!movedThisTick) break;
    movedAny = true;
  }
  return movedAny;
}

/** After every real move each bee buzzes one tile, turning around when blocked. */
function moveBees(level: Level, s: GameState) {
  if (!s.bees.length) return;
  const next: Bee[] = [...s.bees];
  for (let i = 0; i < next.length; i++) {
    s.bees = next;
    const b = next[i];
    if (beeCanEnter(level, s, b.row, b.col + b.dir)) {
      next[i] = { ...b, col: b.col + b.dir };
    } else {
      const dir = (b.dir === 1 ? -1 : 1) as 1 | -1;
      next[i] = beeCanEnter(level, s, b.row, b.col + dir) ? { ...b, col: b.col + dir, dir } : { ...b, dir };
    }
  }
  s.bees = next;
}

export type MoveOptions = {
  /** The solver explores without a move limit. */
  ignoreMoveLimit?: boolean;
};

export function move(level: Level, state: GameState, dir: Direction, options: MoveOptions = {}): MoveResult {
  if (state.status !== 'playing') return { state, moved: false, events: [], path: [] };

  const s: GameState = { ...state, player: { ...state.player } };
  const ctx: Ctx = { level, s, events: [], path: [], moveNumber: state.moves + 1 };
  const moved = level.mode === 'gravity' ? fall(ctx, dir) : walk(ctx, dir);

  if (!moved) return { state, moved: false, events: ['bump'], path: [] };

  if (level.mode === 'gravity') s.gravity = dir;
  s.moves += 1;
  if (s.status === 'playing') moveBees(level, s);
  ctx.events.unshift('move');
  if (s.status === 'playing' && !options.ignoreMoveLimit && s.moves >= level.movesLimit) {
    s.status = 'out-of-moves';
    ctx.events.push('out-of-moves');
  }
  return { state: s, moved: true, events: ctx.events, path: ctx.path };
}

/** 3 stars at par, 2 stars within the first half of the spare moves, otherwise 1. */
export function rateMoves(level: Level, moves: number): 1 | 2 | 3 {
  if (moves <= level.par) return 3;
  if (moves <= level.par + Math.ceil((level.movesLimit - level.par) / 2)) return 2;
  return 1;
}
