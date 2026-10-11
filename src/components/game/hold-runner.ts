import type { Direction } from '@/game/types';

export const MIN_SWIPE = 24;
/** Holding the finger down after a swipe keeps the hero running: first repeat after this… */
export const HOLD_DELAY_MS = 260;
/** …then one step every this many ms (or when a longer move, like an ice slide, has finished). */
export const REPEAT_MS = 150;

const swipeDirection = (dx: number, dy: number): Direction =>
  Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';

const farEnough = (dx: number, dy: number) => Math.max(Math.abs(dx), Math.abs(dy)) >= MIN_SWIPE;

/**
 * Turns a swipe (or a movement key) into moves: one move as soon as the swipe is recognised,
 * then (when repeat is on) more moves while the finger or key stays down, until it lifts or the
 * way is blocked.
 * `onSwipe` returns how long the move animates, or null when nothing moved. Its `held` flag is
 * true for steps made by keeping the finger or key down (running into a wall then is normal).
 */
export function createHoldRunner() {
  let onSwipe: (dir: Direction, held?: boolean) => number | null = () => null;
  let repeat = false;
  let onHoldRun: () => void = () => {};
  let held: Direction | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    held = null;
  };
  /** Schedules the next held step once the current move has finished animating. */
  const scheduleNext = (dir: Direction, delay: number, busy: number) => {
    timer = setTimeout(() => {
      if (held !== dir) return;
      const nextBusy = onSwipe(dir, true);
      if (nextBusy === null) return stop(); // blocked or level over: stop running
      // This step happened only because the finger is still down: the player is running fast.
      onHoldRun();
      scheduleNext(dir, REPEAT_MS, nextBusy);
    }, Math.max(delay, busy)); // wait for longer moves (ice slides, pads) to finish
  };
  const go = (dir: Direction) => {
    const busy = onSwipe(dir);
    if (busy === null || !repeat || held !== dir) return;
    scheduleNext(dir, HOLD_DELAY_MS, busy);
  };

  return {
    /** Called after every render so timers always use the latest game state. */
    configure(next: (dir: Direction, held?: boolean) => number | null, nextRepeat: boolean, nextOnHoldRun: () => void = () => {}) {
      onSwipe = next;
      repeat = nextRepeat;
      onHoldRun = nextOnHoldRun;
    },
    update(dx: number, dy: number) {
      if (held || !farEnough(dx, dy)) return;
      held = swipeDirection(dx, dy);
      go(held);
    },
    end(dx: number, dy: number) {
      // A very quick flick can end before any update arrives: still make the one move.
      if (!held && farEnough(dx, dy)) onSwipe(swipeDirection(dx, dy));
    },
    /** A movement key went down: same as a swipe in that direction, held until `release`. */
    press(dir: Direction) {
      if (held === dir) return;
      stop();
      held = dir;
      go(dir);
    },
    release(dir: Direction) {
      if (held === dir) stop();
    },
    stop,
  };
}
