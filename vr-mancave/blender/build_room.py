"""Man Cave: build the warehouse in Blender, light it, bake the lighting, export GLBs for the Quest app.

Run with the bpy module (pip install bpy==5.3.1):
  python build_room.py preview [cam]       # Cycles render from a concept-like camera -> renders/
  python build_room.py bake [group ...]    # bake lightmaps -> bake/<group>.exr
  python build_room.py export              # tonemap bakes, write ../quest-app/app/src/main/assets/models/room*.glb

Coordinates: plan metres (PLAN.md) x 0..24 west->east, y up, z 0..18 north->south.
Blender = (x-12, z-9, y). glTF export turns that into the app's scene coords (x-12, y, 9-z).
"""
import json, math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "tex", "out")
APP = os.path.join(HERE, "..", "quest-app", "app", "src", "main", "assets")
W, D, H, MZ = 24.0, 18.0, 9.0, 4.2
EXPOSURE = float(os.environ.get("EXPOSURE", "1.5"))

# lightmap atlas per group: (size px)
GROUPS = {"floor": 2048, "walls": 4096, "roof": 1024, "mezz": 2048, "fit": 2048}


def P(x, y, z):
    return Vector((x - 12.0, z - 9.0, y))


# ------------------------------------------------------------------ materials
MATS = {}   # name -> spec


def M(name, tex=None, color=(0.5, 0.5, 0.5), tile=1.0, emit=None, strength=0.0, image=False, rough=0.9):
    MATS[name] = dict(tex=tex, color=color, tile=tile, emit=emit, strength=strength, image=image, rough=rough)


M("floor", "floor.jpg", tile=3.0, rough=0.25)
M("slats", "slats.jpg", tile=1.0)
M("timber", "timber.jpg", tile=1.2)
M("boards", "boards.jpg", tile=1.0)
M("darkpanel", "darkpanel.jpg", tile=2.4)
M("roof", "roof.jpg", tile=2.0)
M("concrete", "concrete.jpg", tile=2.5)
M("plaster", "plaster.jpg", tile=3.0)
M("rug", "rug.jpg", tile=1.5)
M("carbon", "carbon.jpg", tile=0.4)
M("steel", color=(0.03, 0.03, 0.032))
M("truss", color=(0.07, 0.07, 0.075))
M("black", color=(0.018, 0.018, 0.02))
M("cabinet", color=(0.03, 0.03, 0.033))
M("stone", color=(0.55, 0.54, 0.52))
M("beige", color=(0.78, 0.72, 0.62))
M("brass", color=(0.6, 0.45, 0.2))
M("white", color=(0.8, 0.8, 0.78))
M("door", color=(0.04, 0.04, 0.045))
M("sky", emit=(0.32, 0.45, 0.75), strength=1.6)
M("red", emit=(1.0, 0.05, 0.02), strength=3.5)
M("warmled", emit=(1.0, 0.78, 0.55), strength=10.0)
M("downlight", emit=(1.0, 0.85, 0.65), strength=30.0)
M("cellback", emit=(1.0, 0.86, 0.68), strength=2.2)
M("shelfled", emit=(1.0, 0.82, 0.6), strength=6.0)
M("screenglow", emit=(0.55, 0.7, 0.95), strength=2.0)
for n in ["poster0", "poster1", "poster2", "poster3", "track0", "track1", "track2", "track3", "print0", "print1", "print2", "flag"]:
    M(n, n + ".jpg", image=True)
M("simscreen", "simscreen.jpg", image=True, emit=(1, 1, 1), strength=1.6)


# ------------------------------------------------------------------ geometry builder
class Group:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("tex")
        self.mats = []

    def mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)


G = {g: Group(g) for g in GROUPS}

# plan-space face directions
DIRS = {"+x": (0, 1), "-x": (0, -1), "+y": (1, 1), "-y": (1, -1), "+z": (2, 1), "-z": (2, -1)}


def box(g, x0, y0, z0, x1, y1, z1, m, skip=(), fit=None):
    """Axis-aligned box between plan corners. skip: plan face dirs to leave out. fit: dir of a face that
    gets the whole image (posters)."""
    grp = G[g]
    lo = [min(x0, x1), min(y0, y1), min(z0, z1)]
    hi = [max(x0, x1), max(y0, y1), max(z0, z1)]
    spec = MATS[m]
    t = spec["tile"]
    for dname, (ax, sgn) in DIRS.items():
        if dname in skip:
            continue
        # 4 corners in plan coords on that face
        c = hi[ax] if sgn > 0 else lo[ax]
        o = [a for a in range(3) if a != ax]
        a0, a1 = o
        quad = []
        for (i, j) in [(0, 0), (1, 0), (1, 1), (0, 1)]:
            p = [0, 0, 0]
            p[ax] = c
            p[a0] = lo[a0] if i == 0 else hi[a0]
            p[a1] = lo[a1] if j == 0 else hi[a1]
            quad.append(p)
        verts = [grp.bm.verts.new(P(*p)) for p in quad]
        f = grp.bm.faces.new(verts)
        f.normal_update()
        want = [0, 0, 0]
        want[ax] = sgn
        wantB = Vector((want[0], want[2], want[1]))
        if f.normal.dot(wantB) < 0:
            f.normal_flip()
        f.material_index = grp.mi(m)
        for loop in f.loops:
            v = loop.vert.co
            px, py, pz = v.x + 12, v.z, v.y + 9
            if fit == dname:
                u, vv = fit_uv(dname, (px, py, pz), lo, hi)
            elif ax == 0:
                u, vv = pz / t, py / t
            elif ax == 2:
                u, vv = px / t, py / t
            else:
                u, vv = px / t, pz / t
            loop[grp.uv].uv = (u, vv)
    return grp


def fit_uv(dname, p, lo, hi):
    x, y, z = p
    v = (y - lo[1]) / (hi[1] - lo[1])
    if dname == "+z":
        u = (x - lo[0]) / (hi[0] - lo[0])
    elif dname == "-z":
        u = (hi[0] - x) / (hi[0] - lo[0])
    elif dname == "+x":
        u = (hi[2] - z) / (hi[2] - lo[2])
    elif dname == "-x":
        u = (z - lo[2]) / (hi[2] - lo[2])
    else:
        u, v = (x - lo[0]) / (hi[0] - lo[0]), (z - lo[2]) / (hi[2] - lo[2])
    return u, v


