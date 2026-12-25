# Phase 2: opening and showing KML/KMZ

## What to try

- **Open…** under Places, drop a file on the window, or start the program with file names: `orbis trip.kmz other.kml`.
- Tick and untick folders, open and close them. Double-click an item to fly to it, click it (in the list or on the globe) for its balloon, × removes a file from the list.
- A file that wants to load something from the web asks first, per host.

## Supported

Folders and documents, placemarks (point, line, polygon with holes, MultiGeometry, gx:Track), altitude modes and extrusion, shared and inline styles, StyleMap (normal style), own icons also from inside a KMZ, hotSpot and heading, GroundOverlay (rotation, colour, draw order), ScreenOverlay, NetworkLink (files and web, interval and view refresh), Region/LOD, BalloonStyle and ExtendedData.

Not shown, and named in the list when a file has them: Model, PhotoOverlay, Tour, gx:LatLonQuad, styles from other files. TimeStamp and TimeSpan are read but everything is shown until the time slider (phase 5).

## Safety

- Balloons are sanitised (no scripts, forms, frames or style sheets), and their images are fetched by the app after the host check.
- A DOCTYPE is refused. KMZ entries that point outside the archive are dropped, and archives that unpack too large are refused. Nothing is unpacked to disk.
- The page can only read files the user chose, plus images and KML in the same folder or below.
- Icons hosted by Google are never fetched; a pin in a similar colour is drawn instead.

## Measured on Windows (release build)

10,000 points: longest frame while opening 133 ms (946 ms before the pin image was shared). Names then only show within 30 km.

## Checked in the app on Windows

The shapes above from a test KMZ, the balloon (scripts did not run), the host question and a failing download, hiding items and mixed folder boxes, clicking a pin, a second file while the app runs, Region on zooming in. Interval refresh is covered by a unit test.

## Not verified

- The **Open…** dialog, dropping a file, and file association by double-click: these need a real mouse or an installed build.
- Anything on macOS, including opening a file from Finder.
- A successful download from a web server, view-based refresh, gx:Track in the app (covered by unit tests only).
- Files made by Google Earth itself: none were available.

## Known limits

- Nothing is remembered after closing; My Places comes with editing (phase 3).
- A network link folder closes again when its content really changes.
