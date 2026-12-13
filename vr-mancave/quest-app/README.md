# Man Cave – Quest test app (Kayo on the TV, inside VR)

Native Quest 3 app (Meta Spatial SDK 0.15, Kotlin). A real-scale grey-box of the man cave with a
working web browser (Android WebView) on the lounge TV, so we can find out whether Kayo plays
on a TV inside VR before building the rest.

## What's in it
- Room blockout at real scale: 24 m × 18 m × 9 m warehouse, mezzanine at 4.2 m, stairs, trusses,
  columns, high windows, red LED strips, car on lit plinth, sofa/armchair/coffee table, helmet wall,
  sim rig, trophy cabinets. All placeholder boxes.
- TV (3.2 m wide) on the front wall with a toolbar: Back, Reload, Kayo, Sign in, YouTube, address bar.
- Location permission (Kayo's Australia check) and DRM (Widevine) permission are granted to the TV.
- In-VR keyboard floating in front of the sofa: tap a field on the TV (or the address bar), then type. "Next" jumps to the next field, Enter submits.
- Fullscreen: the player's fullscreen button fills the whole TV with the video; "Exit fullscreen" (top right) returns.
- Thumbsticks: teleport / move / turn (Meta's default locomotion). Point and pull the trigger to use the TV.
- You start on the sofa facing the TV.

## Install on the Quest (sideload)
1. Turn on developer mode for the headset (Meta Horizon phone app → Devices → your headset →
   Developer mode). Needs a free Meta developer account.
2. On your Mac, install **Meta Quest Developer Hub** (MQDH), connect the headset by USB-C, accept
   the "Allow USB debugging" prompt in the headset.
3. Drag `dist/mancave-kayo-test.apk` onto the device in MQDH (or `adb install -r dist/mancave-kayo-test.apk`).
4. In the headset: Library → filter **Unknown sources** → "Man Cave (Kayo test)".
5. Allow location when asked.

## Build it yourself
Requires JDK 17+ and the Android SDK (platform 34).
```
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleDebug
```
Output: `app/build/outputs/apk/debug/app-debug.apk`.

## Credits spent
Meshy: 0. Nano Banana: 0.
