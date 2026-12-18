# Car livery (v2, Meshy retexture)
Meshy's retexture painted the reference picture straight through the car, so the far side (Blender +Y,
glTF -Z) had its "37" backwards. Free fix, run with the bpy venv:
1. `strip_textures.py` – geometry-only copy of the original Meshy car, uploaded to Meshy retexture with
   `../../assets/car/ref/livery-v3-*.png` as the style image (10 credits) → `assets/car/meshy-v2/model.glb`.
2. `fix_far_side.py` – repaints the far side from the near side mirrored across the centreline (stripes sweep
   back on both sides), then lays the number back in flipped inside its box so it reads forwards. Top-facing
   panels (bonnet, roof) keep Meshy's paint. Writes a fixed base-colour JPEG.
3. `swap_texture.py` – puts that texture into the model; then gltf-transform `resize 2048` + `jpeg 88` →
   `quest-app/app/src/main/assets/models/car.glb`.
Paths in the scripts point at the session scratchpad; edit them before re-running.
