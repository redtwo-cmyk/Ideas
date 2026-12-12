# BRIEF: Knockanaffrin, the pop-up card (v2, replaces the continuous-world build)

Interviewed in chat, 12 Dec 2026. Quotes are the user's words. Story, copy and
assets carry over from the v1 brief (10 Dec 2026), which the user kept:
"Keep the overnight story".

## The eight topics

1. **Vibe.** Carried from v1: "adventure, freedom, exploration, dream becoming reality". New: "Layered cut paper".
2. **Journey.** "I'd like it to look like a 3D card that opens, and inside the mountain I hiked folds / pops up and a little me walks up the top edge of the card mountain. The photos apear behind the mountain but in front of the main card that's been opened. They slide up, and slide down as you scroll. all while on the flat surface infront of the card the GPX trail is laid out and the little 3d me walks along it."
3. **Energy.** Carried: "calm". Loudest moment is the card opening; the night is the quiet intense one.
4. **Feeling / one moment.** Carried: "getting out and experiencing life ... So glad I did." Peak stays the night on the summit.
5. **Something no site does.** The user's own: a pop-up card whose mountain is the hike, with a paper me walking its top edge while a 3D me walks the same GPX on the flat panel.
6. **Range.** "Layered cut paper": stacked coloured card, visible cut edges, real shadows. Cute and crafted.
7. **Unbroken or scenes.** One object on one table: the card opens, lives, and closes. Not a camera flight.
8. **Assets.** The v1 photos (8), the GPX, the DEM in world.json, and a reference photo of the user (orange cap, navy tee, olive zip-offs, grey-green pack). "Use image generation if you need".

Other answers: "Replace the current one". Card fold: "Standing card" (back panel upright, front flat). Paper doll: "Illustrated paper doll". 3D me: "Match the reference photo". Ending: "Card folds shut".

## Decisions

- **Grammar: single transforming object (one artefact on a stage).** No world flight, no rail. A real pop-up card in three.js: back panel and parallel-fold layers share one hinge angle, so everything rises and flattens together like real paper engineering.
- **The mountain is the hike.** The top edge of the main layer is the smoothed GPX elevation profile (x = distance walked, y = height), so the paper doll's position on the edge is exactly the 3D me's position on the map.
- **Layers, back to front:** back panel (sky paper, sun, moon, pinhole stars), photo slider, far Comeraghs skyline (from the DEM), the Knockanaffrin profile with the doll and tent, near heather hills, a grass fringe. Vellum clouds slide between layers in the fog.
- **Front panel:** a stacked-paper contour map of the real terrain (50 m terraces), the route as thread (white ahead, orange walked), a small 3D me and a tiny tent at camp.
- **Paper doll:** generated from the reference photo (walk A, walk B, standing), cut out with a white die-cut border, swapped like stop-motion.
- **Palette:** mist paper `#EEF0EA`, moss ink `#1E2A23`, ink-soft `#4B5A50`, accent the cap orange `#E8772E`. Type: Fraunces + Instrument Sans (carried).

## Feeling curve

| # | Feeling | Cause on screen |
|---|---|---|
| 1 | Hesitation | A closed card on the table, the sofa print on its cover |
| 2 | **Lift** | The card opens, the mountain pops up layer by layer |
| 3 | Effort | The paper me climbs the edge, the 3D me threads the map, photos rise behind the ridge |
| 4 | Wonder | Lough Mohra, the biggest photo, in gold light |
| 5 | Arrival | Vellum cloud slides in, the paper tent pops up on the summit |
| 6 | **Awe / intimacy (peak)** | The room goes dark, pinhole stars glow through the back panel, the tent glows |
| 7 | Renewal | Dawn, photos rise again, a paper rainbow |
| 8 | Resolve | The mountain folds flat, the card shuts, the cover now carries the route and the numbers |

**Peak:** "The card went dark, stars came through little holes in the paper, and the tiny tent on top of the paper mountain glowed."

**Tell someone:** It's the site where a pop-up card of the mountain opens on your screen and a paper version of me walks its top edge while a tiny 3D me walks the real route in front.

**Authored silence:** the fog arrival before the night (grey, one line).
