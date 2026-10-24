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

## Gravity levels with bees

In gravity levels, everything falls when the player swipes. Bees fly after that fall, so a hero or crate that was resting on a bee can stay in the air until the next swipe. This is a rule of the game, not a bug: several stored solutions (levels 401 onward) use it, for example tapping the same direction again to drop one more tile. Changing it would mean regenerating and re-checking those levels.

## Stars and coins

- Each level is rated 1 to 3 stars by moves used against its par (`rateMoves` in `src/game/engine.ts`). The best rating is kept.
- Coins (`applyLevelResult` in `src/save/progress.ts`), in-game only, spent on skins:
  - `COINS_PER_STAR` (10) for each **new** star, so a first 3-star finish pays 30.
  - Replaying a finished level without beating its stars pays `REPLAY_BONUS` (5), **once per level per day** (local date), so level 1 can't be farmed for skins.
  - Otherwise nothing; Level Complete then says "More tomorrow!" or "Get more stars!" instead of "+0".

## Getting stuck

Some moves can make a level impossible (a crate jammed against a wall, a crack broken behind you). There is no "you lose" screen for kids. Instead:

- After each move, once the hero stops, `canStillWin` in `src/game/solver.ts` searches in the background (in small slices, cancelled by the next move) for any way to the portal.
- On walk levels without bees or spikes it searches crate pushes, not single steps: every spot the hero can walk to freely counts as one position (like Sokoban solvers). That keeps crate jams on 8×8 boards small enough to prove; a step-by-step search ran out of budget and missed them.
- It reports a dead end only when every reachable position was searched. If the search passes `DEAD_END_STATES` (20,000), it assumes the level can still be won, so it never shows a false "stuck". On such a big level (about 30 of them), later checks use a smaller budget (`DEAD_END_STATES_BIG`, 3,000) to save battery; a jam usually leaves few reachable positions, so it is still caught.
- A proven dead end shows **Oops, stuck!** with **Undo** and **Restart** (Android Back = Undo). This Undo goes back as many moves as needed to a position that can still be won: after a fast run the jam can be a few steps back. If it's found while the pause menu is open, it shows when the menu closes.
- The purple **Undo** button at the top right (where Restart used to be) goes back one move any time. Restart is in the pause menu, so one tap can't wipe a child's progress.
- The hint button says "Let's start again!" only when no way to win is left, and "Try another way, or undo!" when the level is too big to work out from where the player is.
- Background searches are cancelled when the player moves, undoes, restarts or leaves the level, and a search for one level can never add hints to another.
