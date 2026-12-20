"""Drawing helpers for the livery correction patches (supercar_patches.py, f1_patches.py)."""
import json, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CANVAS = [None]
DIR = [None]


def init(d):
    DIR[0] = d
    CANVAS[0] = json.load(open(os.path.join(d, "canvas.json")))


def preview(views):
    canvas = CANVAS[0]; D = DIR[0]
    for v in views:
        ox, oy, CW, CH = canvas[v]
        base = Image.open(os.path.join(D, f"ref_{v}.png")).convert("RGBA")
        for mats in ("glass", "all", "allforce"):
            p = os.path.join(D, f"patch_{v}_{mats}.png")
            if os.path.exists(p):
                layer = Image.new("RGBA", base.size, (0, 0, 0, 0)); layer.paste(Image.open(p), (ox, oy))
                base.alpha_composite(layer)
        base.convert("RGB").save(os.path.join(D, f"prev_{v}.jpg"), quality=88)


FONT = "/usr/share/fonts/opentype/inter/"
NAVY = (12, 20, 52)
GLASS = (26, 29, 34)
YELLOW = (250, 205, 18)
WHITE = (246, 246, 246)


def font(name, size):
    return ImageFont.truetype(FONT + name, size)


def text_img(s, f, fill, spacing=0, pad=8):
    """Text rendered tight on a transparent image, with letter spacing."""
    tmp = ImageDraw.Draw(Image.new("L", (1, 1)))
    ws = [tmp.textlength(c, font=f) for c in s]
    w = int(sum(ws) + spacing * (len(s) - 1)) + 2 * pad
    asc, desc = f.getmetrics()
    im = Image.new("RGBA", (w, asc + desc + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x = pad
    for c, cw in zip(s, ws):
        d.text((x, pad), c, font=f, fill=fill)
        x += cw + spacing
    return im.crop(im.getbbox())


def place(canvas_im, im, cx, cy, h=None, w=None, box=None):
    if box:   # fit inside (bw, bh)
        k = min(box[0] / im.width, box[1] / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    if h:
        im = im.resize((max(1, round(im.width * h / im.height)), round(h)), Image.LANCZOS)
    if w:
        im = im.resize((round(w), max(1, round(im.height * w / im.width))), Image.LANCZOS)
    canvas_im.alpha_composite(im, (round(cx - im.width / 2), round(cy - im.height / 2)))


def fill(canvas_im, box, col, r=18, feather=5, poly=None):
    """Rounded, feathered rectangle (or polygon) of solid colour (canvas coords)."""
    W, H = canvas_im.size
    m = Image.new("L", (W, H), 0)
    if poly:
        ImageDraw.Draw(m).polygon(poly, fill=255)
    else:
        ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    layer = Image.new("RGBA", (W, H), col + (0,))
    layer.putalpha(m)
    canvas_im.alpha_composite(layer)


def new(view):
    canvas = CANVAS[0]
    ox, oy, CW, CH = canvas[view]
    return Image.new("RGBA", (CW, CH), (0, 0, 0, 0))


def save(view, im, mats):
    canvas = CANVAS[0]; D = DIR[0]
    ox, oy, CW, CH = canvas[view]
    vw, vh = Image.open(os.path.join(D, f"view_{view}.png")).size
    im.crop((ox, oy, ox + vw, oy + vh)).save(os.path.join(D, f"patch_{view}_{mats}.png"))


