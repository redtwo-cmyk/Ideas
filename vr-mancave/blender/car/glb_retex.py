"""Replace a GLB's embedded image(s) without touching anything else.

  python glb_retex.py in.glb out.glb new_texture.png [image_index=0] [jpeg_quality=92] [max_size]

Rewrites the binary chunk: the image's bufferView gets the new JPEG bytes, later bufferViews shift."""
import json, struct, sys
from io import BytesIO
from PIL import Image

src, dst, tex = sys.argv[1:4]
idx = sys.argv[4] if len(sys.argv) > 4 else "base"   # image index, or "base" = the first material's base colour
q = int(sys.argv[5]) if len(sys.argv) > 5 else 92
mx = int(sys.argv[6]) if len(sys.argv) > 6 else 0
d = open(src, "rb").read()
jl = struct.unpack("<I", d[12:16])[0]
j = json.loads(d[20:20 + jl])
bin_ = d[20 + jl + 8:20 + jl + 8 + struct.unpack("<I", d[20 + jl:24 + jl])[0]]
im = Image.open(tex).convert("RGB")
if mx and im.width > mx:
    im = im.resize((mx, mx * im.height // im.width), Image.LANCZOS)
buf = BytesIO(); im.save(buf, "JPEG", quality=q, optimize=True); new = buf.getvalue()
if idx == "base":
    tex = j["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    idx = j["textures"][tex]["source"]
img = j["images"][int(idx)]
img["mimeType"] = "image/jpeg"
target = img["bufferView"]
# rebuild the buffer view by view, keeping 4-byte alignment
out = bytearray(); views = j["bufferViews"]
order = sorted(range(len(views)), key=lambda i: views[i].get("byteOffset", 0))
for i in order:
    v = views[i]
    data = new if i == target else bin_[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]
    while len(out) % 4:
        out += b"\0"
    v["byteOffset"] = len(out); v["byteLength"] = len(data)
    out += data
while len(out) % 4:
    out += b"\0"
j["buffers"][0]["byteLength"] = len(out)
js = json.dumps(j, separators=(",", ":")).encode()
js += b" " * ((4 - len(js) % 4) % 4)
total = 12 + 8 + len(js) + 8 + len(out)
open(dst, "wb").write(struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<I", len(js)) + b"JSON" + js
                      + struct.pack("<I", len(out)) + b"BIN\0" + bytes(out))
print("wrote", dst, total // 1024, "KB", im.size)
