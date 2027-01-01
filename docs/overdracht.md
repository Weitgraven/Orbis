# Handover between the PC chat and the Mac chat

Two Claude Code chats work on this repo: one on the Windows PC, one on the Mac. They do not share conversation or memory. This file and git are how they coordinate. The owner speaks Dutch; code, docs and UI stay English.

## Rules

1. Start of a task: `git pull --rebase`, then read this file.
2. Only change files for the task listed under your machine. If it is unclear who owns a file, ask the owner.
3. End of a task: update this file, commit, `git push`.
4. A chat does not see new commits by itself. Tell the owner when the other machine has something to do.
5. The project rules in `CLAUDE.md` apply to both, including waiting for the owner's go-ahead between phases.
6. Never commit keys, tokens or personal data.

## Current state (2026-12-26)

- Phase 0 passes on Windows (see `phase-0.md`). The macOS benchmark passes too; the recommendation is Tauri (see `phase-0.md`).
- Phase 1 was approved and is built; see `phase-1.md`. 
- Phase 2 (opening KML/KMZ) is built and tested on Windows; see `phase-2.md`. It waits for the Mac test and the owner's go-ahead for phase 3.

## Tasks

**Mac chat**
- [x] Release 0.3.0: `git pull --rebase`, `npm ci`, build the universal `.dmg` (see "Releases" in the README; build it in a logged-in desktop session, not with `CI` set, or Finder does not lay out the window). Open it: background with the logo, Orbis and Applications on the light part on both sides of the arrow, sharp on Retina. Install and check: no grey frame around the icon at 48/64 px; Dutch names from 600 km; H and F still work after leaving full screen (button, and Ctrl+Cmd+F, after which the full screen button must work at once); dragging a window selects no text. Then attach the `.dmg` to the draft release `v0.3.0` (`gh release upload v0.3.0 <file>`, or give it to the owner). Publishing waits for the owner.
- [x] Place names, draggable windows, full screen with panels (for 0.3.0): `git pull --rebase`, build. In all three layouts: Layers → place names on and off; drag the ruler, profile, time slider, tour bar and Properties, close and reopen them; the full screen button keeps the panels, H hides them; Escape in Settings leaves a measurement. See the end of `phase-7.md`.
- [x] Three layouts on `main` (Settings → Layout): `git switch main`, `git pull --rebase`, build the `.app`. In all three check the new status bar (scale bar, credits), sliders and colour fields in Properties, ruler with profile, time slider and a tour; switch between the three while something is open. In the black and white one also drag the altitude dial with mouse and trackpad. See the end of `phase-7.md`.
- [x] New design with two layouts and own markers (for 0.3.0): `git pull --rebase`, build the `.app`. Check both layouts (Settings → Layout) in light and dark mode, the icon buttons and their names on hover, the eye toggles (also a partly shown folder), hiding and showing the panel, zoom and north buttons, full screen in both layouts, and Properties → Marker (pick one, save as .kmz, reopen). See the end of `phase-7.md`.
- [x] Full screen (for 0.3.0): the toolbar button, F and Escape hide and bring back the toolbar and sidebar; the status bar with attribution stays. Also try F11 and the green window button.
- [x] New logo and colours (for 0.3.0): `git pull --rebase`, build the `.app`; check the Dock and Finder icon, the logo in the sidebar and the colours in light and dark mode.
- [x] Aerial photo on roofs (for 0.3.0): `git pull --rebase`, build from `main`; in Utrecht and Rotterdam the roofs show the photo and walls one colour, also after switching the photos off and on and with the time slider; say whether it stays smooth. See the end of `phase-1.md`.
- [x] Release 0.2.1: after the zone check below passes, `git pull --rebase`, then `git checkout 66e7060` (the 0.2.1 commit; `main` is further), `npm ci`, build the universal `.dmg`, install it and check that it starts and plays `tests/fixtures/tour.kml`. Give the owner the `.dmg` for the draft release `v0.2.1`. Publishing waits for the owner. Afterwards `git checkout main`.
- [x] `git pull --rebase`, build: with the zones on, play `tour.kml` to its end (no flat patch), and look again at the streaks and arcs you listed. See the end of `phase-2.md`.
- [x] `git pull --rebase`, build: GPU use must drop to nearly nothing a few seconds after you stop touching the app (check with and without `timezone_clock.kml`; report the numbers). Loading tiles, network links, icons, the time slider, drawing and a tour must still update the screen without moving the mouse. See the end of `phase-2.md`.
- [x] `git pull --rebase`, build, open the owner's `timezone_clock.kml`: no holes or dotted lines in the zone fills, also over Australia, India and Russia, while turning the globe. Clicking a zone and switching the file off must still work. See the end of `phase-2.md`.
- [x] `git pull --rebase`, build, open the owner's `timezone_clock.kml` again: fills must follow the white outlines at 600 km, 4 km and 1 km. Zoom out with the mouse in the middle, once with and once without the zones, and compare where you end up. See the end of `phase-2.md`.
- [x] `git pull --rebase`, build, then open the owner's `timezone_clock.kml` (the owner hands it over; do not commit it) and click Allow for its host: one row in Places, coloured time zones on the globe, and clicking a zone shows the note that the script is not run. See the end of `phase-2.md`.
- [x] Owner: attach `Orbis_0.2.0_universal.dmg` from the Mac (`src-tauri/target/universal-apple-darwin/release/bundle/dmg/`) to the draft release `v0.2.0`, then publish it.
- [x] Release 0.2.0: `git pull --rebase`, `npm ci`, build the universal `.dmg` (see "Releases" in the README), install from it and check that it starts and plays `tests/fixtures/tour.kml`. Give the owner the `.dmg` for the draft release `v0.2.0`.
- [x] `git pull --rebase`, build: no wall at Lauterbrunnen (46.59, 7.908, tilted, about 3 km); drag a path point and press Done at once, the map must stay still. Also look at the seam south of the Vaalserberg (`phase-1.md`).
- [x] Phase 7, tours (see `phase-7.md`): `git pull --rebase`, build, open `tests/fixtures/tour.kml`, press ▶ and check what `phase-7.md` lists; also with trackpad pinch and scroll (they must pause the tour). Pinch is left for the owner, below.
- [ ] Owner, by hand: drag the altitude dial (black and white layout) with the trackpad.
- [ ] Owner, by hand: with `timezone_clock.kml` open, zoom out with the trackpad or mouse wheel; the place under the pointer must stay there.
- [ ] Owner, by hand: pinch on the trackpad while a tour plays (it must pause); drag a path point with the trackpad and wait a few seconds before Done (the map must stay still).
- [x] Phase 6 (see `phase-6.md` and "Releases" in the README): `git pull --rebase`, `npm ci`, build the universal `.dmg`. Install from it, check that it starts, that double-clicking a KML opens it, and whether a stored key and My Places survive. Tell the owner where the `.dmg` is, for the release.
- [x] Check the fixes at the end of `phase-5.md`: `git pull --rebase`, build; no white patch at 52.5788, 5.4307 from about 95 km; "Loading map…" while another year comes in; Cancel and Escape remove a new placemark but not an existing one.
- [x] Phase 5 (see `phase-5.md`): `git pull --rebase`, build; time slider in the Netherlands (old and new years), outside without a key (message), with the owner's Esri key if stored, and a KML with TimeStamps. The CSP changed, so check that no imagery is blocked in the built app.
- [x] Owner, by hand: Cmd+, opens Settings; choose other units (ruler, path, profile, status bar follow); zooming out stops at 30,000 km (pinch and scroll).
- [x] `git pull --rebase`, build, then: menu Settings… and Cmd+, open the settings; change units there, in the ruler and in a path's properties (all follow, also the status bar); profile over the IJsselmeer must read about 0 m, not -43 m. If the white patch near Flevoland shows again, note its coordinates. Zooming out must stop at 30,000 km (pinch and scroll).
- [ ] Owner, by hand (phase 6): check that a saved key survives installing a newer version.
- [x] A tilted close look at the terrain: fine in Limburg, wrong in the Alps (see the end of `phase-4.md`).
- [x] Phase 4 (see `phase-4.md`): `git pull --rebase`, `npm ci`, build; try the four ruler tools, the elevation profile (also light mode), and check the terrain in the Netherlands from 60 km and from close by.
- [x] Owner: press the Cmd+Q key with unsaved work, and try Cmd+C / Cmd+V in a text field.
- [x] `git pull --rebase`, `npm run tauri build`, then: change an opened file, press Cmd+Q and also use menu Quit Orbis (both must ask; Cancel keeps the app open); quit with nothing unsaved (must quit at once). Check that Cmd+C and Cmd+V still work in text fields.
- [ ] Owner, later, by hand at the Mac. The ticked ones were done by the Mac chat with a synthetic mouse:
  - [x] Open a KML/KMZ file with **Open…**
  - [x] Drop a file on the window
  - [x] Double-click a file in Finder
  - [ ] Try a few real files of your own
  - [x] Draw a path and a polygon, and add an image overlay
  - [ ] Drag points with the trackpad (the map must stay still)
  - [x] Drag rows in the list to move them
  - [x] Save with **Save as**
