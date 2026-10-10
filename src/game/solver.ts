import { createInitialState, move, SPIKE_PERIOD } from './engine';
import { DIRECTIONS, type Direction, type GameState, type Level } from './types';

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

/** Breadth-first search for the shortest solution, ignoring the move limit. */
export function solve(level: Level, maxStates = 500_000): Solution | null {
  const start = createInitialState(level);
  // Spikes depend on the move number.
  const timed = level.spikes.length > 0;
  const seen = new Map<string, { prev: string | null; dir: Direction | null }>();
  const startKey = stateKey(start, timed);
  seen.set(startKey, { prev: null, dir: null });
  let frontier: { key: string; state: GameState }[] = [{ key: startKey, state: start }];

  while (frontier.length) {
    const next: typeof frontier = [];
    for (const { key, state } of frontier) {
      for (const dir of DIRECTIONS) {
        const result = move(level, state, dir, { ignoreMoveLimit: true });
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
        if (seen.size > maxStates) return null;
        next.push({ key: k, state: result.state });
      }
    }
    frontier = next;
  }
  return null;
}
