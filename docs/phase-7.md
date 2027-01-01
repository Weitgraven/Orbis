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

## macOS check for 0.3.0: logo and full screen (2026-12-31, commit e90a04c)

230 tests and lint pass.

**Works:** the logo in the sidebar and the colours, in dark and in light mode (light tried with a start option for Orbis only). Full screen with the toolbar button and F; Escape, too, brings the window and the bars back. The status bar with the credits stays. An `f` typed in the search field stays a letter.

**Bug 1: grey frame around the icon.** macOS 27 puts the icon in a grey square when it is drawn at 48 or 64 px, as in the Dock on a display that is not Retina. 16, 32 and 96 px and up are fine. Only the 64 px image in `icon.icns` (`ic12`) causes it: its blue square is 52 px wide. Tried on copies of the app, both cure it: leave that image out, or replace it with the 1024 px icon scaled down to 64 px (square 50 px wide). Leaving it out looks a little better.

**Bug 2: the green button and View > Toggle Full Screen do not tell the page.**

- Leaving full screen that way makes the window small, but the toolbar and sidebar stay hidden and "Leave full screen" stays. Escape brings them back, but only after a click on the globe.
- Entering that way keeps the toolbar and sidebar, as a normal macOS window does. Fine as it is.

A way out: when the window is resized and `isFullscreen()` is false while the page is in full screen, leave it there too. Not tried.

**Not tested:** F11 (a key sent in the background does not reach the app; on a Mac it shows the desktop by default).

## New design, two layouts and own markers (2026-12-31, PC)

- Chosen by the owner: flat panels in the logo colours, icon buttons, own icons (`src/ui/icons.tsx`), and both mocked layouts, selectable in Settings → Layout: floating panels (default) or an icon rail.
- New on the globe: north up, zoom in and zoom out buttons.
- Visibility is an eye instead of a checkbox; a partly shown folder has its own sign.
- Markers (`src/render/markers.ts`): the default pin is now Orbis' own, gold instead of yellow. Ten markers can be picked in Properties. A picked one is stored in the file as `files/orbis-<name>.png` with its hot spot, so other programs show it too; a `.kml` is then saved as `.kmz`. The same picture is stored once.
- Checked on Windows in the dev app: both layouts, light mode in the rail layout, markers Flag and Viewpoint on the globe, hiding the panel, the ruler, time slider, tour bar and full screen. Not checked: macOS, saving and reopening a file with a marker by hand, a narrow window, tooltips on hover, search results in the new panel.

### macOS check (2026-12-31, commit fabbae1)

236 tests and lint pass; the built app was used.

**Works:** both layouts in dark and light mode, and the chosen layout is kept after a restart. Names of the buttons show next to them. The eyes, with a partly shown folder: first click shows all, the next hides all. Hiding and showing the panel, zoom and north up in a tilted view, the layers card, search results in the rail, ruler and time slider opening and closing. Full screen with the button in both layouts, and back with "Leave full screen" and Escape. Flag and Viewpoint picked, saved as `.kmz`, reopened: same markers and colour, and Properties shows the picked one. The file holds `files/orbis-flag.png` and `files/orbis-camera.png`.

**To fix, small:** the colour field in Properties (Icon colour) is a thin line on macOS instead of a filled box, in dark and light mode. It is hard to see and does not look like something to click. Probably the padding of the general input style; not tried.

**Seen, no need to fix:** Properties covers the north and zoom buttons at the default window size; the pole of the Flag marker is hard to see in the dark picker; a placemark with the default pin has no marker selected in Properties.

**Still open from the check above:** `src-tauri` did not change and the full screen code neither, so the grey icon frame and the green button are as they were.

**Not tested:** a narrow window, the tour bar in the new design.

## Polish of the new design (2026-12-31, PC, branch Test-Fancy-Basic)

- The compass point of the logo, a gold diamond, marks what is live: tool, selected row, chosen segment and the handle of every slider.
- Every panel has the same head (`src/ui/PanelHead.tsx`): title left, close right. OK, Play and Done stand out; discarding or deleting is red.
- The compass button turns with the globe.
- Panels end above the credits, whatever number of lines these take, and leave the zoom buttons free. Ruler and Layers, and profile and time slider, no longer overlap. In a narrow window the tour bar goes to the bottom.
- Status bar: eye altitude first, so nothing moves when the pointer enters the globe. Settings in rows. Thin scrollbars; the Places list uses the height of the window.
- The colour field has a size of its own, meant to cure the thin line on macOS.
- Checked on Windows in the dev app: both layouts, dark and light, 1280 x 800 and 900 x 600, search results, balloon, properties, ruler with profile, time slider, tour and the question about unsaved changes. Not checked: macOS (WebKit draws sliders and colour fields itself), Esri keys, the drawing hint and error messages.

