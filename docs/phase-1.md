# Phase 1: viewer

## What to try

- Search: a Dutch address, a foreign place, or coordinates such as `52.0907, 5.1214`. Press Enter.
- Navigation: drag to pan, scroll or right-drag to zoom, middle-drag or shift-drag to tilt and rotate, `N` north up, `R` look straight down with north up.
- Layers: aerial photos, 3D buildings and terrain on and off.
- Settings: sharpness, API keys, search service.
- Light and dark mode follow the system.

## Border stalls

A CPU profile showed the cause: Cesium's height lookup searched all triangles for each of 4225 grid points, and our border test scanned the whole boundary for every tile. Both are fixed.

Windows, one benchmark lap on the release build (window 1160 x 821): worst frame 20.8 ms, slowest 1% 7.1 ms. The phase 0 soak had a worst frame of 236 ms (different window size, warmer cache). **Not yet measured on the Mac.**

## Border height step

PDOK minus world height is measured every 250 m along the border (`npm run border-offsets`), and world heights lean towards PDOK within 500 m. Absolute difference at Dutch points between the samples (`node --experimental-strip-types scripts/border-check.mjs`):

| Area | Median before / after | Maximum before / after |
|---|---|---|
| Vaalserberg | 4.4 / 3.0 m | 10.7 / 5.6 m |
| Zeeland, Brabant | 1.3 / 0.5 m | 10.2 / 3.4 m |
| Twente, Gelderland | 1.0 / 0.5 m | 11.3 / 5.8 m |

## macOS results (MacBook Pro M3 Pro, macOS 27.2.1, 2026-12-25)

Built from commit 9c294a1; 59 tests and lint pass. 10-minute runs on mains power, window 1160 x 798 points:

| Measure | Sharpness 1 ([data](benchmarks/orbis-benchmark-macos-1798237970.json)) | Sharpness 2, full Retina ([data](benchmarks/orbis-benchmark-macos-1798238693.json)) |
|---|---|---|
| Pixels rendered | 1160 x 798 | 2320 x 1596 |
| Frames | 42,842 | 41,088 |
| Typical frame rate | 58.8 fps (web view limit) | 58.8 fps |
| Slowest 5% / 1% of frames | 22 / 28 ms | 20 / 25 ms |
| Worst single frame | 70 ms | 73 ms |
| Vaalserberg border: worst per lap | 42 - 48 ms | 43 - 71 ms |
| Lost graphics context, render errors | 0, 0 | 0, 0 |
| Web content memory, peak | 1.2 GB | 1.7 GB (stable at about 1.6 GB) |
| GPU memory, peak | 0.87 GB | 0.88 GB |

Both pass, so sharpness 1.5 was not run. The border stalls of phase 0 (276 - 641 ms per lap) did not return; that run used a larger window, so it is not an exact comparison.

### Tried in the app on the Mac

Driven by the Mac chat with synthetic clicks and keys, not a real trackpad or mouse.

Works: Dutch address search and flying to a result (buildings and photos load), coordinate search, `R`, turning terrain off and on, the notice that buildings need terrain, the Settings dialog.

Fails or looks wrong:

- **Coordinate search in high mountains shows a blank, single-colour view.** `46.5763, 7.9904` ends with eye altitude 3,046 m over ground of 3,041 m, and stays blank. With terrain off the photos show. Likely cause (from reading `flyTo` in `src/globe/globe.ts`, not tested): the target height is fixed at 45 m.
- **White patches along the Wadden Sea and IJsselmeer** at 600 km altitude are large and obvious, more than small edges.

Checked by the owner afterwards: trackpad and mouse navigation, and saving and removing a dummy key in the macOS keychain, all work.

Not tested: `N`, foreign place names, light mode.

Fixed afterwards on the PC: flights now ask the ground height at the destination first. Checked on Windows at `46.5763, 7.9904` (ground 2,821 m under the cursor, eye at 4,172 m). Not yet checked on the Mac.

## White areas over water

PDOK sends JPEG only and paints places without a photo white, with a ragged almost-white rim and sometimes a black strip. The app now clears the whole of it. Checked on Windows at 600 km, 22 km and 7 km altitude over the IJsselmeer and Wadden Sea; not yet on the Mac. One benchmark lap afterwards: worst frame 27.8 ms, slowest 1% 7.1 ms.

## Not verified

- macOS: `N`, foreign place names and light mode.
- Esri imagery and Cesium World Terrain: only tried with a wrong key (clear message, fallback works). Needs real keys.
- Sharpness above standard: the Windows screen has one pixel per point, so it changes nothing there.
- The licence of PDOK Locatieserver. PDOK's newer Location API is CC BY 4.0; no statement for Locatieserver was found.

## Known faults

- The edge of the PDOK photos over open water is visible as a staircase, because Sentinel-2 has a different colour.
- A straight seam can show in the terrain at a tile edge just outside the border south of the Vaalserberg. It predates the offset; cause not investigated. Not seen any more on macOS after the tile edge fix of 2026-12-29 (see the end of `phase-4.md`).
- Colour difference between PDOK photos and Sentinel-2 at the border.
- Thin black lines showed in the terrain in the Alps on Windows while looking at it at an angle; cause not investigated.
- Imagery date is not shown: the current sources give none.
- The toolbar buttons are placeholders for later phases.

## Aerial photo on the roofs (2026-12-31, PC)

The PDOK building tiles have no textures. The aerial photo that is on the ground is now draped over the buildings too (`Cesium3DTileset.imageryLayers`, experimental in Cesium), and upright faces get one plain colour (`src/sources/buildings.ts`). Unlit, so roofs are as bright as the ground. With the aerial photos switched off the buildings look as before. The time slider changes the roofs along with the ground.

Checked on Windows: photos off and on, the year 2016, and the time for a frame in Utrecht (median 1.6 ms with, 1.8 ms without; one run).

Checked on macOS (2026-12-31, commit d476fa2): in Utrecht and Rotterdam the roofs show the photo and the walls one colour, also after switching the photos off and on and with the photos of 2021. Speed: GPU time per second while `tour.kml` flies from Utrecht to Rotterdam peaks at 37% to 38%, the same as in 0.2.1 without photos on the roofs; CPU is about the same too. Frame rate itself was not measured. At rest 0.9%.

Two remarks, no bugs: the walls differ so little in shade that buildings behind each other run together in Rotterdam, more than in 0.2.1; and in the tilted Utrecht view a strip of the city further away has no buildings, with and without photos.
