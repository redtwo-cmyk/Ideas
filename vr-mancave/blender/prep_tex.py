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
if os.path.exists(os.path.join(SRC, "caban.jpg")):          # wool fleece (Poly Haven), charcoal
    save(tint(load("caban.jpg"), (0.13, 0.125, 0.12), contrast=1.25), "rug.jpg")

# --- window view: dusk city skyline strip cut from a Poly Haven panorama
if os.path.exists(os.path.join(SRC, "sunset_jhbcentral.jpg")):
    pano = Image.open(os.path.join(SRC, "sunset_jhbcentral.jpg")).convert("RGB")
    W_, H_ = pano.size
    strip = pano.crop((int(W_ * 0.03), int(H_ * 0.22), int(W_ * 0.97), int(H_ * 0.52))).resize((4096, 728), Image.LANCZOS)
    strip.save(os.path.join(OUT, "skyline.jpg"), quality=92)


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

# checkered flag: a waving cloth (shading + displaced checks), hem on the pole side
H_, W_ = 360, 540
yy, xx = np.mgrid[0:H_, 0:W_].astype(np.float32)
u, v = xx / W_, yy / H_
ph = u * 7.0
v2 = v + 0.035 * np.sin(ph) * u
u2 = u + 0.01 * np.sin(v * 9)
chk = ((np.floor(u2 * 12) + np.floor(v2 * 8)) % 2).astype(np.float32)
shade = 0.72 + 0.28 * np.cos(ph + 0.6) * (0.4 + 0.6 * u)
col = (0.06 + 0.84 * chk) * shade
col[:, :int(W_ * 0.035)] = 0.85 * shade[:, :int(W_ * 0.035)]
save(np.repeat(col[:, :, None], 3, -1), "flag.jpg")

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

# ---- large south-wall prints (original art)
def bigprint(i, w=1200, h=750):
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    if i == 0:   # blueprint side elevation of an original prototype
        d.rectangle([0, 0, w, h], fill=(18, 40, 78))
        for g in range(0, w, 40):
            d.line([(g, 0), (g, h)], fill=(30, 58, 102), width=1)
        for g in range(0, h, 40):
            d.line([(0, g), (w, g)], fill=(30, 58, 102), width=1)
        L = (225, 235, 250)
        body = [(150, 470), (190, 420), (420, 395), (560, 300), (760, 290), (900, 360), (1040, 380), (1060, 470)]
        d.line(body + [body[0]], fill=L, width=4)
        for cx in (300, 900):
            d.ellipse([cx - 85, 400, cx + 85, 570], outline=L, width=4)
            d.ellipse([cx - 45, 440, cx + 45, 530], outline=L, width=2)
        d.line([(940, 300), (1080, 290)], fill=L, width=4); d.line([(1040, 290), (1040, 360)], fill=L, width=3)
        d.line([(215, 620), (985, 620)], fill=L, width=2)
        for xx_ in (215, 985):
            d.line([(xx_, 605), (xx_, 635)], fill=L, width=2)
        d.text((600, 645), "WHEELBASE 2770", font=font(26), fill=L, anchor="mm")
        d.text((60, 60), "PROJECT 37 — SIDE ELEVATION", font=font(34), fill=L)
        d.text((60, 105), "SCALE 1:10   DWG 37-004", font=font(22), fill=(160, 180, 210))
    elif i == 1:   # long-exposure light trails
        d.rectangle([0, 0, w, h], fill=(8, 8, 12))
        r = random.Random(7)
        for k in range(26):
            y0 = 300 + r.uniform(-120, 160)
            col = (255, 60 + r.randint(0, 40), 40) if k % 3 else (255, 245, 225)
            pts = [(x_, y0 + 90 * math.sin(x_ / w * math.pi * 1.2 + k * 0.05) + k * 3) for x_ in range(0, w + 20, 20)]
            d.line(pts, fill=col, width=r.choice([2, 3, 4]))
        im = im.filter(ImageFilter.GaussianBlur(1.2))
        d = ImageDraw.Draw(im)
        d.text((w - 60, h - 60), "NIGHT STINT", font=font(30), fill=(220, 220, 220), anchor="rm")
    elif i == 2:   # typographic number print
        d.rectangle([0, 0, w, h], fill=(236, 230, 216))
        d.text((w * 0.5, h * 0.46), "37", font=font(520), fill=(196, 28, 22), anchor="mm")
        d.rectangle([0, h - 110, w, h], fill=(22, 22, 24))
        d.text((w * 0.5, h - 55), "NO. 37  ·  ENDURANCE  ·  EST. MAN CAVE", font=font(34), fill=(236, 230, 216), anchor="mm")
    else:          # aerial circuit, gold on black
        tm = track_map(222, "Red Gum Raceway", w=w, h=h)
        a = np.asarray(tm).astype(np.float32) / 255
        ink = 1 - a.mean(-1, keepdims=True)
        gold = np.array([0.85, 0.66, 0.28])
        im = Image.fromarray((np.clip(0.05 + ink * gold, 0, 1) * 255).astype(np.uint8))
    return im


