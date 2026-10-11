import { beeAt, crateAt, DELTAS, isCrackBroken, isDoorLocked, isGateClosed, spikesUpOnMove } from './engine';
import type { Direction, GameState, Level } from './types';

export type WallKind = 'rock' | 'bush' | 'tree';

/**
 * Which obstacle a wall cell shows: only boulders, bushes and trees, so kids learn one look for
 * "blocked". Shared by the board art and the "in the way" popup so both name the same thing.
 */
export function wallKind(row: number, col: number): WallKind {
  const v = (row * 5 + col * 3) % 6;
  return v < 3 ? 'rock' : v < 5 ? 'bush' : 'tree';
}

export type BlockedReason =
  | WallKind
  | 'edge'
  | 'water'
  | 'hole'
  | 'gate'
  | 'door'
  | 'spikes'
  | 'bee'
  | 'crate'
  | 'nothing-falls'
  | 'other';

/** Why a move in `dir` didn't move the hero: looks at the first cell in that direction. */
export function blockedReason(level: Level, state: GameState, dir: Direction): BlockedReason {
  if (level.mode === 'gravity') return 'nothing-falls';
  const [dr, dc] = DELTAS[dir];
  const row = state.player.row + dr;
  const col = state.player.col + dc;
  if (row < 0 || col < 0 || row >= level.rows || col >= level.cols) return 'edge';
  const ch = level.grid[row][col];
  if (ch === '#') return wallKind(row, col);
  if (ch === '~') return 'water';
  if (isGateClosed(level, state, row, col)) return 'gate';
  if (isCrackBroken(level, state, row, col)) return 'hole';
  if (ch === '!' && spikesUpOnMove(state.moves + 1)) return 'spikes';
  if (beeAt(state, row, col) >= 0) return 'bee';
  if (crateAt(state, row, col) >= 0) return 'crate';
  if (isDoorLocked(level, state, row, col)) return 'door';
  return 'other';
}

/** Short, friendly words for the popup: what is in the way, then what to try. */
export const BLOCKED_TEXT: Record<BlockedReason, { title: string; tip: string }> = {
  rock: { title: 'A rock is in the way!', tip: 'Try another way.' },
  bush: { title: 'A bush is in the way!', tip: 'Try another way.' },
  tree: { title: 'A tree is in the way!', tip: 'Try another way.' },
  edge: { title: "That's the edge!", tip: 'Try another way.' },
  water: { title: 'Too much water!', tip: 'Go around it.' },
  hole: { title: 'The ground broke there!', tip: 'Find another path.' },
  gate: { title: 'The gate is closed!', tip: 'Step on a button to open it.' },
  door: { title: 'The door is locked!', tip: 'Find a key first.' },
  spikes: { title: 'Ouch, spikes are up!', tip: 'Make another move, then try again.' },
  bee: { title: 'A bee is in the way!', tip: 'Wait for it to fly past.' },
  crate: { title: "The crate won't move!", tip: 'Something is behind it.' },
  'nothing-falls': { title: 'Nothing can fall that way!', tip: 'Try another way.' },
  other: { title: "Can't go that way!", tip: 'Try another way.' },
};
