# Levels

- **Levels 1–50** are hand-made in `src/game/levels.ts`.
- **Levels 51+** (1000 of them) are generated in `src/game/generated-levels.json`.

Each level has a mode: **walk** (each arrow moves the hero one tile and pushes crates) or **gravity** (each arrow points gravity that way and everything slides). Mechanics include stars, water, keys, switches, crates, ice, cracks, pads, spikes, springs and bees (see `src/game/types.ts`).

The game is for ages 4–9, so there are no teleporters: jumping across the map was too confusing for young players. Keep new mechanics just as easy to follow, where kids can see where they will end up before they move.

To regenerate the levels:

```bash
npx tsx scripts/generate-levels.ts          # all levels, uses every CPU core
npx tsx scripts/generate-levels.ts 51 75    # one range (prints JSON)
```

Generation is seeded by level id, so re-running gives the same levels. After changing one world's recipe, regenerate just that world's range and splice it into the JSON, so every other level (and players' saved stars on it) stays the same. Every level is proved solvable by the real solver (`src/game/solver.ts`), and `src/game/__tests__/levels.test.ts` checks this again.

## Stored solutions (hints)

Every level ships its shortest route, so the hint button answers instantly on phones:

- Generated levels store it in `generated-levels.json` (`s`).
- Hand-made levels store it in `src/game/handmade-solutions.json`. After editing a hand-made level, run `npm run solutions`; the tests fail if a stored route no longer wins in `par` moves.

When the player wanders off the route, `nextHintAsync` in `src/game/solver.ts` searches from where they are, pausing every few hundred states so the game keeps responding. Never call `solve()` for a whole level inside the app: on a slow phone it can freeze for seconds.

## Training levels (1–3)

The first three levels teach the controls with a coach hand on the board, until each level has been finished once (`TRAINING` in `src/app/play/[id].tsx`, `CoachHand` in `src/components/game/board.tsx`):

| Level | Lesson | Coach |
|---|---|---|
| 1 | Swipe to move | The hand swipes the next step from the hero for the first 3 moves |
| 2 | Keep swiping to run | The hand comes back after 3 seconds without a move |
| 3 | Swipe and hold to run fast | The hand swipes and stays down with a pulsing ring until the child does a hold-run, then "Super fast! 🚀" |

The hand always points along the level's stored shortest route (the hint system). Level 3 starts with three steps in a straight line so holding pays off; keep a straight run near the start if you redesign it.
