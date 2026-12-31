# Phase 2: opening and showing KML/KMZ

## What to try

- **Open…** under Places, drop a file on the window, or start the program with file names: `orbis trip.kmz other.kml`.
- Tick and untick folders, open and close them. Double-click an item to fly to it, click it (in the list or on the globe) for its balloon, × removes a file from the list.
- A file that wants to load something from the web asks first, per host.

## Supported

Folders and documents, placemarks (point, line, polygon with holes, MultiGeometry, gx:Track), altitude modes and extrusion, shared and inline styles, StyleMap (normal style), own icons also from inside a KMZ, hotSpot and heading, GroundOverlay (rotation, colour, draw order), ScreenOverlay, NetworkLink (files and web, interval and view refresh), Region/LOD, BalloonStyle and ExtendedData.

Not shown, and named in the list when a file has them: Model, PhotoOverlay, Tour, gx:LatLonQuad, styles from other files. TimeStamp and TimeSpan are read but everything is shown until the time slider (phase 5).

## Safety

- Balloons are sanitised (no scripts, forms, frames or style sheets), and their images are fetched by the app after the host check.
- A DOCTYPE is refused. KMZ entries that point outside the archive are dropped, and archives that unpack too large are refused. Nothing is unpacked to disk.
- The page can only read files the user chose, plus images and KML in the same folder or below.
- Icons hosted by Google are never fetched; a pin in a similar colour is drawn instead.

## Measured on Windows (release build)

10,000 points: longest frame while opening 133 ms (946 ms before the pin image was shared). Names then only show within 30 km.

## Checked in the app on Windows

The shapes above from a test KMZ, the balloon (scripts did not run), the host question and a failing download, hiding items and mixed folder boxes, clicking a pin, a second file while the app runs, Region on zooming in. Interval refresh is covered by a unit test.

## macOS results (MacBook Pro M3 Pro, 2026-12-26)

Built from commit 2b98775 with `npm run tauri build`; 150 tests and lint pass. Driven by the Mac chat with synthetic clicks, using a KMZ made from `tests/fixtures/all.kml` (without its image files).

Works: opening a KMZ with Orbis from the system (`open -a Orbis.app test.kmz`, also while Orbis is running), the tree and mixed folder boxes, shapes on the globe, the list of what is not shown, the host question, the balloon when an item is clicked in the list.

To check:

- After choosing "Not now", the question for `example.com` comes back after an edit.
- One click on the red pin on the globe showed no balloon; not repeated.

Not tested: the Open… dialog, dropping a file, double-click in Finder (which app owns `.kml`/`.kmz` was not checked), real files of the owner's.

## Not verified

- The **Open…** dialog, dropping a file, and file association by double-click: these need a real mouse or an installed build.
- Anything on macOS, including opening a file from Finder.
- A successful download from a web server, view-based refresh, gx:Track in the app (covered by unit tests only).
- Files made by Google Earth itself: none were available.

## Known limits

- Nothing is remembered after closing; My Places comes with editing (phase 3).
- A network link folder closes again when its content really changes.

## macOS check of what was left (2026-12-29, commit 5dfcdf0)

Driven by the Mac chat with synthetic input. Works: Open… with a KMZ, dropping a KML from Finder on the window, double-click on a KMZ in Finder (Orbis is the default app for both types on this Mac), and the balloon on clicking a pin on the globe.

Not tested: real files of the owner's.

## Found with a file of the owner's (2026-12-29)

A time zone clock: a network link to a KMZ with polygons and a script in each balloon.

- `checkHideChildren` (ListStyle) was ignored; the list now shows such an item without its content.
- The clock is a script, which Orbis does not run. The balloon now says so instead of staying empty.
- Other `listItemType` values (`radioFolder`, `checkOffOnly`) are still not applied.

Checked on Windows, and on macOS below. Not in release 0.2.0.

### macOS results (2026-12-29, commit d058bdd)

213 tests and lint pass. After Allow the file shows as one row in Places, the zones are coloured, and clicking a zone shows `GMT +01:00` with the note that the script is not run.

**Open bug: the zone fills are drawn in the wrong place.** Seen on macOS; not compared with Windows.

- From 600 km above the Netherlands, Drenthe is all green and the yellow/green edge follows the coast, with the yellow fill reaching past the white outline over land. After searching `52.95, 6.65` (eye altitude 1.3 km) that edge runs through the fields there.
- Between 1.3 km and 4.3 km the edge stays at the same place on the screen while the ground below it changes.
- Zooming out with the zones on, from 4.3 km to 14 km, moved the view from 52.95 N to 54.62 N. The same zoom step without the zones, from 1.3 km to 4.3 km, stayed in place.
- Small unfilled streaks, one L-shaped, show in the fill. They are gone when the zones are off.
- Control: a rectangle on the ground (10 W to 6.65 E, 40 N to 65 N, no `altitudeMode`) keeps its fill exactly on its outline at 5,161 km, 4.3 km and 1.3 km.

Cause not found. The KMZ itself was not inspected on the Mac. First thing to check: the `altitudeMode` and heights of its polygons. Polygons that are not clamped are drawn as flat triangles between their corners (`perPositionHeight` in `src/render/layer.ts`), which cannot follow the globe over large distances.

**Fixed on the PC (2026-12-29).** Windows showed the same. Cause: the polygons are clamped, and all of them were drawn in one `GroundPrimitive`. Cesium can only do that for fills of one colour or fills that lie apart; otherwise one fill's colour is painted where another is. `src/render/fillGroups.ts` now splits them. Seen on Windows at 600 km and 4 km: the fills follow the outlines and the L-shaped streaks are gone. A very faint dotted line remains far north of the Netherlands at 600 km; cause not investigated.