def beam(g, a, b, t, m):
    """Square-section member from plan point a to plan point b (thickness t)."""
    grp = G[g]
    A, B = P(*a), P(*b)
    d = (B - A)
    L = d.length
    z = d.normalized()
    up = Vector((0, 0, 1)) if abs(z.z) < 0.9 else Vector((1, 0, 0))
    x = z.cross(up).normalized()
    y = z.cross(x).normalized()
    h = t / 2
    corners = []
    for s in (0, 1):
        base = A + d * s
        for (i, j) in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            corners.append(base + x * (i * h) + y * (j * h))
    vs = [grp.bm.verts.new(c) for c in corners]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    mi = grp.mi(m)
    for fi in faces:
        f = grp.bm.faces.new([vs[i] for i in fi])
        f.material_index = mi
        f.normal_update()
        cen = sum((vs[i].co for i in fi), Vector()) / 4
        mid = (A + B) / 2
        if f.normal.dot(cen - mid) < 0 and fi not in [(0, 1, 2, 3), (4, 7, 6, 5)]:
            f.normal_flip()
        for loop in f.loops:
            loop[grp.uv].uv = (loop.vert.co.x + loop.vert.co.y, loop.vert.co.z)
    # end caps orientation
    bmesh.ops.recalc_face_normals(grp.bm, faces=grp.bm.faces[-6:])


def disc(g, x, y, z, r, m, n=16, down=True):
    """Flat disc in a horizontal plane at plan (x, y, z), facing down (downlight) or up."""
    grp = G[g]
    c = P(x, y, z)
    vs = [grp.bm.verts.new(c + Vector((math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, 0))) for i in range(n)]
    f = grp.bm.faces.new(vs)
    f.normal_update()
    if (f.normal.z > 0) == down:
        f.normal_flip()
    f.material_index = grp.mi(m)
    for loop in f.loops:
        loop[grp.uv].uv = (0.5, 0.5)


def hexcell(g, zc, yc, x_front, x_back, R, side_m, back_m):
    """Open hexagonal cell on the east wall: 6 inner side panels + back panel (faces west, -x)."""
    grp = G[g]
    pts = [(zc + R * math.cos(math.radians(60 * i)), yc + R * math.sin(math.radians(60 * i))) for i in range(6)]
    back = [grp.bm.verts.new(P(x_back, y, z)) for z, y in pts]
    f = grp.bm.faces.new(back)
    f.normal_update()
    if f.normal.x > 0:   # back panel must face west (-x)
        f.normal_flip()
    f.material_index = grp.mi(back_m)
    for loop in f.loops:
        loop[grp.uv].uv = (0.5, 0.5)
    front = [grp.bm.verts.new(P(x_front, y, z)) for z, y in pts]
    si = grp.mi(side_m)
    for i in range(6):
        j = (i + 1) % 6
        f = grp.bm.faces.new([back[i], back[j], front[j], front[i]])
        f.normal_update()
        mid = (back[i].co + back[j].co) / 2
        cen = P(x_back, yc, zc)
        if f.normal.dot(cen - mid) < 0:   # inner faces point to the cell centre
            f.normal_flip()
        f.material_index = si
        for loop in f.loops:
            loop[grp.uv].uv = (loop.vert.co.x * 2, loop.vert.co.z * 2)


# ------------------------------------------------------------------ the room
SPOTS = []    # (plan pos, dir, watts, cone deg, blend, color, radius)
POINTS = []   # (plan pos, watts, color, radius)
WARM = (1.0, 0.78, 0.55)


DL = float(os.environ.get("DL", "4.5"))   # downlight power multiplier (tuning)


def downlight(g, x, y, z, watts=60, cone=95, color=WARM, r=0.075):
    disc(g, x, y - 0.002, z, r, "downlight")
    SPOTS.append(((x, y - 0.03, z), (0, -1, 0), watts * DL, min(cone, 75), 0.5, color, r))


