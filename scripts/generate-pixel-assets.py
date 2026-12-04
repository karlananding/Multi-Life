#!/usr/bin/env python3
"""Generates the original (non-licensed) pixel assets used by the game:
64x64 3D-shaded dice faces + tumble frames, and 48x48 room-object props.
Run: python3 scripts/generate-pixel-assets.py  (outputs to public/assets/game/dice and /props)"""
import math, os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'game')
DICE = os.path.join(ROOT, 'dice'); PROPS = os.path.join(ROOT, 'props')
os.makedirs(DICE, exist_ok=True); os.makedirs(PROPS, exist_ok=True)

OUT = (15, 23, 42, 255); FACE = (241, 245, 249, 255); HI = (255, 255, 255, 255)
MID = (203, 213, 225, 255); SIDE = (148, 163, 184, 255); DEEP = (100, 116, 139, 255); SHADOW = (0, 0, 0, 90)
PIP = (15, 23, 42, 255); PIPHI = (71, 85, 105, 255)

def cube(img, x0=6, y0=4, s=46, depth=6):
    d = ImageDraw.Draw(img)
    d.ellipse([x0 + 2, y0 + s + depth - 2, x0 + s + depth + 2, y0 + s + depth + 6], fill=SHADOW)  # ground shadow
    # side (right) and bottom faces for depth
    d.polygon([(x0 + s, y0 + 3), (x0 + s + depth, y0 + depth + 3), (x0 + s + depth, y0 + s + depth), (x0 + s, y0 + s)], fill=SIDE, outline=OUT)
    d.polygon([(x0 + 3, y0 + s), (x0 + s, y0 + s), (x0 + s + depth, y0 + s + depth), (x0 + depth + 3, y0 + s + depth)], fill=DEEP, outline=OUT)
    d.rectangle([x0, y0, x0 + s, y0 + s], fill=FACE, outline=OUT)
    # chamfered corners
    for cx, cy in [(x0, y0), (x0 + s, y0), (x0, y0 + s), (x0 + s, y0 + s)]:
        img.putpixel((cx, cy), (0, 0, 0, 0))
    d.line([(x0 + 1, y0 + 1), (x0 + s - 2, y0 + 1)], fill=HI); d.line([(x0 + 1, y0 + 1), (x0 + 1, y0 + s - 2)], fill=HI)
    d.line([(x0 + 2, y0 + s - 1), (x0 + s - 1, y0 + s - 1)], fill=MID); d.line([(x0 + s - 1, y0 + 2), (x0 + s - 1, y0 + s - 1)], fill=MID)
    return x0, y0, s

def pip(img, cx, cy):
    d = ImageDraw.Draw(img)
    d.rectangle([cx - 3, cy - 2, cx + 2, cy + 3], fill=PIP); d.rectangle([cx - 2, cy - 3, cx + 1, cy + 4], fill=PIP)
    img.putpixel((cx - 2, cy - 2), PIPHI)

LAYOUT = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
          5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}
for n in range(0, 7):
    img = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    x0, y0, s = cube(img)
    cx, cy = x0 + s // 2, y0 + s // 2
    for dx, dy in LAYOUT.get(n, []):
        pip(img, cx + dx * 12, cy + dy * 12)
    img.save(os.path.join(DICE, f'face_{n}.png' if n else 'face_blank.png'))

# Tumble sheet: 6 frames of a rotating, shaded cube (64x64 each)
sheet = Image.new('RGBA', (64 * 6, 64), (0, 0, 0, 0))
for f in range(6):
    fr = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); d = ImageDraw.Draw(fr)
    a = math.radians(f * 15); r = 24; cx, cy = 30, 30
    pts = [(cx + r * math.cos(a + k * math.pi / 2 + math.pi / 4) * 1.15, cy + r * math.sin(a + k * math.pi / 2 + math.pi / 4) * 1.15) for k in range(4)]
    d.ellipse([10, 54, 54, 62], fill=SHADOW)
    depth = [(x + 5, y + 6) for x, y in pts]
    d.polygon(depth, fill=DEEP, outline=OUT)
    d.polygon(pts, fill=FACE if f % 2 == 0 else MID, outline=OUT)
    d.line([pts[0], pts[1]], fill=HI)
    for k in range(min(f % 3 + 1, 3)):
        pip(fr, int(cx - 8 + k * 8), int(cy - 8 + k * 8))
    sheet.paste(fr, (64 * f, 0))
sheet.save(os.path.join(DICE, 'tumble.png'))

