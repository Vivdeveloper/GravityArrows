import { crateAt, createInitialState, DELTAS, isDoorLocked, isKeyTaken, isStarCollected, move, SPIKE_PERIOD } from './engine';
import { DIRECTIONS, type Direction, type GameState, type Level, type Position } from './types';

/** Everything that affects the future of a game, so equal keys can be explored once. */
export function stateKey(s: GameState, timed = false): string {
  const crates = s.crates
    .map((c) => c.row * 64 + c.col)
    .sort((a, b) => a - b)
    .join(',');
  const bees = s.bees.map((b) => `${b.row * 64 + b.col}${b.dir > 0 ? '+' : '-'}`).join(',');
  return `${s.player.row},${s.player.col}|${s.starsCollected}|${s.keysTaken}|${s.doorsOpened}|${s.gatesFlipped ? 1 : 0}|${crates}|${s.cracksBroken}|${bees}|${timed ? s.moves % SPIKE_PERIOD : ''}`;
}

export type Solution = { moves: Direction[]; explored: number };

/**
 * Breadth-first search for the shortest solution. It pauses (yields) after every `slice`
 * explored states, so a caller can spread a long search over several frames. Ends with null when
 * every reachable state was tried and none wins, or 'too-big' when it gave up at `maxStates`.
 */
function* search(level: Level, maxStates: number, start: GameState, slice: number): Generator<void, Solution | null | 'too-big'> {
  // Spikes depend on the move number.
  const timed = level.spikes.length > 0;
  const seen = new Map<string, { prev: string | null; dir: Direction | null }>();
  const startKey = stateKey(start, timed);
  seen.set(startKey, { prev: null, dir: null });
  let frontier: { key: string; state: GameState }[] = [{ key: startKey, state: start }];
  let sinceYield = 0;

  while (frontier.length) {
    const next: typeof frontier = [];
    for (const { key, state } of frontier) {
      for (const dir of DIRECTIONS) {
        const result = move(level, state, dir);
        if (!result.moved) continue;
        const k = stateKey(result.state, timed);
        if (seen.has(k)) continue;
        seen.set(k, { prev: key, dir });
        if (result.state.status === 'won') {
          const moves: Direction[] = [];
          for (let cur: string | null = k; cur; cur = seen.get(cur)!.prev) {
            const d = seen.get(cur)!.dir;
            if (d) moves.unshift(d);
          }
          return { moves, explored: seen.size };
        }
        if (seen.size > maxStates) return 'too-big';
        next.push({ key: k, state: result.state });
        if (++sinceYield >= slice) {
          sinceYield = 0;
          yield;
        }
      }
    }
    frontier = next;
  }
  return null;
}

/** A cell the hero can walk onto and off again without changing anything but where they stand. */
function isPlainGround(level: Level, s: GameState, row: number, col: number): boolean {
  if (row < 0 || col < 0 || row >= level.rows || col >= level.cols || crateAt(s, row, col) >= 0) return false;
  switch (level.grid[row][col]) {
    case '.':
    case 'S':
    case 'C':
    case 'B':
      return true;
    case '*':
      return isStarCollected(level, s, row, col);
    case 'k':
      return isKeyTaken(level, s, row, col);
    case 'D':
      return !isDoorLocked(level, s, row, col);
    default:
      return false;
  }
}

/** Every cell the hero can walk to over plain ground from where they stand (just their own cell if it isn't plain). */
function walkableArea(level: Level, s: GameState): Position[] {
  const { row, col } = s.player;
  if (!isPlainGround(level, s, row, col)) return [s.player];
  const area: Position[] = [s.player];
  const seen = new Set([row * level.cols + col]);
  for (let i = 0; i < area.length; i++) {
    for (const [dr, dc] of Object.values(DELTAS)) {
      const r = area[i].row + dr;
      const c = area[i].col + dc;
      if (seen.has(r * level.cols + c) || !isPlainGround(level, s, r, c)) continue;
      seen.add(r * level.cols + c);
      area.push({ row: r, col: c });
    }
  }
  return area;
}

/**
 * Whether the portal can be reached, searching crate pushes instead of single steps: every spot
 * the hero can walk to freely counts as one position, as in Sokoban solvers. That makes crate
 * levels thousands of times smaller to search, so a jammed crate is proven even on 8×8 boards.
 * Only for walk levels without bees or spikes, where standing still in a spot changes nothing.
 * Ends true (a way to win), false (none) or 'too-big'.
 */
function* pushSearch(level: Level, maxStates: number, start: GameState, slice: number): Generator<void, boolean | 'too-big'> {
  const keyOf = (s: GameState, area: Position[]) => {
    let first = area[0];
    for (const p of area) if (p.row * level.cols + p.col < first.row * level.cols + first.col) first = p;
    return stateKey({ ...s, player: first });
  };
  const startArea = walkableArea(level, start);
  const seen = new Set([keyOf(start, startArea)]);
  let frontier = [{ state: start, area: startArea }];
  let sinceYield = 0;

  while (frontier.length) {
    const next: typeof frontier = [];
    for (const { state, area } of frontier) {
      for (const player of area) {
        for (const dir of DIRECTIONS) {
          const result = move(level, { ...state, player }, dir);
          if (++sinceYield >= slice) {
            sinceYield = 0;
            yield;
          }
          if (!result.moved) continue;
          if (result.state.status === 'won') return true;
          const nextArea = walkableArea(level, result.state);
          const k = keyOf(result.state, nextArea);
          if (seen.has(k)) continue;
          seen.add(k);
          if (seen.size > maxStates) return 'too-big';
          next.push({ state: result.state, area: nextArea });
        }
      }
    }
    frontier = next;
  }
  return false;
}