ART = os.path.join(HERE, "..", "assets", "art", "night-stint-4k.jpg")   # Nano Banana 4K version of print 1
for i in range(4):
    im = bigprint(i)
    if i == 1 and os.path.exists(ART):
        a = Image.open(ART).convert("RGB")
        w0, h0 = a.size; cw = int(h0 * 1.6)
        im = a.crop(((w0 - cw) // 2, 0, (w0 - cw) // 2 + cw, h0)).resize((1600, 1000), Image.LANCZOS)
    frame(im, border=30, mat=60 if i != 1 else 0).save(os.path.join(OUT, f"bigprint{i}.jpg"), quality=92)

# ---- neon "97" sign: glowing red tube lettering on black
w, h = 1000, 540
im = Image.new("RGB", (w, h), (0, 0, 0))
glow = Image.new("RGB", (w, h), (0, 0, 0))
dg = ImageDraw.Draw(glow)
dg.text((w / 2, h / 2 - 20), "97", font=font(420), fill=(255, 30, 15), anchor="mm")
dg.text((w / 2, h - 50), "PIT GARAGE", font=font(54), fill=(255, 140, 60), anchor="mm")
halo = glow.filter(ImageFilter.GaussianBlur(28))
core = Image.new("RGB", (w, h))
dc = ImageDraw.Draw(core)
dc.text((w / 2, h / 2 - 20), "97", font=font(420), fill=(0, 0, 0), anchor="mm", stroke_width=10, stroke_fill=(255, 210, 200))
dc.text((w / 2, h - 50), "PIT GARAGE", font=font(54), fill=(0, 0, 0), anchor="mm", stroke_width=3, stroke_fill=(255, 235, 200))
tube = glow.filter(ImageFilter.GaussianBlur(6))
a = np.asarray(halo).astype(np.float32) * 0.9 + np.asarray(tube).astype(np.float32) * 0.5 + np.asarray(core).astype(np.float32)
# hollow letters: only the outline tube glows, the letter faces stay dark
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "neon37.jpg"), quality=92)

