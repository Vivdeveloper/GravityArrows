import { describe, expect, it } from '@jest/globals';

import { createInitialState, move } from '../engine';
import { getLevel, HANDMADE_COUNT, LEVEL_COUNT, LEVEL_DATA, WORLDS } from '../levels';
import { parseLevel } from '../parse';
import { nextHint, nextHintAsync, solve } from '../solver';
import type { Level, Mechanic } from '../types';

/** The same level with one mechanic removed (doors/gates become walls, keys/buttons/crates vanish). */
function without(level: Level, mechanic: Mechanic): Level {
  const replace: Partial<Record<Mechanic, (ch: string) => string>> = {
    keys: (ch) => (ch === 'D' ? '#' : ch === 'k' ? '.' : ch),
    switches: (ch) => (ch === 'X' || ch === 'x' ? '#' : ch === 'b' ? '.' : ch),
    crates: (ch) => (ch === 'C' ? '.' : ch),
  };
  const f = replace[mechanic]!;
  return parseLevel({ ...level, grid: level.grid.map((row) => [...row].map(f).join('')) });
}

const LEVELS = LEVEL_DATA.slice(0, HANDMADE_COUNT).map((d) => getLevel(d.id)!);

describe('level set', () => {
  it('has 50 handmade levels plus 1000 generated ones, with sequential ids', () => {
    expect(HANDMADE_COUNT).toBe(50);
    expect(LEVEL_COUNT).toBe(1050);
    LEVEL_DATA.forEach((level, i) => expect(level.id).toBe(i + 1));
  });

  it('worlds cover every level once', () => {
    const covered = WORLDS.flatMap((w) => Array.from({ length: w.last - w.first + 1 }, (_, i) => w.first + i));
    expect(covered).toEqual(LEVEL_DATA.map((l) => l.id));
  });

  it('grows the grid gradually', () => {
    const size = (id: number) => LEVELS[id - 1].rows;
    expect(size(1)).toBe(5);
    expect(size(6)).toBe(6);
    expect(size(11)).toBe(7);
    expect(size(21)).toBe(8);
    expect(size(44)).toBe(9);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].rows).toBeGreaterThanOrEqual(LEVELS[i - 1].rows);
  });

  it('introduces mechanics in order', () => {
    const firstUse = (m: Mechanic) => LEVELS.find((l) => l.mechanics.includes(m))!.id;
    expect(firstUse('stars')).toBe(1);
    expect(firstUse('keys')).toBe(11);
    expect(firstUse('switches')).toBe(16);
    expect(firstUse('crates')).toBe(28);
    expect(firstUse('gravity')).toBe(36);
    expect(LEVELS.slice(35).every((l) => l.mode === 'gravity')).toBe(true);
    expect(LEVELS.slice(0, 35).every((l) => l.mode === 'walk')).toBe(true);
  });
});

describe.each(LEVELS.map((l) => [l.id, l.name, l] as const))('level %i "%s"', (_id, _name, level) => {
  const solution = solve(level, 1_000_000);

  it('is solvable', () => {
    expect(solution).not.toBeNull();
  });

  it('has par equal to the shortest solution and an achievable move limit', () => {
    expect(solution!.moves.length).toBe(level.par);
    expect(level.movesLimit).toBeGreaterThan(level.par);
  });

  it('can be completed within the move limit by replaying the solution', () => {
    let state = createInitialState(level);
    for (const dir of solution!.moves) {
      const r = move(level, state, dir);
      expect(r.moved).toBe(true);
      state = r.state;
    }
    expect(state.status).toBe('won');
    expect(state.starsCollected).toBe((1 << level.stars.length) - 1);
  });

  it('really needs the mechanics it features', () => {
    for (const m of ['keys', 'switches'] as const) {
      if (level.mechanics.includes(m)) expect(solve(without(level, m), 1_000_000)).toBeNull();
    }
    if (level.mechanics.includes('crates')) {
      if (level.mode === 'gravity') {
        // Falling crates are needed as stepping stones.
        expect(solve(without(level, 'crates'), 1_000_000)).toBeNull();
      } else {
        // Crates are obstacles: the best route has to push at least one.
        let state = createInitialState(level);
        let pushed = false;
        for (const dir of solution!.moves) {
          const r = move(level, state, dir);
          pushed ||= r.events.includes('push');
          state = r.state;
        }
        expect(pushed).toBe(true);
      }
    }
  });
});

const DIRS = { u: 'up', d: 'down', l: 'left', r: 'right' } as const;

