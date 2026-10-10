"""Paints the comic-style board art (3D blocks, sprites, water, islands) as PNGs.

Run:  python3 scripts/art/generate_tiles.py      (needs Pillow: pip install pillow)
Writes to assets/images/tiles/.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'images', 'tiles')
SS = 3                      # supersampling factor
W = 192                     # final tile width (top face is W x W)
DEPTH = 64                  # visible cliff side below the top face
SHADOW = 20                 # soft shadow cast onto the water
INK = (19, 32, 46, 255)
LINE = 5                    # ink outline width at final size


def s(v):
    return int(round(v * SS))


def canvas(h=W + DEPTH + SHADOW, w=W):
    return Image.new('RGBA', (s(w), s(h)), (0, 0, 0, 0))


def finish(img, name):
    img = img.resize((img.width // SS, img.height // SS), Image.LANCZOS)
    img.save(os.path.join(OUT, f'{name}.png'), optimize=True)


def rrect(d, box, r, fill, outline=INK, width=LINE):
    d.rounded_rectangle([s(box[0]), s(box[1]), s(box[2]), s(box[3])], radius=s(r), fill=fill,
                        outline=outline, width=s(width) if outline else 0)


def shade(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c[:3]) + (255,)


def speckle(img, box, colors, n, rmin, rmax, seed):
    rnd = random.Random(seed)
    d = ImageDraw.Draw(img)
    for _ in range(n):
        x = rnd.uniform(box[0] + 10, box[2] - 10)
        y = rnd.uniform(box[1] + 10, box[3] - 10)
        r = rnd.uniform(rmin, rmax)
        d.ellipse([s(x - r), s(y - r * 0.8), s(x + r), s(y + r * 0.8)], fill=rnd.choice(colors))


def mask_round(size, box, r):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rounded_rectangle([s(box[0]), s(box[1]), s(box[2]), s(box[3])], radius=s(r), fill=255)
    return m


# ---------------------------------------------------------------- block parts

def side(img, color, kind='dirt', seed=0):
    """Cliff face under the top: dirt strata, stone bricks, ice or wood."""
    d = ImageDraw.Draw(img)
    # shadow on the water
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([s(8), s(W + DEPTH - 20), s(W - 2), s(W + DEPTH + SHADOW - 2)],
                                         radius=s(14), fill=(10, 40, 80, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(s(5))))
    rrect(d, (3, W * 0.45, W - 3, W + DEPTH - 4), 18, color)
    inner = Image.new('RGBA', img.size, (0, 0, 0, 0))
    di = ImageDraw.Draw(inner)
    rnd = random.Random(seed)
    top, bot = W * 0.5, W + DEPTH - 8
    if kind == 'dirt':
        for i, y in enumerate(range(int(W * 0.9), int(bot), 14)):
            di.line([s(8), s(y + rnd.uniform(-3, 3)), s(W - 8), s(y + rnd.uniform(-3, 3))], fill=shade(color, 0.82), width=s(4))
        for _ in range(9):
            x, y = rnd.uniform(16, W - 16), rnd.uniform(W + 6, bot - 6)
            r = rnd.uniform(4, 8)
            di.ellipse([s(x - r), s(y - r * 0.7), s(x + r), s(y + r * 0.7)], fill=shade(color, 1.18), outline=shade(color, 0.7), width=s(2))
    elif kind == 'stone':
        y = W + 2
        row = 0
        while y < bot:
            x = -20 if row % 2 else 0
            while x < W:
                rrect(di, (x + 6, y, x + 52, y + 18), 6, shade(color, rnd.uniform(1.05, 1.2)), outline=shade(color, 0.55), width=2.5)
                x += 50
            y += 21
            row += 1
    elif kind == 'ice':
        for _ in range(5):
            x = rnd.uniform(20, W - 20)
            di.line([s(x), s(W + 6), s(x + rnd.uniform(-14, 14)), s(bot)], fill=(255, 255, 255, 120), width=s(4))
    elif kind == 'wood':
        for x in range(30, W - 10, 32):
            di.line([s(x), s(W), s(x), s(bot)], fill=shade(color, 0.7), width=s(3))
    m = mask_round(img.size, (3 + LINE / 2, W * 0.45, W - 3 - LINE / 2, W + DEPTH - 4 - LINE / 2), 16)
    img.paste(inner, (0, 0), Image.composite(inner.split()[3], Image.new('L', img.size, 0), m))
    rrect(d, (3, W * 0.45, W - 3, W + DEPTH - 4), 18, None)


def top_face(img, color, seed=0, grass=False, texture='sand'):
    d = ImageDraw.Draw(img)
    box = (3, 3, W - 3, W - 3)
    rrect(d, box, 24, color)
    tex = Image.new('RGBA', img.size, (0, 0, 0, 0))
    td = ImageDraw.Draw(tex)
    # bevel: light top-left, dark bottom edge
    td.rounded_rectangle([s(10), s(10), s(W - 10), s(W - 10)], radius=s(18), outline=shade(color, 1.12), width=s(6))
    td.line([s(16), s(W - 12), s(W - 16), s(W - 12)], fill=shade(color, 0.85), width=s(7))
    if texture == 'sand':
        speckle(tex, box, [shade(color, 0.9), shade(color, 0.86), shade(color, 1.06)], 34, 2.5, 6, seed)
    if grass:
        gd = td
        gd.rounded_rectangle([s(3), s(3), s(W - 3), s(W * 0.32)], radius=s(24), fill=(98, 200, 62, 255))
        rnd = random.Random(seed + 5)
        x = 6
        while x < W - 10:
            w = rnd.uniform(16, 26)
            gd.pieslice([s(x), s(W * 0.32 - 16), s(x + w), s(W * 0.32 + 14)], 0, 180, fill=(98, 200, 62, 255))
            x += w - 4
        for _ in range(14):
            bx, by = rnd.uniform(14, W - 14), rnd.uniform(14, W * 0.3)
            gd.line([s(bx), s(by + 8), s(bx + rnd.uniform(-4, 4)), s(by - 4)], fill=(150, 230, 100, 255), width=s(3))
    m = mask_round(img.size, (3 + LINE / 2, 3 + LINE / 2, W - 3 - LINE / 2, W - 3 - LINE / 2), 22)
    img.paste(tex, (0, 0), Image.composite(tex.split()[3], Image.new('L', img.size, 0), m))
    rrect(d, box, 24, None)
    return d


def block(top_color, side_color, side_kind='dirt', seed=0, grass=False, texture='sand'):
    img = canvas()
    side(img, side_color, side_kind, seed)
    top_face(img, top_color, seed, grass, texture)
    return img


# ---------------------------------------------------------------- decorations on tops

def arrow(d, cx, cy, size, direction, color):
    pts = [(0, -1), (0.85, -0.05), (0.38, -0.05), (0.38, 0.85), (-0.38, 0.85), (-0.38, -0.05), (-0.85, -0.05)]
    ang = {'up': 0, 'right': 90, 'down': 180, 'left': 270}[direction]
    a = math.radians(ang)
    poly = []
    for x, y in pts:
        rx = x * math.cos(a) - y * math.sin(a)
        ry = x * math.sin(a) + y * math.cos(a)
        poly.append((s(cx + rx * size), s(cy + ry * size)))
    d.polygon(poly, fill=color, outline=INK, width=s(LINE))
    # highlight
    hl = [(poly[0][0] * 0.6 + poly[1][0] * 0.4, poly[0][1] * 0.6 + poly[1][1] * 0.4)]


def cobble_top(img, seed):
    """Grey cobblestones packed into the top face."""
    d = ImageDraw.Draw(img)
    rrect(d, (3, 3, W - 3, W - 3), 24, (88, 96, 110, 255))
    rnd = random.Random(seed)
    stones = [(40, 42, 34), (100, 36, 30), (156, 46, 30), (34, 104, 30), (92, 96, 32), (154, 110, 32),
              (46, 158, 30), (104, 156, 32), (158, 160, 28)]
    for cx, cy, r in stones:
        cx += rnd.uniform(-5, 5)
        cy += rnd.uniform(-5, 5)
        base = rnd.choice([(158, 166, 180), (146, 154, 168), (170, 176, 190)])
        pts = []
        for k in range(7):
            a = k / 7 * math.tau + rnd.uniform(-0.2, 0.2)
            rr = r * rnd.uniform(0.85, 1.05)
            pts.append((s(cx + math.cos(a) * rr), s(cy + math.sin(a) * rr * 0.92)))
        d.polygon(pts, fill=base + (255,), outline=INK, width=s(3.5))
        d.ellipse([s(cx - r * 0.55), s(cy - r * 0.6), s(cx - r * 0.05), s(cy - r * 0.3)], fill=(205, 212, 224, 255))
    rrect(d, (3, 3, W - 3, W - 3), 24, None)


def stud_ring(d, cx, cy, r, fill, ring):
    d.ellipse([s(cx - r), s(cy - r), s(cx + r), s(cy + r)], fill=fill, outline=INK, width=s(LINE))
    d.ellipse([s(cx - r * 0.62), s(cy - r * 0.62), s(cx + r * 0.62), s(cy + r * 0.62)], outline=ring, width=s(6))


def star_shape(cx, cy, R, r, rot=-90):
    pts = []
    for k in range(10):
        rad = R if k % 2 == 0 else r
        a = math.radians(rot + k * 36)
        pts.append((s(cx + math.cos(a) * rad), s(cy + math.sin(a) * rad)))
    return pts


# ---------------------------------------------------------------- sprites

def sprite_star():
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    d.ellipse([s(52), s(160), s(140), s(178)], fill=(0, 0, 0, 60))
    d.polygon(star_shape(96, 92, 80, 36), fill=(255, 206, 40, 255), outline=INK, width=s(LINE + 1))
    d.polygon(star_shape(96, 92, 58, 26), fill=(255, 226, 90, 255))
    d.line([s(70), s(64), s(88), s(48)], fill=(255, 255, 255, 230), width=s(8))
    return img


def sprite_key():
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    d.ellipse([s(50), s(158), s(150), s(176)], fill=(0, 0, 0, 60))
    gold, dark = (255, 200, 50, 255), (184, 121, 10, 255)
    d.ellipse([s(26), s(54), s(98), s(126)], fill=gold, outline=INK, width=s(LINE))
    d.ellipse([s(48), s(76), s(76), s(104)], fill=dark, outline=INK, width=s(3))
    d.rounded_rectangle([s(90), s(80), s(170), s(100)], radius=s(6), fill=gold, outline=INK, width=s(LINE))
    d.rectangle([s(140), s(96), s(156), s(124)], fill=gold, outline=INK, width=s(4))
    d.rectangle([s(116), s(96), s(130), s(116)], fill=gold, outline=INK, width=s(4))
    d.line([s(38), s(70), s(52), s(60)], fill=(255, 245, 200, 255), width=s(6))
    return img


def sprite_crate():
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([s(22), s(150), s(178), s(182)], radius=s(12), fill=(0, 0, 0, 70))
    rrect(d, (18, 64, 174, 176), 12, (150, 92, 42, 255))          # front
    rrect(d, (18, 14, 174, 92), 12, (214, 154, 85, 255))           # top
    for x in (60, 100, 140):
        d.line([s(x), s(70), s(x), s(172)], fill=(110, 64, 28, 255), width=s(4))
    d.line([s(30), s(26), s(162), s(80)], fill=(176, 116, 58, 255), width=s(10))
    d.line([s(162), s(26), s(30), s(80)], fill=(176, 116, 58, 255), width=s(10))
    rrect(d, (18, 14, 174, 92), 12, None)
    rrect(d, (30, 24, 162, 82), 6, None, width=3.5)
    return img


def sprite_bee():
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    d.ellipse([s(54), s(158), s(140), s(174)], fill=(0, 0, 0, 60))
    for wx in (62, 104):
        d.ellipse([s(wx), s(22), s(wx + 44), s(78)], fill=(225, 245, 255, 230), outline=INK, width=s(4))
    d.ellipse([s(36), s(60), s(160), s(146)], fill=(255, 205, 40, 255), outline=INK, width=s(LINE))
    for x in (76, 106):
        d.rounded_rectangle([s(x), s(62), s(x + 16), s(144)], radius=s(4), fill=INK)
    d.polygon([(s(158), s(96)), (s(182), s(104)), (s(158), s(112))], fill=INK)
    d.ellipse([s(44), s(84), s(62), s(102)], fill=(255, 255, 255, 255), outline=INK, width=s(3))
    d.ellipse([s(50), s(88), s(58), s(98)], fill=INK)
    d.line([s(56), s(64), s(42), s(36)], fill=INK, width=s(4))
    d.ellipse([s(36), s(28), s(48), s(40)], fill=INK)
    return img


def sprite_tree(scale=1.0):
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([s(84), s(110), s(108), s(176)], radius=s(6), fill=(122, 74, 42, 255), outline=INK, width=s(4))
    for (cx, cy, r, c) in [(96, 74, 56, (62, 160, 46)), (64, 92, 34, (74, 176, 54)), (130, 92, 34, (74, 176, 54)),
                           (96, 58, 38, (98, 200, 62))]:
        d.ellipse([s(cx - r), s(cy - r), s(cx + r), s(cy + r)], fill=c + (255,), outline=INK, width=s(4))
    d.ellipse([s(76), s(34), s(104), s(54)], fill=(160, 232, 110, 255))
    return img


# ---------------------------------------------------------------- water + islands

def water():
    size = 256
    img = Image.new('RGBA', (s(size), s(size)), (46, 143, 216, 255))
    d = ImageDraw.Draw(img)
    rnd = random.Random(7)
    for _ in range(18):
        x, y = rnd.uniform(0, size), rnd.uniform(0, size)
        w = rnd.uniform(18, 40)
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                d.arc([s(x + dx), s(y + dy), s(x + dx + w), s(y + dy + w * 0.5)], 200, 340,
                      fill=(130, 205, 250, 255), width=s(3))
    for _ in range(40):
        x, y = rnd.uniform(0, size), rnd.uniform(0, size)
        d.ellipse([s(x), s(y), s(x + 3), s(y + 3)], fill=(90, 176, 236, 255))
    img = img.resize((size, size), Image.LANCZOS)
    img.save(os.path.join(OUT, 'water.png'), optimize=True)


def island(blocks, trees, name):
    """A little floating island made of grass blocks, for the scenery around the board."""
    cols = max(c for c, _ in blocks) + 1
    rows = max(r for _, r in blocks) + 1
    tile = W
    top = tile // 2  # headroom so trees aren't clipped
    img = Image.new('RGBA', (cols * tile, top + rows * tile + DEPTH + SHADOW), (0, 0, 0, 0))
    g = block((236, 214, 160, 255), (152, 98, 52, 255), 'dirt', seed=3, grass=True)
    g = g.resize((g.width // SS, g.height // SS), Image.LANCZOS)
    for r in range(rows):
        for c in range(cols):
            if (c, r) in blocks:
                img.alpha_composite(g, (c * tile, top + r * tile))
    t = sprite_tree().resize((W, W), Image.LANCZOS)
    for (c, r) in trees:
        img.alpha_composite(t, (c * tile, top + r * tile - tile // 2))
    img = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
    img.save(os.path.join(OUT, f'{name}.png'), optimize=True)


# ---------------------------------------------------------------- lush grass blocks & obstacles

GRASS = (104, 196, 64, 255)
GRASS_LIGHT = (150, 226, 96, 255)
GRASS_DARK = (64, 150, 46, 255)


def grass_drips(d, seed):
    """Scalloped grass hanging over the top of the cliff side."""
    rnd = random.Random(seed + 99)
    x = 6
    while x < W - 12:
        w = rnd.uniform(18, 30)
        h = rnd.uniform(10, 20)
        d.pieslice([s(x), s(W - 3 - h), s(x + w), s(W - 3 + h)], 0, 180, fill=GRASS, outline=INK, width=s(3))
        x += w - 3


def grass_block(seed, flowers=True):
    img = canvas()
    side(img, (150, 96, 50, 255), 'dirt', seed)
    top_face(img, GRASS, seed, texture='plain')
    d = ImageDraw.Draw(img)
    rnd = random.Random(seed)
    for _ in range(26):
        x, y = rnd.uniform(18, W - 18), rnd.uniform(18, W - 22)
        c = rnd.choice([GRASS_LIGHT, GRASS_DARK])
        d.line([s(x - 4), s(y + 5), s(x), s(y - 5), s(x + 4), s(y + 5)], fill=c, width=s(3))
    if flowers:
        for _ in range(rnd.randint(1, 3)):
            x, y = rnd.uniform(26, W - 26), rnd.uniform(26, W - 30)
            petal = rnd.choice([(255, 255, 255, 255), (255, 220, 70, 255), (255, 140, 190, 255)])
            for a in range(5):
                ang = a / 5 * math.tau
                px, py = x + math.cos(ang) * 6, y + math.sin(ang) * 6
                d.ellipse([s(px - 5), s(py - 5), s(px + 5), s(py + 5)], fill=petal, outline=INK, width=s(1.5))
            d.ellipse([s(x - 4), s(y - 4), s(x + 4), s(y + 4)], fill=(255, 200, 40, 255))
    rrect(d, (3, 3, W - 3, W - 3), 24, None)
    grass_drips(d, seed)
    return img


def boulder(d, cx, cy, r, seed):
    rnd = random.Random(seed)
    pts = []
    for k in range(9):
        a = k / 9 * math.tau
        rr = r * rnd.uniform(0.86, 1.05)
        pts.append((s(cx + math.cos(a) * rr), s(cy + math.sin(a) * rr * 0.86)))
    d.ellipse([s(cx - r * 0.95), s(cy + r * 0.45), s(cx + r * 0.95), s(cy + r * 1.0)], fill=(40, 90, 30, 140))
    d.polygon(pts, fill=(128, 134, 146, 255), outline=INK, width=s(LINE))
    d.pieslice([s(cx - r * 0.8), s(cy - r * 0.75), s(cx + r * 0.5), s(cy + r * 0.3)], 180, 300, fill=(176, 182, 194, 255))
    d.line([s(cx + r * 0.1), s(cy - r * 0.3), s(cx + r * 0.35), s(cy + r * 0.1), s(cx + r * 0.2), s(cy + r * 0.4)],
           fill=INK, width=s(3))


def bush(d, cx, cy, r, seed):
    rnd = random.Random(seed)
    d.ellipse([s(cx - r), s(cy + r * 0.45), s(cx + r), s(cy + r)], fill=(40, 90, 30, 140))
    for (dx, dy, k, c) in [(-0.5, 0.15, 0.6, GRASS_DARK), (0.5, 0.15, 0.6, GRASS_DARK), (0, -0.2, 0.72, (84, 176, 56, 255)),
                           (-0.25, -0.35, 0.4, GRASS), (0.3, -0.3, 0.38, GRASS)]:
        rr = r * k
        d.ellipse([s(cx + dx * r - rr), s(cy + dy * r - rr), s(cx + dx * r + rr), s(cy + dy * r + rr)], fill=c, outline=INK, width=s(4))
    for _ in range(3):
        x, y = cx + rnd.uniform(-r * 0.6, r * 0.6), cy + rnd.uniform(-r * 0.5, r * 0.2)
        d.ellipse([s(x - 5), s(y - 5), s(x + 5), s(y + 5)], fill=(255, 255, 255, 255), outline=INK, width=s(1.5))
        d.ellipse([s(x - 2), s(y - 2), s(x + 2), s(y + 2)], fill=(255, 200, 40, 255))


def little_tree(d, cx, cy, r):
    d.ellipse([s(cx - r), s(cy + r * 0.6), s(cx + r), s(cy + r * 1.05)], fill=(40, 90, 30, 140))
    d.rounded_rectangle([s(cx - 9), s(cy), s(cx + 9), s(cy + r * 0.85)], radius=s(4), fill=(122, 74, 42, 255), outline=INK, width=s(4))
    for (dx, dy, k, c) in [(0, -0.35, 0.78, (62, 160, 46)), (-0.55, -0.05, 0.5, (74, 176, 54)), (0.55, -0.05, 0.5, (74, 176, 54)),
                           (0, -0.6, 0.5, (98, 200, 62))]:
        rr = r * k
        d.ellipse([s(cx + dx * r - rr), s(cy + dy * r - rr), s(cx + dx * r + rr), s(cy + dy * r + rr)], fill=c + (255,), outline=INK, width=s(4))
    d.ellipse([s(cx - r * 0.3), s(cy - r * 0.95), s(cx), s(cy - r * 0.7)], fill=(170, 236, 120, 255))


def sprite_lily():
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    for (cx, cy, r) in [(70, 110, 40), (134, 70, 26)]:
        d.pieslice([s(cx - r), s(cy - r * 0.7), s(cx + r), s(cy + r * 0.7)], 30, 360, fill=(86, 180, 70, 255), outline=INK, width=s(4))
        d.line([s(cx), s(cy), s(cx + r * 0.7), s(cy - r * 0.3)], fill=(60, 140, 50, 255), width=s(3))
    for a in range(6):
        ang = a / 6 * math.tau
        px, py = 70 + math.cos(ang) * 9, 102 + math.sin(ang) * 6
        d.ellipse([s(px - 7), s(py - 7), s(px + 7), s(py + 7)], fill=(255, 150, 200, 255), outline=INK, width=s(1.5))
    d.ellipse([s(64), s(96), s(76), s(108)], fill=(255, 220, 70, 255))
    return img


# ---------------------------------------------------------------- painted background

def cloud(d, cx, cy, w):
    for (dx, dy, k) in [(-0.3, 0.1, 0.32), (0.05, -0.12, 0.42), (0.38, 0.05, 0.3), (0, 0.18, 0.5)]:
        r = w * k
        d.ellipse([cx + dx * w - r, cy + dy * w - r * 0.75, cx + dx * w + r, cy + dy * w + r * 0.75],
                  fill=(255, 255, 255, 255), outline=(150, 200, 235, 255), width=4)


def bg_island(img, cx, top, w, seed, falls_to=None):
    d = ImageDraw.Draw(img)
    rnd = random.Random(seed)
    h = w * 0.55
    if falls_to:
        fx = cx + rnd.uniform(-w * 0.2, w * 0.2)
        fw = w * 0.16
        d.rectangle([fx - fw / 2, top + h * 0.5, fx + fw / 2, falls_to], fill=(206, 240, 255, 255))
        for i in range(4):
            x = fx - fw / 2 + fw * (i + 0.5) / 4
            d.line([x, top + h * 0.6, x, falls_to], fill=(150, 214, 248, 255), width=3)
        # foamy splash where it hits the lake
        for k in range(5):
            r = fw * rnd.uniform(0.35, 0.6)
            ox = fx + (k - 2) * fw * 0.35
            d.ellipse([ox - r, falls_to - r * 0.55, ox + r, falls_to + r * 0.45], fill=(240, 250, 255, 255))
    d.polygon([(cx - w / 2, top + 14), (cx + w / 2, top + 14), (cx + w * 0.3, top + h * 0.75), (cx, top + h),
               (cx - w * 0.32, top + h * 0.7)], fill=(150, 96, 50, 255), outline=INK, width=5)
    d.line([(cx - w * 0.3, top + h * 0.35), (cx + w * 0.25, top + h * 0.4)], fill=(118, 72, 36, 255), width=5)
    d.rounded_rectangle([cx - w / 2 - 6, top - 6, cx + w / 2 + 6, top + 26], radius=16, fill=GRASS, outline=INK, width=5)
    for _ in range(rnd.randint(1, 3)):
        tx = cx + rnd.uniform(-w * 0.35, w * 0.35)
        r = rnd.uniform(w * 0.1, w * 0.17)
        d.ellipse([tx - r, top - r * 1.6, tx + r, top + r * 0.2], fill=(70, 168, 52, 255), outline=INK, width=4)
        d.ellipse([tx - r * 0.5, top - r * 1.45, tx, top - r * 0.95], fill=(150, 226, 96, 255))


def scene_background():
    Wd, Hd = 900, 1600
    img = Image.new('RGBA', (Wd, Hd), (0, 0, 0, 255))
    d = ImageDraw.Draw(img)
    for y in range(Hd):
        t = min(1, y / (Hd * 0.42))
        c = tuple(int(a + (b - a) * t) for a, b in zip((70, 176, 250), (190, 234, 255)))
        d.line([(0, y), (Wd, y)], fill=c + (255,))
    lake = int(Hd * 0.36)
    for y in range(lake, Hd):
        t = (y - lake) / (Hd - lake)
        c = tuple(int(a + (b - a) * t) for a, b in zip((86, 186, 245), (36, 132, 214)))
        d.line([(0, y), (Wd, y)], fill=c + (255,))
    rnd = random.Random(11)
    for _ in range(90):
        x, y = rnd.uniform(0, Wd), rnd.uniform(lake + 10, Hd)
        w = rnd.uniform(20, 46)
        d.arc([x, y, x + w, y + w * 0.4], 200, 340, fill=(160, 220, 252, 255), width=3)
    for (cx, cy, w) in [(120, 120, 220), (760, 210, 200), (420, 60, 160), (60, 470, 170), (840, 520, 190)]:
        cloud(d, cx, cy, w)
    # far islands (pale), then near islands with waterfalls on the edges
    far = Image.new('RGBA', img.size, (0, 0, 0, 0))
    for (cx, top, w, seed) in [(300, 330, 120, 1), (620, 300, 100, 2), (470, 380, 80, 3)]:
        bg_island(far, cx, top, w, seed, falls_to=lake + 12)
    far.putalpha(far.split()[3].point(lambda a: int(a * 0.55)))
    img.alpha_composite(far)
    for (cx, top, w, seed) in [(70, 260, 210, 4), (840, 330, 200, 5), (40, 820, 190, 6), (870, 900, 180, 7),
                               (60, 1300, 210, 8), (850, 1350, 200, 9)]:
        falls = lake + 20 if top < lake else top + 260
        bg_island(img, cx, top, w, seed, falls_to=falls if seed % 2 == 0 else None)
    img.convert('RGB').save(os.path.join(OUT, 'scene_bg.jpg'), quality=86, optimize=True, progressive=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    SAND, SAND2 = (243, 220, 168, 255), (236, 210, 154, 255)
    DIRT, STONE = (166, 106, 56, 255), (110, 118, 132, 255)

    finish(block(SAND, DIRT, 'dirt', seed=1), 'floor_a')
    finish(block(SAND2, DIRT, 'dirt', seed=2), 'floor_b')

    img = canvas()
    side(img, STONE, 'stone', 5)
    cobble_top(img, 5)
    finish(img, 'wall')

    finish(block((196, 238, 255, 255), (96, 176, 226, 255), 'ice', seed=6, texture='plain'), 'ice_raw')
    ice = Image.open(os.path.join(OUT, 'ice_raw.png')).convert('RGBA')
    os.remove(os.path.join(OUT, 'ice_raw.png'))
    d = ImageDraw.Draw(ice)
    d.line([(40, 50), (90, 30)], fill=(255, 255, 255, 230), width=8)
    d.line([(60, 150), (150, 110)], fill=(255, 255, 255, 200), width=6)
    d.line([(120, 60), (100, 96), (130, 120)], fill=(140, 200, 235, 255), width=3)
    ice.save(os.path.join(OUT, 'ice.png'), optimize=True)

    img = block(SAND, DIRT, 'dirt', seed=7)
    d = ImageDraw.Draw(img)
    d.line([(s(40), s(30)), (s(70), s(80)), (s(56), s(110)), (s(96), s(150)), (s(90), s(178))], fill=INK, width=s(5))
    d.line([(s(70), s(80)), (s(120), s(70)), (s(150), s(40))], fill=INK, width=s(4))
    d.line([(s(96), s(150)), (s(140), s(140)), (s(168), s(160))], fill=INK, width=s(4))
    finish(img, 'crack')

    pad_colors = {'up': (47, 140, 235, 255), 'left': (240, 83, 63, 255), 'down': (76, 201, 76, 255), 'right': (142, 92, 240, 255)}
    for direction, color in pad_colors.items():
        img = block(SAND, DIRT, 'dirt', seed=8)
        arrow(ImageDraw.Draw(img), 96, 96, 66, direction, color)
        finish(img, f'pad_{direction}')

    for up in (True, False):
        img = canvas()
        side(img, STONE, 'stone', 9)
        top_face(img, (150, 158, 172, 255), 9, texture='plain')
        d = ImageDraw.Draw(img)
        for cx, cy in ((60, 60), (132, 60), (60, 132), (132, 132)):
            if up:
                d.polygon([(s(cx - 22), s(cy + 20)), (s(cx), s(cy - 34)), (s(cx + 22), s(cy + 20))],
                          fill=(226, 232, 242, 255), outline=INK, width=s(4))
                d.line([(s(cx - 6), s(cy + 10)), (s(cx), s(cy - 20))], fill=(255, 255, 255, 255), width=s(4))
            else:
                d.ellipse([s(cx - 16), s(cy - 10), s(cx + 16), s(cy + 12)], fill=(60, 66, 80, 255), outline=INK, width=s(3))
        finish(img, 'spikes_up' if up else 'spikes_down')

    img = block(SAND, DIRT, 'dirt', seed=10)
    d = ImageDraw.Draw(img)
    for i in range(4):
        y = 140 - i * 20
        d.line([(s(60), s(y)), (s(132), s(y - 10))], fill=(240, 83, 63, 255), width=s(9))
        d.line([(s(60), s(y)), (s(132), s(y - 10))], fill=INK, width=s(2))
    rrect(d, (44, 40, 148, 76), 16, (255, 206, 40, 255))
    d.line([(s(60), s(50)), (s(100), s(48))], fill=(255, 240, 160, 255), width=s(5))
    finish(img, 'spring')

    for active in (True, False):
        img = canvas()
        side(img, STONE, 'stone', 11)
        top_face(img, (122, 196, 236, 255) if active else (150, 176, 196, 255), 11, texture='plain')
        d = ImageDraw.Draw(img)
        if active:
            glow = Image.new('RGBA', img.size, (0, 0, 0, 0))
            ImageDraw.Draw(glow).ellipse([s(26), s(26), s(166), s(166)], fill=(140, 240, 255, 220))
            img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(s(10))))
            d = ImageDraw.Draw(img)
        stud_ring(d, 96, 96, 58, (40, 140, 230, 255) if active else (96, 128, 156, 255),
                  (190, 250, 255, 255) if active else (170, 190, 205, 255))
        d.ellipse([s(80), s(80), s(112), s(112)], fill=(255, 255, 255, 255) if active else (200, 214, 226, 255))
        finish(img, 'goal_on' if active else 'goal_off')

    for pressed in (False, True):
        img = block(SAND, DIRT, 'dirt', seed=12)
        d = ImageDraw.Draw(img)
        d.ellipse([s(40), s(70), s(152), s(150)], fill=(90, 96, 110, 255), outline=INK, width=s(LINE))
        top = 92 if pressed else 64
        d.ellipse([s(54), s(top), s(138), s(top + 56)], fill=(184, 53, 42, 255) if pressed else (240, 83, 63, 255),
                  outline=INK, width=s(LINE))
        d.ellipse([s(70), s(top + 8), s(96), s(top + 22)], fill=(255, 190, 180, 255))
        finish(img, 'button_down' if pressed else 'button_up')

    img = canvas()
    side(img, (100, 56, 194, 255), 'stone', 13)
    top_face(img, (142, 92, 240, 255), 13, texture='plain')
    d = ImageDraw.Draw(img)
    for x in (44, 80, 116, 152):
        rrect(d, (x - 8, 22, x + 8, 170), 6, (225, 214, 255, 255), width=3.5)
    rrect(d, (22, 84, 170, 104), 6, (225, 214, 255, 255), width=3.5)
    finish(img, 'gate_closed')

    img = block(SAND, DIRT, 'dirt', seed=14)
    d = ImageDraw.Draw(img)
    for x in (44, 80, 116, 152):
        d.rounded_rectangle([s(x - 8), s(84), s(x + 8), s(104)], radius=s(4), fill=(142, 92, 240, 160))
    finish(img, 'gate_open')

    img = canvas()
    side(img, (120, 70, 32, 255), 'wood', 15)
    top_face(img, (186, 116, 58, 255), 15, texture='plain')
    d = ImageDraw.Draw(img)
    for x in (52, 96, 140):
        d.line([(s(x), s(10)), (s(x), s(182))], fill=(140, 84, 40, 255), width=s(4))
    for y in (46, 146):
        rrect(d, (8, y - 9, 184, y + 9), 4, (92, 98, 115, 255), width=3)
    d.ellipse([s(76), s(70), s(116), s(110)], fill=(255, 200, 50, 255), outline=INK, width=s(4))
    d.rectangle([s(92), s(88), s(100), s(122)], fill=INK)
    finish(img, 'door')

    swirl_colors = {'1': (255, 95, 168), '2': (142, 92, 240), '3': (255, 159, 46), '4': (54, 194, 180)}
    for k, c in swirl_colors.items():
        img = block(SAND, DIRT, 'dirt', seed=16)
        d = ImageDraw.Draw(img)
        d.ellipse([s(30), s(30), s(162), s(162)], fill=shade(c + (255,), 0.75), outline=INK, width=s(LINE))
        d.ellipse([s(46), s(46), s(146), s(146)], fill=c + (255,))
        for i in range(3):
            a0 = i * 120
            d.arc([s(58), s(58), s(134), s(134)], a0, a0 + 80, fill=(255, 255, 255, 255), width=s(8))
        d.ellipse([s(86), s(86), s(106), s(106)], fill=(255, 255, 255, 255))
        finish(img, f'swirl_{k}')

    for name, fn in (('star', sprite_star), ('key', sprite_key), ('crate', sprite_crate), ('bee', sprite_bee)):
        finish(fn(), name)

    for i in range(3):
        finish(grass_block(20 + i, flowers=i != 1), f'grass_{i}')
    for i, kind in enumerate(('rock', 'bush', 'tree')):
        img = grass_block(30 + i, flowers=False)
        d = ImageDraw.Draw(img)
        if kind == 'rock':
            boulder(d, 96, 92, 62, 30 + i)
        elif kind == 'bush':
            bush(d, 96, 100, 68, 30 + i)
        else:
            little_tree(d, 96, 96, 64)
        finish(img, f'wall_{kind}')
    finish(sprite_lily(), 'lily')
    scene_background()
    print('tiles written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
