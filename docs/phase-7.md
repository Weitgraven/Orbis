# Phase 7: tours

The owner chose tours. Offline areas and 3D cities were not chosen and are not built.

## What works

- A `gx:Tour` in a KML/KMZ file shows in Places with 🎬. Press ▶ on its row, or double-click it.
- Played: `FlyTo` (LookAt and Camera, `bounce` and `smooth`), `Wait`, `TourControl` pause, and `AnimatedUpdate` changes of balloon visibility and of visibility.
- Play, pause, a position slider, start again, and × or Escape to stop. Dragging or zooming the globe pauses; Play goes on where the tour was.
- What a tour changes is only on screen. The file is not changed, and closing the tour puts it back. Editing the file stops the tour.
- What is not played is named under the slider.

## Not done

- No sound (`SoundCue`), no other `AnimatedUpdate` changes (styles, coordinates, Create, Delete), no updates of other files.
- Recording or editing tours.
- The climb of a `bounce` flight and the curve of `smooth` flights are our own; they will not match Google Earth exactly.

## Tested

- Unit tests in `src/tour/tour.test.ts`, with `tests/fixtures/tour.kml`.
- In the app on Windows with that file: flying, balloon, pause and go on, visibility during and after, start again, pause by scrolling, close. No console errors. After that run, pausing was changed so that changes following a pause wait until Play; this is covered by a unit test only.
- Not tried: a tour made by Google Earth Pro itself, Camera roll other than 0, macOS.

## macOS results (MacBook Pro M3 Pro, 2026-12-29)

Commit 5dfcdf0, the app built by the owner; 207 tests and lint pass. Driven by the Mac chat with synthetic input, using `tests/fixtures/tour.kml`.

Works: ▶ on the row, flying, the balloon, the tour's own pause, Play going on (changes after the pause wait for Play), pausing by scrolling and by dragging, Play after that, the end position, Start again, the slider, Escape. Euromast shows during the tour and is hidden again after closing. "Not played: SoundCue" shows. A Camera with roll 30 tilts the horizon (own test file).

Not tested: trackpad pinch, × on the tour bar, a tour made by Google Earth Pro.
