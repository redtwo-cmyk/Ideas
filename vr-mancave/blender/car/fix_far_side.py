"""Repaint the car's +Y (Blender) side from the -Y side mirrored, with the race-number box flipped so it reads forwards."""
import bpy, bmesh, sys, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
S = "/tmp/claude-0/s/353299743583/scratchpad"
SRC = "/home/user/Ideas/vr-mancave/assets/car/meshy-v2/model.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
tex = np.asarray(Image.open(f"{S}/v2/img0.jpg").convert("RGB")).astype(np.float32)
N = tex.shape[0]
tris = []
for f in bm.faces:
    tris.append(([l.vert.co.copy() for l in f.loops], [Vector(l[uvl].uv) for l in f.loops], f.normal.copy()))
good_idx = [i for i, (v, u, n) in enumerate(tris) if sum(p.y for p in v) / 3 < -0.02]
gv, gf = [], []
for i in good_idx:
    v = tris[i][0]; k = len(gv); gv += v; gf.append((k, k + 1, k + 2))
bvh = BVHTree.FromPolygons(gv, gf)

def raster(i):
    """texel coords + barycentrics for triangle i in UV space"""
    v, u, n = tris[i]
    P = np.array([[a.x * N, (1 - a.y) * N] for a in u])
    x0, y0 = np.floor(P.min(0)).astype(int); x1, y1 = np.ceil(P.max(0)).astype(int)
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1 + 1, N)), np.arange(max(y0, 0), min(y1 + 1, N)))
    q = np.stack([xs.ravel() + 0.5, ys.ravel() + 0.5], -1)
    a, b, c = P
    m = np.array([[b[0] - a[0], c[0] - a[0]], [b[1] - a[1], c[1] - a[1]]])
    if abs(np.linalg.det(m)) < 1e-9: return None
    w = np.linalg.solve(m, (q - a).T).T
    l0 = 1 - w[:, 0] - w[:, 1]
    ok = (w[:, 0] >= -0.02) & (w[:, 1] >= -0.02) & (l0 >= -0.02)
    bary = np.stack([l0, w[:, 0], w[:, 1]], -1)[ok]
    pts = bary @ np.array([[p.x, p.y, p.z] for p in v])
    return xs.ravel()[ok], ys.ravel()[ok], pts

def sample_uv(uv):
    x = min(max(uv.x * N, 0), N - 1); y = min(max((1 - uv.y) * N, 0), N - 1)
    return tex[int(y), int(x)]

# 1) locate the number on the good side: white texels on door-height side faces
wpts = []
for i in good_idx:
    v, u, n = tris[i]
    if n.y > -0.5: continue
    r = raster(i)
    if r is None: continue
    xs, ys, pts = r
    c = tex[ys, xs]
    white = (c.min(1) > 185) & (c.max(1) - c.min(1) < 40)
    wpts += list(pts[white])
wpts = np.array(wpts)
np.save(f"{S}/wpts.npy", wpts)
import sys
if "--only-detect" in sys.argv: raise SystemExit
zc = np.median(wpts[:, 2])
sel = wpts[np.abs(wpts[:, 2] - zc) < 0.12]
lo, hi = np.percentile(sel, 1, 0), np.percentile(sel, 99, 0)
pad = 0.03
BX = (-0.36, 0.06); BZ = (-0.24, 0.03)
print("number box x", BX, "z", BZ, "white texels", len(wpts), flush=True)

def lookup(x, y, z):
    loc, nrm, fi, d = bvh.find_nearest(Vector((x, -y, z)))
    if loc is None or d > 0.05: return None
    v, u, n = tris[good_idx[fi]]
    a, b, c = v
    v0, v1, v2 = b - a, c - a, loc - a
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-14: return None
    wb = (d11 * d20 - d01 * d21) / den; wc = (d00 * d21 - d01 * d20) / den; wa = 1 - wb - wc
    return sample_uv(u[0] * wa + u[1] * wb + u[2] * wc)

def is_white(c):
    return c.min() > 150 and c.max() - c.min() < 50

NAVY = np.array([14, 24, 46], np.float32)
# 2) repaint the bad side
out = tex.copy()
bad = [i for i, (v, u, n) in enumerate(tris) if sum(p.y for p in v) / 3 > 0.02 and n.z < 0.55]
cnt = 0
for i in bad:
    r = raster(i)
    if r is None: continue
    xs, ys, pts = r
    for X, Y, p in zip(xs, ys, pts):
        x, y, z = p
        c = lookup(x, y, z)
        if c is None: continue
        if BX[0] <= x <= BX[1] and BZ[0] <= z <= BZ[1] and y > 0.12:
            if is_white(c): c = NAVY                      # drop the mirror-image number
            f = lookup(BX[0] + BX[1] - x, y, z)            # the number, flipped inside its box
            if f is not None and is_white(f): c = f
        out[Y, X] = c; cnt += 1
print("repainted texels", cnt, flush=True)
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(f"{S}/v2/img0_fixed.jpg", quality=93)
# 3) swap the texture in and export
raise SystemExit
img = next(i for i in bpy.data.images if i.size[0] == 2048 and any(n.type == "TEX_IMAGE" and n.image == i and n.outputs[0].links and "Base" in n.outputs[0].links[0].to_socket.name for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes))
img.filepath = f"{S}/v2/img0_fixed.jpg"; img.source = "FILE"; img.reload(); img.pack()
bpy.ops.export_scene.gltf(filepath=f"{S}/car_fixed.glb", export_format="GLB", export_image_format="AUTO")
print("done")