def build():
    # ---- floor
    box("floor", 0, -0.1, 0, W, 0, D, "floor", skip=("-y", "+x", "-x", "+z", "-z"))

    # ---- roof deck, trusses, purlins
    box("roof", 0, H, 0, W, H + 0.1, D, "roof", skip=("+y", "+x", "-x", "+z", "-z"))
    for z in [1.5, 4.5, 7.5, 10.5, 13.5, 16.5]:
        box("roof", 0, 7.55, z - 0.1, W, 7.75, z + 0.1, "truss", skip=("+x", "-x"))
        box("roof", 0, 8.8, z - 0.1, W, 8.95, z + 0.1, "truss", skip=("+x", "-x"))
        for i in range(12):
            x0, x1 = i * 2.0, i * 2.0 + 2.0
            beam("roof", (x0 + 0.05, 7.75, z), (x0 + 0.05, 8.8, z), 0.08, "truss")
            if i % 2 == 0:
                beam("roof", (x0 + 0.05, 7.75, z), (x1, 8.8, z), 0.07, "truss")
            else:
                beam("roof", (x0 + 0.05, 8.8, z), (x1, 7.75, z), 0.07, "truss")
    for x in range(0, 25, 3):
        box("roof", x - 0.06, 8.95, 0, x + 0.06, 9.0, D, "steel", skip=("+y", "+z", "-z"))

    # ---- west wall (faces +x): slats, dark TV feature wall, windows above
    box("walls", -0.2, 0, 0, 0, 5.2, 6.6, "slats", skip=("-x", "+z", "-z", "+y", "-y"))
    box("walls", -0.2, 0, 6.6, 0, 4.0, 12.4, "darkpanel", skip=("-x", "+z", "-z", "+y", "-y"))
    box("walls", -0.2, 4.0, 6.6, 0, 5.2, 12.4, "slats", skip=("-x", "+z", "-z", "+y", "-y"))
    box("walls", -0.2, 0, 12.4, 0, 5.2, 18, "slats", skip=("-x", "+z", "-z", "+y", "-y"))
    box("walls", -0.2, 8.4, 0, 0, H, 18, "black", skip=("-x", "+z", "-z", "+y", "-y"))
    # windows: 5 bays of steel-framed multi-pane glass (z 0.6.. step 3.4, 3 m wide), slats between
    zs = [0.6 + i * 3.4 for i in range(5)]
    prev = 0.0
    for z0 in zs:
        box("walls", -0.2, 5.2, prev, 0, 8.4, z0, "slats", skip=("-x", "+z", "-z", "+y", "-y"))
        box("walls", -0.25, 5.2, z0, -0.2, 8.4, z0 + 3.0, "sky", skip=("-x", "+z", "-z", "+y", "-y"))
        box("walls", -0.2, 5.15, z0 - 0.05, 0.02, 5.25, z0 + 3.05, "steel", skip=("-x",))
        box("walls", -0.2, 8.35, z0 - 0.05, 0.02, 8.45, z0 + 3.05, "steel", skip=("-x",))
        for k in range(1, 6):   # mullions
            zz = z0 + k * 0.5
            box("walls", -0.2, 5.2, zz - 0.02, -0.15, 8.4, zz + 0.02, "steel", skip=("-x",))
        for yy in [6.0, 6.8, 7.6]:   # transoms
            box("walls", -0.2, yy - 0.02, z0, -0.15, yy + 0.02, z0 + 3.0, "steel", skip=("-x",))
        box("walls", -0.2, 5.2, z0 - 0.05, 0.02, 8.4, z0, "steel", skip=("-x",))
        box("walls", -0.2, 5.2, z0 + 3.0, 0.02, 8.4, z0 + 3.05, "steel", skip=("-x",))
        prev = z0 + 3.0
    box("walls", -0.2, 5.2, prev, 0, 8.4, 18, "slats", skip=("-x", "+z", "-z", "+y", "-y"))
    # red LED line along the west wall under the windows + slat pillars flanking the TV
    box("walls", 0, 5.08, 0, 0.04, 5.12, 18, "red", skip=("-x",))
    for z0 in (6.6, 12.0):
        box("walls", 0, 0, z0, 0.18, 4.0, z0 + 0.4, "slats", skip=("-x", "-y"))

    # ---- east wall (faces -x): slats full height, doors under the mezzanine
    box("walls", 24, 0, 0, 24.2, 8.4, 18, "slats", skip=("+x", "+z", "-z", "+y", "-y"))
    box("walls", 24, 8.4, 0, 24.2, H, 18, "black", skip=("+x", "+z", "-z", "+y", "-y"))
    for z0 in (1.2, 3.0):
        box("walls", 23.9, 0, z0 - 0.08, 24, 2.38, z0 + 1.08, "black", skip=("+x",))
        box("walls", 23.88, 0, z0, 23.92, 2.3, z0 + 1.0, "door", skip=("+x",))
    # ---- north wall (faces +z): lounge-side dark panel, kitchen concrete, slats; office plaster above
    box("walls", 0, 0, -0.2, 8.6, 3.85, 0, "darkpanel", skip=("-z", "+x", "-x", "+y", "-y"))
    box("walls", 8.6, 0, -0.2, 15.0, 3.85, 0, "concrete", skip=("-z", "+x", "-x", "+y", "-y"))
    box("walls", 15.0, 0, -0.2, 24, 3.85, 0, "slats", skip=("-z", "+x", "-x", "+y", "-y"))
    box("walls", 0, 3.85, -0.2, 24, 7.4, 0, "plaster", skip=("-z", "+x", "-x", "+y", "-y"))
    box("walls", 0, 7.4, -0.2, 24, H, 0, "black", skip=("-z", "+x", "-x", "+y", "-y"))
    # ---- south wall (faces -z): slats low, dark above, big entrance doors
    box("walls", 0, 0, 18, 24, 4.6, 18.2, "slats", skip=("+z", "+x", "-x", "+y", "-y"))
    box("walls", 0, 4.6, 18, 24, H, 18.2, "darkpanel", skip=("+z", "+x", "-x", "+y", "-y"))
    box("walls", 0, 4.55, 17.96, 24, 4.6, 18, "red", skip=("+z",))
    box("walls", 10.4, 0, 17.9, 13.6, 3.3, 18, "black", skip=("+z",))
    box("walls", 10.55, 0, 17.88, 11.98, 3.15, 17.9, "door", skip=("+z",))
    box("walls", 12.02, 0, 17.88, 13.45, 3.15, 17.9, "door", skip=("+z",))
    # red LED wall-base strips
    box("walls", 0, 0, 5, 0.05, 0.035, 18, "red", skip=("-x", "-y"))
    box("walls", 0, 0, 17.95, 24, 0.035, 18, "red", skip=("+z", "-y"))
    box("walls", 23.95, 0, 11, 24, 0.035, 18, "red", skip=("+x", "-y"))

    # ---- columns (black I-beams)
    for cx, cz in [(8, 5), (16, 5), (19, 5), (19, 11)]:
        box("mezz", cx - 0.15, 0, cz - 0.15, cx + 0.15, MZ - 0.35, cz - 0.12, "steel", skip=("-y", "+y"))
        box("mezz", cx - 0.15, 0, cz + 0.12, cx + 0.15, MZ - 0.35, cz + 0.15, "steel", skip=("-y", "+y"))
        box("mezz", cx - 0.03, 0, cz - 0.12, cx + 0.03, MZ - 0.35, cz + 0.12, "steel", skip=("-y", "+y"))
    for cx, cz in [(8, 5), (16, 5), (19, 5), (19, 11)]:
        box("mezz", cx - 0.15, MZ + 1.1, cz - 0.15, cx + 0.15, H - 1.3, cz + 0.15, "steel", skip=("-y",))

    # ---- mezzanine: slab with black fascia, timber-board soffit, downlights, red LED under the edge
    box("mezz", 0, MZ - 0.4, 0, 24, MZ - 0.38, 5, "boards", skip=("+y", "-x", "+x", "-z", "+z"))
    box("mezz", 19, MZ - 0.4, 5, 24, MZ - 0.38, 11, "boards", skip=("+y", "-x", "+x", "-z", "+z"))
    box("mezz", 0, MZ - 0.4, 4.95, 19.05, MZ, 5.05, "black", skip=("-z",))
    box("mezz", 18.95, MZ - 0.4, 5.05, 19.05, MZ, 11.05, "black", skip=("+x",))
    box("mezz", 19.05, MZ - 0.4, 10.95, 24, MZ, 11.05, "black", skip=("-z",))
    box("mezz", 0, MZ - 0.43, 5.0, 19.0, MZ - 0.4, 5.04, "red", skip=("+y",))
    box("mezz", 18.96, MZ - 0.43, 5.04, 19.0, MZ - 0.4, 11.0, "red", skip=("+y",))
    box("mezz", 19.0, MZ - 0.43, 10.96, 24, MZ - 0.4, 11.0, "red", skip=("+y",))
    # mezz floor (office), office ceiling with downlights, balustrade posts + rail
    box("mezz", 0, MZ, 0, 24, MZ + 0.02, 5, "floor", skip=("-y", "-x", "+x", "-z"))
    box("mezz", 19, MZ, 5, 24, MZ + 0.02, 11, "floor", skip=("-y", "+x", "-z"))
    box("mezz", 0, 7.4, 0, 24, 7.6, 5.0, "plaster", skip=("+y", "-x", "+x", "-z"))
    box("mezz", 19, 7.4, 5, 24, 7.6, 11, "plaster", skip=("+y", "+x", "-z"))
    box("mezz", 0, 7.3, 4.97, 19.05, 7.6, 5.05, "black", skip=("-z",))
    box("mezz", 18.97, 7.3, 5.05, 19.05, 7.6, 11.05, "black", skip=("+x",))
    box("mezz", 19.05, 7.3, 10.97, 24, 7.6, 11.05, "black", skip=("-z",))
    for x in range(0, 20, 2):
        box("mezz", x, MZ, 4.95, x + 0.05, MZ + 1.1, 5.0, "steel")
    for z in range(5, 12, 2):
        box("mezz", 18.95, MZ, z, 19.0, MZ + 1.1, z + 0.05, "steel")
    for x in range(19, 25, 2):
        box("mezz", x, MZ, 10.95, x + 0.05, MZ + 1.1, 11.0, "steel")
    box("mezz", 0, MZ + 1.08, 4.93, 19.03, MZ + 1.13, 5.02, "steel")
    box("mezz", 18.93, MZ + 1.08, 5.02, 19.02, MZ + 1.13, 11.0, "steel")
    box("mezz", 19.02, MZ + 1.08, 10.93, 24, MZ + 1.13, 11.02, "steel")
    for x in range(2, 24, 4):
        downlight("mezz", x, 7.4, 2.4, watts=55, cone=110)
    for z in (7, 9.5):
        downlight("mezz", 21.5, 7.4, z, watts=55, cone=110)
    # office: desks, chairs, monitors, prints, a glass door frame, side partition at x 19 north
    for x in [2.5, 7.5, 14.5, 20.0]:
        box("mezz", x, MZ + 0.72, 1.0, x + 1.8, MZ + 0.76, 1.8, "timber")
        box("mezz", x + 0.05, MZ, 1.05, x + 0.1, MZ + 0.72, 1.75, "steel")
        box("mezz", x + 1.7, MZ, 1.05, x + 1.75, MZ + 0.72, 1.75, "steel")
        box("mezz", x + 0.6, MZ + 0.76, 1.15, x + 1.2, MZ + 1.12, 1.18, "black")
        box("mezz", x + 0.6, MZ, 2.1, x + 1.2, MZ + 0.5, 2.6, "black")
        box("mezz", x + 0.6, MZ + 0.5, 2.5, x + 1.2, MZ + 1.15, 2.6, "black")
    for i, x in enumerate([4.5, 11.0, 17.5]):
        box("mezz", x, MZ + 1.3, 0.0, x + 1.6, MZ + 2.4, 0.04, f"print{i}", fit="+z", skip=("-z",))
    box("mezz", 9.2, MZ, 0.0, 9.3, MZ + 2.3, 0.08, "black"); box("mezz", 10.4, MZ, 0.0, 10.5, MZ + 2.3, 0.08, "black")
    box("mezz", 9.2, MZ + 2.3, 0.0, 10.5, MZ + 2.4, 0.08, "black")
    box("mezz", 9.3, MZ, 0.0, 10.4, MZ + 2.3, 0.02, "door", skip=("-z",))

    # ---- stairs: x 9.5..13.7, z 5.05..6.2, rising west; steel treads, black stringers, handrail posts
    for i in range(14):
        x1 = 13.7 - 0.3 * i
        y = 0.3 * (i + 1)
        box("mezz", x1 - 0.3, y - 0.05, 5.1, x1, y, 6.15, "steel")
    for zz in (5.07, 6.18):
        beam("mezz", (13.9, 0.0, zz), (9.4, MZ, zz), 0.12, "black")
        beam("mezz", (13.9, 1.0, zz), (9.4, MZ + 1.0, zz), 0.04, "steel")
        for k in range(5):
            xx = 13.6 - k * 1.0
            yy = (13.9 - xx) / 4.5 * MZ
            beam("mezz", (xx, yy, zz), (xx, yy + 1.0, zz), 0.03, "steel")

    # ---- lounge soffit (timber boards) with downlights, wall-top LED
    box("mezz", 0, 4.0, 5.05, 7.0, 4.4, 14, "boards", skip=("+y", "-x"))
    box("mezz", 0, 3.97, 13.95, 7.0, 4.0, 14.0, "red", skip=("+y",))
    box("mezz", 6.96, 3.97, 5.05, 7.0, 4.0, 14.0, "red", skip=("+y",))
    for z in (6.5, 9.5, 12.5):
        for x in (2.0, 5.0):
            downlight("mezz", x, 4.0, z, watts=70, cone=90)
    # sim corner soffit (east, z 11..18) like the concept's timber ceiling
    box("mezz", 19.05, 4.0, 11.05, 24, 4.4, 18, "boards", skip=("+y", "+x", "+z"))
    box("mezz", 19.05, 3.97, 11.05, 19.09, 4.0, 18, "red", skip=("+y",))
    for z in (12.5, 15.5):
        for x in (20.8, 22.8):
            downlight("mezz", x, 4.0, z, watts=65, cone=90)
    # downlights under the mezzanine (bar / cabinets / helmet zone)
    for x in [1.5, 4.5, 7.5, 10.5, 13.5, 16.5, 21.0]:
        for z in (1.6, 3.8):
            downlight("mezz", x, MZ - 0.4, z, watts=55, cone=100)
    for z in (6.5, 9.0):
        downlight("mezz", 21.0, MZ - 0.4, z, watts=55, cone=100)

    # ---- lounge furniture-built: media unit, rug, wheel plaque
    box("fit", 0, 0, 8.2, 0.55, 0.55, 10.8, "cabinet", skip=("-x", "-y"))
    box("fit", 0.55, 0.2, 8.4, 0.552, 0.4, 10.6, "black", skip=("-x",))
    box("fit", 1.4, 0, 6.8, 6.6, 0.012, 12.2, "rug", skip=("-y",))
    box("fit", 0.0, 1.55, 12.55, 0.02, 2.55, 13.85, "warmled", skip=("-x",))   # backlight bleed
    box("fit", 0.02, 1.6, 12.6, 0.07, 2.5, 13.8, "carbon", skip=("-x",))
    box("fit", 0.07, 1.68, 13.05, 0.075, 1.78, 13.35, "brass", skip=("-x",))
    # ---- north wall: posters, track maps, crossed flags, trophy cabinets
    for i in range(4):
        x = 0.4 + i * 1.0
        box("fit", x, 1.25, 0, x + 0.7, 2.25, 0.04, f"poster{i}", fit="+z", skip=("-z",))
        box("fit", x + 0.02, 2.45, 0, x + 0.72, 2.95, 0.035, f"track{i}", fit="+z", skip=("-z",))
    box("fit", 1.4, 3.1, 0, 2.2, 3.6, 0.03, "flag", fit="+z", skip=("-z",))
    box("fit", 2.4, 3.1, 0, 3.2, 3.6, 0.03, "flag", fit="+z", skip=("-z",))
    for x in (4.8, 6.3):
        box("fit", x, 0, 0.2, x + 1.2, 0.15, 0.8, "cabinet", skip=("-y",))
        box("fit", x, 2.15, 0.2, x + 1.2, 2.25, 0.8, "cabinet")
        for (px, pz) in [(x, 0.2), (x + 1.16, 0.2), (x, 0.76), (x + 1.16, 0.76)]:
            box("fit", px, 0.15, pz, px + 0.04, 2.15, pz + 0.04, "black")
        box("fit", x, 0.15, 0.2, x + 1.2, 2.15, 0.22, "beige", skip=("-z",))
        for y in (0.7, 1.2, 1.7):
            box("fit", x + 0.04, y, 0.22, x + 1.16, y + 0.015, 0.76, "white")
            box("fit", x + 0.04, y - 0.01, 0.7, x + 1.16, y, 0.72, "shelfled", skip=("+y",))
        box("fit", x + 0.1, 2.13, 0.3, x + 1.1, 2.15, 0.7, "shelfled", skip=("+y",))
    # ---- kitchenette
    box("fit", 9, 0, 0, 14.5, 0.9, 0.7, "cabinet", skip=("-z", "-y"))
    box("fit", 9, 0.9, 0, 14.5, 0.94, 0.72, "stone", skip=("-z",))
    box("fit", 9, 1.45, 0, 14.5, 1.48, 0.3, "timber", skip=("-z",))
    box("fit", 9, 1.43, 0, 14.5, 1.45, 0.3, "shelfled", skip=("-z", "+y"))
    box("fit", 9, 2.2, 0, 14.5, 3.0, 0.38, "cabinet", skip=("-z",))
    box("fit", 9, 2.18, 0.05, 14.5, 2.2, 0.36, "shelfled", skip=("+y",))
    box("fit", 9.5, 0, 1.8, 14.0, 1.0, 2.4, "timber", skip=("-y",))
    box("fit", 9.45, 1.0, 1.75, 14.05, 1.05, 2.45, "stone")
    # ---- plinth: floating black base with warm LED underside, inset light line on top
    box("fit", 8.85, 0.05, 7.85, 15.15, 0.25, 11.15, "black", skip=("-y",))
    box("fit", 9.0, 0, 8.0, 15.0, 0.05, 11.0, "warmled", skip=("-y", "+y"))
    box("fit", 9.15, 0.25, 8.15, 14.85, 0.253, 8.19, "warmled", skip=("-y",))
    box("fit", 9.15, 0.25, 10.81, 14.85, 0.253, 10.85, "warmled", skip=("-y",))
    box("fit", 9.15, 0.25, 8.19, 9.19, 0.253, 10.81, "warmled", skip=("-y",))
    box("fit", 14.81, 0.25, 8.19, 14.85, 0.253, 10.81, "warmled", skip=("-y",))
    # ---- helmet wall: black surround + 25 lit hex cells
    box("fit", 23.3, 0.0, 5.9, 24, 0.75, 10.4, "black", skip=("+x",))
    box("fit", 23.3, 3.75, 5.9, 24, 4.0, 10.4, "black", skip=("+x",))
    box("fit", 23.3, 0.75, 5.9, 24, 3.75, 6.05, "black", skip=("+x",))
    box("fit", 23.3, 0.75, 10.25, 24, 3.75, 10.4, "black", skip=("+x",))
    box("fit", 23.995, 0.75, 6.05, 24.0, 3.75, 10.25, "black", skip=("+x",))
    for r in range(5):
        for c in range(5):
            z = 6.5 + c * 0.68 + (r % 2) * 0.34
            y = 1.15 + r * 0.55
            hexcell("fit", z, y, 23.32, 23.75, 0.3, "beige", "cellback")
    # ---- race suit case base + lit cap
    box("fit", 22.6, 0, 5.3, 23.4, 0.15, 6.1, "black", skip=("-y",))
    box("fit", 22.6, 2.2, 5.3, 23.4, 2.32, 6.1, "black")
    box("fit", 22.75, 2.19, 5.45, 23.25, 2.2, 5.95, "shelfled", skip=("+y",))
    # ---- sim platform with LED underside, screens on a stand
    box("fit", 19.9, 0.04, 10.9, 23.6, 0.2, 13.7, "black", skip=("-y",))
    box("fit", 20.05, 0, 11.05, 23.45, 0.04, 13.55, "warmled", skip=("-y", "+y"))
    box("fit", 22.95, 0.2, 12.25, 23.05, 1.0, 12.35, "black")
    box("fit", 22.85, 1.0, 11.0, 22.95, 1.75, 13.6, "black", skip=("-x",))
    box("fit", 22.83, 1.03, 11.03, 22.85, 1.72, 13.57, "simscreen", fit="-x", skip=("+x",))


