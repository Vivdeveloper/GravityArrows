"""Paints the comic-style board art (3D blocks, sprites, islands) as PNGs.

Run:  python3 scripts/art/generate_tiles.py        (needs Pillow: pip install pillow)
      python3 scripts/art/generate_tiles.py water  (only the water caustics and rock)
Writes board blocks to assets/images/tiles/ and sprites and the door (star, key, door, crate, bee, lily, water rock)
to assets/images/elements/.
"""
import math
import os
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

IMAGES = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'images')
OUT = os.path.join(IMAGES, 'tiles')
ELEMENTS = os.path.join(IMAGES, 'elements')
BACKGROUNDS = os.path.join(IMAGES, 'backgrounds')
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


# Blocks with hand-made art in scripts/art/tiles/ are written by fit_tiles.py instead.
HAND_MADE = os.path.join(os.path.dirname(__file__), 'tiles')


def finish(img, name, folder=OUT):
    if folder == OUT and os.path.exists(os.path.join(HAND_MADE, f'{name}.png')):
        return
    img = img.resize((img.width // SS, img.height // SS), Image.LANCZOS)
    img.save(os.path.join(folder, f'{name}.png'), optimize=True)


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
    star = Image.new('L', img.size, 0)
    ImageDraw.Draw(star).polygon(star_shape(96, 92, 80, 36), fill=255)
    fill_mask(img, star, (255, 214, 40, 255))
    # comic two-tone: the lower-right half of the star sits in shadow
    clipped(img, star, lambda dd: dd.polygon([(s(200), s(-20)), (s(200), s(200)), (s(-20), s(200))], fill=(246, 168, 22, 255)))
    d = ImageDraw.Draw(img)
    d.polygon(star_shape(96, 92, 80, 36), outline=INK, width=s(LINE + 1))
    shine(d, [(62, 92), (70, 74), (84, 62)], width=7)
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
    body = ellipse_mask(img.size, (36, 60, 160, 146))
    fill_mask(img, body, (255, 210, 40, 255))
    clipped(img, body, lambda dd: dd.ellipse([s(30), s(112), s(190), s(200)], fill=(240, 164, 20, 255)))
    # stripes stay inside the body
    clipped(img, body, lambda dd: [dd.rectangle([s(x), s(50), s(x + 16), s(160)], fill=INK) for x in (76, 106)])
    d = ImageDraw.Draw(img)
    d.ellipse([s(36), s(60), s(160), s(146)], outline=INK, width=s(LINE))
    d.line([(s(130), s(74)), (s(144), s(84))], fill=SHINE, width=s(5))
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


# ---------------------------------------------------------------- comic grass blocks & obstacles
#
# Everything below follows one comic look: flat colour, hard-edged cel shading (no blur),
# halftone dots in the shadows, white shine marks and a thick ink outline round every shape.

GRASS = (104, 196, 64, 255)
GRASS_LIGHT = (150, 226, 96, 255)
GRASS_DARK = (64, 150, 46, 255)
SHINE = (255, 255, 255, 255)


def grass_drips(d, seed):
    """Scalloped grass hanging over the top of the cliff side."""
    rnd = random.Random(seed + 99)
    x = 6
    while x < W - 12:
        w = rnd.uniform(18, 30)
        h = rnd.uniform(10, 20)
        d.pieslice([s(x), s(W - 3 - h), s(x + w), s(W - 3 + h)], 0, 180, fill=GRASS, outline=INK, width=s(3))
        x += w - 3


def clipped(img, mask, draw_fn, blur=0):
    """Paints shading that stays inside `mask` (e.g. a leaf clump)."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    if blur:
        layer = layer.filter(ImageFilter.GaussianBlur(s(blur)))
    alpha = Image.composite(layer.split()[3], Image.new('L', img.size, 0), mask)
    layer.putalpha(alpha)
    img.alpha_composite(layer)


def ellipse_mask(size, box):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).ellipse([s(box[0]), s(box[1]), s(box[2]), s(box[3])], fill=255)
    return m


def blobs_mask(size, blobs):
    """Union of ellipses given as (cx, cy, rx, ry) — a tree crown."""
    m = Image.new('L', size, 0)
    d = ImageDraw.Draw(m)
    for cx, cy, rx, ry in blobs:
        d.ellipse([s(cx - rx), s(cy - ry), s(cx + rx), s(cy + ry)], fill=255)
    return m


def fill_mask(img, mask, color):
    img.paste(Image.new('RGBA', img.size, color), (0, 0), mask)


def ink_outline(img, mask, width=LINE):
    """Inks the outer contour of a filled shape, like a comic artist's outline."""
    k = max(3, int(s(width) / 2) * 2 + 1)
    grown = mask.filter(ImageFilter.MaxFilter(k))
    fill_mask(img, ImageChops.subtract(grown, mask.filter(ImageFilter.MinFilter(k))), INK)


def halftone(img, mask, color, spacing=9, r=2.2):
    """Comic-book halftone dots, only inside `mask`."""
    def dots(d):
        for row, y in enumerate(range(0, img.height, s(spacing))):
            off = s(spacing) // 2 if row % 2 else 0
            for x in range(-off, img.width, s(spacing)):
                d.ellipse([x - s(r), y - s(r), x + s(r), y + s(r)], fill=color)
    clipped(img, mask, dots)


def shine(d, pts, width=6):
    """A white comic glint: a short curved stroke plus a dot."""
    d.line([(s(x), s(y)) for x, y in pts], fill=SHINE, width=s(width), joint='curve')
    x, y = pts[-1]
    dx, dy = pts[-1][0] - pts[-2][0], pts[-1][1] - pts[-2][1]
    n = math.hypot(dx, dy) or 1
    px, py = x + dx / n * width * 1.8, y + dy / n * width * 1.8
    d.ellipse([s(px - width * 0.55), s(py - width * 0.55), s(px + width * 0.55), s(py + width * 0.55)], fill=SHINE)


def ground_shadow(img, cx, cy, rx, ry):
    """Hard-edged cast shadow (comic style, no blur)."""
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([s(cx - rx), s(cy - ry), s(cx + rx), s(cy + ry)], fill=(24, 80, 24, 110))
    img.alpha_composite(layer)


def grass_block(seed, flowers=True):
    img = canvas()
    side(img, (150, 96, 50, 255), 'dirt', seed)
    top_face(img, GRASS, seed, texture='plain')
    face = mask_round(img.size, (3 + LINE / 2, 3 + LINE / 2, W - 3 - LINE / 2, W - 3 - LINE / 2), 22)
    rnd = random.Random(seed)

    # a few hard-edged sunny patches, kept light so a whole floor of them still reads as calm ground
    def patches(d):
        for _ in range(3):
            x, y, r = rnd.uniform(30, 160), rnd.uniform(30, 150), rnd.uniform(14, 24)
            d.ellipse([s(x - r), s(y - r * 0.6), s(x + r), s(y + r * 0.6)], fill=(124, 210, 76, 255))

    clipped(img, face, patches)

    # comic grass tufts: three short dark strokes each
    def tufts(d):
        for _ in range(9):
            x, y = rnd.uniform(24, W - 24), rnd.uniform(26, W - 30)
            for dx, lean in ((-5, -5), (0, 0), (5, 5)):
                d.line([s(x + dx * 0.6), s(y + 6), s(x + dx + lean * 0.4), s(y - 6 + abs(dx) * 0.6)],
                       fill=GRASS_DARK, width=s(3))

    clipped(img, face, tufts)
    d = ImageDraw.Draw(img)
    if flowers:
        for _ in range(rnd.randint(1, 2)):
            x, y = rnd.uniform(30, W - 30), rnd.uniform(30, W - 34)
            petal = rnd.choice([(255, 255, 255, 255), (255, 214, 70, 255), (255, 150, 196, 255)])
            for a in range(5):
                ang = a / 5 * math.tau
                px, py = x + math.cos(ang) * 6.5, y + math.sin(ang) * 6.5
                d.ellipse([s(px - 5.5), s(py - 5.5), s(px + 5.5), s(py + 5.5)], fill=petal, outline=INK, width=s(1.8))
            d.ellipse([s(x - 4), s(y - 4), s(x + 4), s(y + 4)], fill=(255, 196, 40, 255), outline=INK, width=s(1.5))
    rrect(d, (3, 3, W - 3, W - 3), 24, None)
    grass_drips(d, seed)
    return img


def boulder(img, cx, cy, r, seed):
    ground_shadow(img, cx + 6, cy + r * 0.66, r * 0.98, r * 0.26)
    rnd = random.Random(seed)
    pts = []
    for k in range(9):
        a = k / 9 * math.tau - math.pi / 2
        rr = r * rnd.uniform(0.86, 1.04)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.82))
    poly = [(s(x), s(y)) for x, y in pts]
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    fill_mask(img, mask, (150, 158, 174, 255))
    # cel shading: a hard dark side (with halftone) and a hard sunny facet
    dark = Image.new('L', img.size, 0)
    ImageDraw.Draw(dark).polygon([(s(cx + r * 0.05), s(cy - r)), (s(cx + r * 1.2), s(cy - r * 0.2)),
                                  (s(cx + r * 0.9), s(cy + r)), (s(cx - r * 1.1), s(cy + r)),
                                  (s(cx - r * 1.1), s(cy + r * 0.42)), (s(cx + r * 0.28), s(cy + r * 0.18))], fill=255)
    dark = ImageChops.multiply(dark, mask)
    fill_mask(img, dark, (104, 112, 130, 255))
    halftone(img, dark, (84, 90, 108, 255), spacing=8, r=1.8)
    clipped(img, mask, lambda dd: dd.polygon([(s(cx - r * 0.75), s(cy - r * 0.5)), (s(cx - r * 0.1), s(cy - r * 0.8)),
                                              (s(cx + r * 0.05), s(cy - r * 0.2)), (s(cx - r * 0.55), s(cy + r * 0.05))],
                                             fill=(200, 208, 222, 255)))
    d = ImageDraw.Draw(img)
    # facet edges and a crack, inked
    d.line([(s(cx + r * 0.05), s(cy - r * 0.8)), (s(cx + r * 0.28), s(cy + r * 0.18)), (s(cx - r * 0.9), s(cy + r * 0.42))],
           fill=INK, width=s(3), joint='curve')
    d.line([(s(cx + r * 0.55), s(cy + r * 0.05)), (s(cx + r * 0.48), s(cy + r * 0.32)), (s(cx + r * 0.62), s(cy + r * 0.5))],
           fill=INK, width=s(2.6), joint='curve')
    shine(d, [(cx - r * 0.62, cy - r * 0.2), (cx - r * 0.5, cy - r * 0.45), (cx - r * 0.28, cy - r * 0.6)], width=5)
    d.polygon(poly, outline=INK, width=s(LINE))


