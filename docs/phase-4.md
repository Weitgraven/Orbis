# Phase 4: measuring

## What to try

- **Ruler** in the toolbar: Line, Path, Polygon or Circle. A line and a circle take two clicks; a path and a polygon end with a double click or Enter. Backspace or right-click takes a point back, Esc closes.
- Units: System default, Metric, Imperial or Nautical, set in Settings, the ruler or a path's properties. It is one choice for the whole app; Metric is the initial value. System default means imperial where the system's region is the US, Liberia or Myanmar, and metric elsewhere.
- A path's properties show its length.
- **Save to My Places** keeps a measurement as a path or polygon.
- **Elevation profile** for a measured line or path, and from the properties window of a saved path. Point at the graph to see the spot on the globe.

## How it measures

Distances and areas are geodesics on the WGS84 ellipsoid (GeographicLib), checked in unit tests against published values. Lengths follow the ground track; climbing and descending are not added to them.

## Fixed along the way

PDOK's terrain tiles hold only zeros up to zoom 13 (checked 2026-12-26). The Netherlands was therefore flat, at -43 m, when seen from a distance, and heights sampled for KML shapes were wrong. Orbis now uses the world elevation up to zoom 13 and PDOK from zoom 14.

## Checked (Windows, in the app)

Line, path, polygon, circle, imperial units, saving a circle, profile of a measured line (also in the Alps) and of a saved path, terrain heights near and far in the Netherlands.

## Not tested

Nautical units in the app (unit tests only), light mode, 10,000 placemarks again after the terrain change, anything on macOS.

## macOS results (MacBook Pro M3 Pro, 2026-12-26)

Built from commit bae380b; 172 tests and lint pass. Driven by the Mac chat with synthetic clicks.

Works: line, path (ended with Enter), polygon and circle with their numbers; the elevation profile of a measured line; saving a circle to My Places; flying to the Veluwe (73 km) with photos and terrain.

**Bug: the elevation profile reads -43 m over open water.** On a 155 km north-south line starting in the IJsselmeer and on a 70 km line from the lake to the Veluwe, the whole stretch over the water is flat at -43 m and jumps at the shore. That is height 0 above the ellipsoid, so PDOK's zeros probably still get through where there is no land data. Whether the drawn terrain has the same pit was not checked.

To check: a small white patch shows on the water near Flevoland at 73 km altitude.

Close by (1.3 km, Veluwemeer shore at Harderwijk) the photos and terrain look normal from above; a pit in the water would be hard to see from that angle.

Not tested: nautical and imperial units (the list could not be opened by automation), 

Checked by the owner: light mode works, and so does the profile from a saved path's properties. That path, 3.19 km across the Veluwemeer shore at Harderwijk, reads about 0 m on the water, so the -43 m is not everywhere.

## Limits

- A profile's heights come from the terrain model: about 30 m detail outside the Netherlands, where trees and buildings can show up in it.
- A saved area gets the KML default style, solid white, like a drawn polygon; change it in its properties.

## Changed after the macOS test (PC, not yet tried on a Mac)

- Open water read -43 m: PDOK has 0 where its elevation model has no data, and tiles wholly inside the Netherlands were used as they came. Those gaps are now filled from the world elevation, in the drawn terrain, the profile and the status bar. Tested over the IJsselmeer on Windows.
- One units choice for the whole app, including the status bar; see above.
- macOS app menu: Settings… with Cmd+, (compiles; not run).
- The white patch on the water near Flevoland was not seen on Windows at 32 km; its exact spot is unknown.

## macOS check of those changes (commit e288f21)

179 tests and lint pass. Driven by the Mac chat.

- Menu Orbis, Settings… opens the settings, with a Units list.
- A path's properties show its length (3.19 km) and a Units list.
- The profile on a 155 km line from the IJsselmeer southwards reads about 0 m on the water (lowest -5 m); -43 m is gone.

Checked by the owner: the Cmd+, key, choosing other units, and the 30,000 km zoom limit all work. Not tested: Esri imagery with a real key.

## Tilted close look on macOS (2026-12-29, commit 5dfcdf0)

South Limburg from 2.5 km, tilted 75°: photos and terrain look normal.

**Bug: walls in the terrain outside the Netherlands.** At Lauterbrunnen (46.59, 7.908) a wall hundreds of metres high runs north-south through the valley at 7.91015625° E. It stays after loading. Thin dark cracks show elsewhere in that view; their cause was not looked into.

Cause: in `worldSampler` (`src/sources/terrain.ts`) the last column of a tile lies on its east edge. When that is also the edge of an elevation tile, `mercatorPixel` gives the next tile with `px` 0. The next tile is not loaded (`rect.east - 1e-9`), so `tx` is set back to the last one while `px` stays 0: the height comes from that tile's west side. Read from the live tiles at zoom 12, column 2138, in metres:

| Latitude | Read now | Next tile, `px` 0 (right) | Last tile, `px` 255 |
| --- | --- | --- | --- |
| 46.560 | 2753 | 1091 | 1068 |
| 46.575 | 2437 | 809 | 809 |
| 46.590 | 2674 | 789 | 788 |
| 46.605 | 1695 | 857 | 847 |

Proposed: load the next column too when the east edge falls on it, so that neighbouring tiles read the same pixel; at 180° use `px` 255. Not tried. It may also explain the seam south of the Vaalserberg in `phase-1.md`; not checked.

**Fixed on the PC (2026-12-29):** the sampler now loads every tile up to and including the east and south edge (`mercatorRange`). Seen on Windows at Lauterbrunnen: no wall. The thin cracks and the Vaalserberg seam were not looked into.

**Checked on macOS (2026-12-29, commit 91932db):** no wall at Lauterbrunnen from 5 km, tilted 75°, and no dark cracks in that view either. No seam south of the Vaalserberg from 4 km, tilted 70°, looking north and east; the exact spot of the earlier one was not recorded.
