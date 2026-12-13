# Fingerprints

Every site you build with **scroll-craft** gets one row here, appended after it
ships. The registry exists so your next build can prove it is a different page
rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

The rules and the gate live in the skill's
`references/uniqueness.md`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across the
table. If a planned build fails, change the plan. Never edit a row to make room
for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

Dimension 6 is free, because a signature move is unique by definition. So the
gate really asks for three more out of the remaining five, and a build that
changes only grammar and world will fail it.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|
| knockanaffrin | Continuous world (hand-built: live WebGL world, not video legs) | Field log (clock, km, metres climbed from the GPX) top right + elevation-profile rail across the whole scroll, waypoints clickable | Paper contour map of the real terrain under mist, title between mist planes; scroll turns paper into painted landscape | 1 fixed world, 11 copy windows, 11.5vh spacer, longest window = night (peak) | Arrival at the start point in the same world; real stats + GPX download in the lead column, held | Scroll is the walk: hiker walks the real GPX at its real timestamps, trail inks behind, photos pinned to the mountain by hairlines | Cut-paper 3D relief model + graded phone photos | 4500 |
| stirling | Continuous world, moving aperture (live WebGL: a diamond window travels the real terrain instead of a fixed table model) | Vertical surveyor's chain down the right edge (km ticks, ridge profile beside it, moon at camp, stops clickable) + 4-cell field log (day, time, km, m) | Flat contour sheet of the whole range; the diamond, already painted, lifts out of a hole in the sheet into 3D | Two legs mirrored around a short night hinge; peak = Bluff Knoll summit (largest copy span), window stretches back over the ridge; 17vh spacer | The diamond grows to hold the whole route, walked line drawn wide; real stats + GPX download, held | Two rigged walkers (Chris, Phil) keep pace and swap the lead while the ground slides through a diamond whose cut-paper walls are recomputed every frame | Cut-paper diamond of real terrain, fine shader contours, graded phone photos | 4500 |
| granddad | Printed chapters / family album (DOM, no world; four numbered chapters plus cover and an open close) | Album running head (title · chapter · period), fixed, changes per chapter | Layered print: AI clean plate, title set between plate and cutout (cream inside the print, ink outside), colour develops from the face | Cover, pinned parallax, horizontal pan, pinned text-behind with a two-frame turn, free album grid, split names with a two-frame flicker, pinned peak (battery develops, hats come off), album grid, empty photo corners; ~25vh | Empty photo corners waiting for the letters, the names held large | Prints develop from silver into colour along a fibrous dye front that starts at the subject (WebGL per print, lazily created) | Restored family scans, AI colourised with original faces kept | 4600 |
| knockanaffrin (v2, pop-up card) | Single transforming object (one live WebGL pop-up card that opens, holds and shuts; no world to travel) | Paper field-log tag only (time, km, metres climbed), no rail and no clickable stops | Closed greeting card with the sofa print glued on the cover, title beside it | Closed, opening hinge, two walking legs around a long night hold (peak, compressed clock), shut; 13 copy windows, 10.4vh spacer | The card folds shut and the cover now shows the walked route in orange; real stats + GPX download held beside it | Ridge edge cut to the real GPX elevation profile, a generated paper doll of the walker walks along it in step with a 3D figure walking the same route on the contour map at the card's foot; photos slide up and down behind the ridge | Layered cut paper (parallel-fold pop-up layers), stacked-paper contour map, phone photos as glued prints | 4800 |

*(empty: your first build has nothing to clear, so build whatever the interview
points at. From the second onwards, this table is the constraint.)*

---

## What is taken

Add a bullet here whenever a build claims something a later build should avoid
reusing: a grammar, a nav treatment, a close pattern, a signature move, an
act-count-and-length band. The shared columns are what the next build inherits
as a constraint, so writing them down is the whole point.

- Continuous world built on a live 3D model with a scroll-to-clock track (knockanaffrin).
- Elevation-profile rail as nav; field-log readout as chrome.
- Signature: scroll is the walk (GPX-timed figure + inking trail).
- Moving-aperture world: a clipped diamond window that travels the terrain, walls rebuilt per frame (stirling).
- Single transforming object: a pop-up card whose hinge is the scroll; opening and folding shut as hero and close (knockanaffrin v2).
- Signature: a profile-cut pop-up edge walked by a paper doll synced to a 3D walker on the map. Shares the field-log readout with knockanaffrin v1.
- Vertical km chain as nav (stirling).
- Hero: block lifting out of a hole in a flat contour sheet (stirling).

---

## Appending a row

After shipping, add one line to the table and one bullet to **What is taken** if
the build claimed something new. Fill every column. Say what the build shares
with existing rows.

Rows are append-only. A build that has been superseded stays in the table,
because the space it occupies is still occupied.

---

## Worked example

The skill's author kept a registry of twelve builds across eight page grammars.
If you want to see what a filled-in table looks like, and which shapes tend to
collide, read `EXAMPLES.md` in the scroll-craft repository. Treat it as
illustration only: those rows are somebody else's builds and they do **not**
constrain yours.
| knockanaffrin (v3, pop-up book) | chaptered book: six spreads with page turns | field-log tag, no nav | closed cloth book on an oak table | open, 6 spreads × walk + turn, camp night peak, close | book folds shut, route on the cover, download | page turns fold one pop-up scene flat while the next rises; photos stand up in the scene at their EXIF time; 3D me walks a finished 3D print of the route |
| westgold (Supercars proposal) | lap of a circuit: argument as track positions | lap-map minimap (clickable top-down track, car dot, % lap) | live 3D liveried car on a blueprint street circuit | grid, straight × 3, chicane peak (tall), straight × 5, corner (tall), run-out × 2 | chequered flag: honest assessment + save as PDF | the scroll drives a real 3D car along a racing line over chicane kerbs and round the corner; trackside boards name each point as you pass them; the gold racing line is drawn behind it |
