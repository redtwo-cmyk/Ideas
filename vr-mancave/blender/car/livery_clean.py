"""Clean an AI-generated livery texture in UV space: fill the black creases/grime the generator leaves inside a
flat body colour, and smooth blotchy paint, without touching logos, text, tyres or windows.

usage: python livery_clean.py in.png out.png [body_r body_g body_b]  (default body = navy 12,20,52)
"""
import sys, numpy as np, cv2

src, dst = sys.argv[1], sys.argv[2]
body = np.array([int(v) for v in sys.argv[3:6]] if len(sys.argv) > 5 else [12, 20, 52], np.float32)  # RGB
im = cv2.imread(src, cv2.IMREAD_COLOR)            # BGR
f = im.astype(np.float32)
rgb = f[..., ::-1]
dist = np.linalg.norm(rgb - body, axis=2)
v = f.max(axis=2)
paint = (dist < 38).astype(np.uint8)              # pixels that are clearly the body colour
s = max(3, im.shape[0] // 512)                    # kernel scales with texture size
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * s + 1, 4 * s + 1))
closed = cv2.morphologyEx(paint, cv2.MORPH_CLOSE, k)
# holes inside the paint that are darker than it: creases, grime, seams the generator drew
holes = ((closed > 0) & (paint == 0) & (v < body.max() + 30)).astype(np.uint8)
holes = cv2.dilate(holes, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
out = cv2.inpaint(im, holes * 255, 5, cv2.INPAINT_TELEA)
# even out the blotchy paint: edge-preserving smoothing restricted to paint areas
smooth = cv2.bilateralFilter(out, 9, 18, 9)
m = cv2.GaussianBlur(((paint | holes) * 255).astype(np.uint8), (0, 0), 1.2).astype(np.float32)[..., None] / 255
# pull the paint gently toward the clean body colour (keeps baked shading, drops noise)
target = body[::-1][None, None, :]
lum = smooth.astype(np.float32).mean(axis=2, keepdims=True) / max(1.0, body.mean())
clean = 0.55 * smooth.astype(np.float32) + 0.45 * np.clip(target * np.clip(lum, 0.75, 1.3), 0, 255)
res = f * (1 - m) + clean * m
cv2.imwrite(dst, np.clip(res, 0, 255).astype(np.uint8))
print("holes filled px:", int(holes.sum()), "paint px:", int(paint.sum()))
