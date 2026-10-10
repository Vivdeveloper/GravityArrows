"""Builds every app icon, the splash images and the Play Store graphics from scripts/art/logo.png.

Run: python3 scripts/art/make_icons.py
"""
import math
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(__file__)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
IMAGES = os.path.join(ROOT, 'assets', 'images')
STORE = os.path.join(ROOT, 'store')

SKY_TOP = (63, 169, 245)
SKY_BOTTOM = (150, 214, 255)
INK = (29, 53, 87)


def load_logo():
    logo = Image.open(os.path.join(HERE, 'logo.png')).convert('RGBA')
    return logo.crop(logo.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())


def fit(img, box_w, box_h):
    out = img.copy()
    out.thumbnail((box_w, box_h), Image.LANCZOS)
    return out


def sky(w, h, rays=14):
    """Vertical sky gradient with soft comic rays from the centre."""
    img = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(SKY_TOP, SKY_BOTTOM)) + (255,))
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    cx, cy, r = w / 2, h / 2, math.hypot(w, h)
    for i in range(rays):
        a0 = i * 2 * math.pi / rays
        a1 = a0 + math.pi / rays
        ld.polygon([(cx, cy), (cx + r * math.cos(a0), cy + r * math.sin(a0)), (cx + r * math.cos(a1), cy + r * math.sin(a1))],
                   fill=(255, 255, 255, 34))
    img.alpha_composite(layer)
    return img


def centred(canvas, art, dy=0):
    canvas.alpha_composite(art, ((canvas.width - art.width) // 2, (canvas.height - art.height) // 2 + dy))
    return canvas


def save_png(img, path, colors=None):
    if colors:
        img = img.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    img.save(path, optimize=True)
    print('wrote', os.path.relpath(path, ROOT), f'{os.path.getsize(path) // 1024}K')


def monochrome(size):
    """Android 13 themed icon: one bold gravity arrow, the launcher tints it."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = size / 48
    pts = [(24, 38), (36, 25), (29, 25), (29, 12), (19, 12), (19, 25), (12, 25)]
    d.polygon([(x * u, y * u) for x, y in pts], fill=(255, 255, 255, 255))
    return img


def main():
    os.makedirs(STORE, exist_ok=True)
    logo = load_logo()

    # Legacy/full icon: opaque square with the logo on the sky.
    icon = centred(sky(1024, 1024), fit(logo, 900, 900))
    save_png(icon.convert('RGB'), os.path.join(IMAGES, 'icon.png'), colors=256)

    # Adaptive icon: launchers mask to circles/squircles, keep the logo inside the centre 66%.
    save_png(centred(Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)), fit(logo, 640, 640)),
             os.path.join(IMAGES, 'android-icon-foreground.png'), colors=256)
    save_png(sky(1024, 1024).convert('RGB'), os.path.join(IMAGES, 'android-icon-background.png'), colors=128)
    save_png(monochrome(1024), os.path.join(IMAGES, 'android-icon-monochrome.png'))
    # Status-bar icon for play reminders: Android wants a 96×96 white shape on transparent.
    save_png(monochrome(96), os.path.join(IMAGES, 'notification-icon.png'))

    # Native splash: deliberately empty. Android shows only the blue background for the moment the
    # app starts, then the animated splash (src/components/animated-splash.tsx) drops the logo in.
    # A logo here appeared, vanished and dropped in again, which looked like two splash screens.
    save_png(Image.new('RGBA', (288, 288), (0, 0, 0, 0)), os.path.join(IMAGES, 'splash-icon.png'))
    # Logo for the animated in-app splash.
    save_png(fit(logo, 720, 720), os.path.join(IMAGES, 'splash-logo.png'), colors=256)

    save_png(fit(icon, 48, 48).convert('RGB'), os.path.join(IMAGES, 'favicon.png'))

    # Play Store listing graphics (not bundled in the app).
    save_png(fit(icon, 512, 512).convert('RGB'), os.path.join(STORE, 'icon-512.png'))
    feature = sky(1024, 500, rays=18)
    centred(feature, fit(logo, 440, 460))
    save_png(feature.convert('RGB'), os.path.join(STORE, 'feature-graphic-1024x500.png'), colors=256)


if __name__ == '__main__':
    main()
