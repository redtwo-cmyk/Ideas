#!/bin/bash
# frames/*.jpg (30 fps) + title overlay (fades in at 35.8 s) + audio -> mancave-promo.mp4
set -e
cd "$(dirname "$0")"
ffmpeg -v error -y -framerate 30 -i frames/%05d.jpg -loop 1 -framerate 30 -i title.png -i audio.wav \
  -filter_complex "[0:v]fade=t=in:st=0:d=0.8[v];[1:v]format=rgba,fade=t=in:st=35.8:d=1.0:alpha=1[t];[v][t]overlay=shortest=1,fade=t=out:st=39.2:d=0.8,format=yuv420p[out]" \
  -map "[out]" -map 2:a -t 40 -c:v libx264 -preset slow -crf 18 -profile:v high -movflags +faststart -c:a aac -b:a 192k mancave-promo.mp4
ls -l mancave-promo.mp4
