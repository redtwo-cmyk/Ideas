import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="meshy/model.glb")
for o in bpy.data.objects:
    if o.type=="MESH": o.data.materials.clear()
bpy.ops.export_scene.gltf(filepath="/tmp/claude-0/s/353299743583/scratchpad/car_geo.glb", export_format="GLB", export_materials="NONE", export_texcoords=True, export_normals=True)
