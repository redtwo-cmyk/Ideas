# Promo video

A 40 s, 1080p fly-through of the man cave, with an iRacing clip (IMG_7577.MOV, not committed) on the TV and sim screens.
It uses the same three.js scene as `blender/roomview.html`, which is what the headset shows.

Order of shots: short teasers of the car, helmet wall and sim rig (about 2.5 s each), then about 32 s of the lounge: the walk to the sofa, the seated view, a side angle, over the sofa, and a push into the TV with the title.

Build it from a scratch folder that holds `src/IMG_7577.MOV`:
1. Extract the clip frames:
   `ffmpeg -ss 20 -t 42 -i src/IMG_7577.MOV -vf fps=30,scale=1280:720 -q:v 3 clip/%05d.jpg`
2. Extract each frame's average colour (used for the TV glow):
   `... -vf fps=30,scale=1:1 -f rawvideo -pix_fmt rgb24 avg.rgb`
3. Extract the audio:
   `... -map 0:a:0 -af loudnorm=I=-14,afade... audio.wav`
4. Render the frames: `node render.js frames 0-1200`. It takes about 2 s per frame in headless Chromium (SwiftShader).
5. Encode: `bash encode.sh`, which writes `mancave-promo.mp4`.

The camera path is the `S` table in `render.js`. Coordinates are in plan space.
