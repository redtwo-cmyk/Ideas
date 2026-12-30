# Man Cave – Quest app

Native Quest 3 app (Meta Spatial SDK 0.15, Kotlin): a walkable, light-baked Supercars and F1 man cave – warehouse,
mezzanine office, lounge with a big web TV (Kayo, YouTube…), the Red Bull Ampol #97 Supercar on a lit plinth, a
Red Bull F1 car under Senna, Schumacher and Verstappen helmets, sim rig, trophies and official-style posters. Version 1.3.1.

**Personal build only.** Since v1.1 it uses real team liveries, sponsor logos and official-style posters (AI-made
lookalikes). That's fine for a private headset; don't publish the APK or share footage of it. The v1.0 assets
(original livery, original art) are in git history and `../assets/art/original/` for a shareable version.

## Controls
| Control | Does |
|---|---|
| Left stick | Walk where you look (2 m/s) – locked while seated |
| Right stick left/right | Smooth turn (100°/s) around your head |
| **B** | Sit on the sofa facing the TV (locked in place, so the stick can scroll the page); **B** again stands you up |
| **Y** | Back to the entrance |
| **A** | Display lighting (car, F1, helmet and trophy spots) 0.5× / 1× / 1.8× / 3× |
| Trigger | Use the TV and keyboard; grip moves the keyboard |
| TV toolbar | ‹ Back · ⟳ · Kayo · YouTube · Sign in · address bar + Go · Size · ⌨ · Glow (TV light) · 3D ♪ (sound from the TV) |
| Any button | Hides the welcome card shown at start |

## What's in it
- Meshy props in place: sofa, armchair, coffee table, floor lamp, speakers, wheel on the plaque, bar stools,
  plants, 16 trophies, race suit, sim rig. Compressed copies in `app/src/main/assets/models/`.
- v1.1 Supercars + F1: the plinth car is the Red Bull Ampol Racing #97 Supercar (Meshy retexture of our car from a
  Nano Banana reference), and the east wall is an F1 display – a Red Bull F1 car (Meshy image-to-3D, 40k tris) on a
  floating lit plinth, under Senna, Schumacher and Verstappen helmets in three backlit hex cells (Meshy retextures).
  Meshy paints the far side of a car as a mirror image, so `../blender/car/fix_sides.py` repaints it from the good
  side and flips each text box in place so the lettering reads forwards on both sides. The race suit case moved
  beside the sim rig, and the neon now reads "97". The 25-helmet honeycomb is gone.
- v1.2 clean-up: Meshy's normal maps faked bumps along every livery line, and its metallic/roughness maps made
  the paint blotchy, so `../blender/car/clean_model.py` drops both. It gives cars even, satin paint, smooths
  the lumpy window glass into a separate glossy material (keeping the window stickers sharp), and decimates
  the F1 car to 26k triangles. Lighter on the GPU too, with real-time lamps cut from about 30 to 21 for frame rate.
- v1.3 polish pass (flicker, frame rate, liveries, presentation):
  - **Flicker:** the room and the static props are now *unlit* (`KHR_materials_unlit`): their Cycles-baked light is
    the final colour, so the headset skips all lighting maths for them and nothing pops as lamps switch on and
    off. The helmet hex cells are gone; the helmets sit on floating black shelves with LED undersides, gold-lettered
    name plaques and their own pin spots. About 130 overlapping coplanar faces (the z-fighting shimmer) were found with
    `../blender/zfight_audit.py` and pulled apart.
  - **Frame rate:** real-time lamps cut from 21 to 8 (only the cars, helmets, trophies and the TV glow are still lit live).
    Props had their light baked in Blender (`../blender/prop_bake.py`) and lost their normal / metal-rough maps:
    the props went from 17 MB to 4 MB. The floor reflection of the car is a quarter of the triangles with a 1k
    texture. The TV light sampler backs off when it is slow, when you're far from the TV, and during DRM video.
    The app asks the headset for its sustained-high CPU/GPU level.
  - **Liveries:** both cars repainted in texture space: `../blender/car/livery_clean.py` fills the black creases
    and blotches the AI left in the navy paint, and `livery_project.py` projects clean, hand-laid correction
    patches (SUPERCARS windscreen banner, roof and boot 97, AMPOL wing, ORACLE / Red Bull on the F1 wing and
    sidepods) from top, front and rear views onto the model.
  - **Reflections:** the cars, helmets and trophies reflect the actual room. `../blender/ibl_env.py` renders a
    360° HDR from the plinth; `../blender/ibl/conv.js` turns it into `assets/room.env` (Babylon .env format, which
    the Spatial SDK reads; needs `npm i babylonjs@7 playwright` beside it).
  - **Presentation:** the loading splash stays up until the room is ready (no pop-in), then a welcome card with
    the controls appears at the entrance. The TV toolbar was restyled (pill buttons, red accents, address field).
- v1.3.1: both cars back to a satin race finish (roughness 0.55 Supercar, 0.6 F1; the v1.3 gloss looked waxed).
  The Supercar has clear windows (windscreen below the SUPERCARS banner, both front door windows, cut along clean
  outlines) and a modelled race interior: bucket seat with red harness, flat-bottom wheel, carbon dash with display,
  centre console, light-grey roll cage with door X-bars, fire extinguisher, black cabin tub - driver on the right
  (`../blender/car/supercar_interior.py`).