# ------------------------------------------------------------------ scene assembly
def material(group, name):
    key = f"{group}:{name}"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    s = MATS[name]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    col = None
    if s["tex"]:
        uv = nt.nodes.new("ShaderNodeUVMap"); uv.uv_map = "tex"
        it = nt.nodes.new("ShaderNodeTexImage")
        it.image = bpy.data.images.load(os.path.join(TEX, s["tex"]), check_existing=True)
        it.interpolation = "Cubic"
        if s["image"]:
            it.extension = "CLIP"
        nt.links.new(uv.outputs["UV"], it.inputs["Vector"])
        col = it.outputs["Color"]
    if s["emit"] is not None:
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Strength"].default_value = s["strength"]
        if col is not None:
            nt.links.new(col, em.inputs["Color"])
        else:
            em.inputs["Color"].default_value = (*s["emit"], 1)
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    else:
        df = nt.nodes.new("ShaderNodeBsdfDiffuse")
        if col is not None:
            nt.links.new(col, df.inputs["Color"])
        else:
            df.inputs["Color"].default_value = (*s["color"], 1)
        nt.links.new(df.outputs[0], out.inputs["Surface"])
    return m


def make_objects():
    objs = {}
    for gname, grp in G.items():
        me = bpy.data.meshes.new(gname)
        bmesh.ops.remove_doubles(grp.bm, verts=grp.bm.verts, dist=1e-5) if False else None
        grp.bm.to_mesh(me)
        ob = bpy.data.objects.new(gname, me)
        bpy.context.scene.collection.objects.link(ob)
        for mname in grp.mats:
            me.materials.append(material(gname, mname))
        objs[gname] = ob
    return objs


