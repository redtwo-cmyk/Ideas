"""Bake the room's light into the static props (v1.3), so they render unlit: cheaper on the Quest and lit exactly
like the baked room around them (soft shadows, bounce light, the LED and lamp colours).

  python prop_bake.py bake [name ...]     # Cycles bake of each prop's first placement -> bake/props/<name>.exr
  python prop_bake.py export [name ...]   # denoise + tonemap -> <name>.png, then writes the unlit GLB into the app

Props that move with the light or need gloss (car, f1car, helmets, trophies) stay real-time lit."""
import os, sys, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
cmd = sys.argv[1] if len(sys.argv) > 1 else "bake"
names = sys.argv[2:]
sys.argv = [sys.argv[0]]
import bpy
import build_room as br

BAKED = {"sofa": 2048, "armchair": 1024, "coffee-table": 1024, "floor-lamp": 1024, "speaker": 1024,
         "bar-stool": 1024, "plant": 1024, "race-suit": 2048, "sim-rig": 2048, "steering-wheel": 1024}
OUT = os.path.join(br.HERE, "bake", "props")
MODELS = os.path.join(br.APP, "models")
SRC = os.path.join(br.HERE, "..", "assets", "props-lit")   # the original (lit) GLBs, kept for re-baking
GT = os.environ.get("GT", "gltf-transform")
names = names or list(BAKED)



def strip_maps(path):
    import struct
    d = open(path, "rb").read()
    jl = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20:20 + jl])
    for m in j.get("materials", []):
        m.pop("normalTexture", None); m.pop("occlusionTexture", None); m.pop("emissiveTexture", None)
        m.get("pbrMetallicRoughness", {}).pop("metallicRoughnessTexture", None)
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    out = d[:12] + struct.pack("<I", len(js)) + b"JSON" + js + d[20 + jl:]
    open(path, "wb").write(out[:8] + struct.pack("<I", len(out)) + out[12:])

def bake(samples):
    os.makedirs(OUT, exist_ok=True)
    br.build_scene(props=True)
    br.setup_render(samples)
    sc = bpy.context.scene
    sc.render.bake.use_pass_direct = True
    sc.render.bake.use_pass_indirect = True
    sc.render.bake.use_pass_diffuse = True
    sc.render.bake.use_pass_glossy = False
    sc.render.bake.use_pass_transmission = False
    sc.render.bake.use_pass_emit = True
    sc.render.bake.margin = 8
    sc.render.bake.target = "IMAGE_TEXTURES"
    for name in names:
        root = next((o for o in bpy.data.objects if o.name == "prop_" + name or o.name.startswith("prop_" + name + ".")), None)
        if root is None:
            print("no placement for", name); continue
        meshes = [o for o in root.children if o.type == "MESH"]
        size = BAKED[name]
        img = bpy.data.images.new("bk_" + name, size, size, float_buffer=True, alpha=False)
        mats = {s.material for o in meshes for s in o.material_slots if s.material}
        added = []
        for m in mats:
            nt = m.node_tree
            n = nt.nodes.new("ShaderNodeTexImage"); n.image = img
            nt.nodes.active = n; added.append((nt, n))
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        print("baking", name, size, flush=True)
        bpy.ops.object.bake(type="COMBINED")
        img.filepath_raw = os.path.join(OUT, name + ".exr"); img.file_format = "OPEN_EXR"; img.save()
        for nt, n in added:       # other instances share these materials: don't bake into them again
            nt.nodes.remove(n)
        print("baked", name, flush=True)


def export():
    import numpy as np
    from PIL import Image
    os.makedirs(SRC, exist_ok=True)
    for name in names:
        exr = os.path.join(OUT, name + ".exr")
        if not os.path.exists(exr):
            print("missing", exr); continue
        dn = br.denoise_exr(exr)
        img = bpy.data.images.load(dn)
        w, h = img.size
        a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[:, :, :3]
        png = os.path.join(OUT, name + ".png")
        Image.fromarray((np.clip(br.tonemap_np(a)[::-1], 0, 1) * 255).astype(np.uint8)).save(png)
        src = os.path.join(SRC, name + ".glb")
        dst = os.path.join(MODELS, name + ".glb")
        if not os.path.exists(src):            # first run: keep the lit original
            import shutil; shutil.copy(dst, src)
        tmp = os.path.join(OUT, name + "_tmp.glb")
        subprocess.check_call([sys.executable, os.path.join(br.HERE, "car", "glb_retex.py"), src, tmp, png, "base", "90"])
        subprocess.check_call([GT, "unlit", tmp, tmp])
        strip_maps(tmp)     # unlit ignores normal / metal-rough maps: drop them so prune removes the images
        subprocess.check_call([GT, "prune", tmp, dst])
        os.remove(tmp)
        print("exported", name, os.path.getsize(dst) // 1024, "KB", flush=True)


if cmd == "bake":
    bake(int(os.environ.get("SAMPLES", "64")))
elif cmd == "export":
    export()