# --- sim screens: a driver's-eye strip from a Poly Haven road panorama + a simple original HUD
if os.path.exists(os.path.join(SRC, "evening_road_01.jpg")):
    pano = Image.open(os.path.join(SRC, "evening_road_01.jpg")).convert("RGB")
    W_, H_ = pano.size
    im = pano.crop((int(W_ * 0.225), int(H_ * 0.40), int(W_ * 0.615), int(H_ * 0.62))).resize((3000, 600), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    d.polygon([(0, 600), (700, 470), (2300, 470), (3000, 600)], fill=(14, 14, 16))          # dash / bonnet line
    for k in range(15):                                                                    # rev lights
        col = (40, 220, 60) if k < 6 else (240, 200, 20) if k < 11 else (240, 40, 30)
        on = k < 12
        x = 1500 - 7 * 34 + k * 34
        d.ellipse([x, 40, x + 24, 64], fill=col if on else (40, 40, 40))
    d.rounded_rectangle([1380, 480, 1620, 590], radius=14, fill=(8, 8, 10), outline=(80, 80, 85), width=3)
    d.text((1500, 520), "5", font=font(70), fill=(255, 255, 255), anchor="mm")
    d.text((1500, 572), "187 km/h", font=font(26), fill=(200, 200, 200), anchor="mm")
    d.text((80, 60), "LAP 7/12   P3", font=font(34), fill=(255, 255, 255))
    d.text((2920, 60), "1:42.381", font=font(34), fill=(255, 220, 80), anchor="ra")
    im.save(os.path.join(OUT, "simscreen.jpg"), quality=92)

# ---- Nano Banana wall art (assets/art/<name>.jpg) replaces the code-drawn versions when present
def art(name, aspect, border, mat, size):
    f = os.path.join(HERE, "..", "assets", "art", name + ".jpg")
    if not os.path.exists(f):
        return
    a = Image.open(f).convert("RGB")
    w0, h0 = a.size
    if w0 / h0 > aspect:
        cw = int(h0 * aspect); a = a.crop(((w0 - cw) // 2, 0, (w0 - cw) // 2 + cw, h0))
    else:
        ch = int(w0 / aspect); a = a.crop((0, (h0 - ch) // 2, w0, (h0 - ch) // 2 + ch))
    a = a.resize((size, int(size / aspect)), Image.LANCZOS)
    frame(a, border=border, mat=mat).save(os.path.join(OUT, name + ".jpg"), quality=92)

for i in range(4):
    art(f"poster{i}", 0.7, 22, 0, 900)          # 0.7 x 1.0 m frames
    art(f"track{i}", 1.4, 18, 36, 1100)         # 0.7 x 0.5 m
for i in range(3):
    art(f"print{i}", 1.45, 18, 50, 1200)        # office, 1.6 x 1.1 m
for i in (0, 2, 3):
    art(f"bigprint{i}", 1.6, 30, 0, 1600)       # south wall, 2.4 x 1.5 m
print("ok", sorted(os.listdir(OUT)))

# ---- v1.3 helmet shelves: engraved black-anodised plaques (name, years, titles)
from PIL import ImageDraw, ImageFont
PLAQUES = [("AYRTON SENNA", "McLAREN · WORLD CHAMPION 1988 · 1990 · 1991", "plaque0"),
           ("MICHAEL SCHUMACHER", "FERRARI · 7× WORLD CHAMPION", "plaque1"),
           ("MAX VERSTAPPEN", "RED BULL RACING · WORLD CHAMPION", "plaque2")]
for title, sub, nm in PLAQUES:
    w, h = 1200, 240
    rng = np.random.default_rng(7)
    a = 0.055 + 0.012 * rng.standard_normal((h, w)).astype(np.float32)   # brushed: streaks along x
    a = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(0)).resize((w, h)))
    a = np.array(Image.fromarray(a).resize((w // 40, h), Image.BILINEAR).resize((w, h), Image.BICUBIC))
    im = Image.fromarray(a).convert("RGB")
    d = ImageDraw.Draw(im)
    gold = (206, 168, 98)
    d.rectangle([10, 10, w - 11, h - 11], outline=(90, 74, 46), width=3)
    f1 = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-SemiBold.otf", 86)
    f2 = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-Medium.otf", 36 if len(sub) > 34 else 40)
    def ctext(y, s, f, col, spacing=0.0):
        # letter-spaced centred text
        widths = [d.textlength(c, font=f) for c in s]
        tw = sum(widths) + spacing * (len(s) - 1)
        x = (w - tw) / 2
        for c, cw in zip(s, widths):
            d.text((x, y), c, font=f, fill=col)
            x += cw + spacing
    ctext(32, title, f1, gold, 10 if len(title) < 16 else 4)
    ctext(150, sub, f2, (170, 170, 172), 6)
    im.save(os.path.join(OUT, nm + ".jpg"), quality=94)
print("plaques ok")
