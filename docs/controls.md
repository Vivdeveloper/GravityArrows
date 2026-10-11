# Controls

How players move the hero. The input code lives in `src/components/game/hold-runner.ts` (shared by touch and keyboard) and `src/input/arrow-keys.ts`.

## Touch

- **Swipe** on the board to move one step (walk levels) or to slide or flip gravity (other modes).
- **Swipe and hold** (walk levels only): the hero keeps running in that direction until the finger lifts or the way is blocked. Timing is in `hold-runner.ts` (`HOLD_DELAY_MS`, `REPEAT_MS`).
- Levels 1 to 3 teach this with the coach hand (see [levels.md](levels.md)).

## Keyboard

For Chromebooks and phones or tablets with a Bluetooth or USB keyboard:

- **Arrow keys** or **W A S D** move, exactly like a swipe.
- **Holding** a key keeps running, like swipe and hold. Releasing it stops.
- Other keys are left to Android, so Back still works.

How it works:

- Android uses a small local native module, `modules/arrow-keys/` (Kotlin, linked automatically). It adds an invisible 1×1 view that holds keyboard focus and handles only the movement keys. It must *keep* them: if they were passed on, Android would use the arrows to move focus between buttons, and after one press the game would stop receiving keys.
- Web previews listen to `keydown`/`keyup` on the window.
- Expo Go doesn't contain the native module, so keyboard control is off there. Use a development or preview build to test it.
- Keys only move the hero while the play screen is open and no overlay (pause, tips, level complete) is showing.
- Tab and Enter still work on popup buttons: when focus moves to a button the game lets it go, and takes keyboard focus back when play resumes (no popup open). A held key is released whenever focus or the app goes away, so the hero never keeps running by itself. Ctrl, Alt and Meta shortcuts are ignored.

## Undo

The purple button at the top right undoes the last move (it's greyed out before the first move). See [levels.md](levels.md) → Getting stuck.

Testing on an Android emulator: `adb shell input keyevent DPAD_RIGHT` (or `DPAD_UP`, `DPAD_DOWN`, `DPAD_LEFT`).
