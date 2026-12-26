# Phase 3: creating, editing and saving (work in progress)

Built, not finished testing. Stopped on 2026-12-26 at the owner's request.

## What to try

- Toolbar: Placemark, Path, Polygon, Image overlay, Undo, Redo.
- Places: New folder, Save, Save as, Properties (also right-click or F2), Copy, Paste, Delete; drag rows to move them.
- My Places saves itself, with the last three versions kept next to it (`myplaces.kmz.1` to `.3`).

## Checked

- Unit tests: round trip without loss, editing with undo and redo, copy between files, My Places, saving KML and KMZ, backups (Rust).
- In the release app on Windows: placing a placemark, drawing a polygon, naming and colouring them, dragging a polygon point, undo, My Places still there after a restart.

## Known fault

- After dragging a point on the globe the map still shifts. Turning Cesium's inertia off (`inertiaSpin`/`inertiaTranslate` = 1, in `src/draw/draw.ts`) made it smaller, not gone. The cause of the rest is not yet found; next step is a screenshot after each mouse event.

## Not tested in the app

Drawing a path, image overlay, moving rows by dragging, copy and paste, delete, Save and Save as (native dialog), choosing an own icon, the unsaved-changes question on closing.

## Limits

- Tracks and MultiGeometry can be renamed and styled, but their points cannot be moved.
- Moving an item to another file takes two Undo steps.
- On macOS, Cmd+Q may skip the unsaved-changes question (not tried).
