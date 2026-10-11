import { describe, expect, it } from '@jest/globals';

import { createInitialState, move } from '../engine';
import { parseLevel } from '../parse';
import { canStillWin } from '../solver';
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

  it('stops early when the player moves on (cancelled)', async () => {
    // Many stars make a big search (more than one slice), so it pauses and can be cancelled.
    const level = make(['S*.*.*.', '.*.*.*.', '*.*.*.*', '.*.*.*.', '.......', '#######', '.....#G'], 902);
    expect(await canStillWin(level, createInitialState(level), () => true)).toBeUndefined();
  });
});
