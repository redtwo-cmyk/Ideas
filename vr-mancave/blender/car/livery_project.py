"""Livery rebuild, step 2: bake repaint patches (drawn in livery_views.py's orthographic views) onto a model's
texture.

  python livery_project.py model.glb viewdir base_texture.png out_texture.png [size]

viewdir holds views.json and patch_<view>_<materials>.png (materials: 'all' or 'glass' = only the material named
glass). A patch is applied to a surface point only if that point (a) faces the patch's view more than any other
of the five views, and (b) is the first surface seen from that view (depth test against a rendered depth map).
The result is the base texture with the patches baked in, in the model's own UV layout."""
import bpy, sys, json, os, glob
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
glb, vdir, base_png, out_png = a[:4]
size = int(a[4]) if len(a) > 4 else 4096
meta = json.load(open(os.path.join(vdir, "views.json")))
views = meta["views"]
patches = {}
for p in sorted(glob.glob(os.path.join(vdir, "patch_*.png"))):
    v, mats = os.path.basename(p)[6:-4].rsplit("_", 1)
    patches.setdefault(v, []).append((mats, p))
print("patches", {k: [m for m, _ in v] for k, v in patches.items()})

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = [o for o in bpy.data.objects if o.type == "MESH"]
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.use_denoising = False
sc.view_settings.view_transform = "Standard"

# ---- depth maps: one orthographic render per patched view, emission = distance along the view direction
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)   # background = far
w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
DS = 0.25   # depth encoding: value = 0.5 + DS * distance (model units)


