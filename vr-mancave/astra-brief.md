# Brief: "Man Cave", a walkable VR motorsport man cave

This brief is for building the man cave environment itself: a space you can stand in and walk around in VR, with a working web TV.
- **Part 1** is a short prompt you can paste in one go.
- **Parts 2–6** are the full spec: layout with measurements, every area, materials, lighting, interaction and rules.

Platform: Meta Quest 3, standalone, with a target of 72–90 fps.

---

## Part 1: short prompt

> Build a walkable VR environment: a private motorsport "man cave" inside a converted industrial warehouse, 24 m × 18 m with a 9 m roof, at dusk.
>
> **Building:** polished dark concrete floor with glossy reflections, vertical dark-timber slat walls, warm orange LED strips along the walls, black steel roof trusses with industrial pendant lamps, and tall steel-framed factory windows showing a city skyline at sunset.
>
> **Centre:** a navy, red and yellow number-37 touring-car race sedan with no real badges or sponsors, on a floating black plinth with glowing LED edges under three spotlights.
>
> **West end lounge:** a huge wall-mounted TV that is a real working web browser (it must play streaming sites), a tan leather sofa facing it, two armchairs, a live-edge timber coffee table, a tripod floor lamp, a charcoal rug, floor-standing speakers and a media console.
>
> **East end:** a racing simulator with three angled screens, and a glowing honeycomb wall of 25 race helmets. Beside them, a race suit in a glass case.
>
> **North side:** a steel mezzanine office with glass balustrades and a steel staircase. Under it are a kitchenette with a bar and stools, trophy cabinets, motorsport posters and a neon "37" sign.
>
> **Controls:** smooth stick walking and turning. A button seats you on the sofa facing the TV, locks movement, and lets the stick scroll the web page; pressing it again stands you up. The TV has an in-VR keyboard and a size control. Sound comes from the TV's direction, and the TV's light softly tints the lounge.
>
> **Look:** a warm, moody, premium, photoreal look with baked lighting.
>
> **Rules:** no real brand logos and all art original.

---

## Part 2: layout and measurements

These are plan coordinates in metres: **x runs west → east (0–24)** and **z runs north → south (0–18)**. The floor is y = 0.

```
 z=0  NORTH WALL (windows high up; mezzanine office above z 0–5 at 4.2 m)
  ┌──────────────────────────────────────────────────────────────┐
  │ posters  trophy   │  kitchenette+bar │ neon 37 │ race suit    │
  │ track maps cabinets│  (x 9–14.5)      │         │  (x 23, z 5.7)│
  │- - - - - - - - - - - - mezzanine edge z=5 - - - - - - ┐       │
  │          stairs x 9.5–13.7, z 5–6.2 (rise to west)   │ HELMET│
W │  LOUNGE (rug x1.4–6.6, z6.8–12.2)                     │ WALL  │ E
E │ TV  coffee   sofa        ┌─────────────┐              │x 23.3 │ A
S │ on  table    (x4.3,      │ CAR PLINTH  │              │z 5.9–10.4
T │ wall (x2.6)  facing W)   │ x 8.85–15.15│     ┌────────┘mezz z5–11 here
  │ z9.5          armchairs  │ z 7.85–11.15│     │ SIM RIG on platform
  │ (1.9 m up)               │ car at 12,9.5     │ x 19.9–23.6, z 10.9–13.7
  │  steering-wheel plaque   └─────────────┘     │ 3 screens face west
  │  (west wall, z 13.2)                                          │
  │                 4 big framed prints on the south wall         │
  └──────────────────────── ENTRANCE (south, z=18) ──────────────┘
 z=18 SOUTH WALL (big doors; you spawn here facing north)
```

| Element | Position and size |
|---|---|
| Building | 24 × 18 m, 9 m to the roof |
| Mezzanine | 4.2 m up. It covers the whole north strip (z 0–5) and an L along the east side (x 19–24, z 5–11). Black fascia with a red LED line under its edge. |
| Stairs | x 9.5–13.7, z 5.05–6.2, rising toward the west, with steel treads and a glass side pane |
| TV | Centred on the west wall at z 9.5, 1.9 m high. Default size 3.0 × 1.78 m; selectable sizes 3.0, 3.6, 4.2 and 5.0 m wide. |
| Media console | Under the TV: x 0–0.55, z 8.2–10.8, 0.55 m tall, with a soundbar |
| Sofa | Centred at x 4.3, z 9.5, facing west toward the TV. Seated eye height 1.15 m. |
| Coffee table | x 2.6, z 9.5 |
| Armchairs | One at (2.1, 6.8) facing south, and a matching one opposite |
| Floor lamp | (4.25, 11.65) |
| Speakers | (0.45, 7.4) and (0.45, 11.6) |
| Rug | x 1.4–6.6, z 6.8–12.2, with a taupe inset border |
| Car plinth | x 8.85–15.15, z 7.85–11.15, 0.25 m tall, floating, with an LED underside and an LED line around the top edge. The car is centred at (12, 9.5). |
| Helmet wall | East wall, x 23.3–24, z 5.9–10.4, y 0.75–3.75. Honeycomb of 25 hex cells in 5 rows of 5, each lit from behind, each holding one helmet. |
| Race suit | Glass case at (23, 5.7) |
| Sim rig | Platform x 19.9–23.6, z 10.9–13.7. Seat at about (21.2, 12.3). Three screens around x 22.85, z 11.8–12.8, the outer two angled 38° in. |
| Kitchenette | North wall x 9–14.5: base cabinets, stone top, open shelf of bottles, upper cabinets. Island bar at x 9.5–14, z 1.8–2.4, with 4 bar stools. |
| Trophy cabinets | North wall at x 4.8–6.0 and 6.3–7.5: glass cabinets with lit shelves and 16 trophies |
| Posters | North wall x 0.4–4.1: four posters with four track maps above them, and crossed chequered flags |
| Neon "37" | North wall x 16.2–18.8 |
| Big prints | Four framed prints with picture lights on the south wall |
| Plants | (0.6, 14.6), (8.6, 6.9), (18.4, 12.3), (16, 0.6), plus two on the mezzanine |
| Office (mezzanine) | Desks with monitors, task chairs and desk lamps, behind glass balustrades |

