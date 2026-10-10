/**
 * Solves the hand-made levels once and stores their shortest routes in
 * src/game/handmade-solutions.json, so hints are instant on phones (see docs/levels.md).
 * Run after editing a hand-made level: npm run solutions
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { getLevel, HANDMADE_COUNT } from '@/game/levels';
import { solve } from '@/game/solver';

const routes: Record<string, string> = {};
for (let id = 1; id <= HANDMADE_COUNT; id++) {
  const solution = solve(getLevel(id)!, 2_000_000);
  if (!solution) throw new Error(`Level ${id} has no solution`);
  routes[id] = solution.moves.map((d) => d[0]).join('');
}
writeFileSync(join(__dirname, '..', 'src', 'game', 'handmade-solutions.json'), JSON.stringify(routes, null, 1) + '\n');
console.log(`stored ${HANDMADE_COUNT} routes`);
