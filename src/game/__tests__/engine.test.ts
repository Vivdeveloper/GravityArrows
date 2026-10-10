import { describe, expect, it } from '@jest/globals';

import { createInitialState, move, rateMoves } from '../engine';
import { parseLevel } from '../parse';
import type { Direction, GameMode, GameState, Level } from '../types';

function make(grid: string[], mode: GameMode = 'walk', movesLimit = 99, par = 1): Level {
  return parseLevel({ id: 1, name: 'test', mode, grid, par, movesLimit });
}

function play(level: Level, dirs: Direction[], state: GameState = createInitialState(level)) {
  let s = state;
  const events: string[] = [];
  for (const d of dirs) {
    const r = move(level, s, d);
    events.push(...r.events);
    s = r.state;
  }
  return { state: s, events };
}

describe('walk mode movement', () => {
  const level = make([
    'S.#',
    '...',
    '..G',
  ]);

  it('moves exactly one tile per tap', () => {
    const { state } = play(level, ['right']);
    expect(state.player).toEqual({ row: 0, col: 1 });
    expect(state.moves).toBe(1);
  });

  it('blocks walls without spending a move', () => {
    const r = move(level, play(level, ['right']).state, 'right');
    expect(r.moved).toBe(false);
    expect(r.events).toEqual(['bump']);
    expect(r.state.moves).toBe(1);
    expect(r.state.player).toEqual({ row: 0, col: 1 });
  });

  it('blocks the edge of the maze', () => {
    for (const dir of ['up', 'left'] as const) {
      const r = move(level, createInitialState(level), dir);
      expect(r.moved).toBe(false);
      expect(r.state.player).toEqual({ row: 0, col: 0 });
    }
  });

  it('blocks water', () => {
    const water = make(['S~G']);
    expect(move(water, createInitialState(water), 'right').moved).toBe(false);
  });

  it('never mutates the previous state', () => {
    const start = createInitialState(level);
    const snapshot = JSON.stringify(start);
    play(level, ['right', 'down', 'down', 'right'], start);
    expect(JSON.stringify(start)).toBe(snapshot);
  });
});

describe('stars and the goal', () => {
  const level = make(['S*G']);

  it('collects a star when landing on it', () => {
    const { state, events } = play(level, ['right']);
    expect(state.starsCollected).toBe(1);
    expect(events).toContain('star');
  });

  it('only completes the level after every star is collected', () => {
    const noStarFirst = make([
      'S.G',
      '*..',
    ]);
    const early = play(noStarFirst, ['right', 'right']);
    expect(early.state.status).toBe('playing');
    const done = play(noStarFirst, ['down', 'up', 'right', 'right']);
    expect(done.state.status).toBe('won');
    expect(done.events).toContain('win');
  });

  it('wins straight away when the last star is on the way', () => {
    const { state } = play(level, ['right', 'right']);
    expect(state.status).toBe('won');
    expect(state.moves).toBe(2);
  });

  it('ignores input after winning', () => {
    const won = play(level, ['right', 'right']).state;
    const r = move(level, won, 'left');
    expect(r.moved).toBe(false);
    expect(r.state).toBe(won);
  });
});

describe('restart', () => {
  it('returns the level to its starting state', () => {
    const level = make(['Sk*D.G', 'C.....', '......']);
    const played = play(level, ['right', 'right', 'down']).state;
    expect(played.moves).toBeGreaterThan(0);
    const fresh = createInitialState(level);
    expect(fresh.player).toEqual(level.start);
    expect(fresh.moves).toBe(0);
    expect(fresh.starsCollected).toBe(0);
    expect(fresh.keysHeld).toBe(0);
    expect(fresh.crates).toEqual([{ id: 0, row: 1, col: 0 }]);
    expect(fresh.status).toBe('playing');
  });
});

describe('move limit', () => {
  it('runs out of moves at the limit', () => {
    const level = make(['S...*G'], 'walk', 3);
    const { state, events } = play(level, ['right', 'right', 'right']);
    expect(state.status).toBe('out-of-moves');
    expect(events).toContain('out-of-moves');
  });

  it('a winning final move beats the limit', () => {
    const level = make(['S*G'], 'walk', 2);
    expect(play(level, ['right', 'right']).state.status).toBe('won');
  });
});

describe('keys and doors', () => {
  const level = make(['SkDG']);

  it('picks up a key and spends it on a door', () => {
    const afterKey = play(level, ['right']);
    expect(afterKey.state.keysHeld).toBe(1);
    expect(afterKey.events).toContain('key');
    const through = play(level, ['right', 'right']);
    expect(through.state.keysHeld).toBe(0);
    expect(through.events).toContain('door');
    expect(through.state.player).toEqual({ row: 0, col: 2 });
  });

  it('a locked door blocks without a key', () => {
    const noKey = make(['SDG']);
    expect(move(noKey, createInitialState(noKey), 'right').moved).toBe(false);
  });

  it('an opened door stays open', () => {
    const back = play(level, ['right', 'right', 'left', 'right']);
    expect(back.state.player).toEqual({ row: 0, col: 2 });
    expect(back.state.keysHeld).toBe(0);
  });
});