/** Breadth-first search for the shortest solution from `start` (the level's beginning by default). */
export function solve(level: Level, maxStates = 500_000, start: GameState = createInitialState(level)): Solution | null {
  const run = search(level, maxStates, start, Infinity);
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value === 'too-big' ? null : step.value;
}

/** States a hint search may explore away from the known route. */
const HINT_STATES = 60_000;
/** States explored between pauses, so the game keeps responding during a long hint search. */
const HINT_SLICE = 700;

const LETTER: Record<string, Direction> = { u: 'up', d: 'down', l: 'left', r: 'right' };

/** Winning next moves already worked out for the current level, keyed by game state. */
let hintCache: { levelId: number; next: Map<string, Direction> } | null = null;

function storeRoute(level: Level, next: Map<string, Direction>, from: GameState, moves: Direction[]) {
  const timed = level.spikes.length > 0;
  let s = from;
  for (const dir of moves) {
    next.set(stateKey(s, timed), dir);
    s = move(level, s, dir).state;
  }
}

/**
 * Saves a route found by a search. A search can finish after the player has left for another
 * level, so it only counts if its level is still the cached one (states of different levels can
 * share a key, and a stale route would hint into a wall).
 */
function remember(level: Level, from: GameState, moves: Direction[]) {
  if (hintCache?.levelId !== level.id) return;
  storeRoute(level, hintCache.next, from, moves);
}

/** Levels where a dead-end check already gave up as too big this session (they get a smaller budget). */
const bigLevels = new Set<number>();

/** Instant answer from the stored route (or earlier searches), if this state is on one. */
function knownHint(level: Level, state: GameState): Direction | undefined {
  if (hintCache?.levelId !== level.id) {
    const next = new Map<string, Direction>();
    // Every level ships its shortest route (generated levels and src/game/handmade-solutions.json);
    // never solve the whole level here, which could freeze a phone.
    if (level.solution) storeRoute(level, next, createInitialState(level), [...level.solution].map((c) => LETTER[c]));
    hintCache = { levelId: level.id, next };
  }
  return hintCache.next.get(stateKey(state, level.spikes.length > 0));
}

/**
 * The next move of a shortest way to win from where the player is now, or null when no way
 * to win was found from here (e.g. a crate is stuck): restart. Runs to completion; the game
 * uses nextHintAsync so long searches never freeze the screen.
 */
export function nextHint(level: Level, state: GameState): Direction | null {
  if (state.status !== 'playing') return null;
  const known = knownHint(level, state);
  if (known) return known;
  const found = solve(level, HINT_STATES, state);
  if (!found) return null;
  remember(level, state, found.moves);
  return found.moves[0];
}

/**
 * Like nextHint, but a search off the known route pauses every few thousand states so
 * touches and animations keep running. Resolves null when no way to win exists from here,
 * 'unknown' when the search was too big to tell (the level may well still be winnable), and
 * undefined if `cancelled()` turns true (the player moved or restarted meanwhile).
 */
export async function nextHintAsync(
  level: Level,
  state: GameState,
  cancelled: () => boolean,
): Promise<Direction | null | 'unknown' | undefined> {
  if (state.status !== 'playing') return null;
  const known = knownHint(level, state);
  if (known) return known;
  const run = search(level, HINT_STATES, state, HINT_SLICE);
  let step = run.next();
  while (!step.done) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (cancelled()) return undefined;
    step = run.next();
  }
  const found = step.value;
  if (found === 'too-big') return 'unknown';
  if (!found) return null;
  remember(level, state, found.moves);
  return found.moves[0];
}

/** States a dead-end check may explore before giving up (and assuming the level can still be won). */
const DEAD_END_STATES = 20_000;
/**
 * The budget on levels that already proved too big: repeating a 20,000-state search after every
 * move wastes battery, while a jam usually leaves only a few reachable positions, so a small
 * search still catches it.
 */
const DEAD_END_STATES_BIG = 3_000;

/**
 * Whether the portal can still be reached from `state`. Resolves false only when every reachable
 * position was searched and none wins (say, a crate jammed against a wall); if the search gets too
 * big it resolves true, so a child is never told they're stuck when they aren't. Pauses like
 * nextHintAsync, and resolves undefined if `cancelled()` turns true.
 */
export async function canStillWin(level: Level, state: GameState, cancelled: () => boolean): Promise<boolean | undefined> {
  if (state.status !== 'playing') return true;
  if (knownHint(level, state)) return true;
  const budget = bigLevels.has(level.id) ? DEAD_END_STATES_BIG : DEAD_END_STATES;
  const byPushes = level.mode === 'walk' && level.bees.length === 0 && level.spikes.length === 0;
  const run = byPushes ? pushSearch(level, budget, state, HINT_SLICE) : search(level, budget, state, HINT_SLICE);
  let step = run.next();
  while (!step.done) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (cancelled()) return undefined;
    step = run.next();
  }
  const found = step.value;
  if (found === null || found === false) return false;
  if (found === 'too-big') {
    bigLevels.add(level.id);
    return true;
  }
  if (found === true) return true;
  // Found a way: remember it, so the next moves along it (and hints) are instant.
  remember(level, state, found.moves);
  return true;
}
