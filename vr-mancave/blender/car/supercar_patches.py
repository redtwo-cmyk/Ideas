"""Supercar livery corrections, drawn in the flat orthographic views from livery_views.py (0.8 mm/px setting).

  python supercar_patches.py viewdir

Writes viewdir/patch_<view>_<materials>.png (RGBA; alpha = where to repaint). livery_project.py bakes them onto
the car's texture. Coordinates are in the padded reference canvases (ref_<view>.png)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livery_draw import *

init(sys.argv[1])
NAVY = (12, 20, 52)
GLASS = (26, 29, 34)
YELLOW = (250, 205, 18)
WHITE = (246, 246, 246)


# ---------------------------------------------------------------- top view (front of car on the left)
g = new("top")
fill(g, (700, 150, 2260, 960), GLASS, r=40, feather=0)          # glass only: clean tinted windscreen / rear window
save("top", g, "glass")
t = new("top")
fill(t, (1165, 225, 1850, 880), NAVY, r=60, feather=7)          # roof: clear the messy art and stray text
fill(t, (900, 690, 1000, 860), NAVY, r=20, feather=4)           # stray "ZZ"
n97 = text_img("97", font("Inter-ExtraBold.otf", 400), WHITE)   # reads from the car's left (driver's) side
place(t, n97, 1510, 552, box=(430, 300))
# windscreen banner: yellow strip along the top of the windscreen, SUPERCARS reading from the front
fill(t, (985, 236, 1168, 872), YELLOW, r=14, feather=2)   # plain yellow; the lettering comes from the front view
# rear wing top: AMPOL reading from behind
fill(t, (2385, 205, 2535, 915), NAVY, r=14, feather=3)
amp = text_img("AMPOL", font("Inter-Black.otf", 240), WHITE, spacing=14).rotate(90, expand=True)
place(t, amp, 2460, 560, box=(90, 520))
save("top", t, "all")

# ---------------------------------------------------------------- rear view
g = new("xpos")
fill(g, (205, 150, 905, 262), GLASS, r=20, feather=0)
save("xpos", g, "glass")
r = new("xpos")
fill(r, (205, 104, 905, 168), NAVY, r=10, feather=2)           # wing rear face
place(r, text_img("AMPOL", font("Inter-Black.otf", 200), WHITE, spacing=16), 555, 136, h=40)
fill(r, (395, 282, 715, 478), NAVY, r=26, feather=5)           # boot lid: mirrored number + text
place(r, text_img("97", font("Inter-ExtraBold.otf", 300), WHITE), 555, 360, h=118)
place(r, text_img("RED BULL AMPOL RACING", font("Inter-Bold.otf", 120), WHITE, spacing=10), 555, 448, w=250)
fill(r, (440, 596, 670, 626), NAVY, r=8, feather=2)            # garbled diffuser text
save("xpos", r, "all")

# ---------------------------------------------------------------- front view
f = new("xneg")
fill(f, (380, 548, 732, 608), NAVY, r=12, feather=3)           # mirrored text on the bumper
place(f, text_img("AMPOL", font("Inter-Black.otf", 200), WHITE, spacing=16), 556, 578, h=40)
fill(f, (295, 612, 560, 672), NAVY, r=10, feather=3)           # garbled splitter block
save("xneg", f, "all")
b = new("xneg")   # windscreen banner seen from the front, forced over the whole old strip
fill(b, (228, 118, 888, 204), YELLOW, r=10, feather=2)
place(b, text_img("SUPERCARS", font("Inter-BlackItalic.otf", 200), (14, 14, 16), spacing=12), 558, 161, box=(470, 56))
save("xneg", b, "allforce")

preview(("top", "xpos", "xneg"))
print("patches ok")
