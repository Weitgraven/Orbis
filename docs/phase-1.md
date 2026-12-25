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

## Not verified

- macOS: none of phase 1 has been run there.
- Esri imagery and Cesium World Terrain: only tried with a wrong key (clear message, fallback works). Needs real keys.
- Sharpness above standard: the Windows screen has one pixel per point, so it changes nothing there.
- The licence of PDOK Locatieserver. PDOK's newer Location API is CC BY 4.0; no statement for Locatieserver was found.

## Known faults

- Small white edges remain around open water when zoomed far out.
- A straight seam can show in the terrain at a tile edge just outside the border south of the Vaalserberg. It predates the offset; cause not investigated.
- Colour difference between PDOK photos and Sentinel-2 at the border.
- Imagery date is not shown: the current sources give none.
- The toolbar buttons are placeholders for later phases.