The sideways move while zooming out was not tied to the zones on Windows: the same scripted wheel steps moved the view about equally with and without them.

**Checked on macOS (2026-12-29, commit 1ba9791).** 216 tests and lint pass. The fills lie on the white outlines at 600 km, 13 km, 4.3 km and 1.5 km (coast near 52.6 N, 4.57 E), and Drenthe is all green from 1.3 km to 11 km. The L-shaped streak is gone.

- The faint dotted line shows on macOS too, at every height from 600 km to 0.8 km, over the yellow fill. It stays at the same place on the screen while the map moves, so it is not in the data. Cause not investigated.
- Zooming out from 1.3 km to about 14 km, mouse meant to be in the middle: without the zones the view stayed on 52.95 N, 6.65 E; with them it ended about 1.4 km away in one run and about 11 km away in another. In the 11 km run no mouse position over the map had been sent before. The synthetic wheel does not pass on the mouse position: a zoom aimed at another point still went around the last click. So these numbers do not show that the zones cause a shift, and the earlier jump of 1.7 degrees did not come back. A check with a real mouse or trackpad is left for the owner.

**Holes and dotted lines in large fills (2026-12-29, PC).** The owner saw dark patches in the fills on the Mac, which belonged to a zone on the other side of the globe. Two causes in Cesium's draping:

- A polygon is flattened onto one plane before it is triangulated; only from 180° does Cesium use another method. A zone from 89.9° S to 89.9° N falls just short. `src/render/split.ts` now cuts fills of more than 60° into pieces.
- Continent-sized fills drawn together still left thin dotted lines. Fills of more than 10° are now drawn one by one; smaller ones stay grouped for speed.

Counted on Windows in six views: 589 pixels without fill before (with every shape already drawn separately), 21 after. This includes the faint dotted line noted above. Polygons around a pole are not cut.

**100% GPU on the Mac with the app left open (2026-12-29, PC).** Cesium drew every screen refresh, also when nothing changed. `src/globe/idle.ts` now draws only when the camera moves, shortly after input, while shapes or tiles are loading, and once a second. On Windows with the time zone clock open and untouched: GPU 3D use of the app went from 26% to 2% or less, one frame a second. Use while moving the globe is unchanged.

### macOS check of the large fills and idle drawing (2026-12-29, commit be6bec5)

226 tests and lint pass.

**Idle GPU use: fixed.** GPU time of the app's WebKit GPU process (`accumulatedGPUTime` in `ioreg -c AGXDeviceUserClient`), window in view, untouched, over 6 to 8 seconds:

| | 1ba9791 | be6bec5 |
|---|---|---|
| Without zones: GPU / CPU | 12.0% / 27.9% | 0.3% / 9.6% |
| With zones: GPU / CPU | 37.6% / 46.9% | 0.4% / 12.4% |

After a session of flying, a tour, the time slider and drawing it was back at 0.4%. CPU is that of the app, its GPU process and its page together.

Updated without moving the mouse: tiles while loading, the network link, icons, a flight, the whole tour with its pause, places and older aerial photos after a click in the time slider, and a path drawn with clicks.

**Large fills: better, not free of holes.** Clicking a zone (GMT +09:30 in Australia) and switching the file off and on work. Left over, all gone when the zones are off:

- Short dark streaks, such as over New Guinea and India from 160 km to 2,000 km, and two dots north of the Netherlands at 600 km.
- A long thin dark arc: over China seen from 5,000 km above 22 N, 79 E; also right of the view from 6,000 km above 62 N, 95 E. 1ba9791 did not show it in the India view, but had larger holes there.
- A dotted line near New Zealand, from 6,000 km above 25 S, 145 E.

**Open bug: in a tilted view a flat patch of colour covers the ground further away.** Play `tests/fixtures/tour.kml` to its end with the zones on (Rotterdam, eye altitude 402 m): the upper half is one plain colour with a jagged lower edge, and the ground does not show through. It stays when nothing moves. Halfway, above Utrecht, there are smaller patches. 1ba9791 shows the same edge, in yellow instead of green, so it is not new. Cause not investigated; not compared with Windows.

**Flat patch in tilted views (2026-12-30, PC).** Windows showed it too. A piece of the GMT +00:00 zone, 47° by 33° and so below the 60° limit, was painted on the ground near Utrecht, far from the zone. Finer triangles did not help; cutting it did. Fills are now cut up from 30°. Checked on Windows: in 80 tilted views at ten places, each fill that painted something belongs there (before: the stray one near Utrecht). Time per frame is the same.

Of the streaks and arcs seen on macOS, none show over New Guinea, New Zealand or close above India in Windows. Left: a thin dark arc near the edge of the globe in the China and Russia views, and a few short dashes (India from 2,000 km, north of the Netherlands). Cutting from 20° made these worse, so they are not solved by cutting.

**macOS check of the cut from 30° (2026-12-31, version 0.2.1, commit 66e7060).** The flat patch is gone: `tour.kml` with the zones on shows the ground everywhere, at the stop in Utrecht and at the end in Rotterdam. The streaks over New Guinea are gone too. Left, in the views listed above:

- India from 5,000 km: a thin dark arc over China, shorter than before, and two short dashes.
- Russia from 6,000 km: a dark arc near the right edge, and a dark line of two pieces right of the marker.
- Australia from 6,000 km: the thin dotted line near New Zealand, and a dark arc at the lower right.

Not looked at again: India from close by and the two dots north of the Netherlands.