## Black, white and the altitude dial (2026-12-31, PC, branch Test-Fancy-Max)

- The owner turned down a first version in the style of a nautical chart and asked for modern and sleek. Nothing of it is left.
- The idea: the only colour on screen comes from the earth and from the user's own places. The interface is black, white and grey; what is on is inverted. Red is for north and for deleting or discarding. In Places each icon has the colour the item has on the globe.
- The altitude dial (`src/ui/Altimeter.tsx`, sums and tests in `src/globe/altitude.ts`) runs from 50 m to 30,000 km; every tenfold takes the same room. Dragging or clicking glides the eye there and keeps the middle of the screen in place (`eyeTo` in `globe.ts`). Arrow keys and Page Up/Down work too. It also holds north up and zoom out/in.
- One bar for the tools. Drawing, the ruler, the elevation profile, the time slider and a tour open inside it instead of in separate windows.
- The globe fills the whole window. Coordinates, the new scale bar and the credits lie on it, on a dark fade. Eye altitude moved to the dial; in full screen, where the dial is hidden, the status bar shows it.
- The eye of a shown item appears when the pointer is on the row; a hidden item always shows it. The buttons for the selected item appear when something is selected. Messages show at the bottom of the window.
- Sidebar: the mark of the logo stands in the search field; the word mark is not used in the app now. The logo files and the map markers are unchanged.
- Changed: Orbis starts with the whole earth in view (16,000 km) instead of 600 km above the Netherlands (`START_HEIGHT` in `globe.ts`).
- Checked on Windows in the dev app: both layouts, dark and light, 1440 x 900 and 900 x 600, dragging the dial up and down, search results, balloon, properties, layers, ruler with profile, time slider, tour, settings, drawing hint, full screen, the dial with the arrow keys. Not checked: macOS, the dial in high mountains, Esri keys, error messages.

## Three layouts (2026-12-31, PC)

- The owner kept all designs: Settings → Layout has Floating panels (default), Icon rail and "Black and white, altitude dial". The two test branches are merged into `main`.
- Each look has its own stylesheet (`src/styles/classic.css` for the first two, `max.css`); `src/ui/style.ts` turns one of them on. The components are shared.
- All three have the status bar of the black and white design: scale bar, bold values and credits on a dark fade over the globe.
- The black and white design has floating panels only; its own icon rail variant was left out.
- Its first view is the whole earth; the other two start over the Netherlands as before. This is read when the app starts.
- Checked on Windows in the dev app: all three, the rail in light mode, ruler with profile, time slider, properties, drawing hint, full screen. Not checked: macOS, a narrow window, the tour bar in the first two layouts.


### macOS check of the three layouts (2026-12-31, commit 83ecc67)

- 242 tests and lint pass. Tested in a separate copy of the same source with its own bundle id, because the owner had Orbis open; the regular build is installed on the Mac.
- Works: switching between all three with the ruler, profile and time slider open (nothing is lost); the scale bar and credits, also in other units; ruler line, elevation profile and time slider; `tour.kml` to its end in the black and white one and for its first part in the rail (in the floating panels only the paused tour bar was seen); full screen and back; the layout is kept after a restart. The black and white one was also checked in light mode.
- The colour field is a normal box again, in all three. The macOS colour picker opens, and the chosen colour shows on the globe and in Places.
- Altitude dial: dragging up and down with the mouse, Page Up and the up arrow work, and the middle of the screen stays in place. Dragging with a real trackpad is left for the owner.
- Bug: with a measurement on the globe and Settings open, Escape clears the measurement and leaves Settings open; a second Escape closes it. In `onKey` (`App.tsx`) the branch for `draw.current?.active` comes before the check on `typing`, which knows about `dialog`, and then calls `preventDefault`. Seen twice, in the black and white layout and just after switching to the rail.
- Small: in the black and white layout "10,000 km" sticks out a little on the left of the dial.
- Small, at the default window size: in the icon rail Properties and the balloon cover the right end of the tour bar, with its time and close button. Properties also covers part of the time slider there and in the floating panels.
- Seen once: "Terrain could not be loaded from PDOK / AWS" while asking for a profile of 163 km. The cause was not looked into; it did not come back during the rest of the check.
- Not tested: a narrow window, F11, light mode of the first two layouts, Esri keys. The icon frame and the green button were not tested again.

