export type Direction = 'up' | 'down' | 'left' | 'right';

export const DIRECTIONS: readonly Direction[] = ['up', 'left', 'down', 'right'];

export type Position = {
  row: number;
  col: number;
};

/**
 * `walk`: each arrow tap moves the hero exactly one tile; crates are pushed.
 * `gravity`: each arrow tap points gravity that way; the hero and every crate
 * slide until something stops them.
 */
export type GameMode = 'walk' | 'gravity';

export type Mechanic =
  | 'stars'
  | 'water'
  | 'keys'
  | 'switches'
  | 'teleporters'
  | 'crates'
  | 'gravity'
  | 'ice'
  | 'cracks'
  | 'pads'
  | 'spikes'
  | 'springs'
  | 'bees';

/**
 * Map legend:
 *   .  floor          #  wall (rock)       ~  water (blocks everything)
 *   S  start          G  goal portal       *  star
 *   k  key            D  locked door (uses one key)
 *   b  switch button  X  gate, closed at start   x  gate, open at start
 *   1-4  teleporter pairs (each digit appears exactly twice)
 *   C  crate (pushable in walk mode, falls with gravity in gravity mode)
 *   I  ice: in walk mode you keep sliding across it
 *   c  cracked floor: breaks into a hole once you step off it
 *   ^ v < >  arrow pads: push you the way they point
 *   !  spikes: pop up (blocking) on every 3rd move
 *   J  spring: in walk mode, bounces you over the next tile
 *   B  bee: buzzes left and right one tile per move and blocks the way
 */
export type LevelData = {
  id: number;
  name: string;
  mode: GameMode;
  grid: string[];
  /** Fewest moves that solve the level (checked by the solver tests). */
  par: number;
  /** Running out of moves before the goal means trying again. */
  movesLimit: number;
  /** A short tip shown when a level introduces something new. */
  intro?: string;
  /** Shortest solution as letters (u/d/l/r), stored for generated levels so tests can replay it. */
  solution?: string;
};

export type Level = LevelData & {
  rows: number;
  cols: number;
  start: Position;
  goal: Position;
  stars: Position[];
  keys: Position[];
  doors: Position[];
  buttons: Position[];
  gates: Position[];
  teleporters: Position[];
  crates: Position[];
  cracks: Position[];
  spikes: Position[];
  bees: Position[];
  mechanics: Mechanic[];
  /** For each cell (row * cols + col), the index of its item within its own list, or -1. */
  itemIndex: Int16Array;
  /** For each teleporter cell, the cell index of its twin, or -1. */
  twinOf: Int16Array;
};

export type Crate = Position & { id: number };

export type Bee = Position & { id: number; dir: 1 | -1 };

export type GameStatus = 'playing' | 'won' | 'out-of-moves';

export type GameState = {
  player: Position;
  crates: Crate[];
  bees: Bee[];
  /** Bitmask of cracked tiles that have broken into holes. */
  cracksBroken: number;
  /** Bitmask of collected stars (bit i = level.stars[i]). */
  starsCollected: number;
  /** Bitmask of keys picked up. */
  keysTaken: number;
  /** Bitmask of doors unlocked. */
  doorsOpened: number;
  /** Keys currently held. */
  keysHeld: number;
  /** Every switch press flips all gates. */
  gatesFlipped: boolean;
  /** Current gravity direction (gravity mode only; null until the first tap). */
  gravity: Direction | null;
  moves: number;
  status: GameStatus;
};

export type GameEvent =
  | 'move'
  | 'bump'
  | 'push'
  | 'star'
  | 'key'
  | 'door'
  | 'switch'
  | 'teleport'
  | 'ice'
  | 'pad'
  | 'crack'
  | 'jump'
  | 'win'
  | 'out-of-moves';

export type PathStep = Position & { teleport?: boolean; jump?: boolean };

export type MoveResult = {
  state: GameState;
  moved: boolean;
  events: GameEvent[];
  /** Tiles the hero passed through, in order (excluding the starting tile). */
  path: PathStep[];
};