def leafy(img, blobs, cx, cy, r, seed, inner_arcs=True):
    """A comic leaf mass (a tree crown): flat green, hard shadow band, halftone, inner clump lines."""
    base, light, dark = (98, 192, 62, 255), (160, 232, 104, 255), (54, 136, 44, 255)
    mask = blobs_mask(img.size, blobs)
    fill_mask(img, mask, base)
    # hard shadow on the lower-right of the whole mass
    shadow = ImageChops.multiply(mask, ellipse_mask(img.size, (cx - r * 1.05, cy - r * 0.1, cx + r * 1.9, cy + r * 1.8)))
    fill_mask(img, shadow, dark)
    halftone(img, shadow, (40, 112, 36, 255), spacing=8, r=1.8)
    # a sunny spot on the upper-left of each clump
    for bx, by, rx, ry in blobs:
        clipped(img, mask, lambda dd, bx=bx, by=by, rx=rx, ry=ry: dd.ellipse(
            [s(bx - rx * 0.7), s(by - ry * 0.75), s(bx + rx * 0.05), s(by - ry * 0.12)], fill=light))
    d = ImageDraw.Draw(img)
    if inner_arcs:
        # lines where one clump overlaps the next, so the mass reads as bunches of leaves
        for bx, by, rx, ry in blobs[1:]:
            arc = Image.new('L', img.size, 0)
            ImageDraw.Draw(arc).arc([s(bx - rx), s(by - ry), s(bx + rx), s(by + ry)], 25, 155, fill=255, width=s(3.2))
            fill_mask(img, ImageChops.multiply(arc, mask.filter(ImageFilter.MinFilter(s(4) | 1))), INK)
    ink_outline(img, mask)
    rnd = random.Random(seed)
    for bx, by, rx, ry in blobs[:2]:
        x, y = bx - rx * 0.4 + rnd.uniform(-2, 2), by - ry * 0.45
        d.line([(s(x), s(y + 6)), (s(x + 6), s(y)), (s(x + 14), s(y - 3))], fill=SHINE, width=s(4), joint='curve')
    return mask


