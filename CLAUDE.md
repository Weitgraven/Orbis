# Orbis: project rules

Open-source desktop 3D globe for macOS (Apple silicon and Intel) and Windows, replacing Google Earth Pro. Mainly for the owner's own use; source goes on a public GitHub repo. The full brief is `claude-code-prompt.md`; verified data sources are in `docs/data-sources.md`.

## Priorities
- Opening, organising, editing and saving KML/KMZ is the most important feature. When choosing, KML/KMZ quality beats visual extras.
- Imagery: top quality in the Netherlands, good enough elsewhere. Online is fine; offline is a nice-to-have.

## Stack and naming
- Tauri 2, TypeScript (strict), React, Vite, CesiumJS. License MIT.
- App name **Orbis**, defined in one config value. Repo and package name `orbis`.
- Never use "Google" or "Google Earth" in the name, icon or branding.
- Phase 0 proves the stack on both webviews. If CesiumJS is unstable or clearly not smooth on macOS: stop, show measurements, propose Electron.

## Data source rules
- Check every endpoint, layer name and term against the live service or official docs before coding against it. Never guess layer names. Report outdated items and propose a replacement.
- The app must be fully usable with no keys: open world imagery plus PDOK.
- Keys are entered in Settings and stored in the OS keychain. Never commit, bundle or log a key (this includes request URLs that carry a token).
- Never scrape Google servers or read the Google Earth cache.
- Always show each source's required attribution. Switch layers off automatically when a source's terms forbid combining them.
- Every source sits behind a common provider interface.
- PDOK inside the Netherlands, the world source elsewhere, switching automatically with no visible gap at the border.
- Heights: sources mix ellipsoidal, sea-level (geoid) and NAP (~40 m+ apart in NL). Convert in one module only, and test it. Internal globe height is WGS84 ellipsoidal.

## Layout
- Left sidebar: Search, Places, Layers. Globe fills the rest.
- Toolbar above globe: placemark, path, polygon, image overlay, ruler, time slider.
- Status bar: coordinates, ground elevation, eye altitude, imagery date when known, attribution.
- Navigation like Earth Pro: drag pans, scroll zooms, middle-drag or shift-drag tilts/rotates, N = north up, R = reset view.
- Light and dark mode following the system. UI in English, all strings in one place (Dutch later).

## KML/KMZ
- Our own document model is the source of truth; Cesium renders from it. Never use `KmlDataSource` as the data model.
- Support: open by dialog, drag and drop, file association (multiple files); folder tree with tri-state visibility, reorder, rename, copy, delete, undo/redo; placemarks, paths, polygons with holes, MultiGeometry, extrusion, altitude modes; shared styles, StyleMap, custom icons including in KMZ; GroundOverlay, ScreenOverlay, NetworkLink with refresh, Region/LOD, TimeStamp/TimeSpan, gx:Track, ExtendedData; HTML balloons; on-globe create/edit with properties window; save KML and KMZ; autosave of My Places with a backup before each overwrite.
- Round trip: open and save loses no data. Unknown elements are preserved and written back unchanged. Say in the UI when something can't be displayed.
- Files are untrusted: sanitise balloon HTML and block scripts, no external XML entities, guard against zip path traversal and zip bombs, ask before a NetworkLink loads from a remote host.
- 10,000 placemarks open without freezing the UI.

## Quality
- Unit tests for KML parsing, round trip, measuring, height conversion. Small KML/KMZ fixtures covering every supported element.
- Geodesic distance and area, checked against known values.
- Linting and tests in CI.
- Clear messages for tile server down, invalid key, quota used up. Never a blank globe without explanation.
- Builds start unsigned; README explains how to open them.

## Process
Phases: 0 spike, 1 viewer, 2 KML viewing, 3 KML editing, 4 measuring, 5 time slider, 6 release, 7 optional (ask first: offline, tours, 3D cities).
After each phase: run tests and the app, commit, give a short summary with what to try, and **wait for the go-ahead**.

Out of scope: Street View (offer an "Open in Google Maps" link), accounts, cloud sync, mobile, telemetry.

Two chats (PC and Mac) work on this repo: read `docs/overdracht.md` before starting and update it when done.

For every change the user notices, update `tools/make_readme.py`, run it and check with `tools/check_readme.py`, in the same commit.
