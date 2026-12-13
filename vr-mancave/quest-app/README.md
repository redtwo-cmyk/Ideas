# Man Cave – Quest app

Native Quest 3 app (Meta Spatial SDK 0.15, Kotlin). A real-scale grey-box of the man cave with a
working web browser (Android WebView) on the lounge TV, so we can find out whether Kayo plays
on a TV inside VR before building the rest.

## What's in it
- Meshy props in place: sofa, armchair, coffee table, floor lamp, speakers, wheel on the plaque, bar stools,
  plants, 16 trophies, race suit, sim rig, 25 helmets (9 designs). Compressed copies in `app/src/main/assets/models/`.
- The race car on the plinth is the Meshy model (`app/src/main/assets/models/car.glb`, 60k tris, 2K PBR).
- Phase 1 blockout at real scale, laid out per `../PLAN.md` (24 × 18 m, 9 m to trusses): mezzanine
  (north + east) with glass balustrade and upstairs office backdrop, stairs, kitchenette, lounge with
  timber soffit, TV wall (west), wheel plaque, posters, trophy cabinets, car on lit plinth, helmet
  wall, race suit case, sim rig, red LED strips. All placeholder boxes.
- Lighting (v0.10): dark evening ambient; ~45 real-time lamps (theatre spots on the car, soffit and
  mezzanine downlights, helmet-wall washers, cabinet and shelf lights, red LED points, cool sim-screen
  light) plus additive glow pools/halos for the LED strips and downlights. **A** cycles the light level
  (0.5× / 1× / 1.8× / 3×, remembered). Floor and walls are tiled so each tile picks its nearest 4 lamps.
- You start at the entrance (south, facing north). **B** = jump to the sofa seat facing the TV,
  **Y** = back to the entrance.
- TV on the west wall with a toolbar: Back, Reload, Kayo, Sign in, YouTube, Size (3.0 / 3.6 / 4.2 / 5.0 m, remembered), address bar.
- Location permission (Kayo's Australia check) and DRM (Widevine) permission are granted to the TV.
- In-VR keyboard floating in front of the sofa: tap a field on the TV (or the address bar), then type. "Next" jumps to the next field, Enter submits.
- Fullscreen: the player's fullscreen button fills the whole TV with the video; "Exit fullscreen" (top right) returns.
- Left stick: smooth walk where you look (2 m/s). Right stick: Meta turn / teleport. Point and pull the trigger to use the TV.

## Install on the Quest (sideload)
1. Turn on developer mode for the headset (Meta Horizon phone app → Devices → your headset →
   Developer mode). Needs a free Meta developer account.
2. On your Mac, install **Meta Quest Developer Hub** (MQDH), connect the headset by USB-C, accept
   the "Allow USB debugging" prompt in the headset.
3. Drag the APK (sent in chat; not kept in git any more, too big) onto the device in MQDH (or `adb install -r mancave.apk`). To build it yourself see below; it lands in `app/build/outputs/apk/debug/`.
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
| | **Total** | Meshy 530 credits (800 left) · Nano Banana ≈ $1.87 | |