def tree(img, cx, cy, r, seed):
    ground_shadow(img, cx + 6, cy + r * 1.22, r * 0.9, r * 0.22)
    d = ImageDraw.Draw(img)
    # trunk flaring into roots
    trunk = [(cx - 10, cy + r * 0.2), (cx + 10, cy + r * 0.2), (cx + 12, cy + r * 1.05), (cx + 24, cy + r * 1.24),
             (cx - 24, cy + r * 1.24), (cx - 12, cy + r * 1.05)]
    tp = [(s(x), s(y)) for x, y in trunk]
    tmask = Image.new('L', img.size, 0)
    ImageDraw.Draw(tmask).polygon(tp, fill=255)
    fill_mask(img, tmask, (150, 94, 50, 255))
    clipped(img, tmask, lambda dd: dd.rectangle([s(cx + 2), s(cy), s(cx + 40), s(cy + r * 1.4)], fill=(104, 62, 30, 255)))
    d = ImageDraw.Draw(img)
    d.line([(s(cx - 4), s(cy + r * 0.5)), (s(cx - 3), s(cy + r * 0.95))], fill=(196, 140, 86, 255), width=s(3))
    d.polygon(tp, outline=INK, width=s(4))
    blobs = [(cx, cy - r * 0.42, r * 0.5, r * 0.44),
             (cx - r * 0.55, cy - r * 0.05, r * 0.5, r * 0.44), (cx + r * 0.55, cy - r * 0.05, r * 0.5, r * 0.44),
             (cx, cy + r * 0.1, r * 0.62, r * 0.42)]
    leafy(img, blobs, cx, cy - r * 0.1, r, seed)
    d = ImageDraw.Draw(img)
    for x, y in ((cx - r * 0.5, cy - r * 0.1), (cx + r * 0.3, cy - r * 0.45), (cx + r * 0.55, cy + r * 0.05)):
        d.ellipse([s(x - 6), s(y - 6), s(x + 6), s(y + 6)], fill=(255, 128, 48, 255), outline=INK, width=s(2))


