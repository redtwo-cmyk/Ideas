"""Prepare tiling albedo textures + original wall art for the Blender bake.
Inputs: tex/*.jpg (Poly Haven, CC0). Outputs: tex/out/*.png|jpg
Run: python3 prep_tex.py
"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "tex")
OUT = os.path.join(SRC, "out")
os.makedirs(OUT, exist_ok=True)
rng = random.Random(37)


def load(name, size=1024):
    return np.asarray(Image.open(os.path.join(SRC, name)).convert("RGB").resize((size, size), Image.LANCZOS)).astype(np.float32) / 255


def tint(a, rgb, contrast=1.0):
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    lum = lum / lum.mean()
    lum = 1 + (lum - 1) * contrast
    return np.clip(lum[..., None] * np.array(rgb, np.float32), 0, 1)


def save(a, name):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=92)


# --- timber slats: walnut, 16 slats per metre (tile = 1 m), dark shadow gaps
wal = tint(load("american_walnut_veneer.jpg"), (0.42, 0.24, 0.13), contrast=1.6)
wal = np.rot90(wal)  # grain vertical
x = np.arange(1024)
pitch = 1024 / 16
ph = (x % pitch) / pitch
gap = (ph > 0.70).astype(np.float32)
edge = np.clip(1 - np.abs(ph - 0.70) * 40, 0, 1) * 0.5 + np.clip(1 - np.abs(ph - 0.0) * 40, 0, 1) * 0.25
shade = 1 - 0.88 * gap - 0.3 * edge
# slight per-slat colour variation
var = np.array([0.9 + 0.2 * rng.random() for _ in range(17)], np.float32)[(x // pitch).astype(int)]
slats = wal * (shade * var)[None, :, None]
save(slats, "slats.jpg")
# smooth timber (soffits, treads) same colour, no gaps
save(wal * 0.95, "timber.jpg")
# timber ceiling boards (narrow, for soffits): 10 boards per metre, thin gaps
ph2 = (x % (1024 / 10)) / (1024 / 10)
save(wal * (1 - 0.6 * (ph2 > 0.93))[None, :, None], "boards.jpg")

# --- dark vertical panels (lounge feature wall): black painted planks, darker
pl = load("black_painted_planks.jpg")
save(tint(pl, (0.075, 0.07, 0.068), contrast=1.4), "darkpanel.jpg")

# --- polished concrete floor: neutral dark grey with mottling
cf = load("smooth_concrete_floor.jpg", 2048)
save(tint(cf, (0.40, 0.40, 0.41), contrast=1.3), "floor.jpg")

# --- roof sheet: near-black ribbed
save(tint(load("box_profile_metal_sheet.jpg"), (0.10, 0.10, 0.105), contrast=1.2), "roof.jpg")
# --- concrete wall (kitchen / office), warm grey
save(tint(load("concrete_wall_006.jpg"), (0.55, 0.53, 0.5), contrast=1.0), "concrete.jpg")
save(tint(load("painted_plaster_wall.jpg"), (0.80, 0.79, 0.76), contrast=0.6), "plaster.jpg")

# --- rug: dark charcoal woven loop pile
n = np.random.default_rng(3).random((1024, 1024)).astype(np.float32)
img = Image.fromarray((n * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
n = np.asarray(img).astype(np.float32) / 255
yy, xx = np.mgrid[0:1024, 0:1024]
weave = 0.5 + 0.5 * np.sin(xx / 1024 * 2 * math.pi * 120) * np.sin(yy / 1024 * 2 * math.pi * 120)
r = (0.10 + 0.08 * (n - 0.5) * 2 + 0.05 * weave)
save(np.stack([r, r, r * 1.03], -1), "rug.jpg")

# --- carbon fibre (wheel plaque backing)
c = ((xx // 16 + yy // 16) % 2).astype(np.float32)
cv = 0.05 + 0.06 * c * (0.6 + 0.4 * np.sin(yy / 16 * math.pi) ** 2)
save(np.stack([cv, cv, cv * 1.05], -1), "carbon.jpg")

# --- steel: near-black satin
st = np.full((64, 64, 3), 0.035, np.float32)
save(st, "steel.png")


# ------------------------------------------------------------------ original wall art
def font(size):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def track_map(seed, name, w=700, h=500):
    """Fictional circuit outline: a smoothed random closed loop."""
    r = random.Random(seed)
    im = Image.new("RGB", (w, h), (236, 234, 228))
    d = ImageDraw.Draw(im)
    k = 11
    pts = []
    for i in range(k):
        a = 2 * math.pi * i / k
        rad = 0.55 + 0.45 * r.random()
        pts.append((math.cos(a) * rad * w * 0.36 + w / 2, math.sin(a) * rad * h * 0.30 + h * 0.45))
    # Catmull-Rom smoothing
    path = []
    for i in range(k):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % k], pts[(i + 2) % k]
        for t in np.linspace(0, 1, 24, endpoint=False):
            t2, t3 = t * t, t * t * t
            path.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    d.line(path + [path[0]], fill=(25, 25, 25), width=9, joint="curve")
    sx, sy = path[0]
    d.line([(sx - 14, sy), (sx + 14, sy)], fill=(200, 30, 20), width=6)
    d.text((w / 2, h - 52), name.upper(), font=font(30), fill=(30, 30, 30), anchor="mm")
    return im


def poster(seed, title, sub, w=600, h=840):
    r = random.Random(seed)
    top = [(244, 180, 90), (240, 120, 70), (90, 140, 190), (230, 200, 140)][seed % 4]
    bot = [(200, 70, 50), (60, 40, 70), (30, 50, 80), (170, 90, 60)][seed % 4]
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3)))
    # sun + hills + sweeping track
    d.ellipse([w * 0.55, h * 0.12, w * 0.85, h * 0.12 + w * 0.3], fill=(255, 236, 190))
    d.polygon([(0, h * 0.55), (w * 0.3, h * 0.42), (w * 0.6, h * 0.52), (w, h * 0.40), (w, h), (0, h)], fill=tuple(int(c * 0.55) for c in bot))
    d.polygon([(0, h * 0.80), (w * 0.4, h * 0.60), (w * 0.95, h * 0.56), (w, h * 0.58), (w * 0.55, h * 0.66), (w * 0.2, h * 0.90), (0, h * 0.95)], fill=(50, 50, 55))
    d.line([(w * 0.4, h * 0.60), (w * 0.95, h * 0.56)], fill=(240, 240, 240), width=4)
    # a stylised wedge race car (original shape)
    cx, cy = w * (0.30 + 0.2 * r.random()), h * 0.70
    col = [(210, 30, 30), (20, 90, 170), (30, 140, 70), (240, 200, 40)][r.randrange(4)]
    d.polygon([(cx - 90, cy + 18), (cx - 70, cy - 8), (cx + 10, cy - 16), (cx + 40, cy - 34), (cx + 70, cy - 30), (cx + 95, cy - 8), (cx + 100, cy + 18)], fill=col)
    d.ellipse([cx - 75, cy + 4, cx - 41, cy + 38], fill=(20, 20, 20)); d.ellipse([cx + 50, cy + 4, cx + 84, cy + 38], fill=(20, 20, 20))
    d.text((cx + 5, cy - 2), str(r.randint(2, 99)), font=font(20), fill=(255, 255, 255), anchor="mm")
    d.rectangle([0, h * 0.86, w, h], fill=(245, 240, 228))
    d.text((w / 2, h * 0.905), title, font=font(46), fill=(30, 30, 30), anchor="mm")
    d.text((w / 2, h * 0.965), sub, font=font(22), fill=(120, 40, 30), anchor="mm")
    return im


def frame(im, border=26, mat=0):
    w, h = im.size
    out = Image.new("RGB", (w + 2 * (border + mat), h + 2 * (border + mat)), (15, 15, 15))
    if mat:
        out.paste(Image.new("RGB", (w + 2 * mat, h + 2 * mat), (240, 238, 232)), (border, border))
    out.paste(im, (border + mat, border + mat))
    return out


posters = [("COASTAL GRAND PRIX", "HARBOUR CIRCUIT · 1972"), ("NIGHT 500", "ENDURANCE · ROUND 7"),
           ("MOUNTAIN SPRINT", "RIDGELINE PARK"), ("GOLDEN MILE", "SUMMER SERIES 1968")]
for i, (t, s) in enumerate(posters):
    frame(poster(i, t, s)).save(os.path.join(OUT, f"poster{i}.jpg"), quality=90)
tracks = ["Ridgeline Park", "Harbour Circuit", "Red Gum Raceway", "Lakeside Ring"]
for i, t in enumerate(tracks):
    frame(track_map(100 + i, t), border=20, mat=40).save(os.path.join(OUT, f"track{i}.jpg"), quality=90)

# checkered flag (one, on a pole: drawn on a transparent-free dark background)
fl = Image.new("RGB", (480, 320), (12, 12, 12))
d = ImageDraw.Draw(fl)
for yy_ in range(8):
    for xx_ in range(12):
        # slight wave
        x0 = xx_ * 40; y0 = yy_ * 40 + int(8 * math.sin(xx_ / 2))
        d.rectangle([x0, y0, x0 + 40, y0 + 40], fill=(235, 235, 235) if (xx_ + yy_) % 2 else (20, 20, 20))
fl.save(os.path.join(OUT, "flag.jpg"), quality=90)

# office prints: monochrome photo-like gradients with a car silhouette
for i in range(3):
    im = Image.new("RGB", (700, 470), (200, 200, 200))
    d = ImageDraw.Draw(im)
    for y in range(470):
        g = int(60 + 150 * (y / 470) ** 1.4); d.line([(0, y), (700, y)], fill=(g, g, g))
    cx, cy = 350 + (i - 1) * 60, 330
    d.polygon([(cx - 220, cy + 30), (cx - 180, cy - 20), (cx - 40, cy - 40), (cx + 20, cy - 90), (cx + 140, cy - 90), (cx + 200, cy - 30), (cx + 230, cy + 30)], fill=(25, 25, 25))
    d.ellipse([cx - 180, cy + 5, cx - 110, cy + 75], fill=(10, 10, 10)); d.ellipse([cx + 110, cy + 5, cx + 180, cy + 75], fill=(10, 10, 10))
    frame(im, border=18, mat=50).save(os.path.join(OUT, f"print{i}.jpg"), quality=90)

# sim screens: a fake cockpit/track view (original, simple)
im = Image.new("RGB", (1500, 300))
d = ImageDraw.Draw(im)
for y in range(300):
    t = y / 300
    d.line([(0, y), (1500, y)], fill=(int(120 + 80 * (1 - t)), int(160 + 60 * (1 - t)), int(200 + 40 * (1 - t))) if t < 0.45 else (70, 90, 60))
d.polygon([(600, 135), (900, 135), (1500, 300), (0, 300)], fill=(55, 55, 58))
d.line([(750, 135), (750, 300)], fill=(230, 230, 230), width=4)
d.polygon([(0, 300), (300, 230), (1200, 230), (1500, 300)], fill=(18, 18, 20))  # dash
im.save(os.path.join(OUT, "simscreen.jpg"), quality=90)
print("ok", sorted(os.listdir(OUT)))
