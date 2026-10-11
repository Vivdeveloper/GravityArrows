import { describe, expect, it } from '@jest/globals';

import { BLOCKED_TEXT, blockedReason, wallKind } from '../blocked';
import { createInitialState, move } from '../engine';
import { parseLevel } from '../parse';
import type { GameMode, Level } from '../types';

function make(grid: string[], mode: GameMode = 'walk'): Level {
  return parseLevel({ id: 1, name: 'test', mode, grid, par: 1, movesLimit: 99 });
}

describe('why a move did not work', () => {
  it('names the edge of the board', () => {
    const level = make(['S.G']);
    expect(blockedReason(level, createInitialState(level), 'left')).toBe('edge');
    expect(blockedReason(level, createInitialState(level), 'up')).toBe('edge');
  });

  it('names the obstacle the board draws there', () => {
    const level = make(['S#G']);
    const reason = blockedReason(level, createInitialState(level), 'right');
    expect(reason).toBe(wallKind(0, 1));
    expect(['rock', 'bush', 'tree']).toContain(reason);
  });

  it('names water and a crate that cannot be pushed', () => {
    const water = make(['S~G']);
    expect(blockedReason(water, createInitialState(water), 'right')).toBe('water');
    const crate = make(['SC#G']);
    expect(move(crate, createInitialState(crate), 'right').moved).toBe(false);
    expect(blockedReason(crate, createInitialState(crate), 'right')).toBe('crate');
  });

  it('every reason has friendly words', () => {
    for (const text of Object.values(BLOCKED_TEXT)) {
      expect(text.title.length).toBeGreaterThan(0);
      expect(text.tip.length).toBeGreaterThan(0);
    }
  });

  it('in gravity levels says nothing could fall', () => {
    const level = make(['S..', '...', '..G'], 'gravity');
    expect(blockedReason(level, createInitialState(level), 'up')).toBe('nothing-falls');
  });
});
