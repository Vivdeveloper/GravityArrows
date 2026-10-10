# Art and sound

All generators need Python 3 with Pillow (`pip install pillow`), except the sounds, which need Node only.

| Output | Command | Source |
|---|---|---|
| App icons, splash, store graphics | `npm run icons` | `scripts/art/logo.png` |
| Board tiles (`assets/images/tiles/`) | `python3 scripts/art/generate_tiles.py` | Drawn in code |
| Extra skins (`assets/images/avatars/`) | `python3 scripts/art/make_skins.py` | Recolours the six base portraits |
| Sounds and music (`assets/sounds/`) | `npm run sounds` | Made in code |