describe('switches and gates', () => {
  const level = make([
    'SbX.G',
    '..x..',
  ]);

  it('closed gates block and open gates allow passage', () => {
    const s = createInitialState(level);
    expect(move(level, { ...s, player: { row: 0, col: 1 } }, 'right').moved).toBe(false);
    expect(move(level, { ...s, player: { row: 1, col: 1 } }, 'right').moved).toBe(true);
  });

  it('a button flips every gate', () => {
    const { state, events } = play(level, ['right']);
    expect(events).toContain('switch');
    expect(state.gatesFlipped).toBe(true);
    expect(move(level, state, 'right').moved).toBe(true);
    expect(move(level, { ...state, player: { row: 1, col: 1 } }, 'right').moved).toBe(false);
  });
});

describe('teleporters', () => {
  it('zaps to the matching teleporter', () => {
    const level = make([
      'S1.',
      '##.',
      '.1G',
    ]);
    const r = move(level, createInitialState(level), 'right');
    expect(r.events).toContain('teleport');
    expect(r.state.player).toEqual({ row: 2, col: 1 });
    expect(r.path).toEqual([
      { row: 0, col: 1 },
      { row: 2, col: 1, teleport: true },
    ]);
  });
});

describe('crates in walk mode', () => {
  it('pushes a crate onto empty ground', () => {
    const level = make(['SC..G']);
    const r = move(level, createInitialState(level), 'right');
    expect(r.events).toContain('push');
    expect(r.state.crates[0]).toMatchObject({ row: 0, col: 2 });
    expect(r.state.player).toEqual({ row: 0, col: 1 });
  });

  it('cannot push a crate into a wall, another crate, water or an item', () => {
    for (const grid of ['SC#', 'SCC.', 'SC~', 'SC*G']) {
      const level = make([grid + (grid.includes('G') ? '' : 'G')]);
      expect(move(level, createInitialState(level), 'right').moved).toBe(false);
    }
  });
});

describe('gravity mode', () => {
  it('slides until blocked and counts one move', () => {
    const level = make(['S...#', '....G'], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 0, col: 3 });
    expect(r.state.moves).toBe(1);
    expect(r.state.gravity).toBe('right');
    expect(r.path).toHaveLength(3);
  });

  it('collects stars passed while sliding', () => {
    const level = make(['S.*.', '...G'], 'gravity');
    const { state } = play(level, ['right']);
    expect(state.starsCollected).toBe(1);
    expect(state.player).toEqual({ row: 0, col: 3 });
  });

  it('stops on the goal once all stars are collected', () => {
    const level = make(['S*G.'], 'gravity');
    const { state } = play(level, ['right']);
    expect(state.status).toBe('won');
    expect(state.player).toEqual({ row: 0, col: 2 });
  });

  it('slides over the goal while stars are missing', () => {
    const level = make(['S.G.', '*...'], 'gravity');
    const { state } = play(level, ['right']);
    expect(state.status).toBe('playing');
    expect(state.player).toEqual({ row: 0, col: 3 });
  });

  it('does not count a tap that moves nothing', () => {
    const level = make(['S#', '.G'], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.moved).toBe(false);
    expect(r.state.moves).toBe(0);
  });

  it('crates fall with gravity and stop the hero', () => {
    const level = make([
      'S..',
      '.C.',
      '..G',
    ], 'gravity');
    const down = move(level, createInitialState(level), 'down');
    expect(down.state.crates[0]).toMatchObject({ row: 2, col: 1 });
    expect(down.state.player).toEqual({ row: 2, col: 0 });
    // Sliding right now stops against the fallen crate.
    const right = move(level, down.state, 'right');
    expect(right.moved).toBe(false);
  });

  it('a crate ahead moves first so the hero can follow', () => {
    const level = make(['SC..', '...G'], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.crates[0]).toMatchObject({ row: 0, col: 3 });
    expect(r.state.player).toEqual({ row: 0, col: 2 });
  });

  it('keeps sliding after a teleporter', () => {
    const level = make([
      'S1.#',
      '#..#',
      '.1.G',
    ], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.events).toContain('teleport');
    expect(r.state.status).toBe('won');
  });

  it('never hangs on a teleporter loop', () => {
    // Sliding right: enter the right swirl, pop out of the left one, slide into the right one again...
    const level = make(['.1S1', '...G'], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.moved).toBe(true);
    expect(r.state.status).toBe('playing');
  });

  it('walk and gravity rules stay separate', () => {
    const grid = ['S...', '...G'];
    expect(move(make(grid, 'walk'), createInitialState(make(grid, 'walk')), 'right').state.player.col).toBe(1);
    expect(move(make(grid, 'gravity'), createInitialState(make(grid, 'gravity')), 'right').state.player.col).toBe(3);
  });
});