- v1.3.2: Supercar remodel (`../blender/car/supercar_remodel.py`, textures from `remodel_textures.py`). The parts the
  AI mesh got wrong are cut out along clean outlines and rebuilt: windscreen with a real SUPERCARS banner and one
  wiper, side windows (tinted rear doors with the 97 decal), rear screen, black rubber seals round all glass;
  headlights with clear lenses, black-chrome housings, twin projectors and LED running strips; red taillights with
  three LED bars; honeycomb grille, lower intake and diffuser behind gloss-black bezels; fog lights; quad exhaust
  tips; new wheels (DUNLOP tyres, 10-spoke gunmetal centre-lock rims with red nuts, discs, red calipers, black arch
  liners). ~109k tris. Rebuild: `bl/bin/python supercar_remodel.py car_int.glb car.glb views.json ../../assets/car/remodel`
  then `build_room.py carmirror`.
- The building (v0.11) is modelled, lit and light-baked in Blender (`../blender/build_room.py`, run with the
  `bpy` module): timber slat walls, dark lounge feature wall, steel-framed windows, trusses, mezzanine with
  timber-board soffit, office upstairs, steel stairs, kitchenette, helmet shelves, plinth and sim
  platform with LED undersides, red LED runs, ~60 downlights, posters / track maps / prints (Nano Banana art in `../assets/art/`; since v1.1 official-style Supercars and F1 posters, real circuit maps and race photos).
  Exported as `room-*.glb` (baked light in the textures). The floor is glossy and slightly see-through over a
  mirrored, blurred copy of the room (`room-mirror.glb`) and car (`car-mirror.glb`) for floor reflections.
  Finishing pass (v0.15): industrial high-bay pendants from the trusses, kitchen pendants over the island,
  fridge, sink/tap, coffee machine and a shelf of bottles, crossed checkered flags on poles, track lights over
  the posters, an original neon "37 PIT GARAGE" sign, four large framed prints with picture lights on the south
  wall, angled triple screens on the sim rig, soundbar, books, a timber side table, glowing office monitors and
  desk lamps, three more plants.
  Polish (v0.18): dusk city skyline in the high windows and a real road view with a race HUD on the sim screens
  (both from Poly Haven CC0 panoramas), proper office task chairs / monitor stands / keyboards, door handles,
  push bars, kick plates and an EXIT sign, a wool rug with an inset border.
  Glass (balustrades incl. the sloped stair pane, cabinets, suit case) is `glass.glb`, drawn translucent in
  real time (not baked). Real-time lamps light the Meshy props.
  Textures: Poly Haven (CC0) walnut veneer, black painted planks, box-profile sheet, concrete, plaster.
- Prop layout lives in `app/src/main/assets/props.json`, shared by the app and the Blender bake (shadows).
- **A** cycles the prop light level (0.5× / 1× / 1.8× / 3×, remembered).
- Trophies are decimated and merged into one model (`trophies.glb`, `blender/build_room.py merge`).
- You start at the entrance (south, facing north). See Controls above.
- TV on the west wall with a toolbar: Back, Reload, Kayo, Sign in, YouTube, Size (3.0 / 3.6 / 4.2 / 5.0 m, remembered), address bar.
- TV light (v0.14): what's on the screen lights the lounge a little – a glow on the wall round the TV, the rug
  and the soffit, plus a real light on the sofa/table. Colours come from sampling the TV ~6×/s. DRM video (Kayo,
  Netflix…) can't be read by apps, so while protected video plays it fakes a soft cool TV flicker instead.
  **Glow ●/○** on the TV toolbar switches it off/on (remembered).