---

## Part 3: look and materials

**Floor**
- Polished dark-grey concrete with glossy, slightly blurred reflections of the room and the car. This sells the whole look.

**Walls**
- Vertical dark walnut or timber slats.
- A dark matte feature wall behind the TV.
- Concrete behind the kitchen.
- Plaster in the office.

**Roof**
- Box-profile metal sheet deck with black steel trusses and purlins.
- Six industrial high-bay pendants hang from the trusses.

**Windows**
- High, steel-framed factory glazing showing a dusk city skyline.

**Columns**
- Black steel I-beams under the mezzanine edge.

**Mezzanine**
- A timber-board soffit with downlights underneath.
- Frameless glass balustrades.

**Accent lighting**
- Warm orange-red LED strips at floor level and ceiling level around the walls.
- LED glow under the plinth and the sim platform.
- The lit helmet cells.

**Lighting overall**
- Dusk, warm and moody: tungsten-coloured downlights, with pools of light on the car and the helmet wall.
- The lounge sits slightly darker so the TV glows.
- Baked or global-illumination lighting is preferred, for quality and so it runs well on Quest.

**The car**
- Modern V8 touring-car silhouette, number 37.
- Matte navy livery with red and yellow swooshes.
- No real manufacturer badges and no sponsors.

**Art**
- All original:
  - sunset photos of fictional cars on track
  - abstract racing-line track posters
  - maps of fictional circuits
- Nothing copied from real brands.

---

## Part 4: interaction (the important bits)

1. **Movement**
   - Smooth walking on the left stick in the direction you look, at about 2 m/s.
   - Smooth turning on the right stick at about 100°/s, pivoting around your head.
   - Make sure stick-left always turns left. Our build had a bug where the direction flipped with head tilt.
   - Teleport is optional.
   - You start at the south entrance, facing north into the room.

2. **The TV is a real web browser.** It must:
   - play streaming sites (Kayo in Australia, YouTube), including DRM-protected video (Widevine), with location permission allowed for region checks
   - have a toolbar with Back, Reload, quick links (Kayo, YouTube), Sign in, Size, Keyboard, an address bar, a TV-glow on/off toggle and a 3D-sound on/off toggle
   - make a site's fullscreen button fill the whole TV, with an "Exit fullscreen" control
   - be controlled with the controller ray; the trigger clicks
   - not try to get around Google's block on signing in from embedded browsers

3. **In-VR keyboard**
   - Appears below your eye line when you tap a text field, and can be grabbed and moved.
   - Has shift, symbols, Next-field and Enter keys.
   - Shows passwords as dots.

4. **Sofa seat button (B)**
   - Puts you on the sofa facing the TV.
   - Locks walking, so the stick can scroll the web page.
   - Pressing B again stands you up.

5. **Back to entrance (Y).**

6. **Light level (A)** cycles the prop lighting through 0.5×, 1×, 1.8× and 3×.

7. **TV light**
   - The average colour of what's on screen softly lights the lounge: the wall around the TV, the rug and the sofa.
   - Protected video can't be read, so fake a gentle cool flicker instead.

8. **TV sound**
   - Sound pans toward the TV's direction as you turn, and gets quieter as you walk away.
   - It is full volume on the sofa and plain stereo in fullscreen.

9. **Remember** the TV size and toggle settings between sessions.

---

## Part 5: performance targets (Quest 3)

- Keep the whole scene to roughly under 500k triangles and as few draw calls as possible.
  - Merge the helmets into one object, and the trophies into another.
  - In our build, the helmets went from 150k triangles and 25 objects to 45k and 9 draw calls.
- Bake static lighting into textures. Use only a few real-time lights for the props.
- Fake the floor reflection cheaply: a mirrored, blurred copy of the room under a slightly see-through glossy floor. Don't use real-time reflections.
- Glass is translucent and drawn last. Don't bake it.
- Never let a display or prop face block the TV.
  - Our first sofa view had hexagons in front of it.
  - Our first soundbar overlapped the TV.

---

## Part 6: rules

- No real manufacturer badges, sponsor logos or copied artwork. All posters and prints are original.
- Use YouTube only through its official site or embedded player, unmodified.
- Grabbing objects and walking upstairs are not needed. The mezzanine is for looking at.

---

### Reference material in this repo
- `blender/build_room.py`: exact geometry for every element above.
- `quest-app/app/src/main/assets/props.json`: every prop's position, height and facing.
- `quest-app/app/src/main/assets/models/`: the finished room and prop GLB files, reusable if Astra imports glTF.
- `assets/art/`: the original poster and print images.
- `promo/mancave-promo.mp4`: a video tour of the finished room, useful as a visual reference.
- `promo/video-brief.md`: the earlier brief for recreating the promo video, not the room.