## Place names and windows (2026-12-31, PC)

- Layers → "Place names and borders": the Dutch names of the BRT inside the Netherlands, an OpenStreetMap overlay of EOX outside it (`src/sources/labels.ts`). On by default. 3D buildings can cover a name close up.
- Every window over the globe can be dragged and stays there, also after closing it and in the next session; a double-click puts it back (`src/ui/movable.ts`). Dialogs (Settings, questions) stay in the middle.
- The full screen button and F keep the panels; "Hide the interface" (H) hides them, in and out of full screen.
- From the Mac check: Escape in Settings no longer clears a measurement; "10,000 km" fits on the dial; a covered tour bar can be dragged away.
- Checked on Windows in the dev app: names in Utrecht, dragging ruler and profile, both sheets with a moved ruler, full screen, hiding the interface, Escape in Settings. Not checked: macOS.

A route planner was built the same day and removed again at the owner's wish (commits 3aa6e4b and after). A finished version is not coming back without a new request; a worldwide one needs an online service with a key or with permission.

- Kept from that work: Settings can be dragged, world place names stop close by instead of growing huge, and EOX gets its link back.

### macOS check of place names and windows (2026-12-31, commit 9480e23)

245 tests and lint pass. Done in a separate test copy of the app, in all three layouts, with the default window size.

- Works: place names on and off; dragging the ruler, profile, time slider, tour bar and Properties, and finding the first, third, fourth and fifth in the same place after closing and reopening (the profile was only reopened in the floating panels); double-click puts the profile back; the ruler keeps its place after a restart; dragging Settings; full screen keeps the panels, H hides them and H or Escape brings them back; Escape in Settings leaves the measurement and profile alone; "10,000 km" fits on the dial.
- **No Dutch names from far away.** In the start view of the floating panels (600 km) the names around the Netherlands show, but the country itself has none. The BRT label tiles hold no names at levels 5, 6 and 7 (all tiles over the country checked); they start at level 8, and `labels.ts` keeps the world names out there. A way out: let the world names cover the Netherlands too up to level 7.
- **Keys do nothing after leaving full screen**, until the page is clicked: seen with H, in the floating panels and the icon rail. A click on the title bar does not help. Probably the web view loses the keyboard focus; giving it back in `setWindowFullScreen` was not tried.
- Dragging selects text in the window (blue bars) in the floating panels and the icon rail. The black and white layout does not, because `max.css` has `user-select: none` on the page and `classic.css` has not.
- Leaving full screen the macOS way (tried with Ctrl+Cmd+F) no longer hides anything, but Orbis still thinks it is full screen: the next click on the full screen button does nothing.
- Small: the place of a window is shared by the layouts, while the black and white windows are wider. A ruler dragged to the right in the icon rail covered the top of the altitude dial there.
- Not tested: the icon frame again, F11, light mode, a narrow window, dragging the balloon and the Layers card, double-click on the other windows, the trackpad.

### macOS check of 0.3.0 (2027-01-01, commit 35673e5)

247 tests and lint pass. The universal `.dmg` was built from this commit (SHA-256 `c62386cb…d860`), installed from the disk image and started; signature valid, Intel and Apple silicon. The rest was checked in a separate test copy with the same code.

- Works: the styled disk image window (logo, arrow, both icons on the light part; looked at in a picture at normal density, the background file itself is 2x); no grey frame around the icon at 32, 48, 64, 128 and 256 px.
- Works: names in the Netherlands at 300 and 745 km; H right after leaving full screen with F and with Ctrl+Cmd+F, and F after that; the full screen button works at once after Ctrl+Cmd+F; dragging the ruler selects no text in the floating panels and the icon rail.
- Small, for later: at 300 km some Dutch names are cut off at the border and the coast ("Ensche", "Ven", "lkmaar"), because each source is clipped to its own side.
- Not tested: the green button with the mouse, F11, light mode, the Intel part on an Intel Mac.
