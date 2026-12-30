"""Supercar remodel (v1.4): replace the parts the AI mesh got wrong with modelled ones.

usage: python supercar_remodel.py in.glb out.glb views.json texdir [--no-smooth]

in.glb   the Supercar with livery + interior (supercar_interior.py output)
views    views.json from livery_views.py (orthographic views at 0.5 mm/px); polygons below are traced on those
         images (px) - front = view_xneg, rear = view_xpos, side = view_left (mirrored for view_right)
texdir   honeycomb.png, banner.png, decal97.png, sidewall.png (remodel_textures.py)

What it does, each as a "pocket": the outline is cut cleanly into the body (bisect along every outline edge),
the AI surface inside is removed, and a smooth new surface is fitted (ray-cast onto the old surface, then relaxed)
  * glass: windscreen (with the SUPERCARS banner as a real decal), all side windows (97 decal on the rear doors),
    rear screen; black rubber seals round every pane; one wiper
  * headlights: clear lens, black-chrome housing, twin projectors, LED daytime-running strip (emissive)
  * taillights: red lens over a dark housing with three LED bars (emissive red)
  * grille, lower intake, rear diffuser: recessed honeycomb mesh behind a gloss-black bezel
  * fog lights and quad exhaust tips
  * wheels: new tyres (DUNLOP sidewalls), 10-spoke gunmetal centre-lock rims with red nuts, discs, red calipers,
    black wheel-arch liners - the AI wheels are deleted
  * a light Laplacian smooth of the paint to take the lumps out (volume preserving)
Model units: car is 2 long, 1 unit = 2.447 m. Front = -X, up = +Z, car's right = +Y.
"""
import bpy, bmesh, sys, math, json, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from mathutils.kdtree import KDTree

a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST, VIEWS, TEX = a[0], a[1], a[2], a[3]
SMOOTH = "--smooth" in a          # tested: the Laplacian pass made the AI surface look crumpled, so off by default
U = 1 / 2.447

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = [o for o in bpy.data.objects if o.type == "MESH"][0]
mats = body.data.materials
names = [m.name for m in mats]
PAINT = next(i for i, n in enumerate(names) if n.startswith("Material"))
WINDOW = names.index("window") if "window" in names else None
BODY = {PAINT} | ({WINDOW} if WINDOW is not None else set())

VJ = json.load(open(VIEWS))
VIEW = {}
for k, v in VJ["views"].items():
    VIEW[k] = dict(c=Vector(v["center"]), r=Vector(v["right"]), u=Vector(v["up"]), d=Vector(v["dir"]), W=v["W"], H=v["H"], s=v["m_per_px"])


def px(view, x, y):
    v = VIEW[view]
    return ((x - v["W"] / 2) * v["s"], (v["H"] / 2 - y) * v["s"])


def mirror_px(view, poly):
    return [(VIEW[view]["W"] - x, y) for x, y in poly][::-1]


def old_side(poly):
    """side-window outlines were traced on the 0.8 mm/px left view (2600 x 794)"""
    return [((x - 1300) * 0.0008, (397 - y) * 0.0008) for x, y in poly]