def depth_material(c, d):
    m = bpy.data.materials.new("depth")
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sub = nt.nodes.new("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"; sub.inputs[1].default_value = c
    dot = nt.nodes.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; dot.inputs[1].default_value = d
    mad = nt.nodes.new("ShaderNodeMath"); mad.operation = "MULTIPLY_ADD"; mad.inputs[1].default_value = DS; mad.inputs[2].default_value = 0.5
    em = nt.nodes.new("ShaderNodeEmission"); out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(geo.outputs["Position"], sub.inputs[0]); nt.links.new(sub.outputs[0], dot.inputs[0])
    nt.links.new(dot.outputs["Value"], mad.inputs[0]); nt.links.new(mad.outputs[0], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


depth_imgs = {}
sc.cycles.samples = 1
sc.cycles.filter_width = 0.01   # no blending across depth edges
for v in patches:
    V = views[v]
    c = Vector(V["center"]); d = Vector(V["dir"]); right = Vector(V["right"]); up = Vector(V["up"])
    sc.render.resolution_x = V["W"]; sc.render.resolution_y = V["H"]
    cam.data.ortho_scale = max(V["W"], V["H"]) * V["m_per_px"]
    cam.location = c - d * 5
    from mathutils import Matrix
    R = Matrix((right, up, -d)).transposed()
    cam.matrix_world = Matrix.Translation(cam.location) @ R.to_4x4()
    cam.data.clip_end = 20
    sc.view_layers[0].material_override = depth_material(c, d)
    sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "32"
    path = os.path.join(vdir, f"depth_{v}.exr")
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path); img.colorspace_settings.name = "Non-Color"
    depth_imgs[v] = img
    print("depth", v, flush=True)
sc.view_layers[0].material_override = None

# ---- bake
target = bpy.data.images.new("livery", size, size, alpha=False)
base = bpy.data.images.load(base_png)
sc.cycles.samples = 4
sc.cycles.filter_width = 1.0
sc.render.bake.margin = 6
sc.render.bake.target = "IMAGE_TEXTURES"


def vm(nt, op, a, b=None):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = op
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if hasattr(x, "is_output") or hasattr(x, "links"):
            nt.links.new(x, n.inputs[i])
        else:
            n.inputs[i].default_value = x
    return n.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH") else n.outputs["Vector"]


def mm(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if hasattr(x, "is_output") or hasattr(x, "links"):
            nt.links.new(x, n.inputs[i])
        else:
            n.inputs[i].default_value = x
    return n.outputs[0]


for m in bpy.data.materials:
    if not m.use_nodes or m.name == "depth":
        continue
    nt = m.node_tree
    outn = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if outn is None:
        continue
    is_glass = "glass" in m.name.lower()
    # base colour: the supplied texture in the model's first UV map
    uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = objs[0].data.uv_layers[0].name
    bt = nt.nodes.new("ShaderNodeTexImage"); bt.image = base
    nt.links.new(uvn.outputs["UV"], bt.inputs["Vector"])
    col = bt.outputs["Color"]
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    N = geo.outputs["Normal"]
    dots = {k: vm(nt, "DOT_PRODUCT", N, tuple(-Vector(V["dir"]))) for k, V in views.items()}
    for v, plist in patches.items():
        V = views[v]
        c = Vector(V["center"]); d = Vector(V["dir"])
        others = [dots[k] for k in views if k != v]
        mx = others[0]
        for o in others[1:]:
            mx = mm(nt, "MAXIMUM", mx, o)
        dom = mm(nt, "MULTIPLY_ADD", mm(nt, "SUBTRACT", dots[v], mx), 8.0, clamp=False)
        n_ = dom.node; n_.inputs[2].default_value = 0.5; n_.use_clamp = True
        face = mm(nt, "MULTIPLY", dom, mm(nt, "MULTIPLY_ADD", dots[v], 6.0, clamp=True))
        face.node.inputs[2].default_value = -1.2   # fades in for dot 0.2..0.37
        rel = vm(nt, "SUBTRACT", geo.outputs["Position"], tuple(c))
        u = mm(nt, "MULTIPLY_ADD", vm(nt, "DOT_PRODUCT", rel, tuple(V["right"])), 1.0 / (V["W"] * V["m_per_px"]))
        u.node.inputs[2].default_value = 0.5
        vv = mm(nt, "MULTIPLY_ADD", vm(nt, "DOT_PRODUCT", rel, tuple(V["up"])), 1.0 / (V["H"] * V["m_per_px"]))
        vv.node.inputs[2].default_value = 0.5
        cxyz = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(u, cxyz.inputs[0]); nt.links.new(vv, cxyz.inputs[1])
        dt = nt.nodes.new("ShaderNodeTexImage"); dt.image = depth_imgs[v]; dt.interpolation = "Closest"; dt.extension = "EXTEND"
        nt.links.new(cxyz.outputs[0], dt.inputs["Vector"])
        sd = mm(nt, "MULTIPLY_ADD", vm(nt, "DOT_PRODUCT", rel, tuple(d)), DS)
        sd.node.inputs[2].default_value = 0.5
        # visible if surface depth <= map depth + tolerance (soft over 1 cm model units)
        dmap = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(dt.outputs["Color"], dmap.inputs[0])
        vis = mm(nt, "MULTIPLY_ADD", mm(nt, "SUBTRACT", dmap.outputs[0], sd), 1.0 / (DS * 0.012))
        vis.node.inputs[2].default_value = 1.0; vis.node.use_clamp = True
        for mats, path in plist:
            force = mats.endswith("force")      # ignore which view dominates; only needs to face this view
            mats = mats[:-5] if force else mats
            if mats == "glass" and not is_glass:
                continue
            pt = nt.nodes.new("ShaderNodeTexImage"); pt.image = bpy.data.images.load(path, check_existing=True)
            pt.extension = "CLIP"
            nt.links.new(cxyz.outputs[0], pt.inputs["Vector"])
            fw = face if not force else mm(nt, "MULTIPLY_ADD", dots[v], 6.0, clamp=True)
            if force:
                fw.node.inputs[2].default_value = -0.6    # 0.1..0.27
            f = mm(nt, "MULTIPLY", mm(nt, "MULTIPLY", pt.outputs["Alpha"], fw), vis)
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
            nt.links.new(f, mix.inputs["Factor"]); nt.links.new(col, mix.inputs[6]); nt.links.new(pt.outputs["Color"], mix.inputs[7])
            col = mix.outputs[2]
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(col, em.inputs["Color"])
    nt.links.new(em.outputs[0], outn.inputs["Surface"])
    tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = target
    nt.nodes.active = tn

bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
print("baking", size, flush=True)
bpy.ops.object.bake(type="EMIT")
target.filepath_raw = out_png; target.file_format = "PNG"; target.save()
print("wrote", out_png, flush=True)
