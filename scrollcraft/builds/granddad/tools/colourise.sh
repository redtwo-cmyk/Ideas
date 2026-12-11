#!/bin/bash
# usage: colourise.sh name "hint"
cd /home/user/Ideas/scrollcraft/builds/granddad
n=$1; h=$2
[ -f ai/$n.png ] && exit 0
P="Colourise this black and white photograph (rural Western Australia, 1930s to early 1940s). This is a careful restoration, not a new image: keep the exact framing, crop, composition, poses, every object, every blur and every face exactly as in the original. Do not redraw, sharpen into new features or beautify any face. Gently remove dust, specks and scratches. Use natural, slightly muted period colours, like a carefully hand-tinted print under warm Australian light. $h"
for i in 1 2 3; do
  python3 /home/user/Ideas/tools/nano_banana.py "$P" --ref src/$n.jpg --size 2K --out ai/tmp --name $n >/dev/null 2>&1
  f=$(ls ai/tmp/$n-*.png 2>/dev/null | head -1)
  [ -n "$f" ] && mv "$f" ai/$n.png && echo "ok $n" && exit 0
  sleep 3
done
echo "FAIL $n"