# ---------------------------------------------------------------- water and lily pads

# Water is drawn and animated in code (src/components/game/water.tsx); only its caustics and the rock are painted here.
DASH_PALE = (178, 228, 255, 255)


def sprite_water_rock():
    """A small flat grey rock poking out of the water, inked like boulder, with white ripple rings."""
    img = canvas(W, W)
    d = ImageDraw.Draw(img)
    cx, wl = 96, 112          # rock centre x and waterline y (content centred in the box)
    # ripple rings (behind the rock); the outer one is broken into dashes
    d.ellipse([s(cx - 78), s(wl + 2 - 20), s(cx + 78), s(wl + 2 + 20)], outline=SHINE, width=s(6))
    for a0, a1 in ((-8, 52), (70, 112), (128, 188), (206, 250), (290, 334)):
        d.arc([s(cx - 90), s(wl + 4 - 27), s(cx + 90), s(wl + 4 + 27)], a0, a1, fill=DASH_PALE, width=s(5))
    # deep-water shadow right under the rock
    d.ellipse([s(cx - 58), s(wl - 8), s(cx + 62), s(wl + 18)], fill=(16, 84, 166, 255))
    # rock body: a low bumpy dome cut flat by the waterline
    rnd = random.Random(5)
    pts = [(cx - 64, wl)]
    for k in range(1, 10):
        a = math.pi + k / 10 * math.pi
        rr = rnd.uniform(0.9, 1.06)
        pts.append((cx + math.cos(a) * 64 * rr, wl + math.sin(a) * 52 * rr))
    pts.append((cx + 64, wl))
    poly = [(s(x), s(y)) for x, y in pts]
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    fill_mask(img, mask, (156, 164, 180, 255))
    dark = Image.new('L', img.size, 0)
    ImageDraw.Draw(dark).polygon([(s(cx + 4), s(wl - 50)), (s(cx + 70), s(wl - 24)), (s(cx + 70), s(wl + 10)),
                                  (s(cx - 70), s(wl + 10)), (s(cx - 70), s(wl - 2)), (s(cx + 16), s(wl - 14))], fill=255)
    dark = ImageChops.multiply(dark, mask)
    fill_mask(img, dark, (104, 112, 130, 255))
    halftone(img, dark, (84, 90, 108, 255), spacing=8, r=2)
    clipped(img, mask, lambda dd: dd.polygon([(s(cx - 50), s(wl - 14)), (s(cx - 22), s(wl - 40)),
                                                (s(cx + 2), s(wl - 30)), (s(cx - 26), s(wl - 8))], fill=(206, 214, 228, 255)))
    d = ImageDraw.Draw(img)
    d.line([(s(cx + 4), s(wl - 40)), (s(cx + 16), s(wl - 14)), (s(cx - 40), s(wl - 3))], fill=INK, width=s(4.5), joint='curve')
    ink_outline(img, mask, width=8)
    d = ImageDraw.Draw(img)
    shine(d, [(cx - 40, wl - 16), (cx - 32, wl - 28), (cx - 18, wl - 38)], width=6)
    # a wavy white wash where the rock meets the water (hides the rock's foot), curling at both ends
    wash = [(cx - 70 + 140 * i / 24, wl + 2 + 2.2 * math.sin(i / 24 * math.tau * 2.5)) for i in range(25)]
    d.line([(s(x), s(y)) for x, y in wash], fill=SHINE, width=s(9), joint='curve')
    for x, y in (wash[0], wash[-1]):
        d.ellipse([s(x - 4.5), s(y - 4.5), s(x + 4.5), s(y + 4.5)], fill=SHINE)
    for sx in (-1, 1):
        x = cx + sx * 80
        d.arc([s(x - 10), s(wl - 14), s(x + 10), s(wl + 2)], 200 if sx < 0 else 270, 270 if sx < 0 else 340, fill=SHINE, width=s(5))
    return img


