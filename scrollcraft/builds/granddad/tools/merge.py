"""Merge Gemini colourisation with the original scan so faces stay original.
L channel = AI everywhere, except detected faces where the original's
(upscaled, tone-matched) luminance is used. Output: assets/<name>.webp"""
import cv2, numpy as np, sys, os, glob
B = '/home/user/Ideas/scrollcraft/builds/granddad'
YN = os.path.expanduser('~/.cache/yunet/yunet.onnx')
MAXS = int(os.environ.get('MAXS', 1800))

def faces(g):
    """YuNet on the original scan at a few scales; returns x,y,w,h boxes."""
    out = []; H, W = g.shape[:2]; c = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
    for s in (0.5, 1.0):
        im = cv2.resize(c, None, fx=s, fy=s) if s != 1 else c
        d = cv2.FaceDetectorYN.create(YN, '', (im.shape[1], im.shape[0]), 0.7, 0.3, 5000)
        _, r = d.detect(im)
        for f in (r if r is not None else []):
            x, y, w, h = (f[:4] / s)
            if not any(abs(x - a) < w * .5 and abs(y - b) < h * .5 for a, b, _, _ in out):
                out.append((x, y, w, h))
    return out

def run(n):
    ai = cv2.imread(f'{B}/ai/{n}.png'); H, W = ai.shape[:2]
    src = cv2.imread(f'{B}/src/{n}.jpg', 0)
    up = cv2.resize(src, (W, H), interpolation=cv2.INTER_LANCZOS4)
    # global alignment (translation) between AI and original
    a = cv2.cvtColor(ai, cv2.COLOR_BGR2GRAY).astype(np.float32); b = up.astype(np.float32)
    (dx, dy), _ = cv2.phaseCorrelate(cv2.GaussianBlur(b, (0, 0), 3), cv2.GaussianBlur(a, (0, 0), 3))
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    up = cv2.warpAffine(up, M, (W, H), borderMode=cv2.BORDER_REFLECT)
    # light unsharp on the original so upscaled faces are not soft
    bl = cv2.GaussianBlur(up, (0, 0), 1.6); up = cv2.addWeighted(up, 1.5, bl, -0.5, 0)
    lab = cv2.cvtColor(ai, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]
    fs = faces(cv2.equalizeHist(up))
    m = np.zeros((H, W), np.float32)
    for (x, y, w, h) in fs:
        cx, cy, r = x + w / 2, y + h / 2, max(w, h) * 0.78
        cv2.ellipse(m, (int(cx), int(cy - h * .08)), (int(r * .85), int(r)), 0, 0, 360, 1, -1)
    if fs:
        m = cv2.GaussianBlur(m, (0, 0), max(4, W / 300))
        o = up.astype(np.float32)
        # tone-match original to AI inside the mask
        sg = max(3, np.median([w for _, _, w, _ in fs]) / 7)
        o = o + cv2.GaussianBlur(L, (0, 0), sg) - cv2.GaussianBlur(o, (0, 0), sg)
        L[:] = L * (1 - m) + o * m
    out = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    s = MAXS / max(W, H)
    if s < 1: out = cv2.resize(out, (round(W * s), round(H * s)), interpolation=cv2.INTER_AREA)
    os.makedirs(f'{B}/assets', exist_ok=True)
    cv2.imwrite(f'{B}/assets/{n}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 82])
    if os.environ.get('DBG'):
        v = out.copy(); sc = out.shape[1] / W
        for (x, y, w, h) in fs: cv2.rectangle(v, (int(x*sc), int(y*sc)), (int((x+w)*sc), int((y+h)*sc)), (0, 0, 255), 3)
        cv2.imwrite(f'{B}/ai/dbg-{n}.jpg', cv2.resize(v, None, fx=.4, fy=.4))
    print(n, 'shift', round(dx, 1), round(dy, 1), 'faces', len(fs))

for n in (sys.argv[1:] or [os.path.basename(p)[:-4] for p in sorted(glob.glob(B + '/ai/*.png'))]):
    run(n)
