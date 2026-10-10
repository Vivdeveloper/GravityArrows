# Art and sound

All generators need Python 3 with Pillow (`pip install pillow`), except the sounds, which need Node only.

| Output | Command | Source |
|---|---|---|
| App icons, splash, store graphics | `npm run icons` | `scripts/art/logo.png` |
| Board tiles (`assets/images/tiles/`) | `python3 scripts/art/generate_tiles.py` | Drawn in code |
| Extra skins (`assets/images/avatars/`) | `python3 scripts/art/make_skins.py` | Recolours the six base portraits |
| Sounds and music (`assets/sounds/`) | `npm run sounds` | Made in code |

## Splash screen

There is one visible splash: the animated one in `src/components/animated-splash.tsx` (the logo drops in, stars, progress bar). Android's own launch splash is only the blue background (`#3FA9F5`): `assets/images/splash-icon.png` is deliberately a transparent image. If it showed the logo, players saw it appear, vanish and drop in again, which looked like two splash screens. Keep the native background colour and the animated splash colour the same.

Expo Go and development builds show their own loading screen first; only release builds (preview or production) show the real launch.
