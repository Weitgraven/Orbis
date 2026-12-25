# Build Orbis: a desktop 3D globe app (Google Earth Pro replacement)

## Goal

Google is retiring the Google Earth Pro desktop app. Build an open-source desktop replacement for macOS (Apple silicon and Intel) and Windows. It is mainly for my own use, and the source goes on a public GitHub repo.

I use Earth Pro mostly for its layers, so opening, organising, editing and saving KML/KMZ is the most important feature. When you have to choose, put KML/KMZ quality above visual extras.

Imagery: top quality in the Netherlands, good enough everywhere else. Online is fine. Offline is a nice-to-have.

## Stack

- Tauri 2, TypeScript, React, Vite, CesiumJS
- License: MIT
- The app is called **Orbis** (Latin for circle or globe, from *orbis terrarum*). Keep the display name in one config value. Repo and package name: `orbis`. Don't use "Google" or "Google Earth" in the name, icon or branding.

**Prove the stack first.** Tauri uses WKWebView on macOS and WebView2 on Windows, and CesiumJS is heavy on WebGL. In phase 0, test globe, terrain and Dutch 3D buildings together. If it is unstable or clearly not smooth on macOS, stop, show me the measurements, and propose Electron instead.

## Data sources

Check every endpoint, layer name and current terms against the live service (GetCapabilities or official docs) before coding against it. Do not guess layer names. If something below is outdated, tell me and propose a replacement.

| Purpose | Source |
|---|---|
| NL aerial photos | PDOK WMTS: `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?request=GetCapabilities&service=wmts` (use the high-resolution layer, plus yearly layers for history) |
| NL 3D buildings and terrain | PDOK 3D Basisvoorziening: `https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1` |
| NL address search | PDOK Locatieserver |
| World imagery | Esri World Imagery, through the official route with my own API key |
| World history | Esri World Imagery Wayback (see the `Esri/wayback-core` repo) |
| World imagery without a key | Sentinel-2 cloudless or another open source whose terms allow this use |
| World terrain | Cesium World Terrain with my own Cesium ion token; an open elevation source without one |
| World search | Nominatim. Respect its usage policy: search on Enter only, no autocomplete, rate limited, proper User-Agent |
| 3D cities (optional) | Google Photorealistic 3D Tiles through Cesium ion, with the user's own token |

Rules:

- The app must be usable with no keys at all: open world imagery plus the PDOK layers.
- Keys are entered in Settings and stored in the OS keychain. Never commit, bundle or log a key.
- Never scrape Google servers or read the Google Earth cache.
- Always show the attribution each source requires. Check whether a source's terms forbid combining it with others, and switch conflicting layers off automatically.
- Put each source behind a common provider interface, so one can be replaced without touching the rest.

Use PDOK inside the Netherlands and the world source elsewhere, switching automatically without visible gaps at the border.

**Watch the heights.** Sources mix ellipsoidal heights, sea-level heights and NAP. In the Netherlands the difference is roughly 40 m or more, so a mistake makes buildings float or sink. Find out which each source uses, convert in one place, and test it.

## Layout

Follow the familiar Earth Pro layout:

- Left sidebar with three panels: Search, Places, Layers
- Globe filling the rest of the window
- Toolbar above the globe: add placemark, path, polygon, image overlay, ruler, time slider
- Status bar: coordinates, ground elevation, eye altitude, imagery date when known, attribution
- Mouse and keyboard navigation like Earth Pro: drag to pan, scroll to zoom, middle-drag or shift-drag to tilt and rotate, N for north up, R to reset the view

Light and dark mode, following the system. UI in English, with strings in one place so Dutch can be added.

## KML/KMZ (core feature)

Keep my own document model as the source of truth, and render to Cesium from that. Do not use Cesium's `KmlDataSource` as the data model: it is made for display, not for editing and saving.

Must support:

- Opening by dialog, drag and drop, and double-click (file association), including several files at once
- Folder tree with visibility checkboxes, partially checked state, drag to reorder, rename, copy, delete, undo and redo
- Placemarks, paths, polygons with holes, MultiGeometry, extruded shapes, altitude modes
- Shared styles, StyleMap, custom icons, including icons inside a KMZ
- GroundOverlay, ScreenOverlay, NetworkLink with refresh, Region/LOD, TimeStamp and TimeSpan, gx:Track, ExtendedData
- Description balloons with HTML
- Creating and editing features on the globe, with a properties window for style, altitude and description
- Saving to KML and KMZ
- Autosave of My Places, with a backup before each overwrite

Round trip matters: open and save must not lose data. Preserve elements the app doesn't understand and write them back unchanged. If something can't be displayed, say so in the UI instead of dropping it silently.

Treat KML/KMZ files as untrusted: sanitise balloon HTML and block scripts, disable external XML entities, guard against zip path traversal and zip bombs, and ask before a NetworkLink loads from a remote host.

Performance target: a file with 10,000 placemarks opens without freezing the UI, and the globe stays responsive.

## Phases

Work through these in order. After each one, run the tests and the app, commit, and give me a short summary with what I should try. Wait for my go-ahead before the next.

0. **Spike:** Tauri window with globe, terrain, PDOK photos and Dutch 3D buildings. Report the frame rate and any height errors. Decide Tauri or Electron.
1. **Viewer:** layout, navigation, imagery switching, layers panel, search, settings and keys.
2. **KML/KMZ viewing:** parser, document model, places tree, rendering, balloons.
3. **KML/KMZ editing:** create, edit, save, undo, autosave, My Places.
4. **Measuring:** ruler for line, path, polygon and circle, with metric units by default. Elevation profile for paths.
5. **Time slider:** PDOK yearly photos in the Netherlands, Wayback elsewhere. Label Wayback dates as release dates, not capture dates, unless the capture date is known.
6. **Release:** GitHub Actions builds for macOS and Windows, README with screenshots, setup and data credits.
7. **Optional, ask me first:** offline areas, tours, and 3D cities. Offline downloads only for sources whose terms allow it, such as PDOK, with an area picker, a size estimate and a storage limit. When the connection drops, the app falls back to the downloaded areas.

Out of scope: Street View (offer an "Open in Google Maps" link instead), user accounts, cloud sync, mobile, telemetry.

## Quality

- Unit tests for KML parsing, round trip, measuring and height conversion. Build a set of small KML/KMZ fixtures covering every supported element.
- Geodesic calculations for distance and area, checked against known values.
- TypeScript strict mode, linting, and tests in CI.
- Clear messages when a tile server is down, a key is invalid or a quota is used up. Never a blank globe without explanation.
- Builds will be unsigned at first. Explain in the README how to open them on macOS and Windows.

## Start

First write `CLAUDE.md` with the project rules above and `docs/data-sources.md` with the verified endpoints, terms, attribution and height reference per source. Then show me your plan for phase 0, including anything here you disagree with, before you write app code.