def lightmap_uvs(ob):
    """Add a non-overlapping 'lm' UV layout (smart project + pack). Blender's unwrap writes to whichever layer
    the edit mesh thinks is active, so keep a copy of 'tex' and sort the result out afterwards."""
    import numpy as np
    me = ob.data
    n = len(me.loops)
    tex = np.empty(n * 2, np.float32)
    me.uv_layers["tex"].data.foreach_get("uv", tex)
    lm = me.uv_layers.new(name="lm")
    me.uv_layers.active = lm
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    px = GROUPS[ob.name]
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=6.0 / px)
    bpy.ops.object.mode_set(mode="OBJECT")
    a = np.empty(n * 2, np.float32); b = np.empty(n * 2, np.float32)
    me.uv_layers["tex"].data.foreach_get("uv", a)
    me.uv_layers["lm"].data.foreach_get("uv", b)
    unwrapped = a if not np.allclose(a, tex) else b
    me.uv_layers["lm"].data.foreach_set("uv", unwrapped)
    me.uv_layers["tex"].data.foreach_set("uv", tex)
    me.update()
    assert unwrapped.min() >= -1e-3 and unwrapped.max() <= 1 + 1e-3, (ob.name, unwrapped.min(), unwrapped.max())
    # Cycles bakes into the ACTIVE uv map; textures read 'tex' (named in their nodes, and the render-active map).
    me.uv_layers["tex"].active_render = True
    me.uv_layers.active = me.uv_layers["lm"]