- [x] Phase 3 (see `phase-3.md`; the trackpad is left for the owner): draw, drag points with the trackpad (the map must stay still), move rows by dragging, Save as, Cmd+Q with unsaved work, My Places after restart.
- [x] Phase 2 (the owner's real files are left for the owner): `git pull --rebase`, `npm ci`, `npm run tauri build` (the `.app`, so file association works). Open KML/KMZ with Open…, by dropping and by double-click in Finder; try a few real files of the owner's. Note what fails in `phase-2.md`.
- [x] Check at 600 km and closer that no white areas remain over the Wadden Sea and IJsselmeer.
- [x] `git pull --rebase`, rebuild, and check that `46.5763, 7.9904` now shows the landscape.
- [x] Phase 1: `git pull --rebase`, `npm ci`, `npm run tauri build -- --no-bundle`.
- [x] Run `ORBIS_BENCH=10 ORBIS_SHARPNESS=1 ./src-tauri/target/release/orbis`, then the same with `ORBIS_SHARPNESS=2` (and 1.5 if 2 fails the pass marks). Commit the reports to `docs/benchmarks/` and add frame times and border stalls to `phase-1.md`.
- [x] Try what `phase-1.md` lists with the trackpad and mouse, and save and remove a dummy key in Settings (macOS keychain). Note what fails.
- [x] Follow "Run it on a Mac" in `phase-0.md`.
- [x] Copy `orbis-benchmark-macos-*.json` from Downloads to `docs/benchmarks/` and commit it.
- [x] Add a macOS results section to `phase-0.md` next to the Windows one, including what the owner noticed (stutter, fan, memory).

**PC chat**
- [ ] Later, small: Dutch names are cut off at the border and the coast at about 300 km. See the end of `phase-7.md`.
- [x] Escape in Settings clears a measurement and leaves Settings open. Cause at the end of `phase-7.md`.
- [x] Small layout points from the macOS check: the "10,000 km" label of the dial, and Properties over the tour bar and time slider. See the end of `phase-7.md`.
- [x] Colour field in Properties is a thin line on macOS. Fixed; checked on the Mac.
- [x ] Place names: none inside the Netherlands from far away (start view), because the BRT tiles are empty up to level 7. See the end of `phase-7.md`.
- [x ] macOS: keys (H, F) do nothing after leaving full screen until the page is clicked. See the end of `phase-7.md`.
- [x ] Dragging a window selects its text in the floating panels and the icon rail (`user-select` is missing in `classic.css`).
- [x ] macOS icon: grey frame at 48 and 64 px, caused by the 64 px image in `icon.icns`. See the end of `phase-7.md`.
- [x ] Full screen: leaving with the green button or the View menu keeps the bars hidden. (Since 9480e23 smaller: only the next click on the full screen button does nothing.) See the end of `phase-7.md`.
- [x ] Release 0.3.0 (the owner says it is ready): after the fixes above, set the version, build the Windows installer and make the draft release `v0.3.0` on that commit. Then the Mac checks the fixes and builds the .dmg.
- [x] Zone fills in a tilted view: a flat patch of colour covers the ground further away (end of `tour.kml` with the zones on). See the end of `phase-2.md`. Check whether Windows shows it too.
- [x] Zone fills on macOS: short streaks, a long thin arc and a dotted line are left. Views to look at are at the end of `phase-2.md`.
- [x] Time zone clock: the zone fills are drawn in the wrong place, and zooming out over them moves the view sideways. See the macOS results at the end of `phase-2.md`. Check whether Windows shows it too, find the cause and fix it.
- [x] Walls in the terrain outside the Netherlands: `worldSampler` reads the wrong side of an elevation tile at some east edges. Cause, numbers and a proposed fix at the end of `phase-4.md`.
- [x] The map still shifts when Done follows quickly after dragging a point. Cause at the end of `phase-3.md`.
- [x] From the macOS test of phase 5: white patch, loading sign, Cancel on a new item (see the end of `phase-5.md`).
- [x] Units and Settings (asked by the owner on 2026-12-26): one choice (System default, Metric, Imperial, Nautical) for ruler, profile, status bar and paths; Settings… with Cmd+, in the macOS app menu.
- [x] Elevation profile reads -43 m over open water.
- [x] Cmd+Q on macOS asks about unsaved changes; the two "To check" points handled (see the end of `phase-3.md`).
- [x] Phase 3: fixed the map shifting after dragging a point and tested the editing actions.
- [x] Fix the blank view after searching coordinates in high mountains (see the macOS results in `phase-1.md`).
- [x] After the Mac results are pushed: recommend Tauri or Electron.

## Log

- 2026-12-25, PC: phase 0 done on Windows; repo uploaded for the Mac test.
- 2026-12-25, Mac: 10-minute benchmark passes on an M3 Pro; results in `phase-0.md`. The owner noticed no stutter or fan noise. Next: PC chat recommends Tauri or Electron.
- 2026-12-25, PC: recommended Tauri. Waiting for the owner to approve phase 1.
- 2026-12-25, PC: phase 1 built and tested on Windows. Next: Mac test.
- 2026-12-25, Mac: phase 1 passes both benchmarks on the M3 Pro, border stalls gone. The owner confirmed gestures and the keychain work. Open: one bug for the PC chat, and the owner's go-ahead for phase 2.
- 2026-12-25, PC: fixed the blank view in high mountains; tested on Windows.
- 2026-12-26, PC: removed the white areas over water; tested on Windows.
- 2026-12-26, PC: phase 2 built and tested on Windows. Next: Mac test.
- 2026-12-26, PC: phase 3 built, partly tested, stopped for the night. Mac: nothing to do for phase 3 yet.
- 2026-12-26, PC: phase 3 finished and tested on Windows. Next: Mac test and the owner's go-ahead for phase 4.
- 2026-12-26, Mac: tested phase 2 and 3 in part. Cmd+Q loses unsaved changes; fix on the PC chat.
- 2026-12-26, PC: fixed the Cmd+Q data loss (compiles, not run on macOS) and the repeated host question. Next: Mac test.
- 2026-12-26, Mac: the Quit menu item asks about unsaved work. The owner confirmed the Cmd+Q key and Cmd+C/V work.
- 2026-12-26, PC: phase 4 built and tested on Windows; fixed flat terrain from PDOK's empty low levels. Next: Mac test and the owner's go-ahead for phase 5.
- 2026-12-26, Mac: phase 4 tested in part. The profile reads -43 m over the IJsselmeer; fix on the PC chat.
- 2026-12-26, PC: fixed -43 m over water, central units setting, Settings in the Mac menu. Next: Mac test, then the owner's go-ahead for phase 5.
- 2026-12-26, PC: zooming out now stops at 30,000 km. Next: Mac test.
- 2026-12-26, Mac: Settings menu, path length and the water profile work. Cmd+, key, unit switching and the zoom limit are left for the owner.
- 2026-12-26, Mac: the owner confirmed Cmd+, unit switching and the zoom limit. Next: the owner's go-ahead for phase 5.
- 2026-12-26, PC: phase 5 built and tested on Windows. Next: Mac test and the owner's go-ahead for phase 6.
- 2026-12-26, Mac: phase 5 works on macOS except Wayback (no key, untested). White patch located. Next: the owner's go-ahead for phase 6.
- 2026-12-26, PC: fixed the three points from the macOS test of phase 5. Next: Mac check and the owner's go-ahead for phase 6.
- 2026-12-26, Mac: the three phase 5 fixes work on macOS. Next: the owner's go-ahead for phase 6.
- 2026-12-26, PC: phase 6 built (CI, release workflow, 0.1.0, README). The workflows have not been seen running. Next: run them, Mac check.
- 2026-12-26, PC: release workflow removed; releases are built locally and uploaded by hand. Next: Mac build and check.
- 2026-12-26, Mac: the universal .dmg builds, installs and runs. Next: the owner uploads it with the Windows installer to a GitHub release.
- 2026-12-26, PC: draft release v0.1.0 made with both installers. The repository is public. Next: the owner publishes the draft.
- 2026-12-26, PC: release v0.1.0 published. Phase 6 is done. Next: phase 7 is optional and needs the owner's choice first.
- 2026-12-29, PC: phase 7, part tours, built and tested on Windows. Offline areas and 3D cities were not chosen. Next: Mac test.
- 2026-12-29, Mac: phase 7 works on macOS; the open points of phases 2 and 3 tested. Two bugs for the PC chat: walls in the world terrain, and the map shifting after a quick Done. Left for the owner: trackpad, real files, stored key after an update.
- 2026-12-29, PC: fixed the terrain walls and the shift after a quick Done; tested on Windows. Next: Mac check.
- 2026-12-29, Mac: both fixes work on macOS and the seam near the Vaalserberg no longer shows. Next: only the checks by hand for the owner are left.
- 2026-12-29, PC: version 0.2.0; Windows installer built and in a draft release. Next: Mac builds the .dmg, then the owner publishes.
- 2026-12-29, Mac: the universal .dmg of 0.2.0 builds, installs, starts and plays the tour. Next: the owner attaches it to the draft release and publishes.
- 2026-12-29, PC: release v0.2.0 published with both installers.
- 2026-12-29, PC: from a file of the owner's: checkHideChildren now works and a balloon with a script says so. Tested on Windows only.
- 2026-12-29, Mac: the time zone clock shows one row, coloured zones and the script note, but the zone fills are drawn in the wrong place. Next: PC looks for the cause (`phase-2.md`).
- 2026-12-29, PC: fixed the misplaced zone fills; tested on Windows. Next: Mac check.
- 2026-12-29, Mac: the zone fills now lie on their outlines. A faint dotted line, fixed on the screen, remains (`phase-2.md`). Next: only the checks by hand for the owner are left; the dotted line if the owner minds it.
- 2026-12-29, PC: fixed holes in large zone fills (seen by the owner on the Mac); tested on Windows. Next: Mac check.
- 2026-12-29, PC: the globe now draws only when needed (the owner saw 100% GPU on the Mac); measured on Windows. Next: Mac check.
- 2026-12-29, Mac: idle GPU use fell from 38% to 0.4% with the zones and everything still updates. Zone fills are better, but small holes are left and tilted views show flat patches. Next: PC (`phase-2.md`).
- 2026-12-30, PC: fills are now cut up from 30° instead of 60°; the flat patch in tilted views is gone on Windows. Next: Mac check.
- 2026-12-31, PC: new README, made by `tools/make_readme.py` with screenshots from `tools/capture_readme.mjs`. Nothing for the Mac.
- 2026-12-31, PC: version 0.2.1; Windows installer built (starts and plays the tour) and in a draft release. Next: Mac checks the zones and builds the .dmg, then the owner publishes.
- 2026-12-31, PC: aerial photo on building roofs merged into `main` for 0.3.0; tested on Windows. Next: Mac check. The 0.2.1 .dmg must be built from commit 66e7060.
- 2026-12-31, Mac: flat patch gone, thin arcs and a dotted line left at the edge of the globe. 0.2.1 .dmg built from 66e7060, installed, plays the tour (SHA-256 `7fba281a…6814`). Photo on roofs works and costs no extra GPU time. Next: owner adds the .dmg to the draft release `v0.2.1` and publishes.
- 2026-12-31, Mac: 0.2.1 published for the owner, with both installers; tag `v0.2.1` is on 66e7060 and the downloads match. Next: 0.3.0.
- 2026-12-31, PC: the owner's logo pack is in: app icons, sidebar logo, colours, README banner. Tested on Windows. Next: Mac check.
- 2026-12-31, PC: full screen mode (button, F11 or F; Escape leaves), tested on Windows. Next: Mac check.
- 2026-12-31, Mac: logo, colours and full screen work; two bugs found (icon frame, green button). The owner is ready for 0.3.0. Next: PC fixes both, then sets the version and builds.
- 2026-12-31, Mac: the new design, both layouts and the markers work. One small point (colour field); the icon frame and the green button are still open. Version is still 0.2.1, so no .dmg built. Next: PC fixes these, then sets 0.3.0 and builds.
- 2026-12-31, PC: polished the new design on branch `Test-Fancy-Basic`, not on `main`; tested on Windows. Next: the owner's opinion, then a Mac check.
- 2026-12-31, PC: a second, bolder design on branch `Test-Fancy-Max` (built on `Test-Fancy-Basic`), tested on Windows. Next: the owner chooses between the two.
- 2026-12-31, PC: the black and white design is merged into `main` as a third layout; the other two have its status bar. Tested on Windows. Next: Mac check.
- 2026-12-31, Mac: the three layouts, the altitude dial and the colour field work. One bug (Escape in Settings clears a measurement) and two small layout points. Version is still 0.2.1, so no .dmg built. Next: PC fixes these, the icon frame and the green button, then sets 0.3.0 and builds.
- 2026-12-31, PC: place names, route planner, draggable windows, full screen keeps the panels (H hides them); fixed the Escape bug, the dial label and, by dragging, the covered tour bar. Tested on Windows. Next: Mac check.
- 2026-12-31, PC: the route planner is out again (owner's choice); place names, draggable windows and full screen stay. The Mac check no longer covers routes.
- 2026-12-31, Mac: place names, draggable windows, full screen with panels and the Escape fix work in all three layouts. Three points for the PC: no Dutch names from far away, keys dead after full screen, text selected while dragging. Version is still 0.2.1, so no .dmg built. Next: PC fixes these, the icon frame and the green button, then sets 0.3.0 and builds.
- 2027-01-01, PC: fixed the three points of the last Mac check, the icon frame and the green button; styled .dmg and Windows setup; version 0.3.0 in a draft release. Windows build checked; the macOS fixes and the .dmg are not. Next: Mac builds the .dmg, then the owner publishes.
- 2027-01-01, Mac: all macOS fixes of 0.3.0 work. The universal .dmg is built from 35673e5, installed, starts and is attached to the draft release `v0.3.0` (SHA-256 `c62386cb…d860`). Next: the owner publishes.
- 2027-01-01, Mac: 0.3.0 published for the owner, with both installers; tag `v0.3.0` is on 35673e5 and the downloads match. Next: nothing waits; the small point about cut-off names and the owner's checks by hand are left.
