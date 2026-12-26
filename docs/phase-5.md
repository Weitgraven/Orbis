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
