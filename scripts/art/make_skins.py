"""Makes extra skins by recolouring the six base comic portraits.

Run:  python3 scripts/art/make_skins.py      (needs Pillow)
Reads assets/images/avatars/{leo,mia,max,dino,kitty,robo}.jpg, writes the variants next to them.
"""
import colorsys
import os
import sys

from PIL import Image, ImageFilter

DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'images', 'avatars')

# Hue ranges are in degrees. Each base lists where its outfit lives (below outfit_y).
BASES = {
    'leo': {'outfit': [(345, 360), (0, 12)], 'outfit_sat': 0.45, 'outfit_y': 0.87},
    'mia': {'outfit': [(300, 345)], 'outfit_sat': 0.25, 'outfit_y': 0.70},
    'max': {'outfit': [(195, 235)], 'outfit_sat': 0.40, 'outfit_y': 0.0},
    'dino': {'outfit': [(75, 160)], 'outfit_sat': 0.30, 'outfit_y': 0.0},
    'kitty': {'outfit': [(15, 40)], 'outfit_sat': 0.55, 'outfit_y': 0.78},
    'robo': {'outfit': [(35, 60)], 'outfit_sat': 0.62, 'outfit_y': 0.0},
}

# Face and hair live in the upper part of these portraits.
HEAD_Y = 0.80

# Warm, saturated browns so darker skin looks rich rather than grey.
SKIN_TONES = {'tan': (226, 170, 124), 'brown': (184, 118, 72), 'deep': (140, 84, 50)}
HAIR_TONES = {'black': (46, 34, 30), 'blonde': (252, 214, 118), 'ginger': (204, 92, 40)}


def ramp(x, a, b):
    """0 below a, 1 above b, linear in between."""
    if x <= a:
        return 0.0
    if x >= b:
        return 1.0
    return (x - a) / (b - a)


def band(x, lo, hi, f):
    return ramp(x, lo - f, lo + f) * (1 - ramp(x, hi - f, hi + f))


def hue_in(deg, ranges, f=8):
    best = 0.0
    for a, b in ranges:
        for d in (deg, deg - 360, deg + 360):
            best = max(best, band(d, a, b, f))
    return best


def tint(target, v, ref, lo, hi, contrast=1.0):
    k = max(lo, min(hi, 1 + (v / ref - 1) * contrast))
    return tuple(int(max(0, min(255, c * k))) for c in target)