- YouTube: plays fine signed out. Google blocks *signing in* from apps with a built-in browser ("This browser
  or app may not be secure"); that's Google's policy for embedded browsers, not an http/https problem, and the
  app doesn't try to get round it. For your account (subscriptions, Premium) use the YouTube app on the Quest.
- Sound from the TV (v1.0): the page's sound pans towards the TV as you turn and gets quieter as you walk away
  (full volume at the sofa; plain stereo in fullscreen). DRM video (Kayo, Netflix) can't be panned by an app, so
  it only fades with distance. **3D ♪ ●/○** on the toolbar switches it off if a site misbehaves.
- Location permission (Kayo's Australia check) and DRM (Widevine) permission are granted to the TV.
- In-VR keyboard: tap a text box on the TV (or the address bar) and it appears in front of you; ⌨ on the TV toolbar
  also toggles it. It shows what you've typed (passwords as dots). ⇧ shift, #+= symbols, Next ⇥ jumps to the next
  field, Enter submits, Hide ✕ puts it away. It's 0.7 m wide, sits below your line of sight, can be
  grabbed (grip) and moved, and tucks itself away when the page leaves the text box or you walk off.
- Fullscreen: the player's fullscreen button fills the whole TV with the video; "Exit fullscreen" (top right) returns.
- Turning (v1.0 fix): the stick used to turn left or right at random, because which way is "right" was
  re-worked out every frame from vectors 1° apart and head tilt flipped it. It's now worked out once, robustly.

## Orientation
The SDK converts glTF into its left-handed space by mirroring X, so the room GLBs are exported pre-mirrored
(confirmed on the headset in v0.11).

## Rebuilding the room (Blender)
```bash
python3 -m venv bl && bl/bin/pip install bpy==5.3.1 pillow numpy   # Python 3.13
cd ../blender && ./fetch_tex.sh && python3 prep_tex.py                 # CC0 textures + original wall art
bl/bin/python build_room.py preview wide                               # quick Cycles look (renders/)
SAMPLES=96 bl/bin/python build_room.py bake floor fit mezz roof walls  # lightmaps (CPU: a few hours)
bl/bin/python build_room.py export                                     # GLBs into app/src/main/assets/models (+ glass.glb)
bl/bin/python build_room.py glass                                      # glass.glb only (no bake needed)
GT=gltf-transform SAMPLES=64 bl/bin/python prop_bake.py bake && bl/bin/python prop_bake.py export   # baked, unlit props
bl/bin/python ibl_env.py room.hdr && node ibl/conv.js room.hdr ../quest-app/app/src/main/assets/room.env 512   # reflections
bl/bin/python car/livery_clean.py car_0.png clean.png   # then car/livery_project.py + car/glb_retex.py (see their headers)
```

## Install on the Quest (sideload)
1. Turn on developer mode for the headset (Meta Horizon phone app → Devices → your headset →
   Developer mode). Needs a free Meta developer account.
2. On your Mac, install **Meta Quest Developer Hub** (MQDH), connect the headset by USB-C, accept
   the "Allow USB debugging" prompt in the headset.
3. Drag the APK (sent in chat; not kept in git any more, too big) onto the device in MQDH (or `adb install -r mancave-vX.Y.apk`). The installed version shows at the right end of the TV toolbar. To build it yourself see below; it lands in `app/build/outputs/apk/debug/`.
4. In the headset: Library → filter **Unknown sources** → "Man Cave".
5. Allow location when asked.

## Build it yourself
Requires JDK 17+ and the Android SDK (platform 34).
```
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleDebug
```
Output: `app/build/outputs/apk/debug/app-debug.apk`.

## Credits spent
| Date | Job | Service | Cost |
|---|---|---|---|
| 2026-12-13 | Car reference views ×3 (2K) | Nano Banana Pro | ≈ $0.40 |
| 2026-12-13 | Car: multi-image to 3D (4 views), PBR textures, remeshed to 60k tris | Meshy | 30 credits |
| 2026-12-13 | Prop product shots ×14 + helmet designs ×8 (1K) | Nano Banana (3.1 Flash) | ≈ $1.47 |
| 2026-12-13 | Props ×14: image to 3D, PBR, remeshed to budget | Meshy | 420 credits |
| 2026-12-13 | Helmet retextures ×8 | Meshy | 80 credits |
| 2026-12-18 | Car livery reference, red/black (2K) – not used, colour rejected | Nano Banana Pro | ≈ $0.13 |
| 2026-12-18 | Car livery reference, navy/red/yellow (2K) | Nano Banana Pro | ≈ $0.13 |
| 2026-12-18 | Car retexture (navy/red/yellow livery), original UVs, PBR | Meshy | 10 credits |
| 2026-12-18 | "Night Stint" light-trails print, 4K (`assets/art/night-stint-4k.jpg`) | Nano Banana Pro | ≈ $0.24 |
| 2026-12-18 | Wall art ×14 (2K): 4 race posters, 4 fictional track maps, 3 south-wall photos, 3 office B&W prints (`assets/art/`) | Nano Banana Pro | ≈ $1.88 |
| 2026-12-19 | v1.1 references (2K): Red Bull Ampol Supercar ×2, Red Bull F1 car, Senna / Schumacher / Verstappen helmets (`assets/official/`) | Nano Banana Pro | ≈ $0.80 |
| 2026-12-19 | Supercar retexture (Red Bull Ampol #97), original UVs, PBR | Meshy | 10 credits |
| 2026-12-19 | F1 car: image to 3D, PBR, remeshed to 40k tris | Meshy | 30 credits |
| 2026-12-19 | Helmet retextures ×3 (Senna, Schumacher, Max) | Meshy | 30 credits |
| 2026-12-19 | Official-style wall art ×14 (2K): Bathurst 1000 / Australian GP / Monaco / Senna posters, Bathurst, Albert Park, Monaco, Spa maps, Supercars and F1 photos (`assets/art/official/`) | Nano Banana Pro | ≈ $1.88 |
| 2026-12-20 | v1.3 polish: liveries, baked props, room reflections – all done locally in Blender (Nano Banana prepaid credits ran out, so none used) | – | $0 |
| 2026-12-30 | v1.3.2 Supercar remodel (glass, lights, grille, wheels) – modelled in Blender, no paid tools | – | $0 |
| | **Total** | Meshy 610 credits (720 left) · Nano Banana ≈ $6.93 | |