def add_lights():
    sc = bpy.context.scene
    for i, (pos, d, watts, cone, blend, color, r) in enumerate(SPOTS):
        L = bpy.data.lights.new(f"spot{i}", "SPOT")
        L.energy = watts; L.color = color; L.spot_size = math.radians(cone); L.spot_blend = blend
        L.shadow_soft_size = r
        o = bpy.data.objects.new(f"spot{i}", L)
        o.location = P(*pos)
        dv = Vector((d[0], d[2], d[1])).normalized()
        o.rotation_euler = dv.to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
    for i, (pos, watts, color, r) in enumerate(POINTS):
        L = bpy.data.lights.new(f"pt{i}", "POINT")
        L.energy = watts; L.color = color; L.shadow_soft_size = r
        o = bpy.data.objects.new(f"pt{i}", L)
        o.location = P(*pos)
        sc.collection.objects.link(o)


def car_and_feature_lights():
    # theatre spots on the car from the truss line, plus two raking side spots for paint highlights
    for x in (10.3, 12.0, 13.7):
        SPOTS.append(((x, 7.5, 9.5), (0, -1, 0), 900, 28, 0.5, (1.0, 0.93, 0.82), 0.1))
    SPOTS.append(((12, 6.5, 14.5), (0, -0.9, -0.9), 700, 30, 0.5, (1.0, 0.92, 0.8), 0.1))
    SPOTS.append(((12, 6.5, 4.8), (0, -0.9, 0.8), 500, 30, 0.5, (1.0, 0.92, 0.8), 0.1))
    # helmet wall wash + suit + sim screens glow + floor lamp + kitchen pendant spill
    SPOTS.append(((21.5, 3.7, 8.1), (1, -0.6, 0), 250, 70, 0.6, (1.0, 0.88, 0.7), 0.1))
    SPOTS.append(((22.4, 2.15, 5.7), (0.3, -1, 0), 40, 60, 0.6, (1.0, 0.9, 0.75), 0.05))
    POINTS.append(((22.6, 1.4, 12.3), 25, (0.55, 0.7, 1.0), 0.6))
    POINTS.append(((4.25, 1.55, 11.65), 35, (1.0, 0.72, 0.45), 0.2))
    POINTS.append(((1.0, 1.9, 9.5), 30, (0.6, 0.7, 1.0), 1.2))   # TV glow
    # wall grazers: uplight the high slats and the truss ends (concept: warm upper walls)
    for z in (3.0, 9.0, 15.0):
        SPOTS.append(((23.7, 4.5, z), (0, 1, 0), 260, 80, 0.8, (1.0, 0.8, 0.6), 0.1))
    for z in (2.2, 15.8):
        SPOTS.append(((0.3, 4.5, z), (0, 1, 0), 220, 80, 0.8, (1.0, 0.8, 0.6), 0.1))
    for x in (4, 12, 20):
        SPOTS.append(((x, 4.8, 17.7), (0, 1, 0), 260, 80, 0.8, (1.0, 0.8, 0.6), 0.1))
    # upstairs office spill through the glass
    for x in (4, 12, 20):
        POINTS.append(((x, 6.0, 2.5), 60, (1.0, 0.9, 0.78), 0.5))


