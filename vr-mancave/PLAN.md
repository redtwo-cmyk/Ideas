# Man Cave VR – plan

A walkable motorsport man cave for Quest 3, built as a native Meta Spatial SDK app (Kotlin).
The Kayo test showed this setup can play Kayo on a TV inside VR, so it replaces Unity.

Concept images: `mancave-1-wide.png`, `mancave-2-lounge.png`, `mancave-3-sim-corner.png` (this folder).

## 1. Layout

![Top-down plan](plan/layout.png)

Warehouse shell 24 m (west–east) × 18 m (north–south), 9 m to the underside of the trusses.
Positions are in metres from the north-west corner: x runs east, z runs south.

| Zone | Where | Size | Notes from the concepts |
|---|---|---|---|
| Mezzanine | North band z 0–5, plus east band x 19–24, z 5–11 | floor at +4.2 m, 1.1 m glass balustrade | Office and lounge upstairs, seen from below only (not walkable in v1) |
| Stairs | x 9.5–13.7, z 5–6.2, rising west | 1.2 m wide, 14 risers × 0.3 m | Black steel stringers, open treads, glass balustrade |
| Kitchenette / bar | Under the mezzanine, x 9–14.5, z 0.3–2.5 | 5.5 m run | Backdrop only: bar stools, pendant lights, backlit shelves |
| Lounge | West side, rug x 1.5–6.5, z 7–12; timber soffit above (x 0–7, z 5–14, underside 4.0 m) with downlights | rug 5 × 5 m | Sofa faces west towards the TV, about 4 m away. Armchair, live-edge coffee table, floor lamp |
| TV wall | West wall, z 7–12, dark panelled, timber slat strips either side | TV 3.0 m wide (≈135") by default; the Size button steps through 3.6, 4.2 and 5.0 m | Low media cabinet under it. Seat point is on the sofa at x 4.3, z 9.5, facing the TV |
| Wheel plaque | West wall, z 12.6–13.8 | 1.2 × 0.9 m backlit carbon plaque | Wheel is grabbable |
| Posters, track maps, flags | North wall, x 0.3–4.2, under the mezzanine | 4 posters, 4 track maps, crossed flags | Original art via Nano Banana |
| Trophy cabinets | North wall, x 4.8–7.5 | 2 × (1.2 w × 2.2 h × 0.6 d) | Lit glass cabinets |
| Car on plinth | Centre, x 9–15, z 8–11 | plinth 6 × 3 × 0.25 m; car ≈ 4.9 × 1.9 × 1.4 m | Plinth with LED edge, car angled slightly towards the entrance |
| Helmet wall | East wall, z 6.2–9.8, under the east mezzanine | ≈ 3.6 w × 2.6 h, about 25 hex cells | Backlit hex cells |
| Race suit case | x 22.6–23.4, z 5.3–6.1 | 0.8 × 0.8 × 2.2 m | Glass case with mannequin |
| Sim rig | East side, x 20–23.5, z 11–13.6 | platform 3.5 × 2.6 × 0.2 m | Triple curved screens show a looping still or video. Decoration only |
| Start point | x 12, z 16, facing north | | Matches the wide concept shot |

Red LED strips run along the floor edges and under the mezzanine edge. High steel-framed windows sit on the west wall above 5 m.

## 2. Assets

**Sources:** **M** = Meshy, **NB** = Nano Banana, **Mod** = modelled by script (Blender Python or in-code), **CC0** = free textures (ambientCG / Poly Haven).
**Tris** are LOD0 triangle budgets after remeshing.

| Asset | Source | Tris | Textures | Notes |
|---|---|---|---|---|
| Race car #37 | NB reference views → **M multi-image** (3–4 views) | 60k (LOD1 25k, LOD2 8k made in Blender) | 2K PBR | Original livery, no real badges or sponsors. Door split out in Blender if feasible |
| Helmet (1 base) | **M image-to-3D** | 6k | 1K PBR | One model |
| Helmet liveries ×8 | NB designs → **M retexture** | – | 1K each | 25 slots use 8 designs plus colour tints |
| Steering wheel | M | 10k | 1K | Grabbable |
| Race suit on mannequin | M | 15k | 2K | |
| Sim rig (seat, wheelbase, pedals, frame) | M | 25k | 2K | Screens are flat panels (Mod) |
| Sofa, armchair | M ×2 | 12k each | 2K / 1K | Cognac leather |
| Live-edge coffee table | M | 5k | 1K | |
| Trophies ×3 types | M ×3 | 3k each | 512 | Repeated in the cabinets |
| Floor lamp, speakers, bar stool, plant | M ×4 | 2–5k each | 512–1K | Backdrop |
| Posters ×4, track maps ×4 | NB | quads | 2K / 1K | Readable invented text |
| Architecture: shell, trusses, columns, mezzanine, stairs, slats, windows, balustrades | Mod | ≈ 150k total | CC0 tiling + baked lightmap | Not Meshy |
| Plinth, cabinets, helmet-wall frame, TV, media unit, rug, frames, flags, LED strips | Mod | ≈ 40k | CC0 / flat | |

**Scene budget (Quest 3, 72 Hz target, 90 Hz stretch):**
- About 450k triangles in view at LOD0.
- Under about 150 draw calls. Repeated props are instanced and textures atlased where it makes sense.
- About 250 MB of compressed (ASTC) textures.

## 3. Where the concept look gets compromised

| Concept | On Quest 3 | Why |
|---|---|---|
| Mirror-like reflections in the polished concrete floor | Glossy floor with soft reflections from a baked environment map. Optional fake: a dimmed mirrored copy of the car under a semi-transparent floor | Real-time reflections are too expensive on a mobile chip |
| Dozens of warm downlights, soft shadows | Lighting baked in Blender (Cycles) into the room textures, with only a few real-time lights | Real-time lights and shadows each cost per frame |
| LED glow and bloom | Self-lit strips plus baked glow on nearby surfaces; no post-process bloom | Full-screen effects cost too much in VR |
| 25 unique helmets | 8 designs plus tints | Memory and credits |
| Glass everywhere (cabinets, balustrades, suit case) | Kept, but simple glass with no refraction | Overlapping transparent surfaces are expensive |
| Mezzanine office | Visible backdrop, not walkable in v1 | Scope |
| Car interior detail | Readable from outside; the cabin is lower detail | Triangle budget |

## 4. Build phases

1. **Blockout (no credits).** Move the test app to this layout: TV on the west wall, real dimensions, plinth, stairs, mezzanine, seat and start points. Walkable on the Quest, so you can check size and feel.
2. **Car test, then props.**
   - Car test (~30 Meshy credits plus about $0.40 of Nano Banana), for you to judge quality.
   - After your OK, the remaining props (~470 credits, see the table below).
3. **Materials and lighting.** CC0 materials, Blender-baked lighting, LED accents, environment-map reflections, tuned against the concepts.
4. **Interactions and TV.**
   - Sit on the sofa, with seated and standing modes.
   - Grab a helmet: it returns to its slot when you let go. The wheel is grabbable too.
   - Car door, if feasible.
   - TV: Kayo and other sites in the browser (working now), YouTube through its own site in the browser, and a video player for your files on SMB network shares and local storage.

## 5. Cost estimate (needs your OK before each run)

**Meshy** (prices from Meshy's API pricing page; a textured model is 30 credits, retexture 10, remesh 5):

| Job | Credits |
|---|---|
| Car: multi-image to 3D, textured 4K with PBR, remeshed to 60k | 30 |
| Retry allowance for the car | 30 |
| Helmet base + 8 retextures | 30 + 80 |
| Wheel, suit, sim rig, sofa, armchair, table | 6 × 30 = 180 |
| Trophies ×3, lamp, speakers, stool, plant | 7 × 30 = 210 |
| **Total** | **≈ 560 of your 1,330 credits** |

**Nano Banana** (charged to your Google AI account, no free tier for images):

| Job | Cost |
|---|---|
| Car reference views ×3 (Pro, 2K, $0.134 each) | ≈ $0.40 |
| Posters ×4 (Pro) | ≈ $0.54 |
| Track maps ×4, helmet liveries ×8, prop reference cleanups ≈12 (Flash, 1K, $0.067 each) | ≈ $1.60 |
| **Total** | **≈ $2.50** |
