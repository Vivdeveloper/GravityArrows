# Art and sound

All generators need Python 3 with Pillow (`pip install pillow`), except the sounds, which need Node only.

| Output | Command | Source |
|---|---|---|
| App icons, splash, store graphics | `npm run icons` | `scripts/art/logo.png` |
| Board blocks (`assets/images/tiles/`) and board elements (`assets/images/elements/`) | `python3 scripts/art/generate_tiles.py` (`... generate_tiles.py water` for only the water rock) | Drawn in code |
| Backgrounds (`assets/images/backgrounds/`) | Hand-made | `scene_bg.jpg` (gameplay) from `scripts/art/scene_bg.png`; `home-scene.jpg` (home screen) |
| Skin portraits (`assets/images/avatars/`) | `python3 scripts/art/make_skins.py` (or `... make_skins.py kofi zara` for some) | `scripts/art/portraits/` |
| Sounds and music (`assets/sounds/`) | `npm run sounds` | Made in code |

## Image folders

| Folder | What goes there | Used in |
|---|---|---|
| `assets/images/tiles/` | Board blocks: grass, walls, ice, crack, arrow pads, spikes, spring, portal, button, gate | `TILES` in `src/components/game/tile-images.ts` |
| `assets/images/elements/` | Things that sit on the board: star, key, door, crate, bee, lily, lily pad, water rock | `SPRITES` in the same file (the door is `TILES.door`) |
| `assets/images/backgrounds/` | Full-screen backgrounds: gameplay (`scene_bg.jpg`) and home screen (`home-scene.jpg`) | `SCENERY` in the same file; `src/app/index.tsx` |
| `assets/images/avatars/` | Skin portraits (generated, see Skins below) | `src/game/skins.ts` |

Only images the code `require`s ship in the app. Keep large source art (PNG originals, backups, work in progress) in `scripts/art/`, not under `assets/`.

## Water

- Water is drawn and animated in code in `src/components/game/water.tsx`: one deep-blue gradient per lake, two layers of caustics (the light net on the bottom of a pool, `tiles/water_caustics.png`) drifting in different directions, flashing sun glints, pale shallows along the shore, and rocks and lilies bobbing in spreading ripples.
- Bottom-row lakes get a waterfall front face (falling streaks and mist), so they end level with the blocks' cliffs.
- The caustics and rocks (`water_rock.png`) come from `python3 scripts/art/generate_tiles.py water`. Rocks and lilies sit on about a quarter of water cells (`waterDecoration` in `water.tsx`).
- With Reduce Motion on, the water stands still.

## Skins

- Every file in `assets/images/avatars/` is generated; edit the sources in `scripts/art/portraits/` and rerun the script. Outputs are 512×512 JPGs after a clean-up pass (smooths JPEG blocks and paper grain, sharpens the outlines). Running it twice gives the same result because it always starts from the sources.
- Most skins are recolours of six base portraits (Leo, Mia, Max, Dino, Kitty, Robo, 384 px sources). Darker skin (Kofi, Zara, Malik, Jay) is repainted with a light-to-shadow colour gradient in `paint_skin`, so shading, mouths and outlines stay clean. Tones are in `SKIN_TONES` and match the hand-drawn Amara.
- Hand-drawn portraits (now Amara) live as large PNGs in `scripts/art/portraits/`. List the name in `HAND_DRAWN`; the script crops them square and saves them like the others. New art should be at least 1024 px square: it looks far sharper than the recolours. Don't put big PNGs in `assets/images/avatars/`: everything there ships in the app.

## Splash screen

There is one visible splash: the animated one in `src/components/animated-splash.tsx` (logo, sunburst, stars, progress bar). Android's own launch splash is only the blue background (`#3FA9F5`): `assets/images/splash-icon.png` is deliberately a transparent image. If it showed the logo, players saw it appear, vanish and come back, which looked like two splash screens. Keep the native background colour and the animated splash colour the same.

To keep the plain blue moment as short as possible:

- The logo is in place from the animated splash's first frame and then does a gravity hop. It never falls in from off-screen, which used to add half a second of empty blue.
- The native splash stays up until the logo image has loaded (at most `LOGO_WAIT_MS`, 0.8 s), so the hand-over goes straight from blue to the full scene.
- What's left is Android starting the app and loading the JavaScript: about 0.5 to 1.5 s in release builds.

Expo Go and development builds load the code from your computer first, so their blue screen is much longer. Judge the launch on a preview or production build.