def import_props(only=None, decimate=None):
    """Import Meshy props at their app positions (for shadows/occlusion in the bake and previews)."""
    data = json.load(open(os.path.join(APP, "props.json")))
    bounds = data["bounds"]
    cache = {}
    for p in data["props"]:
        name = p["name"]
        if only is not None and not only(p):
            continue
        lo, hi = bounds.get(name, bounds["helmet"] if name.startswith("helmet") else bounds["trophy-cup"])
        k = p["height"] / (hi - lo)
        if name not in cache:
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(APP, "models", name + ".glb"))
            new = [o for o in bpy.data.objects if o not in before]
            meshes = [o for o in new if o.type == "MESH"]
            for o in new:
                o.select_set(False)
            if decimate:
                for o in meshes:
                    mod = o.modifiers.new("dec", "DECIMATE"); mod.ratio = decimate
                    bpy.context.view_layer.objects.active = o
                    bpy.ops.object.modifier_apply(modifier="dec")
            # make a single linked-dup template
            cache[name] = meshes
            src = meshes
        else:
            src = [o.copy() for o in cache[name]]
            for o in src:
                bpy.context.scene.collection.objects.link(o)
        f = p["face"]
        if f.startswith("raw:"):
            yaw = math.radians(float(f[4:]))
        else:
            # model front (glTF +Z) lands on Blender -Y (plan north); turn to the named direction
            yaw = {"north": 0.0, "south": math.pi, "east": math.pi / 2, "west": -math.pi / 2}[f]
        root = bpy.data.objects.new("prop_" + name, None)
        bpy.context.scene.collection.objects.link(root)
        for o in src:
            o.parent = root
        root.location = P(p["x"], p["floorY"] - lo * k, p["z"])
        root.rotation_euler = (0, 0, yaw)
        # The SDK converts glTF into its left-handed space by mirroring X, while this Blender scene is the plan
        # frame (a mirror of the headset view). Mirror the props here too so previews match the headset.
        root.scale = (-k, k, k)


def setup_render(samples=128):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 2
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.03, 0.06, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    sc.world = world


def build_scene(props=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    car_and_feature_lights()
    objs = make_objects()
    add_lights()
    if props:
        import_props()
    return objs


# ------------------------------------------------------------------ tonemap (shared by previews + bakes)
def tonemap_np(a):
    import numpy as np
    x = np.maximum(a, 0) * EXPOSURE
    # soft shoulder: linear to ~0.6 then roll off to 1
    y = np.where(x < 0.6, x, 0.6 + 0.4 * (1 - np.exp(-(x - 0.6) / 0.4)))
    # linear -> sRGB
    return np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - 0.055)


# ------------------------------------------------------------------ commands
CAMS = {
    # name: plan eye, plan target, horizontal fov
    "wide": ((12.0, 1.7, 17.4), (12.0, 3.2, 0.0), 100),
    "lounge": ((7.2, 1.7, 14.6), (0.0, 1.8, 8.0), 90),
    "sim": ((15.5, 1.7, 15.0), (23.5, 1.6, 8.5), 90),
    "sofa": ((4.3, 1.15, 9.5), (0.0, 1.9, 9.5), 95),
}


def preview(cam="wide", w=1280, h=720, samples=64):
    import numpy as np
    build_scene(props=True)
    setup_render(samples)
    sc = bpy.context.scene
    eye, tgt, fov = CAMS[cam]
    cd = bpy.data.cameras.new("cam"); cd.angle = math.radians(fov)
    co = bpy.data.objects.new("cam", cd); sc.collection.objects.link(co)
    co.location = P(*eye)
    co.rotation_euler = (P(*tgt) - P(*eye)).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = w, h
    os.makedirs(os.path.join(HERE, "renders"), exist_ok=True)
    exr = os.path.join(HERE, "renders", f"{cam}.exr")
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.filepath = exr
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(exr)
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
    a = tonemap_np(a)[:, ::-1]   # Blender's plan frame is mirrored: flip to what the headset shows
    from PIL import Image
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(HERE, "renders", f"{cam}.jpg"), quality=90)
    print("preview", cam, "done")


def bake(groups, samples=256):
    objs = build_scene(props=True)
    setup_render(samples)
    sc = bpy.context.scene
    sc.render.bake.use_pass_direct = True
    sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_diffuse = True
    sc.render.bake.use_pass_glossy = False
    sc.render.bake.use_pass_transmission = False
    sc.render.bake.use_pass_emit = True
    sc.render.bake.margin = 8
    sc.render.bake.target = "IMAGE_TEXTURES"
    os.makedirs(os.path.join(HERE, "bake"), exist_ok=True)
    for g in groups:
        ob = objs[g]
        lightmap_uvs(ob)
        size = GROUPS[g]
        img = bpy.data.images.new(f"lm_{g}", size, size, float_buffer=True, alpha=False)
        for slot in ob.material_slots:
            nt = slot.material.node_tree
            uv = nt.nodes.new("ShaderNodeUVMap"); uv.uv_map = "lm"
            n = nt.nodes.new("ShaderNodeTexImage"); n.image = img
            nt.links.new(uv.outputs["UV"], n.inputs["Vector"])
            nt.nodes.active = n
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        print("baking", g, size, flush=True)
        bpy.ops.object.bake(type="COMBINED")
        img.filepath_raw = os.path.join(HERE, "bake", f"{g}.exr")
        img.file_format = "OPEN_EXR"
        img.save()
        # keep the lightmap UVs so export uses the same layout
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "bake", f"{g}.blend"))
        print("baked", g, flush=True)


def denoise_exr(path):
    """Run OIDN over a baked EXR through the compositor."""
    import numpy as np
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    img = bpy.data.images.load(path)
    w, h = img.size
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    tree = bpy.data.node_groups.new("comp", "CompositorNodeTree")
    sc.compositing_node_group = tree
    i = tree.nodes.new("CompositorNodeImage"); i.image = img
    dn = tree.nodes.new("CompositorNodeDenoise")
    o = tree.nodes.new("NodeGroupOutput")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    tree.links.new(i.outputs["Image"], dn.inputs["Image"])
    tree.links.new(dn.outputs["Image"], o.inputs[0])
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 1
    sc.cycles.device = "CPU"
    sc.render.image_settings.file_format = "OPEN_EXR"
    out = path.replace(".exr", "_dn.exr")
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    return out


