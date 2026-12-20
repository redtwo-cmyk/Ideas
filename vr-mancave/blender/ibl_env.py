"""Room reflections for the car: render the lit room (without the car) as a cube from the car's spot, resample it
to an equirect in the layout Babylon.js expects, write HDR. Then ibl/conv.js (Babylon in headless Chromium)
turns it into the .env file the Spatial SDK loads with scene.updateIBLEnvironment().

  python ibl_env.py out.hdr [plan_x plan_y plan_z] [face_px] [samples]

Direction conventions: headset/SDK space X = east, Y = up, Z = north (plan z decreasing). Blender plan frame is
(x - 12, z - 9, y), so an SDK direction (X, Y, Z) is Blender (X, -Z, Y). Babylon's panorama lookup:
u = atan2(z, x) / 2pi + 0.5, v = acos(y) / pi (v = 0 at the top row)."""
import os, sys, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
a = sys.argv[1:]
out = a[0]
pos = tuple(float(v) for v in a[1:4]) if len(a) >= 4 else (12.0, 0.75, 9.5)
FACE = int(a[4]) if len(a) > 4 else 384
SAMPLES = int(a[5]) if len(a) > 5 else 64
sys.argv = [sys.argv[0]]
import bpy
from mathutils import Vector, Matrix
import build_room as br

bpy.ops.wm.read_factory_settings(use_empty=True)
br.build()
br.car_and_feature_lights()
br.make_objects()
br.add_lights()
br.import_props(only=lambda p: p["name"] not in ("car",))
br.setup_render(SAMPLES)
sc = bpy.context.scene
sc.render.resolution_x = sc.render.resolution_y = FACE
sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "32"
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "PERSP"; cam.data.angle = math.pi / 2; cam.data.clip_start = 0.05; cam.data.clip_end = 100
cam.location = br.P(*pos)
tmp = os.path.splitext(out)[0] + "_faces"
os.makedirs(tmp, exist_ok=True)
# six faces in Blender axes: (forward, up)
FACES = {"px": ((1, 0, 0), (0, 0, 1)), "nx": ((-1, 0, 0), (0, 0, 1)), "py": ((0, 1, 0), (0, 0, 1)),
         "ny": ((0, -1, 0), (0, 0, 1)), "pz": ((0, 0, 1), (0, -1, 0)), "nz": ((0, 0, -1), (0, 1, 0))}
imgs = {}
for k, (f, u) in FACES.items():
    f = Vector(f); u = Vector(u); r = f.cross(u)
    cam.matrix_world = Matrix.Translation(cam.location) @ Matrix((r, u, -f)).transposed().to_4x4()
    p = os.path.join(tmp, k + ".exr"); sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p)
    arr = np.array(im.pixels[:], dtype=np.float32).reshape(FACE, FACE, 4)[::-1, :, :3]   # row 0 = top
    imgs[k] = (f, u, r, arr)
    print("face", k, float(arr.mean()), flush=True)

# resample to an equirect (Babylon layout), W = 2H
H = FACE * 2; W = H * 2
v = (np.arange(H) + 0.5) / H; u = (np.arange(W) + 0.5) / W
uu, vv = np.meshgrid(u, v)
theta = (uu - 0.5) * 2 * np.pi; phi = vv * np.pi
X = np.cos(theta) * np.sin(phi); Y = np.cos(phi); Z = np.sin(theta) * np.sin(phi)      # SDK directions
B = np.stack([X, -Z, Y], -1)                                                         # Blender directions
outimg = np.zeros((H, W, 3), np.float32); best = np.full((H, W), -1.0)
for k, (f, up, r, arr) in imgs.items():
    fv = np.array(f); uv_ = np.array(up); rv = np.array(r)
    df = B @ fv
    sel = (df > best) & (df > 0)
    x = (B @ rv) / np.maximum(df, 1e-6); y = (B @ uv_) / np.maximum(df, 1e-6)        # -1..1 on the face
    px = np.clip(((x + 1) / 2 * FACE).astype(int), 0, FACE - 1)
    py = np.clip(((1 - y) / 2 * FACE).astype(int), 0, FACE - 1)
    outimg[sel] = arr[py[sel], px[sel]]
    best[sel] = df[sel]
outimg *= br.EXPOSURE
outimg = outimg / (1 + outimg / 12.0)          # keep lamps bright for specular sparkle, tame the extremes


def write_hdr(path, a):
    h, w, _ = a.shape
    m = a.max(axis=2); mant, e = np.frexp(m)
    sc_ = np.where(m > 1e-32, mant * 256.0 / np.maximum(m, 1e-32), 0)
    rgbe = np.zeros((h, w, 4), np.uint8)
    rgbe[..., :3] = np.clip(a * sc_[..., None], 0, 255).astype(np.uint8)
    rgbe[..., 3] = np.where(m > 1e-32, e + 128, 0)
    with open(path, "wb") as fh:
        fh.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % (h, w)); fh.write(rgbe.tobytes())


write_hdr(out, outimg)
from PIL import Image
Image.fromarray((np.clip(outimg / (1 + outimg), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(os.path.splitext(out)[0] + "_preview.jpg")
print("wrote", out, W, H, flush=True)