# ---------------------------------------------------------------- materials
def mat(name, rgb, rough, metal=0.0, alpha=1.0, emit=None, estr=1.0, tex=None, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    if tex:
        im = bpy.data.images.load(os.path.join(TEX, tex))
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = im
        nt.links.new(tn.outputs["Color"], b.inputs["Base Color"])
        if alpha == "tex":
            nt.links.new(tn.outputs["Alpha"], b.inputs["Alpha"])
    if alpha == "tex" or (isinstance(alpha, float) and alpha < 1):
        if alpha != "tex":
            b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = estr
    m.use_backface_culling = False
    mats.append(m)
    return len(mats) - 1


M = dict(
    glass=mat("glass_clear", (0.02, 0.025, 0.03), 0.03, alpha=0.12),
    tint=mat("glass_tint", (0.01, 0.012, 0.015), 0.03, alpha=0.6),
    banner=mat("banner", (1, 1, 1), 0.35, tex="banner.png"),
    decal=mat("decal97", (1, 1, 1), 0.4, alpha="tex", tex="decal97.png"),
    seal=mat("seal", (0.012, 0.012, 0.013), 0.6),
    lens=mat("lens", (0.9, 0.92, 0.95), 0.02, alpha=0.1),
    chrome=mat("chrome", (0.7, 0.7, 0.72), 0.12, metal=1.0),
    blackchrome=mat("black_chrome", (0.05, 0.05, 0.055), 0.2, metal=1.0),
    drl=mat("led_white", (0.9, 0.95, 1.0), 0.3, emit=(0.85, 0.92, 1.0), estr=4.0),
    projector=mat("projector", (0.03, 0.035, 0.04), 0.05, emit=(0.5, 0.55, 0.6), estr=0.4),
    taillens=mat("tail_lens", (0.42, 0.01, 0.01), 0.14, alpha=0.85),
    tailback=mat("tail_back", (0.08, 0.005, 0.005), 0.25, metal=0.6),
    ledred=mat("led_red", (0.9, 0.02, 0.01), 0.3, emit=(1.0, 0.04, 0.02), estr=3.0),
    honey=mat("honeycomb", (1, 1, 1), 0.55, tex="honeycomb.png"),
    gloss=mat("gloss_black", (0.012, 0.012, 0.014), 0.18),
    pipe=mat("exhaust", (0.35, 0.3, 0.27), 0.3, metal=1.0),
    soot=mat("soot", (0.01, 0.01, 0.01), 0.9),
    rubber=mat("tyre", (0.022, 0.022, 0.024), 0.82, spec=0.3),
    sidewall=mat("sidewall", (1, 1, 1), 0.8, tex="sidewall.png", spec=0.3),
    rim=mat("rim", (0.07, 0.072, 0.078), 0.32, metal=0.9),
    lip=mat("rim_lip", (0.55, 0.55, 0.57), 0.18, metal=1.0),
    nut=mat("wheel_nut", (0.6, 0.03, 0.02), 0.3, metal=0.5),
    disc=mat("disc", (0.33, 0.33, 0.34), 0.45, metal=1.0),
    hat=mat("disc_hat", (0.12, 0.12, 0.13), 0.4, metal=0.8),
    caliper=mat("caliper", (0.62, 0.03, 0.02), 0.35),
    liner=mat("arch_liner", (0.008, 0.008, 0.009), 0.9),
)

bm = bmesh.new()
bm.from_mesh(body.data)
bm.faces.ensure_lookup_table()

# ---------------------------------------------------------------- 0. take the lumps out of the paint
if SMOOTH:
    vs = [v for v in bm.verts if v.link_faces and all(f.material_index == PAINT for f in v.link_faces)]
    for _ in range(2):
        bmesh.ops.smooth_laplacian_vert(bm, verts=vs, lambda_factor=0.35, lambda_border=0.0,
                                        use_x=True, use_y=True, use_z=True, preserve_volume=True)
    print("smoothed", len(vs), "verts")


# ---------------------------------------------------------------- 1. the AI wheels go
WHEELS = [(-0.610, -0.165), (0.541, -0.165)]          # (x centre, z centre), model units
R_TYRE = 0.343 * U
Y_OUT = 0.379
dead = []
for f in bm.faces:
    c = f.calc_center_median()
    for wx, wz in WHEELS:
        if math.hypot(c.x - wx, c.z - wz) < R_TYRE + 0.006 and 0.19 < abs(c.y) < Y_OUT + 0.012:
            dead.append(f); break
bmesh.ops.delete(bm, geom=dead, context="FACES")
print("removed AI wheels:", len(dead), "faces")
bm.faces.ensure_lookup_table()

# surface the pockets are fitted to (body only)
srf = bm.copy()
bmesh.ops.delete(srf, geom=[f for f in srf.faces if f.material_index not in BODY], context="FACES")
BVH0 = BVHTree.FromBMesh(srf)


SKIP = None      # optional fn(world point) -> True to look through that hit (e.g. the rear wing in front of the screen)


def depth(view, uv, window=0.0):
    """distance along the view dir from the view plane to the body surface at uv (deepest hit within `window`
    of the first, so wiper arms and stickers standing proud of the glass are looked through)"""
    v = VIEW[view]
    o = v["c"] + v["r"] * uv[0] + v["u"] * uv[1] - v["d"] * 5
    hit = BVH0.ray_cast(o, v["d"], 20)
    while SKIP and hit[0] is not None and SKIP(hit[0]):
        hit = BVH0.ray_cast(hit[0] + v["d"] * 1e-5, v["d"], 20)
    if hit[0] is None:
        return None
    t0 = (hit[0] - o).length; best = t0
    while window > 0:
        o2 = hit[0] + v["d"] * 1e-5
        hit = BVH0.ray_cast(o2, v["d"], window)
        if hit[0] is None or (hit[0] - o).length - 0 > t0 + window:
            break
        if hit[1].dot(-v["d"]) > 0.05 or True:
            best = (hit[0] - o).length
    return best - 5


def robust(ts, jump=0.035, k=4, closed=True):
    """replace misses and outliers (rays that slipped past an edge onto the far side or the wing) with the
    median of their neighbours along the line; slopes along the line are kept"""
    n = len(ts)
    good = [t for t in ts if t is not None]
    if not good:
        return [0.0] * n
    out = list(ts)
    for i in range(n):
        idx = [(i + d) % n if closed else i + d for d in range(-k, k + 1) if d and (closed or 0 <= i + d < n)]
        nb = sorted(ts[j] for j in idx if ts[j] is not None)
        if not nb:
            out[i] = ts[i] if ts[i] is not None else sorted(good)[len(good) // 2]
            continue
        med = nb[len(nb) // 2]
        if ts[i] is None or abs(ts[i] - med) > jump:
            out[i] = med
    return out


def surf_line(view, pts2, window=0.0, off=0.0, closed=True):
    """points on the body surface along a 2-D line"""
    ts = [depth(view, (p[0], p[1]), window) for p in pts2]
    if closed:
        ts = robust(ts)
    else:                                       # short open strips: only fill misses
        good = [t for t in ts if t is not None] or [0.0]
        ts = [t if t is not None else good[0] for t in ts]
    return [world(view, (p[0], p[1]), t + off) for p, t in zip(pts2, ts)]

def world(view, uv, t):
    v = VIEW[view]
    return v["c"] + v["r"] * uv[0] + v["u"] * uv[1] + v["d"] * t


def to_uv(view, p):
    v = VIEW[view]
    q = p - v["c"]
    return (q.dot(v["r"]), q.dot(v["u"]), q.dot(v["d"]))


def inside(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def resample(poly, ds):
    out = []
    for i in range(len(poly)):
        p0, p1 = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
        n = max(1, int((p1 - p0).length / ds))
        out += [p0.lerp(p1, k / n) for k in range(n)]
    return out


def dist_to_poly(pt, poly):
    p = Vector(pt); best = 9
    for i in range(len(poly)):
        a_, b_ = Vector(poly[i]), Vector(poly[i - 1])
        ab = b_ - a_; t = max(0, min(1, (p - a_).dot(ab) / max(ab.length_squared, 1e-12)))
        best = min(best, (a_ + ab * t - p).length)
    return best


new_parts = []      # (verts, faces, mat index per face, uvs per face-corner or None)


def add_mesh(verts, faces, mi, uvs=None):
    new_parts.append((verts, faces, mi, uvs))


def cut_and_remove(view, poly, ref, front_tol, back_tol):
    """bisect the body along the outline and delete the AI surface inside it"""
    v = VIEW[view]
    us = [p[0] for p in poly]; vs_ = [p[1] for p in poly]
    bb = (min(us) - 0.02, min(vs_) - 0.02, max(us) + 0.02, max(vs_) + 0.02)

    def in_bb(co):
        q = to_uv(view, co)
        return bb[0] < q[0] < bb[2] and bb[1] < q[1] < bb[3]
    F = {f for f in bm.faces if f.material_index in BODY and in_bb(f.verts[0].co)}
    for i in range(len(poly)):
        p0, p1 = poly[i], poly[(i + 1) % len(poly)]
        e = (v["r"] * (p1[0] - p0[0]) + v["u"] * (p1[1] - p0[1]))
        if e.length < 1e-9:
            continue
        no = e.cross(v["d"]).normalized()
        co = world(view, p0, 0)
        sb = (min(p0[0], p1[0]) - 0.003, min(p0[1], p1[1]) - 0.003, max(p0[0], p1[0]) + 0.003, max(p0[1], p1[1]) + 0.003)

        def near(f):
            for x in f.verts:
                q = to_uv(view, x.co)
                if sb[0] < q[0] < sb[2] and sb[1] < q[1] < sb[3]:
                    return True
            return False
        G = [f for f in F if f.is_valid and near(f)]
        if not G:
            continue
        geom = G + list({x for f in G for x in f.verts}) + list({x for f in G for x in f.edges})
        res = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=co, plane_no=no)
        newv = [g for g in res["geom_cut"] if isinstance(g, bmesh.types.BMVert)]
        F = {f for f in F if f.is_valid} | {f for x in newv for f in x.link_faces if f.material_index in BODY and in_bb(f.verts[0].co)}
    bm.normal_update()
    dead = []
    for f in F:
        if not f.is_valid:
            continue
        c = f.calc_center_median()
        q = to_uv(view, c)
        if not inside((q[0], q[1]), poly):
            continue
        t = ref((q[0], q[1]))
        if t - front_tol <= q[2] <= t + back_tol:
            dead.append(f)
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    bm.faces.ensure_lookup_table()
    return len(dead)


def loop_order(V2, idx):
    """boundary vertex indices ordered by angle round their centroid (outlines here are star-shaped)"""
    c = sum((V2[i] for i in idx), Vector((0, 0))) / len(idx)
    return sorted(idx, key=lambda i: math.atan2(V2[i].y - c.y, V2[i].x - c.x))


def lens_surface(view, poly, spacing, window=0.0, relax=40, membrane=False):
    """triangulated, smooth surface over the outline: boundary on the old surface, inside relaxed"""
    bnd = resample(poly, spacing * 0.7)
    us = [p[0] for p in poly]; vs_ = [p[1] for p in poly]
    pts = list(bnd)
    nb = len(bnd)
    y = min(vs_) + spacing / 2
    row = 0
    while y < max(vs_):
        x = min(us) + spacing / 2 + (spacing / 2 if row % 2 else 0)
        while x < max(us):
            if inside((x, y), poly) and dist_to_poly((x, y), poly) > spacing * 0.45:
                pts.append(Vector((x, y)))
            x += spacing
        y += spacing * 0.866; row += 1
    r = delaunay_2d_cdt(pts, [], [list(range(nb))], 1, 1e-7, True)
    V2, tris = r[0], r[2]
    used = sorted({i for t in tris for i in t})
    remap = {o: n for n, o in enumerate(used)}
    V2 = [V2[i] for i in used]
    tris = [[remap[i] for i in t] for t in tris]
    is_b = [False] * len(V2)
    for n, o in enumerate(used):
        if r[3][o] and r[3][o][0] < nb:
            is_b[n] = True
    T = [depth(view, (p.x, p.y), window) if (is_b[i] or not membrane) else None for i, p in enumerate(V2)]
    bidx = [i for i in range(len(V2)) if is_b[i]]
    if bidx:
        bl = [l for l in loop_order(V2, bidx)]
        rb = robust([T[i] for i in bl])
        for i, t in zip(bl, rb):
            T[i] = t
    known = [t for t in T if t is not None]
    fill = sum(known) / max(1, len(known))
    T = [fill if t is None else t for t in T]
    nbr = [set() for _ in V2]
    for t in tris:
        for i in range(3):
            nbr[t[i]].update((t[(i + 1) % 3], t[(i + 2) % 3]))
    for _ in range(relax if not membrane else max(relax, 150)):
        T = [T[i] if is_b[i] else 0.5 * T[i] + 0.5 * sum(T[j] for j in nbr[i]) / len(nbr[i]) for i in range(len(V2))]
    # boundary loop (in order) = the first nb points if they survived
    loop = [remap[i] for i in range(nb) if i in remap]
    return V2, tris, T, loop


def pocket(view, poly, spacing, depth_in, lens_mi=None, back_mi=None, wall_mi=None, back_uv_scale=None,
           min_dot=0.05, tol=0.012, window=0.0, lift=0.0015, bezel=None, bezel_r=0.003, decals=(), relax=40,
           band=None, front_tol=0.03):
    V2, tris, T, loop = lens_surface(view, poly, spacing, window, relax, membrane=(lens_mi is None))
    kd = KDTree(len(V2))
    for i, p in enumerate(V2):
        kd.insert((p.x, p.y, 0), i)
    kd.balance()

    def ref(uv):
        hits = kd.find_n((uv[0], uv[1], 0), 3)
        w = [1 / max(h[2], 1e-5) for h in hits]
        return sum(T[h[1]] * wi for h, wi in zip(hits, w)) / sum(w)
    n = cut_and_remove(view, poly, ref, front_tol, max(tol, depth_in + 0.012))
    v = VIEW[view]
    if lens_mi is not None:
        verts = [world(view, (p.x, p.y), T[i] - lift) for i, p in enumerate(V2)]
        fm = []
        uvs = []
        for t in tris:
            c = (V2[t[0]] + V2[t[1]] + V2[t[2]]) / 3
            mi = lens_mi
            uv = None
            if band and c.y > band[0]:              # windscreen banner zone
                mi = band[1]
                u0, u1, v0, v1 = band[2]
                uv = [((V2[i].x - u0) / (u1 - u0), (V2[i].y - v0) / (v1 - v0)) for i in t]
            fm.append(mi); uvs.append(uv)
        add_mesh(verts, tris, fm, uvs)
        for rect, mi in decals:
            u0, v0, u1, v1 = rect
            dt = [t for t in tris if all(u0 <= V2[i].x <= u1 and v0 <= V2[i].y <= v1 for i in t)]
            dv = [world(view, (p.x, p.y), T[i] - lift - 0.0008) for i, p in enumerate(V2)]
            add_mesh(dv, dt, [mi] * len(dt), [[((V2[i].x - u0) / (u1 - u0), (V2[i].y - v0) / (v1 - v0)) for i in t] for t in dt])
    if depth_in > 0:
        flat = sum(T) / len(T)
        back = [world(view, (p.x, p.y), 0.5 * (T[i] + flat) + depth_in) for i, p in enumerate(V2)]
        sc = back_uv_scale or 1.0
        add_mesh(back, [t[::-1] for t in tris], [back_mi] * len(tris),
                 [[(V2[i].x / sc, V2[i].y / sc) for i in t[::-1]] for t in tris])
        rim = [world(view, (V2[i].x, V2[i].y), T[i]) for i in loop]
        rb = [back[i] for i in loop]
        wv = rim + rb
        k = len(loop)
        wf = [[j, (j + 1) % k, k + (j + 1) % k, k + j] for j in range(k)]
        add_mesh(wv, wf, [wall_mi] * len(wf))
    if bezel is not None:
        pts = [world(view, (V2[i].x, V2[i].y), T[i] - lift * 0.5) for i in loop]
        tube_loop(pts, bezel_r, bezel)
    print(f"pocket {view}: removed {n} faces, {len(tris)} tris")
    return V2, T


def tube_loop(pts, r, mi, closed=True, seg=5):
    """a round tube along a polyline (seals, bezels, LED strips, wipers)"""
    n = len(pts)
    if n < 2:
        return
    verts, faces = [], []
    rng = range(n) if closed else range(n)
    for i in rng:
        p = pts[i]
        a_ = pts[(i - 1) % n] if (closed or i > 0) else pts[i]
        b_ = pts[(i + 1) % n] if (closed or i < n - 1) else pts[i]
        t = (b_ - a_).normalized()
        nrm = t.orthogonal().normalized(); bnr = t.cross(nrm)
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            verts.append(p + (nrm * math.cos(ang) + bnr * math.sin(ang)) * r)
    m = n if closed else n - 1
    for i in range(m):
        j = (i + 1) % n
        for k in range(seg):
            faces.append([i * seg + k, i * seg + (k + 1) % seg, j * seg + (k + 1) % seg, j * seg + k])
    add_mesh(verts, faces, [mi] * len(faces))


def cylinder(p0, p1, r, mi, seg=16, caps=True, r1=None):
    p0, p1 = Vector(p0), Vector(p1)
    ax = (p1 - p0).normalized()
    nrm = ax.orthogonal().normalized(); bnr = ax.cross(nrm)
    r1 = r if r1 is None else r1
    verts = []
    for p, rr in ((p0, r), (p1, r1)):
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            verts.append(p + (nrm * math.cos(ang) + bnr * math.sin(ang)) * rr)
    faces = [[k, (k + 1) % seg, seg + (k + 1) % seg, seg + k] for k in range(seg)]
    if caps:
        faces += [list(range(seg))[::-1], list(range(seg, 2 * seg))]
    add_mesh(verts, faces, [mi] * len(faces))


# ---------------------------------------------------------------- 2. glass
S = 0.0005
FRONT_WS = [px("xneg", x, y) for x, y in [(362, 157), (1418, 157), (1442, 250), (1500, 482), (268, 482), (332, 250)]]
band_v = px("xneg", 0, 302)[1]
bu0, bu1 = px("xneg", 352, 0)[0], px("xneg", 1422, 0)[0]
bv0, bv1 = px("xneg", 0, 302)[1], px("xneg", 0, 157)[1]
V2, T = pocket("xneg", FRONT_WS, 0.011, 0, lens_mi=M["glass"], min_dot=0.05, tol=0.02, window=0.03, front_tol=0.06,
               band=(band_v, M["banner"], (bu0, bu1, bv0, bv1)), relax=60)
# seal round the windscreen
ws_seal = surf_line("xneg", resample(FRONT_WS, 0.01), 0.03, -0.001)
tube_loop(ws_seal, 0.0028, M["seal"])
# one wiper, parked along the base of the screen, arm from the driver's side
wp = []
for k in range(14):
    x_ = 1300 - k * 52; y_ = 470 - k * 2.2
    uv = px("xneg", x_, y_)
    wp.append(uv)
wp = surf_line("xneg", wp, 0.03, -0.004, closed=False)
tube_loop(wp, 0.0022, M["gloss"], closed=False)

SIDE_FRONT = old_side([(1003, 298), (1040, 236), (1180, 150), (1300, 113), (1388, 106), (1392, 294)])
SIDE_REAR = old_side([(1463, 106), (1759, 104), (1764, 289), (1461, 291)])
SIDE_QTR = old_side([(1783, 140), (1835, 139), (1910, 190), (1918, 266), (1783, 266)])
dec_rect = (min(p[0] for p in SIDE_REAR) + 0.01, min(p[1] for p in SIDE_REAR) + 0.004,
            max(p[0] for p in SIDE_REAR) - 0.01, max(p[1] for p in SIDE_REAR) - 0.004)
for view, sgn in (("left", 1), ("right", -1)):
    for poly, mi, dec in ((SIDE_FRONT, M["glass"], ()), (SIDE_REAR, M["tint"], None), (SIDE_QTR, M["tint"], ())):
        pp = [(sgn * u, v_) for u, v_ in poly]
        if sgn < 0:
            pp = pp[::-1]
        if dec is None:
            r_ = dec_rect if sgn > 0 else (-dec_rect[2], dec_rect[1], -dec_rect[0], dec_rect[3])
            dec = ((r_, M["decal"]),)
        pocket(view, pp, 0.011, 0, lens_mi=mi, tol=0.015, window=0.01, decals=dec, front_tol=0.01)
        seal = surf_line(view, resample(pp, 0.009), 0.01, -0.0008)
        tube_loop(seal, 0.0022, M["seal"])

# rear screen: traced on the top view (it lies too flat to cut cleanly from behind)
REAR_SCREEN = [px("top", x, y) for x, y in [(2992, 492), (3270, 520), (3548, 578), (3558, 887), (3548, 1196), (3270, 1254), (2992, 1282), (2984, 887)]]
pocket("top", REAR_SCREEN, 0.014, 0, lens_mi=M["tint"], tol=0.02, window=0.02, relax=60, front_tol=0.03)
tube_loop(surf_line("top", resample(REAR_SCREEN, 0.012), 0.02, -0.001), 0.0028, M["seal"])

# ---------------------------------------------------------------- 3. headlights, fog lights
HEAD = [(205, 652), (262, 632), (420, 640), (540, 662), (548, 722), (522, 790), (420, 802), (300, 792), (216, 762), (200, 705)]
for poly in (HEAD, mirror_px("xneg", HEAD)):
    pu = [px("xneg", x, y) for x, y in poly]
    V2, T = pocket("xneg", pu, 0.006, 0.026, lens_mi=M["lens"], back_mi=M["blackchrome"], wall_mi=M["blackchrome"],
                   min_dot=-0.2, tol=0.012, bezel=M["gloss"], bezel_r=0.0022)
    mir = poly is not HEAD
    for (cx, cy, rr) in ((302, 716, 36), (432, 722, 30)):
        if mir:
            cx = VIEW["xneg"]["W"] - cx
        uv = px("xneg", cx, cy); t = depth("xneg", uv) or 0.0
        rad = rr * S
        cylinder(world("xneg", uv, t + 0.024), world("xneg", uv, t + 0.006), rad * 1.15, M["chrome"], 20, caps=False, r1=rad)
        cylinder(world("xneg", uv, t + 0.012), world("xneg", uv, t + 0.0075), rad * 0.72, M["projector"], 20)
    # LED daytime-running strip along the top of the light, and a short lower line
    for line in ([(232, 668), (300, 654), (380, 652), (460, 662), (526, 684)], [(260, 776), (360, 786), (470, 782)]):
        ln = [(VIEW["xneg"]["W"] - x if mir else x, y) for x, y in line]
        pts = surf_line("xneg", [px("xneg", x, y) for x, y in ln], 0.0, 0.006, closed=False)
        tube_loop(pts, 0.0025, M["drl"], closed=False)

for cx in (566, VIEW["xneg"]["W"] - 566):
    circ = [(cx + 22 * math.cos(2 * math.pi * k / 10), 916 + 22 * math.sin(2 * math.pi * k / 10)) for k in range(10)]
    pu = [px("xneg", x, y) for x, y in circ]
    pocket("xneg", pu, 0.004, 0.012, lens_mi=M["lens"], back_mi=M["drl"], wall_mi=M["chrome"], min_dot=0.0,
           bezel=M["gloss"], bezel_r=0.0018)

# ---------------------------------------------------------------- 4. grille, lower intake (front), diffuser (rear)
GRILLE = [(570, 692), (700, 676), (887, 671), (1075, 676), (1205, 692), (1190, 760), (1100, 792), (887, 800), (675, 792), (585, 760)]
pocket("xneg", [px("xneg", x, y) for x, y in GRILLE], 0.008, 0.03, back_mi=M["honey"], wall_mi=M["gloss"],
       back_uv_scale=0.03, min_dot=-0.1, bezel=M["gloss"], bezel_r=0.003)
INTAKE = [(482, 966), (1292, 966), (1138, 1108), (636, 1108)]
pocket("xneg", [px("xneg", x, y) for x, y in INTAKE], 0.01, 0.05, back_mi=M["honey"], wall_mi=M["gloss"],
       back_uv_scale=0.035, min_dot=-0.1, bezel=M["gloss"], bezel_r=0.003)
DIFF = [(680, 782), (1065, 782), (1140, 880), (1100, 905), (650, 905), (630, 880)]
pocket("xpos", [px("xpos", x, y) for x, y in DIFF], 0.01, 0.04, back_mi=M["honey"], wall_mi=M["gloss"],
       back_uv_scale=0.035, min_dot=-0.1, bezel=M["gloss"], bezel_r=0.003)

# ---------------------------------------------------------------- 5. taillights, exhausts
TAIL = [(230, 520), (262, 456), (420, 450), (540, 462), (600, 515), (615, 575), (565, 602), (470, 602), (330, 597), (240, 572)]
for poly in (TAIL, mirror_px("xpos", TAIL)):
    mir = poly is not TAIL
    pu = [px("xpos", x, y) for x, y in poly]
    pocket("xpos", pu, 0.006, 0.022, lens_mi=M["taillens"], back_mi=M["tailback"], wall_mi=M["tailback"],
           min_dot=-0.2, tol=0.012, bezel=M["gloss"], bezel_r=0.002, front_tol=0.07)
    for yy in (482, 526, 568):
        xs = [x for x in range(240, 612, 6) if inside(px("xpos", x, yy), [px("xpos", *p) for p in TAIL])]
        if len(xs) < 2:
            continue
        ln = [(VIEW["xpos"]["W"] - x if mir else x, yy) for x in (xs[0] + 14, (xs[0] + xs[-1]) // 2, xs[-1] - 14)]
        pts = surf_line("xpos", [px("xpos", x, y) for x, y in ln], 0.0, 0.009, closed=False)
        tube_loop(pts, 0.0024, M["ledred"], closed=False)

for cx in (415, 490, VIEW["xpos"]["W"] - 490, VIEW["xpos"]["W"] - 415):
    circ = [(cx + 36 * math.cos(2 * math.pi * k / 10), 1036 + 36 * math.sin(2 * math.pi * k / 10)) for k in range(10)]
    pu = [px("xpos", x, y) for x, y in circ]
    pocket("xpos", pu, 0.004, 0.03, back_mi=M["soot"], wall_mi=M["pipe"], min_dot=-0.3, tol=0.02,
           bezel=M["pipe"], bezel_r=0.0035)

# ---------------------------------------------------------------- 6. wheels (built in metres, outer face at local y = 0.28)
def lathe(profile, seg, mi, uvfn=None):
    """revolve (r, y) points round the local Y axis"""
    verts = []
    for k in range(seg):
        ang = 2 * math.pi * k / seg
        for r_, y_ in profile:
            verts.append(Vector((r_ * math.cos(ang), y_, r_ * math.sin(ang))))
    n = len(profile)
    faces, mis, uvs = [], [], []
    for k in range(seg):
        k2 = (k + 1) % seg
        for j in range(n - 1):
            faces.append([k * n + j, k2 * n + j, k2 * n + j + 1, k * n + j + 1])
            m_, uv = (mi(j) if callable(mi) else mi), None
            if uvfn:
                uv = uvfn(k, j, seg, profile)
            mis.append(m_); uvs.append(uv)
    return verts, faces, mis, uvs


def wheel(cx, cz, side, front):
    parts = []
    tyre = [(0.236, 0.016), (0.262, 0.004), (0.300, 0.0), (0.326, 0.006), (0.338, 0.022), (0.343, 0.05),
            (0.343, 0.23), (0.338, 0.258), (0.326, 0.274), (0.300, 0.28), (0.262, 0.276), (0.236, 0.264)]

    def tmat(j):
        return M["sidewall"] if j in (8, 9) else M["rubber"]

    def tuv(k, j, seg, prof):
        if j not in (8, 9):
            return None
        rr = lambda jj: (prof[jj][0] - 0.262) / (0.338 - 0.262)
        u0, u1 = k / seg, (k + 1) / seg
        return [(u0, rr(j)), (u1, rr(j)), (u1, rr(j + 1)), (u0, rr(j + 1))]
    parts.append(lathe(tyre, 44, tmat, tuv))
    # rim barrel + polished lip
    parts.append(lathe([(0.232, 0.02), (0.229, 0.03), (0.229, 0.25), (0.236, 0.262), (0.243, 0.27), (0.236, 0.276)], 36,
                       lambda j: M["lip"] if j >= 3 else M["rim"]))
    # hub
    parts.append(lathe([(0.0, 0.205), (0.07, 0.205), (0.075, 0.225), (0.06, 0.238), (0.0, 0.238)], 24, M["rim"]))
    # ten spokes in five pairs, dished outwards
    verts, faces = [], []
    for k in range(10):
        ang = 2 * math.pi * (k // 2) / 5 + (0.13 if k % 2 else -0.13)
        d_ = Vector((math.cos(ang), 0, math.sin(ang))); s_ = Vector((-math.sin(ang), 0, math.cos(ang)))
        base = len(verts)
        for rr, yy, w, th in ((0.06, 0.232, 0.016, 0.03), (0.15, 0.25, 0.012, 0.022), (0.226, 0.258, 0.013, 0.018)):
            for sx, sy in ((-1, 0), (1, 0), (1, -1), (-1, -1)):
                verts.append(d_ * rr + s_ * (sx * w) + Vector((0, yy + sy * th, 0)))
        for seg_ in range(2):
            b0, b1 = base + seg_ * 4, base + seg_ * 4 + 4
            for q in range(4):
                faces.append([b0 + q, b0 + (q + 1) % 4, b1 + (q + 1) % 4, b1 + q])
        faces.append([base + 3, base + 2, base + 1, base])
        faces.append([base + 8, base + 9, base + 10, base + 11])
    parts.append((verts, faces, [M["rim"]] * len(faces), [None] * len(faces)))
    # centre-lock nut (hex) + spline cap
    parts.append(lathe([(0.0, 0.238), (0.042, 0.238), (0.042, 0.262), (0.03, 0.27), (0.0, 0.27)], 6, M["nut"]))
    # brake disc + hat
    parts.append(lathe([(0.10, 0.075), (0.19, 0.075), (0.19, 0.108), (0.10, 0.108)], 32, M["disc"]))
    parts.append(lathe([(0.0, 0.18), (0.095, 0.18), (0.095, 0.108), (0.10, 0.108)], 24, M["hat"]))
    # caliper: an arc block clamping the disc, at the trailing top
    verts, faces = [], []
    a0, a1 = (math.radians(35), math.radians(95))
    nseg = 8
    for i in range(nseg + 1):
        ang = a0 + (a1 - a0) * i / nseg
        for rr in (0.155, 0.212):
            for yy in (0.06, 0.13):
                verts.append(Vector((rr * math.cos(ang) * (-1 if front else 1), yy, rr * math.sin(ang))))
    for i in range(nseg):
        b = i * 4; c = b + 4
        for q in ((0, 1, 3, 2),):
            pass
        faces += [[b, b + 1, c + 1, c], [b + 2, c + 2, c + 3, b + 3], [b, c, c + 2, b + 2], [b + 1, b + 3, c + 3, c + 1]]
    faces += [[0, 2, 3, 1], [nseg * 4, nseg * 4 + 1, nseg * 4 + 3, nseg * 4 + 2]]
    parts.append((verts, faces, [M["caliper"]] * len(faces), [None] * len(faces)))
    # wheel-arch liner: upper half-cylinder + inboard wall
    lr = 0.39
    verts, faces = [], []
    nseg = 24
    for i in range(nseg + 1):
        ang = math.radians(-15 + 210 * i / nseg)
        for yy in (-0.05, 0.30):
            verts.append(Vector((lr * math.cos(ang), yy, lr * math.sin(ang))))
    for i in range(nseg):
        faces.append([i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1])
    c0 = len(verts); verts.append(Vector((0, -0.05, 0)))
    for i in range(nseg):
        faces.append([c0, i * 2 + 2, i * 2])
    parts.append((verts, faces, [M["liner"]] * len(faces), [None] * len(faces)))
    # place: local metres -> model units; local +y = outwards
    for verts, faces, mis, uvs in parts:
        wv = []
        for p in verts:
            q = Vector((cx + p.x * U, side * (Y_OUT - (0.28 - p.y) * U), cz + p.z * U))
            wv.append(q)
        fs = faces if side > 0 else [f[::-1] for f in faces]
        us = uvs if side > 0 else [None if u is None else [(1 - uu, vv) for uu, vv in u[::-1]] for u in uvs]
        add_mesh(wv, fs, mis, us)


for (wx, wz), front in zip(WHEELS, (True, False)):
    for side in (-1, 1):
        wheel(wx, wz, side, front)

# ---------------------------------------------------------------- 7. merge everything into the body
uvl = bm.loops.layers.uv.verify()
for verts, faces, mis, uvs in new_parts:
    bv = [bm.verts.new(p) for p in verts]
    for i, f in enumerate(faces):
        if len(set(f)) < 3:
            continue
        try:
            nf = bm.faces.new([bv[j] for j in f])
        except ValueError:
            continue
        nf.material_index = mis[i] if isinstance(mis, list) else mis
        uv = uvs[i] if uvs else None
        if uv:
            for lp, (uu, vv) in zip(nf.loops, uv):
                lp[uvl].uv = (uu, vv)
        nf.smooth = True
bm.normal_update()
SHARP = math.radians(38)
for e in bm.edges:
    lf = e.link_faces
    e.smooth = not (len(lf) == 2 and lf[0].normal.angle(lf[1].normal, 0) > SHARP)
for f in bm.faces:
    f.smooth = True
cnt = {}
for f in bm.faces:
    cnt[f.material_index] = cnt.get(f.material_index, 0) + len(f.verts) - 2
print("tris by material:", sorted(((mats[k].name, v) for k, v in cnt.items()), key=lambda x: -x[1])[:12])
bm.to_mesh(body.data)
bm.free()
if body.data.has_custom_normals:
    with bpy.context.temp_override(object=body, active_object=body):
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
body.data.update()
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print("tris", tris)
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", use_selection=True, export_yup=True,
                          export_image_format="AUTO", export_jpeg_quality=92)
print("wrote", DST)
