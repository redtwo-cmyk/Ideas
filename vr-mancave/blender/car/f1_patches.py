"""F1 car livery corrections (Oracle Red Bull Racing style), drawn in the orthographic views (0.8 setting).

  python f1_patches.py viewdir      -> viewdir/patch_<view>_<materials>.png for livery_project.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livery_draw import *

init(sys.argv[1])
NAVY = (14, 18, 44)
CARBON = (19, 19, 23)
WHITE = (246, 246, 246)
RBRED = (214, 28, 44)
CY = 531          # car centre line in the top canvas

# ---------------------------------------------------------------- top view (front on the left, car's right side up)
t = new("top")
# rear wing top: mirrored ORACLE -> clean, reading from behind
fill(t, None, CARBON, feather=3, poly=[(2185, 292), (2308, 292), (2308, 770), (2185, 770)])
place(t, text_img("ORACLE", font("Inter-SemiBold.otf", 220), WHITE, spacing=30).rotate(90, expand=True), 2247, 531, box=(80, 400))
# front wing elements: garbled mirrored sponsor text -> plain carbon
for sgn in (1, -1):
    pts = [(105, 118), (398, 104), (392, 250), (262, 452), (98, 452)]
    fill(t, None, CARBON, feather=3, poly=[(x, CY + sgn * (y - CY)) for x, y in pts])
# sidepod top (right side): mirrored Red Bull -> correct, reading from that side (upside down in this view)
fill(t, (1532, 342, 1812, 408), NAVY, r=12, feather=3)
place(t, text_img("Red Bull", font("Inter-ExtraBold.otf", 200), RBRED, spacing=2).rotate(180), 1672, 375, box=(240, 52))
save("top", t, "all")

# ---------------------------------------------------------------- right side (front on the right)
r = new("right")
fill(r, (642, 500, 1345, 640), NAVY, r=26, feather=5)
place(r, text_img("Red Bull", font("Inter-ExtraBold.otf", 200), RBRED, spacing=2), 790, 536, box=(260, 50))
place(r, text_img("ORACLE", font("Inter-SemiBold.otf", 220), WHITE, spacing=34), 1085, 598, box=(470, 62))
save("right", r, "all")

# ---------------------------------------------------------------- rear view
b = new("xpos")
fill(b, (186, 156, 724, 242), CARBON, r=14, feather=3)
place(b, text_img("ORACLE", font("Inter-SemiBold.otf", 220), WHITE, spacing=34), 455, 200, box=(330, 46))
save("xpos", b, "all")

preview(("top", "right", "xpos"))
print("patches ok")
