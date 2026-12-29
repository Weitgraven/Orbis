# Phase 3: creating, editing and saving

## What to try

- Toolbar: Placemark, Path, Polygon, Image overlay, Undo, Redo.
- Places: New folder, Save, Save as, Properties (also right-click or F2), Copy, Paste, Delete; drag rows to move them.
- My Places saves itself, with the last three versions kept next to it (`myplaces.kmz.1` to `.3`).

## Checked

- Unit tests: round trip without loss, editing with undo and redo, copy between files, My Places, saving KML and KMZ, backups (Rust).
- In the app on Windows: placemark, path, polygon, image overlay, names and colours, dragging a point, undo, new folder, copy and paste (also from an opened file), delete with its question, moving rows by dragging, Save to the opened file, the unsaved-changes question (cancel and discard), My Places still there after a restart.

## Not tested

- The Save as dialog (it opens; saving through it was not driven), choosing an own icon, resizing an overlay by its handles, changing an altitude.
- Files made by Google Earth itself.
- Anything on macOS.

## macOS results (MacBook Pro M3 Pro, 2026-12-26)

Built from commit 2b98775 with `npm run tauri build`; 150 tests and lint pass. Driven by the Mac chat with synthetic clicks, using a KMZ made from `tests/fixtures/all.kml` (without its image files).

**Bug: Cmd+Q (menu Quit Orbis) quits without asking and the unsaved changes are lost.** The window's close button does ask.

Works: adding a placemark to an opened file and to My Places, My Places still there after quitting straight away, delete, the unsaved-changes question on the close button (cancel and discard), the Save as dialog opens.

To check: Save as suggests the selected item's name ("New placemark"), not the file's name, although the whole file is saved.

Also checked: no white areas at 600 km or 233 km, and `46.5763, 7.9904` shows the mountains.

Not tested: saving through the Save as dialog, path, polygon and image overlay, dragging points with the trackpad, moving rows by dragging.

## Limits

- Tracks and MultiGeometry can be renamed and styled, but their points cannot be moved.
- Moving an item to another file takes two Undo steps.
- On macOS, quitting from the Dock or by logging out still skips the unsaved-changes question.

## Fixed after the macOS test (PC, not yet tried on a Mac)

- Cmd+Q and the menu's Quit Orbis now close the window, which asks about unsaved changes.
- A host turned down with "Not now" is not asked about again until another file is opened.
- Save as suggesting the item's name is intended: with an item or folder selected it saves only that. To save the whole file elsewhere, select the file's top row.

## macOS check of the fix (commit c0ba1fd)

151 tests and lint pass. Driven by the Mac chat.

- Menu Quit Orbis with unsaved changes asks; Cancel keeps the app open; Discard quits.
- Menu Quit Orbis with nothing unsaved quits at once.
- After "Not now", an edit does not bring the `example.com` question back.

Checked by the owner: the Cmd+Q key asks, and Cmd+C / Cmd+V work in text fields.

## macOS check of what was left (2026-12-29, commit 5dfcdf0)

Driven by the Mac chat with synthetic input. Works: drawing a path and a polygon, dragging their points, an image overlay with resizing by its corner, moving a row by dragging, Save as to KML (the tour and the hidden Euromast came through unchanged), Save to a KMZ with the overlay's image in it, and opening the result again.

**Bug: the map shifts when Done follows soon after dragging a point.** The map stays still during the drag and jumps a little after Done. Seen twice, with a path point and an overlay corner; with 8 seconds between the drag and Done (a polygon) it did not happen.

Cause, from reading the code: `stop()` in `src/draw/draw.ts` puts Cesium's inertia back at once. Cesium works out gliding from the time the button was released, so a recent quick drag still glides then. Proposed: put the inertia back only at the next press on the globe, or after the glide has died out. Not tried. The synthetic drags were very quick, which makes the shift larger than by hand.

Not tested: dragging with a real trackpad.

**Fixed on the PC (2026-12-29):** gliding stays off until 5 seconds after the last drag. Seen on Windows with a quick synthetic drag followed by Done: the map stays put.

**Checked on macOS (2026-12-29, commit 91932db):** a quick synthetic drag of a path point followed at once by Done; the map stays put.
