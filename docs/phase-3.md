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

## Limits

- Tracks and MultiGeometry can be renamed and styled, but their points cannot be moved.
- Moving an item to another file takes two Undo steps.
- On macOS, Cmd+Q may skip the unsaved-changes question (not tried).
