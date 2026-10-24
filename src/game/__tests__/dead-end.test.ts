import { describe, expect, it } from '@jest/globals';

import { createInitialState, move } from '../engine';
import { parseLevel } from '../parse';
import { getLevel } from '../levels';
import { canStillWin, nextHint, nextHintAsync } from '../solver';
import type { Level } from '../types';

function make(grid: string[], id = 900): Level {
  return parseLevel({ id, name: 'test', mode: 'walk', grid, par: 1, movesLimit: 99 });
}

describe('noticing when a level can no longer be won', () => {
  it('a winnable position is never called stuck', async () => {
    const level = make(['S.G']);
    expect(await canStillWin(level, createInitialState(level), () => false)).toBe(true);
  });

  it('a crate jammed in the only corridor is a proven dead end', async () => {
    // Pushing the crate right leaves it stuck in front of the portal (crates can't enter it).
    const level = make(['#####', 'S.C.G', '#####'], 901);
    const pushed = move(level, move(level, createInitialState(level), 'right').state, 'right').state;
    expect(await canStillWin(level, pushed, () => false)).toBe(false);
  });

  it('proves a crate jam on a big crate level (level 31), where a step-by-step search gives up', async () => {
    // A player's game: the last star (row 4, col 0) sits between water, and the crate in front of
    // it can never move again (crates can't enter star tiles, and water is above and below it).
    const level = getLevel(31)!;
    const start = createInitialState(level);
    const at = (row: number, col: number) => level.stars.findIndex((s) => s.row === row && s.col === col);
    const state = {
      ...start,
      player: { row: 4, col: 3 },
      crates: [
        { ...start.crates[0], row: 1, col: 1 },
        { ...start.crates[1], row: 4, col: 1 },
        { ...start.crates[2], row: 5, col: 5 },
      ],
      starsCollected: (1 << at(0, 7)) | (1 << at(4, 7)),
      moves: 59,
    };
    expect(await canStillWin(level, state, () => false)).toBe(false);
    // From the start the same level is fine.
    expect(await canStillWin(level, start, () => false)).toBe(true);
  }, 20_000);

  it('stops early when the player moves on (cancelled)', async () => {
    // Many stars make a big search (more than one slice), so it pauses and can be cancelled.
    const level = make(['S*.*.*.', '.*.*.*.', '*.*.*.*', '.*.*.*.', '.......', '#######', '.....#G'], 902);
    expect(await canStillWin(level, createInitialState(level), () => true)).toBeUndefined();
  });
});

describe('hints on big levels and after leaving a level', () => {
  const LETTER = { u: 'up', d: 'down', l: 'left', r: 'right' } as const;

  it('says "unknown" (not "restart") when the level is too big to work out from here', async () => {
    const level = getLevel(30)!;
    const state = move(level, createInitialState(level), 'right').state;
    expect(state.status).toBe('playing');
    expect(await nextHintAsync(level, state, () => false)).toBe('unknown');
  }, 20_000);

  it("a search that finishes after another level opened never changes that level's hints", async () => {
    const a = getLevel(3)!;
    const b = getLevel(2)!;
    // Start an off-route search on level 3, then open level 2 before it finishes.
    const offRoute = move(a, createInitialState(a), 'down').state;
    const pending = nextHintAsync(a, offRoute, () => false);
    nextHint(b, createInitialState(b));
    await pending;
    // Level 2's hints still follow its own stored route, step by step.
    let s = createInitialState(b);
    for (const c of b.solution!) {
      expect(nextHint(b, s)).toBe(LETTER[c as keyof typeof LETTER]);
      s = move(b, s, LETTER[c as keyof typeof LETTER]).state;
    }
  });
});