def recolor(base, out, outfit_hue=None, outfit_sat=None, outfit_val=None, hair=None, skin=None):
    cfg = BASES[base]
    img = Image.open(os.path.join(DIR, f'{base}.jpg')).convert('RGB')
    w, h = img.size
    # Measure colours on a smoothed copy so the paper texture doesn't make masks speckled.
    src = img.filter(ImageFilter.MedianFilter(5)).load()
    layers = []  # (mask, recoloured image) applied in order

    def layer(weight_fn, color_fn, smooth=False):
        mask = Image.new('L', (w, h), 0)
        col = img.copy()
        orig = img.load()
        mp, cp = mask.load(), col.load()
        for y in range(h):
            fy = y / h
            for x in range(w):
                r, g, b = src[x, y]
                hh, ss, vv = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                wgt = weight_fn(hh * 360, ss, vv, fy)
                if wgt > 0:
                    mp[x, y] = int(wgt * 255)
                    # shade from the original pixel so line art and highlights survive
                    r0, g0, b0 = orig[x, y]
                    cp[x, y] = color_fn(*colorsys.rgb_to_hsv(r0 / 255, g0 / 255, b0 / 255))
        if smooth:
            # Iron out the paper texture of the light original, which turns gritty when darkened.
            col = col.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
        # Solid regions with soft edges: drop speckles, then push weights to all-or-nothing.
        mask = mask.filter(ImageFilter.MedianFilter(7)).point(lambda v: 0 if v < 70 else 255 if v > 150 else (v - 70) * 255 // 80)
        layers.append((mask.filter(ImageFilter.GaussianBlur(1.2)), col))
        return mask

    if outfit_hue is not None or outfit_sat is not None or outfit_val is not None:
        def outfit_color(hh, ss, vv):
            if outfit_hue is not None:
                hh = outfit_hue / 360
            if outfit_sat is not None:
                ss = max(0.0, min(1.0, ss * outfit_sat))
            if outfit_val is not None:
                vv = max(0.0, min(1.0, vv * outfit_val))
            r, g, b = colorsys.hsv_to_rgb(hh, ss, vv)
            return int(r * 255), int(g * 255), int(b * 255)

        layer(lambda d, s_, v, fy: hue_in(d, cfg['outfit']) * ramp(s_, cfg['outfit_sat'] - 0.08, cfg['outfit_sat'] + 0.04)
              * ramp(v, 0.12, 0.2) * ramp(fy, cfg['outfit_y'] - 0.01, cfg['outfit_y'] + 0.01), outfit_color)

    hair_weight = lambda d, s_, v, fy: hue_in(d, [(8, 40)], 6) * ramp(s_, 0.32, 0.42) * band(v, 0.12, 0.68, 0.05) * (1 - ramp(fy, HEAD_Y - 0.02, HEAD_Y))
    if hair:
        layer(hair_weight, lambda hh, ss, vv: tint(HAIR_TONES[hair], vv, 0.45, 0.45, 1.6))
    if skin:
        # Face, ears, hands and rosy cheeks (but not the red tongue, whose hue is lower).
        layer(lambda d, s_, v, fy: hue_in(d, [(7, 40)], 6) * band(s_, 0.08, 0.6, 0.05) * ramp(v, 0.64, 0.74)
              * (1 - min(1.0, hair_weight(d, s_, v, fy) * 2)),
              lambda hh, ss, vv: tint(SKIN_TONES[skin], vv, 0.95, 0.62, 1.1, contrast=0.75), smooth=True)

    for mask, col in layers:
        img = Image.composite(col, img, mask)
    img.save(os.path.join(DIR, f'{out}.jpg'), quality=88, optimize=True, progressive=True)


VARIANTS = [
    # free friends
    ('leo', 'kofi', dict(outfit_hue=140, hair='black', skin='deep')),
    ('mia', 'zara', dict(outfit_hue=275, hair='black', skin='brown')),
    # Leo family
    ('leo', 'leo_blue', dict(outfit_hue=212)),
    ('leo', 'leo_green', dict(outfit_hue=125)),
    ('leo', 'leo_purple', dict(outfit_hue=270)),
    ('leo', 'leo_yellow', dict(outfit_hue=48, outfit_val=1.15)),
    ('leo', 'rory', dict(outfit_hue=190, hair='ginger')),
    ('leo', 'jay', dict(outfit_hue=28, hair='black', skin='tan')),
    # Mia family
    ('mia', 'mia_mint', dict(outfit_hue=160)),
    ('mia', 'mia_sun', dict(outfit_hue=48)),
    ('mia', 'mia_sky', dict(outfit_hue=205)),
    ('mia', 'lily', dict(outfit_hue=355, hair='blonde')),
    ('mia', 'ruby', dict(outfit_hue=120, hair='ginger')),
    ('mia', 'amara', dict(outfit_hue=180, hair='black', skin='deep')),
    # Max family
    ('max', 'sam', dict(outfit_hue=0)),
    ('max', 'eli', dict(outfit_hue=130)),
    ('max', 'theo', dict(outfit_hue=28)),
    ('max', 'malik', dict(outfit_hue=275, skin='deep')),
    ('max', 'max_gold', dict(outfit_hue=48, outfit_val=1.1)),
    # Dino family
    ('dino', 'dino_purple', dict(outfit_hue=275)),
    ('dino', 'dino_blue', dict(outfit_hue=205)),
    ('dino', 'dino_red', dict(outfit_hue=0)),
    ('dino', 'dino_pink', dict(outfit_hue=325)),
    ('dino', 'dino_orange', dict(outfit_hue=28)),
    ('dino', 'dino_gold', dict(outfit_hue=46, outfit_val=1.35)),  # video-only
    # Kitty family
    ('kitty', 'kitty_pink', dict(outfit_hue=330)),
    ('kitty', 'kitty_blue', dict(outfit_hue=205)),
    ('kitty', 'kitty_mint', dict(outfit_hue=150)),
    ('kitty', 'kitty_star', dict(outfit_hue=272)),     # video-only
    # Robo family
    ('robo', 'robo_red', dict(outfit_hue=0)),
    ('robo', 'robo_blue', dict(outfit_hue=210)),
    ('robo', 'robo_green', dict(outfit_hue=125)),
    ('robo', 'robo_pink', dict(outfit_hue=320)),
    ('robo', 'robo_silver', dict(outfit_sat=0.08, outfit_val=1.05)),
    ('robo', 'robo_teal', dict(outfit_hue=176)),       # video-only
]


if __name__ == '__main__':
    # Names on the command line remake only those skins: python3 scripts/art/make_skins.py kofi zara
    only = set(sys.argv[1:])
    for base, out, kw in VARIANTS:
        if only and out not in only:
            continue
        recolor(base, out, **kw)
        print('wrote', out)
