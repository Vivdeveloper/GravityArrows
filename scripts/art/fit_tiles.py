"""Fits hand-made block art to the board's block footprint.

Run:  python3 scripts/art/fit_tiles.py      (needs Pillow)
Reads scripts/art/tiles/<name>.png, writes assets/images/tiles/<name>.png.

Board blocks are drawn in a grid, so every block image must fill exactly the same box, or
neighbouring blocks show gaps and uneven edges. Hand-made or AI-made art rarely does: this
crops each image to its visible outline and scales that into the same box generate_tiles.py
uses. Names found here are skipped by generate_tiles.py. See docs/art-and-sound.md.
"""
import os

from PIL import Image

HERE = os.path.dirname(__file__)
SRC = os.path.join(HERE, 'tiles')
OUT = os.path.join(HERE, '..', '..', 'assets', 'images', 'tiles')

W, H = 192, 276
# Visible outline of the generated blocks: 192x192 top face and cliff, leaving room for the shadow.
BOX = (3, 3, 190, 253)


def fit(name):
    img = Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA')
    outline = img.getchannel('A').point(lambda a: 255 if a > 128 else 0).getbbox()
    art = img.crop(outline).resize((BOX[2] - BOX[0], BOX[3] - BOX[1]), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(art, (BOX[0], BOX[1]))
    out.save(os.path.join(OUT, f'{name}.png'), optimize=True)


def hand_made():
    return sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.png')) if os.path.isdir(SRC) else []


if __name__ == '__main__':
    for name in hand_made():
        fit(name)
        print('fitted', name)