# ── 48x48 props ──────────────────────────────────────────────────────────────
def prop(name, draw):
    img = Image.new('RGBA', (48, 48), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.ellipse([6, 40, 42, 46], fill=(0, 0, 0, 80)); draw(d); img.save(os.path.join(PROPS, f'{name}.png'))

K = (20, 14, 10, 255)
def chest(d):
    d.rectangle([6, 18, 41, 41], fill=(146, 84, 38, 255), outline=K); d.rectangle([6, 12, 41, 22], fill=(170, 102, 48, 255), outline=K)
    d.line([(7, 13), (40, 13)], fill=(205, 140, 80, 255)); d.rectangle([6, 21, 41, 23], fill=(234, 179, 8, 255), outline=K)
    d.rectangle([21, 19, 26, 27], fill=(250, 204, 21, 255), outline=K); d.point((23, 23), fill=K)
    for x in (12, 35): d.line([(x, 13), (x, 40)], fill=(110, 60, 25, 255))
def drawer(d):
    d.rectangle([5, 10, 42, 41], fill=(120, 113, 108, 255), outline=K); d.line([(6, 11), (41, 11)], fill=(168, 162, 158, 255))
    for y in (13, 27):
        d.rectangle([8, y, 39, y + 11], fill=(87, 83, 78, 255), outline=K); d.rectangle([20, y + 4, 27, y + 6], fill=(214, 211, 209, 255), outline=K)
def cabinet(d, trim=(161, 98, 7, 255)):
    d.rectangle([9, 3, 38, 42], fill=(92, 54, 30, 255), outline=K); d.line([(10, 4), (37, 4)], fill=(140, 90, 55, 255))
    d.rectangle([11, 6, 23, 40], fill=(120, 72, 40, 255), outline=K); d.rectangle([24, 6, 36, 40], fill=(120, 72, 40, 255), outline=K)
    d.rectangle([21, 20, 22, 25], fill=trim); d.rectangle([25, 20, 26, 25], fill=trim)
    d.rectangle([9, 3, 38, 5], fill=trim, outline=K)
def bag(d):
    d.polygon([(12, 18), (36, 18), (41, 40), (7, 40)], fill=(161, 128, 85, 255), outline=K)
    d.polygon([(16, 10), (32, 10), (36, 18), (12, 18)], fill=(183, 151, 105, 255), outline=K)
    d.rectangle([14, 16, 34, 19], fill=(120, 53, 15, 255), outline=K); d.line([(12, 30), (36, 30)], fill=(139, 109, 70, 255))
def safe(d):
    d.rectangle([7, 9, 40, 41], fill=(100, 116, 139, 255), outline=K); d.rectangle([10, 12, 37, 38], fill=(71, 85, 105, 255), outline=K)
    d.ellipse([18, 19, 29, 30], fill=(203, 213, 225, 255), outline=K); d.point((23, 24), fill=K); d.rectangle([32, 22, 34, 28], fill=(226, 232, 240, 255))
    d.line([(8, 10), (39, 10)], fill=(148, 163, 184, 255))
def clothes(d):
    d.polygon([(6, 40), (12, 28), (22, 24), (34, 27), (42, 40)], fill=(37, 99, 235, 255), outline=K)
    d.polygon([(14, 40), (20, 31), (30, 30), (36, 40)], fill=(220, 38, 38, 255), outline=K); d.line([(16, 34), (28, 33)], fill=(252, 165, 165, 255))
def vault(d):
    d.rectangle([4, 5, 43, 42], fill=(71, 85, 105, 255), outline=K); d.ellipse([9, 8, 38, 38], fill=(148, 163, 184, 255), outline=K)
    d.ellipse([16, 15, 31, 31], fill=(100, 116, 139, 255), outline=K)
    for a in range(0, 360, 60):
        x = 23.5 + 9 * math.cos(math.radians(a)); y = 23 + 9 * math.sin(math.radians(a)); d.line([(23.5, 23), (x, y)], fill=K)
def mythic(d):
    d.rectangle([12, 20, 35, 41], fill=(190, 24, 93, 255), outline=K); d.rectangle([10, 15, 37, 21], fill=(219, 39, 119, 255), outline=K)
    d.rectangle([22, 15, 25, 41], fill=(250, 204, 21, 255), outline=K); d.polygon([(23, 15), (15, 8), (18, 15)], fill=(250, 204, 21, 255), outline=K); d.polygon([(24, 15), (32, 8), (29, 15)], fill=(250, 204, 21, 255), outline=K)
def corpse(d):
    d.rectangle([6, 30, 40, 38], fill=(71, 85, 105, 255), outline=K); d.ellipse([36, 27, 45, 36], fill=(214, 168, 130, 255), outline=K)
    d.rectangle([4, 31, 10, 37], fill=(30, 41, 59, 255), outline=K); d.line([(12, 39), (36, 40)], fill=(127, 29, 29, 255), width=2)
def bones(d):
    d.ellipse([16, 22, 32, 36], fill=(231, 229, 228, 255), outline=K); d.rectangle([20, 31, 28, 37], fill=(231, 229, 228, 255), outline=K)
    d.point((21, 28), fill=K); d.point((27, 28), fill=K)
    d.line([(6, 40), (42, 33)], fill=(214, 211, 209, 255), width=3); d.line([(8, 33), (40, 41)], fill=(214, 211, 209, 255), width=3)

for name, fn in [('chest', chest), ('drawer', drawer), ('cabinet', cabinet), ('cabinet_gold', lambda d: cabinet(d, (250, 204, 21, 255))), ('bag', bag), ('safe', safe),
                 ('clothes', clothes), ('vault', vault), ('mythicbox', mythic), ('corpse', corpse), ('bones', bones)]:
    prop(name, fn)
print('assets written to', ROOT)
