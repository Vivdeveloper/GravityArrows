import type { Level, LevelData, Mechanic, Position } from './types';

const KNOWN_TILES = new Set([
  '.', '#', '~', 'S', 'G', '*', 'k', 'D', 'b', 'X', 'x', '1', '2', '3', '4', 'C',
  'I', 'c', '^', 'v', '<', '>', '!', 'J', 'B',
]);

export function parseLevel(data: LevelData): Level {
  const rows = data.grid.length;
  const cols = data.grid[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error(`Level ${data.id}: empty grid`);

  const starts: Position[] = [];
  const goals: Position[] = [];
  const stars: Position[] = [];
  const keys: Position[] = [];
  const doors: Position[] = [];
  const buttons: Position[] = [];
  const gates: Position[] = [];
  const teleporters: Position[] = [];
  const crates: Position[] = [];
  const cracks: Position[] = [];
  const spikes: Position[] = [];
  const bees: Position[] = [];
  let hasIce = false;
  let hasPads = false;
  let hasSprings = false;
  const itemIndex = new Int16Array(rows * cols).fill(-1);
  const twinOf = new Int16Array(rows * cols).fill(-1);
  const portalCells = new Map<string, number[]>();
  let hasWater = false;

  const add = (list: Position[], row: number, col: number) => {
    itemIndex[row * cols + col] = list.length;
    list.push({ row, col });
  };

  data.grid.forEach((line, row) => {
    if (line.length !== cols) throw new Error(`Level ${data.id}: row ${row} has ${line.length} tiles, expected ${cols}`);
    for (let col = 0; col < cols; col++) {
      const ch = line[col];
      if (!KNOWN_TILES.has(ch)) throw new Error(`Level ${data.id}: unknown tile "${ch}" at ${row},${col}`);
      switch (ch) {
        case 'S': starts.push({ row, col }); break;
        case 'G': goals.push({ row, col }); break;
        case '*': add(stars, row, col); break;
        case 'k': add(keys, row, col); break;
        case 'D': add(doors, row, col); break;
        case 'b': add(buttons, row, col); break;
        case 'X':
        case 'x': add(gates, row, col); break;
        case 'C': add(crates, row, col); break;
        case '~': hasWater = true; break;
        case 'c': add(cracks, row, col); break;
        case '!': add(spikes, row, col); break;
        case 'B': add(bees, row, col); break;
        case 'I': hasIce = true; break;
        case 'J': hasSprings = true; break;
        case '^':
        case 'v':
        case '<':
        case '>': hasPads = true; break;
        case '1':
        case '2':
        case '3':
        case '4':
          add(teleporters, row, col);
          portalCells.set(ch, [...(portalCells.get(ch) ?? []), row * cols + col]);
          break;
      }
    }
  });

  if (starts.length !== 1) throw new Error(`Level ${data.id}: needs exactly one start, found ${starts.length}`);
  if (goals.length !== 1) throw new Error(`Level ${data.id}: needs exactly one goal, found ${goals.length}`);
  if (stars.length > 30 || keys.length > 30 || doors.length > 30 || cracks.length > 30) {
    throw new Error(`Level ${data.id}: too many items for bitmask state`);
  }
  for (const [digit, cells] of portalCells) {
    if (cells.length !== 2) throw new Error(`Level ${data.id}: teleporter ${digit} must appear exactly twice`);
    twinOf[cells[0]] = cells[1];
    twinOf[cells[1]] = cells[0];
  }

  const mechanics: Mechanic[] = [];
  if (stars.length) mechanics.push('stars');
  if (hasWater) mechanics.push('water');
  if (keys.length || doors.length) mechanics.push('keys');
  if (buttons.length || gates.length) mechanics.push('switches');
  if (teleporters.length) mechanics.push('teleporters');
  if (crates.length) mechanics.push('crates');
  if (data.mode === 'gravity') mechanics.push('gravity');
  if (hasIce) mechanics.push('ice');
  if (cracks.length) mechanics.push('cracks');
  if (hasPads) mechanics.push('pads');
  if (spikes.length) mechanics.push('spikes');
  if (hasSprings) mechanics.push('springs');
  if (bees.length) mechanics.push('bees');

  return {
    ...data,
    rows,
    cols,
    start: starts[0],
    goal: goals[0],
    stars,
    keys,
    doors,
    buttons,
    gates,
    teleporters,
    crates,
    cracks,
    spikes,
    bees,
    mechanics,
    itemIndex,
    twinOf,
  };
}
