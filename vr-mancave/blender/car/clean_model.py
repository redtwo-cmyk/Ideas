"""Clean a Meshy prop for the headset: drop the normal map (it fakes bumps along every livery line) and the
metallic/roughness map (blotchy), use even paint values instead, and for cars smooth the lumpy window glass and
give it its own glossy material.
  bl/bin/python clean_model.py -- in.glb out.glb car|f1|helmet [decimate_ratio]"""
import bpy, bmesh, sys, numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, KIND = args[:3]
DEC = float(args[3]) if len(args) > 3 else 1.0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mat = ob.data.materials[0]; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
for name in ("Normal", "Metallic", "Roughness"):
    for l in list(bsdf.inputs[name].links): nt.links.remove(l)
for n in list(nt.nodes):
    if n.type in ("NORMAL_MAP", "SEPARATE_COLOR"): nt.nodes.remove(n)
for n in list(nt.nodes):
    if n.type == "TEX_IMAGE" and not n.outputs[0].links: nt.nodes.remove(n)
rough = {"car": 0.32, "f1": 0.38, "helmet": 0.22}[KIND]
bsdf.inputs["Metallic"].default_value = 0.0
bsdf.inputs["Roughness"].default_value = rough
if KIND == "car":
    img = next(n.image for n in nt.nodes if n.type == "TEX_IMAGE")
    W, H = img.size; px = np.array(img.pixels[:], np.float32).reshape(H, W, 4)[:, :, :3]
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table()
    uvl = bm.loops.layers.uv.active
    def col(f):
        c = np.zeros(3)
        for l in f.loops:
            u, v = l[uvl].uv; c += px[min(int(v * H), H - 1), min(int(u * W), W - 1)]
        return c / len(f.loops) * 255
    glass = set()
    for f in bm.faces:
        cz = f.calc_center_median().z
        if cz < 0.06 or abs(f.normal.y) + f.normal.z < 0.3: continue   # above the beltline, facing out or up
        c = col(f)
        if c.max() - c.min() < 22 and c.max() < 150: glass.add(f.index)
    # keep only big connected patches (real windows), not stray dark decals
    adj_ok = {i for i in glass if sum(1 for e in bm.faces[i].edges for g in e.link_faces if g.index in glass) >= 3}
    glass = adj_ok
    print("glass faces", len(glass), "of", len(bm.faces))
    gverts = {v for i in glass for v in bm.faces[i].verts}
    inner1 = {v for v in gverts if all(f.index in glass for f in v.link_faces)}
    # two rings in from any sticker/frame edge, so decals on the glass (the 97, sponsor tags) don't smear
    inner = [v for v in inner1 if all(e.other_vert(v) in inner1 for e in v.link_edges)]
    for _ in range(15):
        bmesh.ops.smooth_vert(bm, verts=inner, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    gm = mat.copy(); gm.name = "glass"
    gb = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    gb.inputs["Roughness"].default_value = 0.05
    ob.data.materials.append(gm)
    for i in glass: bm.faces[i].material_index = 1
    bm.to_mesh(ob.data); bm.free()
for p in ob.data.polygons: p.use_smooth = True
if DEC < 1.0:
    mod = ob.modifiers.new("dec", "DECIMATE"); mod.ratio = DEC; bpy.ops.object.modifier_apply(modifier="dec")
print("tris", sum(len(p.vertices) - 2 for p in ob.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=88)
print("exported", OUT)
