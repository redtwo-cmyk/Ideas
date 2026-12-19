"""Repaint a Meshy model's far side (Blender +Y) from its good side (-Y) mirrored, flipping each text box
in place so lettering reads forwards on both sides (graphics like the bull keep facing the front).
  bl/bin/python fix_sides.py -- in.glb workdir map          -> workdir/sidemap.png (good side, x right = +x, z up)
  bl/bin/python fix_sides.py -- in.glb workdir fix boxes.json out.glb
boxes.json: [[x0,x1,z0,z1], ...] in model metres (after transform_apply)."""
import bpy, bmesh, sys, json, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
args = sys.argv[sys.argv.index("--") + 1:]
SRC, W, MODE = args[:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mat = ob.data.materials[0]
bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
def src_img(node):
    while node.type != "TEX_IMAGE": node = node.inputs[0].links[0].from_node
    return node.image
img = src_img(bsdf.inputs["Base Color"].links[0].from_node)
img.filepath_raw = f"{W}/base.png"; img.file_format = "PNG"; img.save()
tex = np.asarray(Image.open(f"{W}/base.png").convert("RGB")).astype(np.float32)
N = tex.shape[0]
bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
tris = [([l.vert.co.copy() for l in f.loops], [Vector(l[uvl].uv) for l in f.loops], f.normal.copy()) for f in bm.faces]
good_idx = [i for i, (v, u, n) in enumerate(tris) if sum(p.y for p in v) / 3 < -0.01]
def raster(i):
    v, u, n = tris[i]
    P = np.array([[a.x * N, (1 - a.y) * N] for a in u])
    x0, y0 = np.floor(P.min(0)).astype(int); x1, y1 = np.ceil(P.max(0)).astype(int)
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1 + 1, N)), np.arange(max(y0, 0), min(y1 + 1, N)))
    q = np.stack([xs.ravel() + 0.5, ys.ravel() + 0.5], -1)
    a, b, c = P
    m = np.array([[b[0] - a[0], c[0] - a[0]], [b[1] - a[1], c[1] - a[1]]])
    if abs(np.linalg.det(m)) < 1e-9: return None
    w = np.linalg.solve(m, (q - a).T).T; l0 = 1 - w[:, 0] - w[:, 1]
    ok = (w[:, 0] >= -0.02) & (w[:, 1] >= -0.02) & (l0 >= -0.02)
    pts = np.stack([l0, w[:, 0], w[:, 1]], -1)[ok] @ np.array([[p.x, p.y, p.z] for p in v])
    return xs.ravel()[ok], ys.ravel()[ok], pts
co = np.array([p for t in tris for p in t[0]]); X0, X1 = co[:, 0].min(), co[:, 0].max(); Z0, Z1 = co[:, 2].min(), co[:, 2].max()
if MODE in ("map", "mapbad"):
    BAD = MODE == "mapbad"
    S = 1600 / (X1 - X0); Wd, Hd = 1600, int((Z1 - Z0) * S) + 1
    M = np.full((Hd, Wd, 3), 128, np.uint8)
    for i in (range(len(tris)) if BAD else good_idx):
        if BAD and (sum(p.y for p in tris[i][0]) / 3 <= 0.01 or tris[i][2].y < 0.3): continue
        if not BAD and tris[i][2].y > -0.3: continue
        r = raster(i)
        if r is None: continue
        xs, ys, pts = r
        px = ((pts[:, 0] - X0) * S).astype(int).clip(0, Wd - 1); pz = ((Z1 - pts[:, 2]) * S).astype(int).clip(0, Hd - 1)
        M[pz, px] = tex[ys, xs]
    im = Image.fromarray(M); from PIL import ImageDraw; d = ImageDraw.Draw(im)
    for k in range(int(X0 * 10), int(X1 * 10) + 1):
        x = (k / 10 - X0) * S; d.line([(x, 0), (x, 8)], fill=(255, 255, 0)); d.text((x + 2, 8), f"{k/10:.1f}", fill=(255, 255, 0))
    for k in range(int(Z0 * 10), int(Z1 * 10) + 1):
        z = (Z1 - k / 10) * S; d.line([(0, z), (8, z)], fill=(0, 255, 255)); d.text((10, z - 5), f"{k/10:.1f}", fill=(0, 255, 255))
    im.save(f"{W}/sidemap{'_bad' if BAD else ''}.png"); print("bounds x", X0, X1, "z", Z0, Z1); raise SystemExit
boxes = json.load(open(args[3])); OUT = args[4]
gv, gf = [], []
for i in good_idx:
    k = len(gv); gv += tris[i][0]; gf.append((k, k + 1, k + 2))
bvh = BVHTree.FromPolygons(gv, gf)
def lookup(x, y, z, ray=False):
    if ray:   # text boxes: the flipped spot can sit where the body is wider/narrower, so look from outside
        loc, nrm, fi, d = bvh.ray_cast(Vector((x, -3.0, z)), Vector((0, 1, 0)))
        if loc is None: return None
    else:
        loc, nrm, fi, d = bvh.find_nearest(Vector((x, -y, z)))
        if loc is None or d > 0.05: return None
    v, u, n = tris[good_idx[fi]]; a, b, c = v
    v0, v1, v2 = b - a, c - a, loc - a
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-14: return None
    wb = (d11 * d20 - d01 * d21) / den; wc = (d00 * d21 - d01 * d20) / den; uv = u[0] * (1 - wb - wc) + u[1] * wb + u[2] * wc
    return tex[int(min(max((1 - uv.y) * N, 0), N - 1)), int(min(max(uv.x * N, 0), N - 1))]
out = tex.copy(); cnt = 0
for i, (v, u, n) in enumerate(tris):
    if sum(p.y for p in v) / 3 <= 0.01 or n.z >= 0.55: continue
    r = raster(i)
    if r is None: continue
    for X, Y, (x, y, z) in zip(*r):
        sx, ray = x, False
        for bx0, bx1, bz0, bz1 in boxes:
            if bx0 <= x <= bx1 and bz0 <= z <= bz1: sx, ray = bx0 + bx1 - x, True; break
        c = lookup(sx, y, z, ray)
        if c is not None: out[Y, X] = c; cnt += 1
print("repainted", cnt)
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(f"{W}/base_fixed.png")
new = bpy.data.images.load(f"{W}/base_fixed.png"); new.pack()
for n in mat.node_tree.nodes:
    if n.type == "TEX_IMAGE" and n.image == img: n.image = new
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="AUTO")
print("exported", OUT)
