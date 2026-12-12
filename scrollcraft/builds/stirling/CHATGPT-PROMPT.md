# Prompt: rebuild the "Two days, one ridge" Stirling Range website

Copy everything below the line into ChatGPT. Attach your GPX file and walk photos when you send it.

---

You are a senior creative front-end developer. Build a single-page, scroll-driven 3D website that tells the story of a two-day ridge walk across the Stirling Range in Western Australia. Scrolling the page *is* the walk: as the reader scrolls, a cut-out piece of real terrain slides past under two small hikers, the time of day changes, the hikers camp overnight, climb Bluff Knoll, and the page ends on a full-screen contour map of the whole route.

Read the whole brief before writing code. Then plan the data pipeline and the page, and build it in stages, showing me each stage working before you move on.

## 1. What I will give you

- `claude.gpx`: the recorded track (AllTrails export with time stamps and elevation). It is 25.3 km, starts Saturday 3 October 2026 at 08:01 at the trailhead gate on the east end of the range, camps overnight at She-Oak Col (about 14.5 km), and finishes Sunday 4 October at 12:54 at the Bluff Knoll car park. Times are local, UTC+8.
- About 30 phone photos from the walk (I'll attach the ones to use and tell you which goes where).
- Optional: two rigged 3D walker figures as GLB files with a walk animation (one for Chris in an orange cap, one for Phil in a black cap). If I don't supply them, build simple stylised low-poly figures yourself: capsule body, head, a cap in the right colour, a backpack, with a procedural walking leg and arm swing.

## 2. Data pipeline (write a Python script)

Build a preprocessing script that outputs two files the page loads: `assets/dem.png` and `world.json`.

- **Bounding box:** lon 118.226 to 118.404, lat −34.395 to −34.304. That box is about 16.4 km east-west by 10.1 km north-south.
- **Elevation:** download AWS Terrain Tiles in Terrarium format (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`) at zoom 14 covering the box. Decode the height (`R*256 + G + B/256 − 32768`), resample to a grid of about 1364 × 839 cells (roughly 12 m per cell), and save it as a 16-bit-in-RGB PNG (`dem.png`) so the browser can read it back exactly.
- **Map features:** download OpenFreeMap vector tiles at zoom 14 (`https://tiles.openfreemap.org/planet/...`) and extract, as lon/lat geometry clipped to the box:
  - national park area, woodland/scrub, farmland, wetland and water polygons;
  - cliffs, streams, tracks, footpaths and roads as lines;
  - named peaks with their height (for example Bluff Knoll 1,095 m, Ellen Peak, Pyungoorup Peak, Third Arrow, Isongerup Peak, Coyanarup, Moir Hill);
  - points of interest such as campsites and the camping cave.
- **Route:** parse the GPX into points `[lon, lat, elevation, minutes since Saturday 00:00 local]`, thinned to one point every 6 m (always keep a point if more than 30 minutes have passed). Also store the full GPX length in metres (`gpxM`).
- **Output:** write everything into `world.json` with keys `bbox, grid, park, wood, farm, wet, water, cliffs, streams, tracks, paths, roads, peaks, poi, route, gpxM`.

## 3. Look and feel

- **Mood:** light, fresh, shades of green, "stylish, cute, adventure". It should feel like a beautifully printed walking map that came alive. No dark UI, no neon, no glassmorphism.
- **Palette:**
  - paper `#F2F5EC` (sky bottom) and `#F8FAF4`;
  - eucalypt ink `#1D3A2C`, soft ink `#557060`;
  - sage greens for the land;
  - accent orange `#EE7A22` (Chris's cap colour), used for the route, the time stamps and the main button. Phil's colour is near-black `#26302B`.
- **Type:** Fraunces (Google Fonts, variable, with the SOFT and opsz axes) for headings and photo captions. Instrument Sans for body text, labels and small uppercase stat labels.
- **Contour lines** are part of the design everywhere: fine, subtle, never heavy.
- **Copy style:**
  - Short first-person captions.
  - No em dashes anywhere visible.
  - No "scroll down" arrows.
  - No section counters like 01/06.

## 4. Page structure and scroll timeline

The page is one tall scroll (about 17 screen heights). A fixed full-screen WebGL canvas shows the 3D world, and fixed HTML text blocks fade in and out on top of it. Map scroll progress `s` (0 to 1) to the walk like this:

| Scroll `s` | What happens |
|---|---|
| 0 – 0.075 | **Hero.** A flat paper contour sheet of the whole range fills the screen, with a small diamond marked at the start gate. The headline sits bottom-left. As you start scrolling, the diamond rises out of the sheet into 3D terrain. |
| 0.075 – 0.19 | Walk 0 to 8 km: flat farm tracks and sand roads towards the range. |
| 0.19 – 0.46 | Walk 8 km to camp: the climb to Ellen Peak, the tors, Bakers Knob, the Arrows (caves and clefts), down to She-Oak Col. |
| 0.46 – 0.578 | **Camp and night** (distance stays fixed; only the clock runs). The camera zooms in close; the hikers pitch tents, cook, it gets dark and the stars come out, then dawn. |
| 0.578 – 0.79 | Day 2: She-Oak Col over Isongerup Peak and Eucalyptus Col to Bluff Knoll summit. |
| 0.79 – 0.885 | **The summit (the emotional peak of the site).** The camera pulls back and the window stretches back along the ridge so you see everything walked over two days, with peak names. |
| 0.885 – 0.955 | Walk down Bluff Knoll to the car park. |
| 0.955 – 1 | **Finale.** The 3D terrain flattens and dissolves into a clean contour map that fills the entire page. A top-down camera frames the whole route, which is drawn bold on top. |

Within each walking segment, interpolate distance linearly with scroll. Take the clock time from the GPX at that distance. Smooth the scroll value every frame with an exponential lerp (about `1 − e^(−6·dt)`); when the user prefers reduced motion, jump straight to the value instead.

## 5. The 3D world (three.js)

**Terrain**
- Build a terrain mesh from the DEM in a local metric frame: x is east, z is south, so north is −z. Use a vertical exaggeration of about 1.15 and a base level around 110 m.
- Only rebuild the part of the mesh inside the current window, and at higher resolution when zoomed in. Add fine procedural micro-relief when the camera is very close.
- **Painted texture:** draw a canvas texture from the map data in a soft watercolour-map style:
  - park bush in sage greens, farmland as pale yellow-green paddock patches, wetlands blue-green, water pale blue;
  - cliffs as darker hatching, streams as thin blue lines, tracks and paths as fine light lines;
  - plus elevation shading.
  - In the shader, draw fine contour lines every 20 m, with every 100 m line slightly stronger. Lines fade when they get too dense to read.
- **The cut-out window (the signature idea):** the terrain is only visible inside a diamond-shaped window, a rhombus aligned with the direction of walking. It slides along the route as you scroll.
  - Do the clipping in the fragment shader with uniforms: centre, axis, front, back and side half-widths.
  - Around the window, build vertical side walls every frame that follow the true terrain profile along the cut. Style them like stacked cut paper or a layered relief model: pale cream with fine horizontal stripes every few metres and a slightly darker base.
  - The terrain casts shadows onto itself.
- **Props:** instanced low-poly vegetation scattered on the terrain inside the window:
  - shrubs (half-spheres in sage, olive and a hint of pink-flowering heath);
  - grass trees (dark trunk, green spiky head, flower spike);
  - eucalyptus trees (pale trunk, green canopy);
  - grey rocks.
  - Place them deterministically from a hash of a 22 m grid, more on the bush and fewer on farmland. Scale them to the zoom, and switch them off when the view is very wide.
- **Route line:**
  - the walked part is an orange ribbon draped on the terrain with a thin dark casing;
  - the part still ahead is a faint dashed line;
  - a wider soft orange band shows when zoomed out.
- **Camera:**
  - An oblique 3/4 view looking along the direction of travel. In the hero it looks from the north, so the paper labels in the hero are drawn rotated 180°.
  - Use a narrower field of view on desktop (about 30°) and a wider one in portrait (about 44°).
  - Shift the view slightly with a view offset so the subject sits away from the text.
  - Between scenes, blend camera poses smoothly; never cut.
- **Mist:** soft white mist layers in front of and behind the canvas at the window edges.

## 6. The two hikers

- Two small figures walk side by side at the current distance, facing along the path, with their legs driven by distance moved (not by time), so they stop when scrolling stops.
- They **swap the lead** about eight times over the walk (at roughly 1.8, 4.6, 7.4, 10.6, 13.3, 17.2, 20 and 23.6 km). One drifts past the other on the side, then they swap back into single file.
- At the summit and finale they stand together.
- Their scale is fixed relative to the window so they stay readable when zoomed out.

## 7. Camp at She-Oak Col (night section)

The camera zooms right into the campsite (a window about 80 m across). During this section the clock runs from late afternoon, through the night, to first light. In order:

- Two small dome tents pop up and are pitched (one green, one yellow), each beside its owner.
- Each hiker kneels at a small camp stove: a blue-orange flame that flickers, and soft steam rising from the pot. A warm point light comes from each stove.
- They sit with a mug, walk to their tent, and crawl in.
- The tent glows from a lamp inside, then the lamps go out.
- At dawn the lamps come on briefly, then the tents are struck and packed away.
- **Sky:** golden hour, then dusk, then deep navy night with a canvas of twinkling stars, then pink dawn.
- **Night text:** text turns light on dark. There's one short line, "Two tents in the col, and nothing above us but stars", then a moment of silence with no text, then "Up before the sun."
- **On phones:** thin out the camp vegetation (draw every second flower and pebble, every third grass blade).

## 8. Time of day and sky

- **Sky:** the page background is a vertical CSS gradient whose top and bottom colours follow the walk's clock time through keyframes (by hour):
  - day: pale blue-grey top `#C3DDE2`, paper bottom `#F2F5EC`;
  - late afternoon: warm cream;
  - 17:24: gold `#F7E4C3`;
  - 18:12: dusky blue over peach;
  - 19:06 to 05:00: night `#1A2D40` / `#2A4250`;
  - 05:48: dawn blue-grey over apricot;
  - then back to day.
- **Sun:** its direction and colour follow the real hour (low and orange around 06:00 and 18:00). A cool blue moonlight comes in at night.
- **Text colours** swap between dark ink and light ink at night via CSS variables.

## 9. HTML overlay and interface

- **Masthead (top-left):**
  - "Stirling Range" with a small line beneath: "Ridge walk · 3–4 October 2026";
  - a small pill button, **"Play the walk"**, that auto-scrolls the page at a steady pace, slowing to half speed while a text block is on screen, with Pause / Play again states.
- **Field log (top-right):** a live readout of Day, Time (hh:mm), Walked (km, one decimal) and Climbed (cumulative ascent in m), updating as you scroll. Use tabular numbers.
- **Kilometre chain (right edge):**
  - a thin vertical elevation profile of the whole walk, with an orange line that fills as you progress;
  - clickable stops: The gate, Ellen Peak, The Arrows, She-Oak Col (with a moon icon for camp), Isongerup, Eucalyptus Col, Bluff Knoll, Car park;
  - clicking one smooth-scrolls there;
  - on phones, show only the current stop label.
- **Map labels:** peak names with their height in italic below (for example "BLUFF KNOLL / 1099 m") float on the 3D terrain when inside the window. On the summit and in the finale, show only the key ones. Draw place labels into the paper texture too.
- **Story blocks:**
  - They alternate between left ("lead") and right ("trail") anchors, so the copy never sits on the hikers.
  - Each block has an orange uppercase time stamp, a Fraunces headline, an optional short paragraph, and one or two photos styled as slightly rotated paper prints with a handwritten-style italic caption.
  - Each photo is **pinned to the map**: a dotted hairline runs from the photo to an orange dot on the terrain at the exact km where it was taken.
  - A soft gradient scrim sits behind whichever side has text.

Use this copy, in this order (time stamp · headline · paragraph · photo caption):

1. **Hero.** "Two days, *one* ridge." (italic orange "one"). Paragraph: "The Stirling Range ridge walk, east to west, gate to Bluff Knoll. Scroll, and the range slides past under our boots." Then two legend dots: "Chris, orange cap", "Phil, black cap".
2. Saturday · 08:01 · "Through the gate with everything on our backs." · "Two packs, two days of food and water, and twenty-five kilometres of range between us and the Bluff Knoll car park." · photo "Me, at the start. Still fresh." (0–1.6 km)
3. 08:40 · the long approach · "Sand tracks first, and a range that refused to get closer." · "The flat bit. All eight kilometres of it." (1.9–3.7 km)
4. Swapping the lead · "One of us out front, then the other. All day." · "Turning south for the hills, with the peaks lined up on the skyline." · "Walkers only from here." (4.3–7.2 km)
5. 10:45 · the climb · "Then the ground tipped up." · "Over five hundred metres to the shoulder of Ellen Peak, the farmland falling away behind us." · "Where we'd come from." (8.3–10.25 km)
6. 12:07 · Ellen Peak · "On the ridge at last." · "Phil, me, and the first of the tors." (10.45–11.6 km)
7. 13:20 · Bakers Knob · "Rock towers, one after another." · "Sizing up what came next." (11.8–12.8 km)
8. 14:29 · the Arrows · "Caves, clefts and overhangs under the Arrows." · two photos: "A breather in the cave." and "Phil, for scale." (12.95–14.25 km)
9. 16:37 · She-Oak Col · "Packs off. Camp in the col, halfway." · "Fourteen and a half kilometres in, the hard half still ahead." · "Last light from camp."
10. 20:30 · lights out · "Two tents in the col, and nothing above us but stars." (no photo)
11. Sunday · first light · "Up before the sun." · "Morning on the rocks."
12. 07:52 · Isongerup Peak · "Bluff Knoll on the skyline all morning." · "Jacket on. The Bluff, waiting." (15.2–16.7 km)
13. 09:02 · Eucalyptus Col · "Down through the heath, and it was all in flower." · "Spring in the Stirlings." (17.0–18.7 km)
14. 10:56 · Bluff Knoll East Peak · "One more climb. The big one." · "Slow and steady up the last one." (19.5–21.3 km)
15. 11:36 · Bluff Knoll, 1,095 m · "Two days of ridge, all of it behind us." · photo of the summit sign: "The top."
16. "Every peak we crossed, back to Ellen." · "From the top of the Bluff the whole ridge lies out to the east: the Arrows, the col where we slept, the tors where we first stood on top."
17. 12:15 · the way down · "Down the Bluff, legs done, grins on." · "The cliffs, from the way down." (22.5–24.7 km)
18. **Finale.** 12:54 · Bluff Knoll car park · "The whole ridge. Two days, two of us." Then a stats grid:
    - Distance 25.3 km
    - Climbing 1,859 m
    - Moving time 14 h 28 min
    - Highest point 1,095 m

    Below the stats:
    - an orange pill button **"Download the route"** (downloads the GPX as `stirling-ridge-walk.gpx`);
    - a ghost button **"See the photos"**;
    - a sign-off in italic: "Thanks for the company, Phil."

Write descriptive alt text for every photo.

## 10. The finale (full-page contour map)

Over the last part of the scroll:

- The window grows about seven times wider and its hard edge becomes a wide soft feather.
- The terrain flattens to about 7% of its height.
- The painted texture cross-fades to a clean contour-only sheet: the same paper canvas, but with only contours and streams, no labels or dashed route. Render that sheet unlit and matched exactly to the page background colour, so there is no visible box. Fade the sheet to transparent near the edges of the elevation data.
- The page sky gradient flattens to the paper colour.
- Hikers, walls, vegetation and the 3D ribbons hide.
- The camera moves to an almost straight-down view:
  - Desktop: north up, with the route fitted into the area right of and below the text (roughly 4–80% of the width, 18–96% of the height).
  - Portrait/phone: camera rotated so the ridge runs up the screen (start at the bottom, finish at the top), fitted into the upper 12–56% of the screen. The copy sits below.
  - Remove the normal view offset during this move.
- Draw the route on a full-screen SVG overlay, re-projected from 3D every frame:
  - a dark green casing `#16301F` about 8.5 px wide, with an orange `#F26A1B` core about 4 px wide, round joins;
  - start and finish markers (dark ring with a cream centre), labelled "START · THE GATE" and "FINISH · CAR PARK" in small bold uppercase with a paper-coloured outline.
  - The overlay fades in as the map flattens.
- On phones, make the finale copy compact (smaller headline and stats, the two buttons side by side) so it never covers the route.

## 11. Photo gallery

"See the photos" opens a full-screen modal `<dialog>` over a blurred, pale backdrop:

- one large photo at a time, shown as a white paper print with an italic caption and "n OF 14";
- previous/next round buttons, keyboard arrow keys and swipe;
- a horizontal strip of thumbnails along the bottom, with the current one ringed in orange;
- a close button top-right; Esc closes it;
- focus returns to the button that opened it;
- a gentle cross-fade and slight tilt between photos.

## 12. Loading and performance

- **Loader:** while loading, show a centred status: "Fetching the terrain…" with a thin 180 px orange progress bar driven by real streamed download bytes of `dem.png` and `world.json`, then "Cutting out the range…".
  - After 9 seconds add a small "Slow connection. It is still coming." line.
  - On failure show "The map could not load. Try refreshing."
  - Fade the canvas in when ready.
- **Before showing the page,** render the camp and finale once off-screen so every shader is compiled and nothing hitches on the way.
- **Adaptive resolution:**
  - Start the pixel ratio at min(devicePixelRatio, 1.75), or 1.6 on small screens.
  - If more than about 24 consecutive frames are slower than 38 fps, step the resolution down (×0.84, ×0.7, ×0.58); step back up after a long run of fast frames.
  - Only judge frames during continuous rendering.
  - Only render when something changed.
- **Shadows:** softer filtered shadows on desktop, cheaper ones on phones, and a smaller shadow map on phones.

## 13. Accessibility and responsiveness

- **Real content:** real HTML headings and paragraphs in reading order. The canvas and decorative layers are `aria-hidden`. The field log has an aria-label.
- **Reduced motion:** with `prefers-reduced-motion`, there is no scroll smoothing, no flame flicker or walking-cycle wobble, and the page jumps rather than glides.
- **Phones (under 760 px wide):**
  - text blocks sit at the bottom over a bottom-up paper gradient;
  - the camera is framed higher;
  - photos are smaller;
  - the chain shows only the current stop.
  - Tap targets are at least 44 px.
- **Night text:** keep contrast readable on the night sky.

## 14. Tech constraints

- Plain HTML, CSS and JavaScript in one `index.html`, plus the `assets/` folder, `world.json` and `data/claude.gpx`.
- three.js r147 (and its GLTFLoader if using my figures) from a CDN. No build step and no framework.
- It must run from a static file server.

## 15. How to work

1. Write the Python data script first and show me a preview image of the painted map with the route on it.
2. Then build the 3D terrain with the sliding diamond window and the scroll timeline, with placeholder text.
3. Then add the hikers, the HUD, the chain, the story blocks and the photos.
4. Then add the camp and night sequence and the time-of-day sky.
5. Then build the summit view and the full-page contour finale.
6. Then add the gallery, the loader, performance and mobile.

After each stage, tell me exactly what to test, and list anything you could not do.
