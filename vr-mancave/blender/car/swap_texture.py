import bpy, numpy as np
from PIL import Image
S = "/tmp/claude-0/s/353299743583/scratchpad"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="/home/user/Ideas/vr-mancave/assets/car/meshy-v2/model.glb")
base = None
for m in bpy.data.materials:
    if not m.node_tree: continue
    for l in m.node_tree.links:
        if l.to_socket.name == "Base Color" and l.from_node.type == "TEX_IMAGE":
            base = l.from_node.image
print("base", base.name, base.size[:])
a = np.asarray(Image.open(f"{S}/v2/img0_fixed.jpg").convert("RGBA")).astype(np.float32) / 255
base.unpack(method="REMOVE") if base.packed_file else None
nb = bpy.data.images.new("base_fixed", 2048, 2048)
nb.pixels.foreach_set(a[::-1].ravel())
nb.filepath_raw = f"{S}/v2/base_fixed.png"; nb.file_format = "PNG"; nb.save()
nb.source = "FILE"; nb.filepath = f"{S}/v2/base_fixed.png"
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image == base: n.image = nb
bpy.ops.export_scene.gltf(filepath=f"{S}/car_fixed.glb", export_format="GLB", export_image_format="AUTO")
