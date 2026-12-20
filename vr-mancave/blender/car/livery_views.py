"""Livery rebuild, step 1: render flat (unlit, texture colour only) orthographic views of a car model.

  python livery_views.py car.glb outdir [mm_per_px]

Writes outdir/view_<name>.png (RGBA, transparent background) and outdir/views.json with each camera's frame so
livery_project.py can map pixels back onto the mesh. Views: left (-Y side), right (+Y), top (+Z), front, rear.
Blender axes after glTF import: X = length (front at +X or -X, see views.json), Y = width, Z = up."""
import bpy, sys, json, math, os
from mathutils import Vector

glb, out = sys.argv[sys.argv.index("--") + 1:][:2] if "--" in sys.argv else sys.argv[1:3]
mmpx = float((sys.argv[sys.argv.index("--") + 3:] if "--" in sys.argv else sys.argv[3:])[0]) if len(sys.argv) > 3 else 1.2
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = [o for o in bpy.data.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
c = (mn + mx) / 2; size = mx - mn
print("bounds", tuple(mn), tuple(mx))
# flat shading: emission = base colour texture (glass too, so the window shape shows)
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    outn = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if bsdf is None or outn is None:
        continue
    em = nt.nodes.new("ShaderNodeEmission")
    link = next((l for l in nt.links if l.to_socket == bsdf.inputs["Base Color"]), None)
    if link:
        nt.links.new(link.from_socket, em.inputs["Color"])
    else:
        em.inputs["Color"].default_value = bsdf.inputs["Base Color"].default_value
    nt.links.new(em.outputs[0], outn.inputs["Surface"])
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 8; sc.cycles.device = "CPU"
sc.cycles.use_denoising = False
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
sc.render.image_settings.color_mode = "RGBA"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[1].default_value = 0.0
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"
pad = 1.04
# name: (view dir from camera to car, up vector, horizontal extent axis, vertical extent axis)
VIEWS = {
    "left":  (Vector((0, 1, 0)), Vector((0, 0, 1)), 0, 2),    # camera at -Y looking +Y
    "right": (Vector((0, -1, 0)), Vector((0, 0, 1)), 0, 2),   # camera at +Y looking -Y
    "top":   (Vector((0, 0, -1)), Vector((0, 1, 0)), 0, 1),   # camera above, +Y up in image
    "xpos":  (Vector((-1, 0, 0)), Vector((0, 0, 1)), 1, 2),   # camera at +X looking -X
    "xneg":  (Vector((1, 0, 0)), Vector((0, 0, 1)), 1, 2),    # camera at -X looking +X
}
meta = {"bounds": [list(mn), list(mx)], "mm_per_px": mmpx, "views": {}}
for name, (d, up, ha, va) in VIEWS.items():
    wm, hm = size[ha] * pad, size[va] * pad
    W = int(round(wm * 1000 / mmpx)); H = int(round(hm * 1000 / mmpx))
    W += W % 2; H += H % 2
    sc.render.resolution_x = W; sc.render.resolution_y = H
    cam.data.ortho_scale = max(wm, hm) if W >= H else max(wm, hm)
    cam.data.ortho_scale = max(W, H) * mmpx / 1000
    cam.location = c - d * (size.length + 1)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    # fix roll: make camera up == up
    q = d.to_track_quat("-Z", "Y")
    cam_up = q @ Vector((0, 1, 0))
    if cam_up.dot(up) < 0.99:
        ang = math.atan2(cam_up.cross(up).dot(d), cam_up.dot(up))
        from mathutils import Quaternion
        q = Quaternion(d, -ang) @ q if (Quaternion(d, -ang) @ q @ Vector((0, 1, 0))).dot(up) > 0.99 else Quaternion(d, ang) @ q
        cam.rotation_euler = q.to_euler()
    bpy.context.view_layer.update()
    R = cam.matrix_world.to_3x3()
    right = R @ Vector((1, 0, 0)); upv = R @ Vector((0, 1, 0))
    sc.render.filepath = os.path.join(out, f"view_{name}.png")
    bpy.ops.render.render(write_still=True)
    meta["views"][name] = {"center": list(c), "right": list(right), "up": list(upv), "dir": list(d), "W": W, "H": H,
                           "m_per_px": mmpx / 1000}
    print("view", name, W, H, "right", tuple(round(v, 2) for v in right), "up", tuple(round(v, 2) for v in upv), flush=True)
json.dump(meta, open(os.path.join(out, "views.json"), "w"), indent=1)