def sprite_lily(flower=True):
    img = canvas(W, W)
    cx, cy, rx, ry = 96, 112, 74, 50
    d = ImageDraw.Draw(img)
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([s(cx - rx + 6), s(cy - ry + 12), s(cx + rx + 6), s(cy + ry + 12)], fill=(14, 74, 140, 110))
    img.alpha_composite(layer)
    box = [s(cx - rx), s(cy - ry), s(cx + rx), s(cy + ry)]
    pad = Image.new('L', img.size, 0)
    ImageDraw.Draw(pad).pieslice(box, 335, 295, fill=255)   # the notch points up-right
    fill_mask(img, pad, (98, 194, 72, 255))
    clipped(img, pad, lambda dd: dd.ellipse([s(cx - rx * 1.3), s(cy + ry * 0.05), s(cx + rx * 1.4), s(cy + ry * 2.2)], fill=(62, 152, 54, 255)))
    clipped(img, pad, lambda dd: dd.ellipse([s(cx - rx * 0.8), s(cy - ry * 0.8), s(cx - rx * 0.05), s(cy - ry * 0.2)], fill=(150, 226, 104, 255)))
    d = ImageDraw.Draw(img)
    for a in (20, 70, 120, 170, 220, 260):
        t = math.radians(a)
        d.line([(s(cx), s(cy)), (s(cx + math.cos(t) * rx * 0.78), s(cy + math.sin(t) * ry * 0.78))], fill=(56, 136, 48, 255), width=s(3))
    d.pieslice(box, 335, 295, outline=INK, width=s(LINE))
    if flower:
        fx, fy = 82, 96
        for ang, col in ((-150, (255, 132, 186)), (-30, (255, 132, 186)), (-110, (255, 168, 206)), (-70, (255, 168, 206)), (-90, (255, 196, 222))):
            t = math.radians(ang)
            tipx, tipy = fx + math.cos(t) * 36, fy + math.sin(t) * 30
            nx, ny = -math.sin(t) * 12, math.cos(t) * 12
            petal = [(fx, fy + 6), (fx + (tipx - fx) * 0.5 + nx, fy + (tipy - fy) * 0.5 + ny), (tipx, tipy),
                     (fx + (tipx - fx) * 0.5 - nx, fy + (tipy - fy) * 0.5 - ny)]
            d.polygon([(s(x), s(y)) for x, y in petal], fill=col + (255,), outline=INK, width=s(3))
        d.ellipse([s(fx - 9), s(fy - 6), s(fx + 9), s(fy + 8)], fill=(255, 206, 50, 255), outline=INK, width=s(2.5))
        d.line([(s(fx - 4), s(fy - 22)), (s(fx - 2), s(fy - 34))], fill=SHINE, width=s(3.5))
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
    img.convert('RGB').save(os.path.join(BACKGROUNDS, 'scene_bg.jpg'), quality=86, optimize=True, progressive=True)


