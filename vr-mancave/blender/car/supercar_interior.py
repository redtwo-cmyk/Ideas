"""Supercar v1.3.1: clear front windows + a modelled race interior, satin paint.

usage: python supercar_interior.py in.glb out.glb [roughness]

The Meshy body is a closed shell with the cabin painted onto the window surfaces. This:
  * makes the windscreen (below the SUPERCARS banner) and both front door windows a clear, lightly tinted glass,
  * lines the inside of the cabin shell with a dark, matt trim (so you never see the paint's back side),
  * builds a race interior: bucket seat with red harness, flat-bottom wheel, carbon dash with a display,
    centre console, full roll cage with door X-bars, fire extinguisher - driver on the right, as in Supercars,
  * puts the rest of the body (incl. Meshy's old 'glass' faces) on one satin paint material.
Model units: the car is 2 units long; 1 unit = 2.447 m in the app (props.json height 1.495 / 0.611).
Axes (Blender, after glTF import): front = -X, up = +Z, the car's right side = +Y.
"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST = a[0], a[1]
ROUGH = float(a[2]) if len(a) > 2 else 0.55
U = 1 / 2.447          # metres -> model units

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = body
body.select_set(True)
paint = next(m for m in body.data.materials if m.name != "glass")
paint.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = ROUGH
paint.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.35


def mat(name, rgb, rough, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    return m


M_WIN = mat("window", (0.02, 0.025, 0.03), 0.04, alpha=0.12)
M_TRIM = mat("trim", (0.045, 0.046, 0.05), 0.85)
M_SEAT = mat("seat", (0.025, 0.025, 0.028), 0.7)
M_CARBON = mat("carbon", (0.03, 0.032, 0.036), 0.35)
M_CAGE = mat("cage", (0.72, 0.73, 0.75), 0.45)
M_RED = mat("harness", (0.55, 0.02, 0.02), 0.6)
M_SCREEN = mat("screen", (0.02, 0.05, 0.04), 0.2)
M_EXT = mat("extinguisher", (0.6, 0.03, 0.02), 0.35)
M_ALU = mat("alu", (0.5, 0.5, 0.52), 0.35, metal=1.0)
for m in (M_WIN, M_TRIM, M_SEAT, M_CARBON, M_CAGE, M_RED, M_SCREEN, M_EXT, M_ALU):
    body.data.materials.append(m)
IDX = {m.name: i for i, m in enumerate(body.data.materials)}

# ---------------------------------------------------------------- windows
PX = 0.0008                                    # livery view scale (model units per px), view_left centre (1300, 397)
SIDE = [(1003, 298), (1040, 236), (1180, 150), (1300, 113), (1388, 106), (1392, 294)]   # front door glass
SIDE = [((px - 1300) * PX, (397 - py) * PX) for px, py in SIDE]


def inside(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


bm = bmesh.new(); bm.from_mesh(body.data)
glass_old = IDX.get("glass")
for f in bm.faces:
    if glass_old is not None and f.material_index == glass_old:
        f.material_index = IDX[paint.name]
# cut clean window outlines: bisect the whole shell along each outline edge (planes contain the view axis)
WS_X0, WS_X1, WS_Y = -0.43, -0.25, 0.25        # windscreen: below the SUPERCARS banner, inside the A-pillars


def cut(co, no):
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=Vector(co), plane_no=Vector(no))


for k in range(len(SIDE)):
    (x1, z1), (x2, z2) = SIDE[k], SIDE[k - 1]
    e = Vector((x2 - x1, 0, z2 - z1))
    cut((x1, 0, z1), e.cross(Vector((0, 1, 0))).normalized())
cut((WS_X0, 0, 0), (1, 0, 0)); cut((WS_X1, 0, 0), (1, 0, 0))
cut((0, WS_Y, 0), (0, 1, 0)); cut((0, -WS_Y, 0), (0, 1, 0))
bm.normal_update()
win = []
for f in bm.faces:
    c, n = f.calc_center_median(), f.normal
    screen = WS_X0 < c.x < WS_X1 and abs(c.y) < WS_Y and c.z > 0.06 and n.z > 0.25 and n.x < -0.1
    side = abs(n.y) > 0.3 and abs(c.y) > 0.2 and inside((c.x, c.z), SIDE)
    if screen or side:
        f.material_index = IDX["window"]
        win.append(f)
print("window faces", len(win))
# smooth the lumpy AI surface of the glass (outline vertices stay put so the edges remain crisp)
wv = {v for f in win for v in f.verts}
inner = [v for v in wv if all(f.material_index == IDX["window"] for f in v.link_faces)]
for _ in range(12):
    bmesh.ops.smooth_vert(bm, verts=inner, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(body.data); bm.free()

# ---------------------------------------------------------------- interior parts (built in metres, car-centred)
parts = []


def obj_from_bm(b, m):
    me = bpy.data.meshes.new("p"); b.to_mesh(me); b.free()
    o = bpy.data.objects.new("p", me); bpy.context.collection.objects.link(o)
    o.data.materials.append(m); parts.append(o); return o


def box(x0, y0, z0, x1, y1, z1, m, bevel=0.0):
    b = bmesh.new()
    bmesh.ops.create_cube(b, size=1.0)
    for v in b.verts:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if bevel:
        bmesh.ops.bevel(b, geom=b.edges[:], offset=bevel, segments=2, affect="EDGES")
    return obj_from_bm(b, m)


def tube(p0, p1, r, m, seg=10):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    b = bmesh.new()
    bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(b, matrix=Matrix.Translation((p0 + p1) / 2) @ rot, verts=b.verts)
    return obj_from_bm(b, m)


def torus(c, R, r, normal, m, flat=True):
    b = bmesh.new()
    seg, ring = 28, 8
    pts = []
    for i in range(seg):
        t = 2 * math.pi * i / seg
        x, y = math.cos(t) * R, math.sin(t) * R
        if flat and y < -0.62 * R:
            y = -0.62 * R                              # flat-bottom wheel
        pts.append((x, y))
    vs = []
    for i, (x, y) in enumerate(pts):
        ctr = Vector((x, y, 0)); out = ctr.normalized()
        ring_v = []
        for j in range(ring):
            s = 2 * math.pi * j / ring
            ring_v.append(b.verts.new(ctr + out * math.cos(s) * r + Vector((0, 0, math.sin(s) * r))))
        vs.append(ring_v)
    for i in range(seg):
        for j in range(ring):
            b.faces.new((vs[i][j], vs[(i + 1) % seg][j], vs[(i + 1) % seg][(j + 1) % ring], vs[i][(j + 1) % ring]))
    rot = Vector(normal).to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(b, matrix=Matrix.Translation(c) @ rot, verts=b.verts)
    return obj_from_bm(b, m)


FLOOR = -0.52          # floor pan (m, car centre at 0, ground at -0.75, body bottom -0.62)
DY = 0.30              # driver offset to the right (+Y)
# cabin tub, sized from cross-sections of the shell so it stays inside it: floor, door cards, headliner, bulkhead
box(-0.95, -0.80, FLOOR - 0.02, 0.86, 0.80, FLOOR, M_TRIM)
box(-1.0, -0.12, FLOOR, 0.20, 0.10, FLOOR + 0.16, M_TRIM, 0.02)
for s_ in (-1, 1):
    box(-0.90, s_ * 0.79 - 0.01, FLOOR, 0.86, s_ * 0.79 + 0.01, 0.06, M_TRIM)


def strip(pts, y, m, th=0.012):
    b = bmesh.new()
    vs = [(b.verts.new((x, -y, z)), b.verts.new((x, y, z))) for x, z in pts]
    for (a0, a1), (b0, b1) in zip(vs, vs[1:]):
        b.faces.new((a0, b0, b1, a1))
    return obj_from_bm(b, m)


strip([(-0.45, 0.43), (-0.30, 0.51), (0.0, 0.555), (0.40, 0.575), (0.86, 0.555)], 0.50, M_TRIM)
bh = bmesh.new()
bv = [bh.verts.new((0.86, y, z)) for y, z in [(-0.84, FLOOR), (0.84, FLOOR), (0.84, 0.15), (0.68, 0.43), (0.55, 0.575),
                                               (-0.55, 0.575), (-0.68, 0.43), (-0.84, 0.15)]]
bh.faces.new(bv)
obj_from_bm(bh, M_TRIM)
# dash: carbon slab across the car under the windscreen, digital display in front of the driver
box(-0.98, -0.70, -0.12, -0.72, 0.70, 0.06, M_CARBON, 0.02)
box(-0.78, -0.70, -0.32, -0.64, 0.70, -0.12, M_CARBON, 0.02)
box(-0.705, DY - 0.11, -0.02, -0.69, DY + 0.11, 0.09, M_SCREEN)
box(-0.72, DY - 0.13, -0.04, -0.70, DY + 0.13, 0.11, M_CARBON)
# steering column + flat-bottom wheel (alcantara black, carbon centre, red top marker)
col_a, col_b = Vector((-0.72, DY, -0.05)), Vector((-0.44, DY, -0.10))
tube(col_a, col_b, 0.025, M_CARBON)
wn = (col_a - col_b).normalized()
torus(col_b, 0.15, 0.018, wn, M_SEAT)
box(-0.43, DY - 0.07, -0.17, -0.40, DY + 0.07, -0.07, M_CARBON, 0.01)
box(-0.425, DY - 0.012, 0.015, -0.405, DY + 0.012, 0.04, M_RED)
# bucket seat: shell base, reclined back, side bolsters, head wings
SX = 0.10      # seat base centre x
box(SX - 0.25, DY - 0.24, FLOOR + 0.03, SX + 0.22, DY + 0.24, FLOOR + 0.13, M_SEAT, 0.03)
back = box(SX + 0.14, DY - 0.25, FLOOR + 0.08, SX + 0.24, DY + 0.25, FLOOR + 0.80, M_SEAT, 0.03)
for s in (-1, 1):
    box(SX - 0.20, DY + s * 0.24 - 0.04, FLOOR + 0.08, SX + 0.22, DY + s * 0.24 + 0.04, FLOOR + 0.30, M_SEAT, 0.02)
    box(SX + 0.06, DY + s * 0.23 - 0.04, FLOOR + 0.55, SX + 0.24, DY + s * 0.23 + 0.04, FLOOR + 0.82, M_SEAT, 0.02)
for o in parts[-6:]:
    for v in o.data.vertices:            # recline the back and wings ~14 degrees
        if v.co.z > FLOOR + 0.2 and v.co.x > SX + 0.05:
            v.co.x += (v.co.z - (FLOOR + 0.2)) * 0.25
# harness: two red shoulder straps over the seat, lap belt
for s in (-1, 1):
    tube((SX + 0.30, DY + s * 0.08, FLOOR + 0.78), (SX + 0.02, DY + s * 0.07, FLOOR + 0.22), 0.018, M_RED, 6)
tube((SX - 0.05, DY - 0.20, FLOOR + 0.16), (SX - 0.05, DY + 0.20, FLOOR + 0.16), 0.018, M_RED, 6)
box(SX - 0.08, DY - 0.035, FLOOR + 0.16, SX - 0.02, DY + 0.035, FLOOR + 0.24, M_ALU)
# centre console with switch panel
box(-0.62, -0.06, FLOOR + 0.16, -0.20, 0.10, FLOOR + 0.30, M_CARBON, 0.015)
box(-0.62, -0.05, -0.30, -0.58, 0.10, -0.16, M_SCREEN)
# fire extinguisher on the passenger floor
tube((-0.30, -0.35, FLOOR + 0.09), (0.15, -0.35, FLOOR + 0.09), 0.075, M_EXT, 14)
# roll cage (light grey): main hoop behind the seat, A-pillar bars, roof rails, door X bars, harness bar
HX, LOW_Y, TOP_Y, TOP_Z = 0.55, 0.72, 0.54, 0.50
AX_LOW, AX_TOP = -0.80, -0.38     # A-pillar bar: foot at the dash corner, top at the windscreen header
R = 0.02
hoop = [(HX, -LOW_Y, FLOOR), (HX, -TOP_Y, TOP_Z - 0.05), (HX, -TOP_Y + 0.12, TOP_Z),
        (HX, TOP_Y - 0.12, TOP_Z), (HX, TOP_Y, TOP_Z - 0.05), (HX, LOW_Y, FLOOR)]
for p0, p1 in zip(hoop, hoop[1:]):
    tube(p0, p1, R, M_CAGE)
for s in (-1, 1):
    a_low, a_top = (AX_LOW, s * LOW_Y, 0.05), (AX_TOP, s * TOP_Y, TOP_Z - 0.06)
    tube(a_low, a_top, R, M_CAGE)
    tube((AX_LOW + 0.02, s * LOW_Y, FLOOR), a_low, R, M_CAGE)
    tube(a_top, (HX, s * TOP_Y, TOP_Z - 0.05), R, M_CAGE)                         # roof rail
    tube((AX_LOW + 0.02, s * LOW_Y, FLOOR + 0.05), (HX, s * LOW_Y, FLOOR + 0.40), R, M_CAGE)   # door X
    tube((AX_LOW + 0.02, s * LOW_Y, FLOOR + 0.40), (HX, s * LOW_Y, FLOOR + 0.05), R, M_CAGE)
tube((HX, -TOP_Y, TOP_Z - 0.05), (HX, TOP_Y, FLOOR + 0.1), R, M_CAGE)              # hoop diagonal
tube((AX_TOP, -TOP_Y, TOP_Z - 0.06), (AX_TOP, TOP_Y, TOP_Z - 0.06), R, M_CAGE)     # windscreen header bar
tube((HX, -TOP_Y, FLOOR + 0.62), (HX, TOP_Y, FLOOR + 0.62), R, M_CAGE)            # harness bar

# metres -> model units, join everything into the body
for o in parts:
    for v in o.data.vertices:
        v.co *= U
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
# drop the unused old glass slot
if "glass" in [m.name for m in body.data.materials]:
    i = [m.name for m in body.data.materials].index("glass")
    body.active_material_index = i
    bpy.ops.object.material_slot_remove()
for m in body.data.materials:
    m.use_backface_culling = False
print("tris", sum(len(p.vertices) - 2 for p in body.data.polygons))
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", use_selection=True, export_yup=True,
                          export_image_format="JPEG", export_jpeg_quality=92)
print("wrote", DST)