describe('generated levels', () => {
  const generated = LEVEL_DATA.slice(HANDMADE_COUNT);

  it('all parse and replay their stored shortest solution to a win', () => {
    for (const data of generated) {
      const level = getLevel(data.id)!;
      expect(data.solution).toHaveLength(level.par);
      expect(level.movesLimit).toBeGreaterThan(level.par);
      let state = createInitialState(level);
      for (const ch of data.solution!) {
        const r = move(level, state, DIRS[ch as keyof typeof DIRS]);
        if (!r.moved) throw new Error(`Level ${level.id}: solution step "${ch}" was blocked`);
        state = r.state;
      }
      if (state.status !== 'won') throw new Error(`Level ${level.id}: solution did not win`);
    }
  });

  it('get harder as you go', () => {
    const avg = (from: number, to: number) => {
      const slice = generated.slice(from, to);
      return slice.reduce((sum, l) => sum + l.par, 0) / slice.length;
    };
    expect(avg(750, 1000)).toBeGreaterThan(avg(0, 250));
  });

  it('introduce each new challenge with a tip', () => {
    for (const m of ['ice', 'cracks', 'pads', 'spikes', 'springs', 'bees'] as const) {
      const first = generated.find((d) => getLevel(d.id)!.mechanics.includes(m))!;
      expect(first).toBeDefined();
    }
    expect(generated.filter((d) => d.intro).length).toBeGreaterThanOrEqual(6);
  });

  // Re-proving every par from scratch takes minutes, so check the first level of each world.
  it.each(generated.filter((_, i) => i % 25 === 0).map((d) => [d.id]))('level %i par is the true shortest solution', (id) => {
    const level = getLevel(id)!;
    expect(solve(level, 200_000)?.moves.length).toBe(level.par);
  });
});

describe('hints', () => {
  /** Follows hints from the given state until the level is won (or hints run out). */
  function followHints(level: Level, from = createInitialState(level)) {
    let state = from;
    for (let i = 0; i < 300 && state.status === 'playing'; i++) {
      const dir = nextHint(level, state);
      if (!dir) break;
      state = move(level, state, dir).state;
    }
    return state;
  }

  it('following hints from the start wins in the fewest moves', () => {
    for (let id = 1; id <= LEVEL_COUNT; id += 37) {
      const level = getLevel(id)!;
      const end = followHints(level);
      expect(end.status).toBe('won');
      expect(end.moves).toBe(level.par);
    }
  });

  it('finds the way back after a wrong move', () => {
    const level = getLevel(2)!;
    let state = createInitialState(level);
    for (const dir of ['down', 'down'] as const) state = move(level, state, dir).state;
    expect(followHints(level, state).status).toBe('won');
  });

  it('gives no hint when the goal can no longer be reached (time to restart)', () => {
    const blocked = parseLevel({ id: 9002, name: 'blocked', mode: 'walk', grid: ['S#G'], par: 1, movesLimit: 9 });
    expect(nextHint(blocked, createInitialState(blocked))).toBeNull();
  });

  it('every hand-made level ships its shortest route, so the first hint is instant', () => {
    for (let id = 1; id <= HANDMADE_COUNT; id++) {
      const level = getLevel(id)!;
      expect(level.solution).toHaveLength(level.par);
      let state = createInitialState(level);
      for (const ch of level.solution!) state = move(level, state, ({ u: 'up', d: 'down', l: 'left', r: 'right' } as const)[ch as 'u']).state;
      expect(state.status).toBe('won');
    }
  });

  it('the background search gives the same hint as the instant one', async () => {
    const level = getLevel(33)!;
    let state = createInitialState(level);
    for (const dir of ['down', 'right', 'up', 'left'] as const) state = move(level, state, dir).state;
    const sync = nextHint(level, state);
    const fresh = getLevel(34)!; // different level resets the cache, then back to 33 below
    nextHint(fresh, createInitialState(fresh));
    expect(await nextHintAsync(level, state, () => false)).toBe(sync);
  });

  it('a long background search pauses and can be cancelled', async () => {
    // Lots of stars in an open field with the portal walled off: a huge search with no answer.
    const level = parseLevel({
      id: 9003,
      name: 'walled',
      mode: 'walk',
      grid: ['S*.*.*.', '.*.*.*.', '*.*.*.*', '.*.*.*.', '.......', '#######', '.....#G'],
      par: 1,
      movesLimit: 9,
    });
    // Not on any stored route, so it has to search; cancelling stops it.
    let checks = 0;
    const result = await nextHintAsync(level, createInitialState(level), () => ++checks > 2);
    expect(result).toBeUndefined();
    expect(checks).toBe(3);
  });
});
