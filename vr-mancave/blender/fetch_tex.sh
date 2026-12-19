#!/bin/sh
# Download the Poly Haven (CC0) source textures used by prep_tex.py into tex/.
cd "$(dirname "$0")/tex" || exit 1
for t in smooth_concrete_floor american_walnut_veneer black_painted_planks box_profile_metal_sheet painted_plaster_wall concrete_wall_006 caban; do
  u=$(curl -s "https://api.polyhaven.com/files/$t" | python3 -c "import json,sys;print(json.load(sys.stdin)['Diffuse']['2k']['jpg']['url'])")
  curl -s -o "$t.jpg" "$u" && echo "$t"
done
# dusk city skyline for the high windows (tonemapped HDRI panorama, CC0)
u=$(curl -s "https://api.polyhaven.com/files/sunset_jhbcentral" | python3 -c "import json,sys;print(json.load(sys.stdin)['tonemapped']['url'])")
curl -s -o sunset_jhbcentral.jpg "$u" && echo sunset_jhbcentral
