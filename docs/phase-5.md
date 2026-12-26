# Phase 5: time slider

## What to try

- **Time slider** in the toolbar. In the Netherlands the steps are PDOK's yearly photos (2016 up to the newest); elsewhere they are the Esri Wayback releases that changed the picture in the middle of the screen. The last step is the current imagery. Closing the slider returns to it.
- One date is chosen for the whole globe: the Netherlands shows that year's photos, the rest of the world the release of that date.
- The status bar names the chosen imagery. For Wayback it gives the release date, and the date the picture was taken when Esri's metadata has it.
- Files with TimeStamp or TimeSpan get a second slider, "Places up to". A stamped item stays from its moment on; a span shows while it lasts. Tracks (gx:Track) are shown whole.

## Wayback and the Esri key

Older imagery outside the Netherlands is only offered with an Esri key stored. The Wayback tile service itself takes no key, so none is sent, and its use is not counted against the key. Whether Esri's terms allow this use has not been verified; check them before publishing a release.

## Checked (Windows, in the app, 2026-12-26)

PDOK years in Utrecht; Wayback releases and capture dates in Paris; the KML slider; closing; the message without a key. Wayback was tried with the key check switched off for the test, as no real key was available.

## Not tested

With a real Esri key; anything on macOS.

## macOS results (2026-12-26, commit 776f664)

189 tests and lint pass; built as `Orbis.app`. Driven by the Mac chat.

- Netherlands: the time slider loads PDOK's years; 2016 and 2026 show over Utrecht and the status bar names the year. No sign that the CSP blocks PDOK imagery.
- A year's photos load slowly: for a while the view shows the dark base imagery under the chosen year's label, with no sign that it is still loading.
- Paris without a key: the message about the Esri key appears.
- KML: "Places up to" filters a test file with two TimeStamps and one TimeSpan correctly (start, middle, end).

Not tested: Esri Wayback (no key stored on this Mac), so its hosts in the new CSP are untried on macOS.

Seen along the way:

- The white patch on the water is still there when seen from about 95 km, at 52.5788, 5.4307. At 1.3 km it is gone; there the water shows hard rectangular edges between two shades.
- A new placemark stays in the list after Cancel in its properties window (it had to be removed with Delete). Check whether that is intended.

## Fixed after the macOS test (2026-12-26, checked on Windows)

- White patch at 52.5788, 5.4307: PDOK's zoomed-out tiles hold blank squares that are not pure white (red 239-247, green and blue 255). They are now removed up to zoom level 13.
- "Loading map…" shows in the status bar and the time slider when tiles take more than half a second.
- Cancel or Escape in the properties of a just made item removes it. Undo brings it back.

Not changed: the rectangular edges between two shades of water seen close up. From the tests here they are where PDOK's photos end and the world imagery begins (seen from the layer's outline, not measured at 1.3 km).

### Checked on macOS (commit 64fcd77)

193 tests and lint pass. Driven by the Mac chat.

- From about 95 km the white patch at 52.5788, 5.4307 is gone.
- "Loading map…" shows in the status bar and the time slider after choosing another year (over Rotterdam).
- A new placemark is removed by Cancel and by Escape; Cancel and Escape on the existing path leave it in place.