def water_caustics():
    """The shimmering light net on the bottom of shallow water (caustics), white on transparent.

    Worley noise (distance to the nearest minus second-nearest jittered point) gives the bright
    cell edges; the points and the warp wrap around, so the pattern tiles seamlessly. Saved as a
    3x3 sheet of the 192 px pattern, so the board can scroll one image a whole period at a time.
    """
    n, grid, size = 2, 5, W * 2          # 2x supersampled, 5x5 jittered cells
    rnd = random.Random(42)
    pts = [[(i + rnd.uniform(0.15, 0.85), j + rnd.uniform(0.15, 0.85)) for j in range(grid)] for i in range(grid)]
    tile = Image.new('L', (size, size), 0)
    px = tile.load()
    for y in range(size):
        for x in range(size):
            u, v = x / size, y / size
            # a gentle periodic warp so the cells look like wobbly light, not polygons
            wu = (u + 0.035 * math.sin(math.tau * (2 * v + 0.3)) + 0.02 * math.sin(math.tau * 3 * (u + v))) * grid
            wv = (v + 0.035 * math.sin(math.tau * (2 * u + 0.7)) + 0.02 * math.cos(math.tau * 3 * (u - v))) * grid
            fu, fv = math.floor(wu), math.floor(wv)
            ci, cj = fu % grid, fv % grid
            f1 = f2 = 9.0
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    i, j = ci + di, cj + dj
                    ox, oy = pts[i % grid][j % grid]
                    # position of the point in the same wrapped frame as (wu, wv)
                    gx = ox + (i - i % grid) + (fu // grid) * grid
                    gy = oy + (j - j % grid) + (fv // grid) * grid
                    d = math.hypot(gx - wu, gy - wv)
                    if d < f1:
                        f1, f2 = d, f1
                    elif d < f2:
                        f2 = d
            edge = f2 - f1
            k = max(0.0, 1 - edge / 0.22)
            px[x, y] = int(255 * min(1.0, k ** 2.2 * 1.15))
    tile = tile.filter(ImageFilter.GaussianBlur(1.2)).resize((W, W), Image.LANCZOS)
    sheet = Image.new('RGBA', (W * 3, W * 3), (255, 255, 255, 0))
    white = Image.new('RGBA', (W, W), (255, 255, 255, 255))
    for i in range(3):
        for j in range(3):
            sheet.paste(white, (i * W, j * W), tile)
    sheet.save(os.path.join(OUT, 'water_caustics.png'), optimize=True)


def water():
    water_caustics()
    finish(sprite_water_rock(), 'water_rock', ELEMENTS)


def main():
    for folder in (OUT, ELEMENTS):
        os.makedirs(folder, exist_ok=True)
    SAND, SAND2 = (243, 220, 168, 255), (236, 210, 154, 255)
    DIRT, STONE = (166, 106, 56, 255), (110, 118, 132, 255)

    # Floors are all grass and walls are rocks and trees (drawn further down), so kids see one look for each.

    # Ice: pale frosty block (its side is near-white so it never looks like water), shine streaks and sparkles.
    img = block((206, 240, 255, 255), (178, 222, 246, 255), 'ice', seed=6, texture='plain')
    d = ImageDraw.Draw(img)
    d.line([(s(34), s(70)), (s(84), s(28))], fill=SHINE, width=s(10))
    d.line([(s(52), s(92)), (s(70), s(76))], fill=SHINE, width=s(6))
    d.line([(s(110), s(166)), (s(166), s(116))], fill=SHINE, width=s(7))
    d.line([(s(122), s(52)), (s(104), s(92)), (s(132), s(118)), (s(124), s(140))], fill=(110, 176, 222, 255), width=s(3.5))
    for cx, cy, k in ((148, 64, 14), (64, 140, 10)):
        d.polygon([(s(cx), s(cy - k)), (s(cx + k * 0.28), s(cy - k * 0.28)), (s(cx + k), s(cy)), (s(cx + k * 0.28), s(cy + k * 0.28)),
                   (s(cx), s(cy + k)), (s(cx - k * 0.28), s(cy + k * 0.28)), (s(cx - k), s(cy)), (s(cx - k * 0.28), s(cy - k * 0.28))],
                  fill=SHINE, outline=INK, width=s(2))
    finish(img, 'ice')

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

    # Spring: a metal coil on a base plate with a red bounce pad on top.
    img = block(SAND, DIRT, 'dirt', seed=10)
    d = ImageDraw.Draw(img)
    d.ellipse([s(42), s(136), s(150), s(170)], fill=(92, 98, 114, 255), outline=INK, width=s(LINE))
    for i in range(4):
        y = 146 - i * 20
        box = [s(54), s(y - 12), s(138), s(y + 12)]
        d.ellipse(box, outline=INK, width=s(13))
        d.ellipse([box[0] + s(4), box[1] + s(4), box[2] - s(4), box[3] - s(4)], outline=(204, 212, 226, 255), width=s(5))
        d.arc([box[0] + s(4), box[1] + s(4), box[2] - s(4), box[3] - s(4)], 20, 160, fill=(150, 158, 176, 255), width=s(5))
    d.ellipse([s(38), s(36), s(154), s(82)], fill=(196, 48, 40, 255), outline=INK, width=s(LINE))
    d.ellipse([s(38), s(28), s(154), s(72)], fill=(240, 83, 63, 255), outline=INK, width=s(LINE))
    shine(d, [(60, 52), (72, 42), (90, 38)], width=5)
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

    # Open gate: the bars have sunk into a purple slot in the ground, so it's clearly walkable.
    img = block(SAND, DIRT, 'dirt', seed=14)
    d = ImageDraw.Draw(img)
    rrect(d, (20, 78, 172, 112), 12, (78, 42, 150, 255))
    for x in (44, 80, 116, 152):
        rrect(d, (x - 9, 86, x + 9, 104), 5, (196, 176, 255, 255), width=3)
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
    finish(img, 'door', ELEMENTS)

    for name, fn in (('star', sprite_star), ('key', sprite_key), ('crate', sprite_crate), ('bee', sprite_bee)):
        finish(fn(), name, ELEMENTS)

    for i in range(3):
        finish(grass_block(20 + i, flowers=i != 1), f'grass_{i}')
    # No bushes: green on green was too easy to miss.
    for seed, kind in ((30, 'rock'), (32, 'tree')):
        img = grass_block(seed, flowers=False)
        if kind == 'rock':
            boulder(img, 96, 96, 60, seed)
        else:
            tree(img, 96, 74, 64, seed)
        finish(img, f'wall_{kind}')
    water()
    finish(sprite_lily(), 'lily', ELEMENTS)
    finish(sprite_lily(flower=False), 'lily_pad', ELEMENTS)
    # The gameplay background (assets/images/backgrounds/scene_bg.jpg) is hand-made art from
    # scripts/art/scene_bg.png, not generated here.
    print('tiles written to', os.path.normpath(OUT), 'and', os.path.normpath(ELEMENTS))


if __name__ == '__main__':
    if sys.argv[1:] == ['water']:
        water()
    else:
        main()