describe('ice', () => {
  it('keeps sliding across ice in walk mode until something stops you', () => {
    const level = make(['SII.#G']);
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 0, col: 3 });
    expect(r.state.moves).toBe(1);
    expect(r.events).toContain('ice');
  });

  it('stops on ice when blocked', () => {
    const level = make(['SI#', '..G']);
    expect(move(level, createInitialState(level), 'right').state.player).toEqual({ row: 0, col: 1 });
  });
});

describe('cracked tiles', () => {
  it('break after you step off and then block the way', () => {
    const level = make(['Sc.', '..G']);
    const there = play(level, ['right', 'right']);
    expect(there.events).toContain('crack');
    expect(move(level, there.state, 'left').moved).toBe(false);
  });
});

describe('arrow pads', () => {
  it('push you the way they point', () => {
    const level = make(['S>..', '...G']);
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 0, col: 2 });
    expect(r.events).toContain('pad');
  });

  it('chain into each other', () => {
    const level = make(['Sv..', '.>..', '...G']);
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 1, col: 2 });
  });

  it('redirect a gravity slide', () => {
    const level = make(['S.v.', '....', '..#G'], 'gravity');
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 1, col: 2 });
  });
});

describe('spikes', () => {
  const level = make(['S!G']);

  it('are down on most moves so you can pass', () => {
    expect(move(level, createInitialState(level), 'right').moved).toBe(true);
  });

  it('pop up on every 3rd move, so you wait by stepping away and back', () => {
    const level2 = make(['S..!G', '.....']);
    const s = play(level2, ['right', 'right']).state;
    expect(move(level2, s, 'right').moved).toBe(false);
    const later = play(level2, ['down', 'up'], s).state;
    expect(later.player).toEqual({ row: 0, col: 2 });
    expect(move(level2, later, 'right').moved).toBe(true);
  });
});

describe('springs', () => {
  it('bounce you over the next tile, even water', () => {
    const level = make(['SJ~.G']);
    const r = move(level, createInitialState(level), 'right');
    expect(r.state.player).toEqual({ row: 0, col: 3 });
    expect(r.events).toContain('jump');
    expect(r.path[r.path.length - 1]).toMatchObject({ jump: true });
  });

  it('do nothing when the landing tile is blocked', () => {
    const level = make(['SJ.#', '...G']);
    expect(move(level, createInitialState(level), 'right').state.player).toEqual({ row: 0, col: 1 });
  });
});

describe('bees', () => {
  it('buzz one tile per move and turn around at walls', () => {
    const level = make(['S...', '#B.#', '...G']);
    let s = createInitialState(level);
    expect(s.bees[0]).toMatchObject({ row: 1, col: 1, dir: 1 });
    s = move(level, s, 'right').state;
    expect(s.bees[0]).toMatchObject({ col: 2 });
    s = move(level, s, 'right').state;
    expect(s.bees[0]).toMatchObject({ col: 1, dir: -1 });
  });

  it('block the hero', () => {
    const level = make(['SB#', '..G']);
    expect(move(level, createInitialState(level), 'right').moved).toBe(false);
  });
});

describe('star rating', () => {
  const level = make(['S.G'], 'walk', 20, 10);

  it('gives 3 stars at par, 2 in the first half of spare moves, else 1', () => {
    expect(rateMoves(level, 10)).toBe(3);
    expect(rateMoves(level, 15)).toBe(2);
    expect(rateMoves(level, 16)).toBe(1);
  });
});

describe('level parsing', () => {
  it('rejects broken maps', () => {
    expect(() => make(['..G'])).toThrow(/start/);
    expect(() => make(['S..'])).toThrow(/goal/);
    expect(() => make(['S1G'])).toThrow(/teleporter/);
    expect(() => make(['S.G', '..'])).toThrow(/row 1/);
    expect(() => make(['S?G'])).toThrow(/unknown tile/);
  });

  it('derives start, goal, items and mechanics from the map', () => {
    const level = make(['S*kD', 'b1X1', 'C~.G']);
    expect(level.start).toEqual({ row: 0, col: 0 });
    expect(level.goal).toEqual({ row: 2, col: 3 });
    expect(level.stars).toEqual([{ row: 0, col: 1 }]);
    expect(level.mechanics).toEqual(['stars', 'water', 'keys', 'switches', 'teleporters', 'crates']);
    expect(make(['SIc>!JBG']).mechanics).toEqual(['ice', 'cracks', 'pads', 'spikes', 'springs', 'bees']);
  });
});
