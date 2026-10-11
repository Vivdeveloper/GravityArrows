import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { Direction } from '@/game/types';

import { createHoldRunner, HOLD_DELAY_MS, REPEAT_MS } from '../hold-runner';

describe('swipe and hold to keep running', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  /** A runner whose moves always succeed and animate for `busy` ms. */
  function setup(repeat = true, busy = 100) {
    const moves: Direction[] = [];
    const runner = createHoldRunner();
    runner.configure((dir) => {
      moves.push(dir);
      return busy;
    }, repeat);
    return { runner, moves };
  }

  it('moves as soon as the swipe is recognised, not when the finger lifts', () => {
    const { runner, moves } = setup();
    runner.update(10, 2); // too short
    expect(moves).toEqual([]);
    runner.update(30, 4);
    expect(moves).toEqual(['right']);
  });

  it('keeps running while the finger is held, then stops when it lifts', () => {
    const { runner, moves } = setup();
    runner.update(0, -40);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(moves).toEqual(['up', 'up']);
    jest.advanceTimersByTime(REPEAT_MS * 2);
    expect(moves).toHaveLength(4);
    runner.stop(); // finger lifted
    jest.advanceTimersByTime(REPEAT_MS * 5);
    expect(moves).toHaveLength(4);
  });

  it('stops repeating when the way is blocked (no bump spam)', () => {
    const runner = createHoldRunner();
    let calls = 0;
    runner.configure(() => (++calls < 3 ? 100 : null), true);
    runner.update(-40, 0);
    jest.advanceTimersByTime(5000);
    expect(calls).toBe(3);
  });

  it('does not repeat in gravity levels', () => {
    const { runner, moves } = setup(false);
    runner.update(0, 40);
    jest.advanceTimersByTime(5000);
    expect(moves).toEqual(['down']);
  });

  it('waits for a long move (like an ice slide) to finish before the next step', () => {
    const { runner, moves } = setup(true, 900);
    runner.update(40, 0);
    jest.advanceTimersByTime(HOLD_DELAY_MS + 100);
    expect(moves).toHaveLength(1);
    jest.advanceTimersByTime(900);
    expect(moves).toHaveLength(2);
  });

  it('uses the newest move handler for repeats (latest game state)', () => {
    const runner = createHoldRunner();
    const seen: string[] = [];
    runner.configure(() => (seen.push('old'), 50), true);
    runner.update(40, 0);
    runner.configure(() => (seen.push('new'), 50), true);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(seen).toEqual(['old', 'new']);
  });

  it('a very quick flick that ends before any update still moves once', () => {
    const { runner, moves } = setup();
    runner.end(0, 50);
    expect(moves).toEqual(['down']);
    jest.advanceTimersByTime(5000);
    expect(moves).toEqual(['down']); // a flick never repeats
  });

  it('reports a hold-run only for steps made by keeping the finger down', () => {
    const runner = createHoldRunner();
    let holdRuns = 0;
    runner.configure(() => 100, true, () => holdRuns++);
    runner.update(40, 0);
    expect(holdRuns).toBe(0); // the swipe itself is not a hold-run
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(holdRuns).toBe(1);
    runner.stop();
  });

  it('a movement key moves at once, keeps running while held and stops on release', () => {
    const { runner, moves } = setup();
    runner.press('left');
    expect(moves).toEqual(['left']);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(moves).toEqual(['left', 'left']);
    runner.release('left');
    jest.advanceTimersByTime(REPEAT_MS * 5);
    expect(moves).toHaveLength(2);
  });

  it('switching keys changes direction, and releasing the old key does not stop the new one', () => {
    const { runner, moves } = setup();
    runner.press('up');
    runner.press('right');
    runner.release('up');
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(moves).toEqual(['up', 'right', 'right']);
    runner.release('right');
  });

  it('marks steps made by holding, so a wall at the end of a run is not treated as a mistake', () => {
    const runner = createHoldRunner();
    const held: boolean[] = [];
    runner.configure((_dir, isHeld) => (held.push(!!isHeld), 100), true);
    runner.update(40, 0);
    jest.advanceTimersByTime(HOLD_DELAY_MS);
    expect(held).toEqual([false, true]);
    runner.stop();
  });
});