FLOOR_ALPHA = 0.72      # how much of the baked floor covers its mirrored reflection


def baked_material(name, png, rough=0.9, alpha=None, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
    bsdf.inputs["Roughness"].default_value = rough
    it = nt.nodes.new("ShaderNodeTexImage"); it.image = bpy.data.images.load(png, check_existing=True)
    uv = nt.nodes.new("ShaderNodeUVMap"); uv.uv_map = "lm"
    nt.links.new(uv.outputs["UV"], it.inputs["Vector"])
    nt.links.new(it.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    m.use_backface_culling = True   # exports as single-sided
    if alpha is not None:
        bsdf.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    return m


def export_obj(ob, path, mirror_x):
    """Export one object with its transform applied; mirror_x pre-mirrors for the SDK's glTF conversion."""
    dup = ob.copy(); dup.data = ob.data.copy()
    bpy.context.scene.collection.objects.link(dup)
    if mirror_x:
        dup.scale.x *= -1
    bpy.ops.object.select_all(action="DESELECT")
    dup.select_set(True)
    bpy.context.view_layer.objects.active = dup
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_image_format="JPEG",
                              export_jpeg_quality=88, export_yup=True, export_texcoords=True, export_normals=True,
                              export_materials="EXPORT", export_apply=True)
    bpy.data.objects.remove(dup)
    print("exported", os.path.basename(path), flush=True)


def tonemap_bakes():
    import numpy as np
    from PIL import Image, ImageFilter
    for g in GROUPS:
        exr = os.path.join(HERE, "bake", f"{g}.exr")
        if not os.path.exists(exr):
            print("missing bake", g); continue
        src = exr
        try:
            src = denoise_exr(exr)
        except Exception as e:
            print("denoise failed, using raw:", e)
        img = bpy.data.images.load(src)
        w, h = img.size
        a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[:, :, :3]
        im = Image.fromarray((np.clip(tonemap_np(a)[::-1], 0, 1) * 255).astype(np.uint8))
        im.save(os.path.join(HERE, "bake", f"{g}.png"))
        # blurred, dimmed, small copy for the reflection
        sm = im.resize((max(256, w // 4), max(256, h // 4)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.5))
        sm = Image.fromarray((np.asarray(sm).astype(np.float32) * 0.85).astype(np.uint8))
        sm.save(os.path.join(HERE, "bake", f"{g}_refl.png"))


def export():
    tonemap_bakes()
    out_dir = os.path.join(APP, "models")
    # the last bake's .blend has every baked group's lm UVs
    blend = os.environ.get("BLEND", "walls")
    bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "bake", f"{blend}.blend"))
    for o in list(bpy.data.objects):
        if o.name not in GROUPS or "lm" not in o.data.uv_layers or not os.path.exists(os.path.join(HERE, "bake", f"{o.name}.png")):
            bpy.data.objects.remove(o)
    objs = {g: bpy.data.objects[g] for g in GROUPS if g in bpy.data.objects}
    for g, ob in objs.items():
        me = ob.data
        me.materials.clear()
        alpha = FLOOR_ALPHA if g == "floor" else None
        me.materials.append(baked_material("baked_" + g, os.path.join(HERE, "bake", f"{g}.png"),
                                           rough=0.2 if g == "floor" else 0.9, alpha=alpha))
        for p in me.polygons:
            p.material_index = 0
        if "tex" in me.uv_layers:
            me.uv_layers.remove(me.uv_layers["tex"])
    # reflection: everything but the floor, flipped under it, with blurred dim textures
    parts = []
    for g in [g for g in ("walls", "mezz", "fit", "roof") if g in objs]:
        d = objs[g].copy(); d.data = objs[g].data.copy()
        bpy.context.scene.collection.objects.link(d)
        d.data.materials.clear()
        d.data.materials.append(baked_material("refl_" + g, os.path.join(HERE, "bake", f"{g}_refl.png")))
        parts.append(d)
    bpy.ops.object.select_all(action="DESELECT")
    for d in parts:
        d.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mirror = parts[0]
    mirror.name = "mirror"
    mirror.scale.z = -1
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    objs["mirror"] = mirror
    for g, ob in objs.items():
        export_obj(ob, os.path.join(out_dir, f"room-{g}.glb"), mirror_x=True)
    export_car_mirror(out_dir)


def export_car_mirror(out_dir):
    """car-mirror.glb: the car flipped upside down (its reflection), self-lit since no lamp reaches it from below."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(out_dir, "car.glb"))
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        link = next((l for l in nt.links if l.to_socket == bsdf.inputs["Base Color"]), None)
        if link:
            nt.links.new(link.from_socket, bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 0.35
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.parent = None
    ob.scale.z *= -1   # Blender Z = glTF Y (up)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out_dir, "car-mirror.glb"), export_format="GLB", use_selection=True,
                              export_image_format="JPEG", export_jpeg_quality=85, export_yup=True)
    print("exported car-mirror", flush=True)


def export_merged(group, decimate):
    """Join every prop of a 'merged' group (props.json) into one pre-placed GLB: one load, few draw calls."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import_props(only=lambda p: p.get("merged") == group, decimate=decimate)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.data = o.data.copy()      # linked duplicates -> real copies before applying transforms
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = group
    for o in list(bpy.data.objects):
        if o is not ob:
            bpy.data.objects.remove(o)
    export_obj(ob, os.path.join(APP, "models", f"{group}.glb"), mirror_x=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    cmd = args[0] if args else "preview"
    if cmd == "preview":
        preview(args[1] if len(args) > 1 else "wide", samples=int(os.environ.get("SAMPLES", "48")))
    elif cmd == "bake":
        bake(args[1:] or list(GROUPS), samples=int(os.environ.get("SAMPLES", "256")))
    elif cmd == "export":
        export()
    elif cmd == "merge":
        export_merged("helmets", 0.3)
        export_merged("trophies", 0.5)
