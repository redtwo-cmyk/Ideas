"""Textures for the Supercar remodel: honeycomb mesh, SUPERCARS windscreen banner, rear-window 97 decal, tyre sidewall.
usage: python remodel_textures.py outdir
"""
import sys, os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
F = "/usr/share/fonts/opentype/inter/"

# honeycomb grille mesh (tiles): dark cells, satin black ribs
S = 512
im = Image.new("RGB", (S, S), (6, 6, 7))
d = ImageDraw.Draw(im)
R = S / 8                                   # cell radius: 4 columns of cells per tile
w = math.sqrt(3) * R
for row in range(-1, 10):
    for col in range(-1, 6):
        cx = col * w + (w / 2 if row % 2 else 0)
        cy = row * 1.5 * R
        pts = [(cx + R * math.cos(math.radians(60 * k + 30)), cy + R * math.sin(math.radians(60 * k + 30))) for k in range(6)]
        d.polygon(pts, fill=(48, 49, 52))
        inner = [(cx + 0.78 * R * math.cos(math.radians(60 * k + 30)), cy + 0.78 * R * math.sin(math.radians(60 * k + 30))) for k in range(6)]
        d.polygon(inner, fill=(4, 4, 5))
# make it tile exactly: the pattern repeats every 2 rows (3R) vertically and w horizontally; crop to a whole period
pw, ph = int(round(4 * w)), int(round(6 * R))
im = im.crop((0, 0, pw, ph)).resize((S, S), Image.LANCZOS)
im.save(os.path.join(out, "honeycomb.png"))

# windscreen banner: yellow, black italic SUPERCARS, thin navy edge lines
W, H = 2048, 272
b = Image.new("RGB", (W, H), (250, 205, 18))
d = ImageDraw.Draw(b)
f = ImageFont.truetype(F + "Inter-BlackItalic.otf", 190)
t = "SUPERCARS"
bb = d.textbbox((0, 0), t, font=f)
d.text(((W - (bb[2] - bb[0])) / 2 - bb[0], (H - (bb[3] - bb[1])) / 2 - bb[1]), t, font=f, fill=(12, 12, 14))
d.rectangle((0, H - 10, W, H), fill=(12, 20, 52))
b.save(os.path.join(out, "banner.png"))

# rear door window decal: white 97 with a black keyline, on transparent
W, H = 1024, 640
dcl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(dcl)
f = ImageFont.truetype(F + "Inter-Black.otf", 520)
bb = d.textbbox((0, 0), "97", font=f)
pos = ((W - (bb[2] - bb[0])) / 2 - bb[0], (H - (bb[3] - bb[1])) / 2 - bb[1])
d.text(pos, "97", font=f, fill=(10, 10, 12, 255), stroke_width=14, stroke_fill=(10, 10, 12, 255))
d.text(pos, "97", font=f, fill=(250, 250, 250, 255))
dcl.save(os.path.join(out, "decal97.png"))

# tyre sidewall: black rubber, DUNLOP lettering twice round the wall (u = angle, v = radius 0 inner .. 1 outer)
W, H = 2048, 128
tw = Image.new("RGB", (W, H), (14, 14, 15))
d = ImageDraw.Draw(tw)
f = ImageFont.truetype(F + "Inter-ExtraBold.otf", 64)
for k in range(2):
    txt = "DUNLOP"
    bb = d.textbbox((0, 0), txt, font=f)
    x = k * W / 2 + W / 4 - (bb[2] - bb[0]) / 2
    d.text((x - bb[0], (H - (bb[3] - bb[1])) / 2 - bb[1]), txt, font=f, fill=(225, 205, 40))
tw.save(os.path.join(out, "sidewall.png"))
print("textures in", out)
