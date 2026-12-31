<!-- Made by tools/make_readme.py. Change the text there, not here. -->

<h1><img src="docs/pictures/banner.png" width="100%" alt="Orbis: a globe inside a gold compass ring, on a starry night sky"></h1>

<p align="center">A desktop 3D globe for macOS and Windows, built around your KML and KMZ files.</p>

<p align="center">
  <a href="#what"><img src="docs/readme/btn_what.svg" width="32%" alt="What it does"></a>
  <a href="#install"><img src="docs/readme/btn_install.svg" width="32%" alt="Install"></a>
  <a href="#controls"><img src="docs/readme/btn_controls.svg" width="32%" alt="Controls"></a>
</p>

<p align="center">
  <a href="#status"><img src="docs/readme/btn_status.svg" width="32%" alt="What works"></a>
  <a href="#build"><img src="docs/readme/btn_build.svg" width="32%" alt="Build it"></a>
  <a href="#data"><img src="docs/readme/btn_data.svg" width="32%" alt="Data and licence"></a>
</p>

<img src="docs/pictures/window.jpg" width="100%" alt="The Orbis window: floating Places panel and tool bar over Utrecht, with placemarks, a path and a polygon on Dutch aerial photos and 3D buildings, and a scale bar along the bottom">

<p align="center"><sub>Orbis on Windows, with example places made up for this picture. Taken with <code>tools/capture_readme.mjs</code>.</sub></p>

<img src="docs/readme/facts.svg" width="100%" alt="Version 0.2.1: Early. Keep a copy of files you care about. macOS and Windows: Tested on Apple silicon Macs and on Windows. Intel Macs not tried. No key needed: Own Esri and Cesium keys are optional. Open source: MIT licence.">

<a id="what"></a>

<img src="docs/readme/head_what.svg" width="100%" alt="What it does">

<p align="center">
  <img src="docs/readme/card_kml.svg" width="32%" alt="KML and KMZ. Open, organise, edit and save. What Orbis cannot show, it keeps in the file.">
  <img src="docs/readme/card_measure.svg" width="32%" alt="Measure. Lines, paths, areas, circles and routes, with an elevation profile.">
  <img src="docs/readme/card_time.svg" width="32%" alt="Time slider. Older Dutch aerial photos, and items with a date in your KML.">
</p>

<p align="center">
  <img src="docs/readme/card_tour.svg" width="32%" alt="Tours. Play the tours in a KML file: flights, waits and balloons. No sound.">
  <img src="docs/readme/card_buildings.svg" width="32%" alt="3D Netherlands. Aerial photos, terrain and buildings from PDOK, with the photo on the roofs. No key needed.">
  <img src="docs/readme/card_mountains.svg" width="32%" alt="The rest of the world. Sentinel-2 imagery from 2016 on open terrain. No account needed.">
</p>

<p align="center"><sub>Pictures from the app: aerial photos © Beeldmateriaal.nl (CC BY 4.0), buildings © Kadaster (CC BY 4.0), Sentinel-2 cloudless by EOX (contains modified Copernicus Sentinel data 2016, CC BY 4.0), <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles by Mapzen</a>.</sub></p>

<img src="docs/pictures/rail.jpg" width="100%" alt="The other layout in light mode: a rail of icons on the left with the Places panel beside it, and the Properties window of a polygon with its colours open over Utrecht">

<p align="center"><sub>The same places in light mode, with the rail of icons (Settings → Layout). Orbis follows the light or dark mode of your system.</sub></p>

<img src="docs/pictures/globe.jpg" width="100%" alt="The black and white design: the whole earth among the stars, the Places panel on the left, a small bar of tools on top and an altitude dial on the right that reads about 18,000 km">

<p align="center"><sub>The third choice, black and white with an altitude dial (Settings → Layout). Drag the dial to go from space to the street and back; the bar on top opens up for drawing, measuring, older photos or a tour.</sub></p>

<img src="docs/readme/head_how.svg" width="100%" alt="How it works">

<img src="docs/readme/steps.svg" width="100%" alt="1. Open: Use Open…, drop a KML or KMZ file on the window, or double-click it. 2. Look: Double-click an item in Places to fly to it. Tick boxes show and hide. 3. Edit: Add placemarks, paths, polygons and image overlays. Undo and redo. 4. Save: Save as KML or KMZ. My Places is saved by itself, with a backup.">

<a id="install"></a>

<img src="docs/readme/head_install.svg" width="100%" alt="Install">

Download from the [latest release](https://github.com/Weitgraven/Orbis/releases/latest):

- **macOS** (Apple silicon and Intel): `Orbis_<version>_universal.dmg`
- **Windows** (64-bit): `Orbis_<version>_x64-setup.exe`

The builds are not signed by a paid developer account, so both systems warn you the first time.

**macOS:** open the `.dmg` and drag Orbis to Applications. Open it once; macOS refuses. Then go to **System Settings → Privacy & Security**, scroll to **Security** and click **Open Anyway** (the button stays for about an hour; see [Apple's guide](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)).

**Windows:** run the setup file. When SmartScreen says "Windows protected your PC", choose **More info → Run anyway**.

No key is needed. Under **Settings** you can add your own [Esri](https://location.arcgis.com) key (sharper world imagery and older imagery) and [Cesium ion](https://ion.cesium.com) token (world terrain). They are stored in the system keychain.

<a id="controls"></a>

<img src="docs/readme/head_controls.svg" width="100%" alt="Controls">

<img src="docs/readme/controls.svg" width="100%" alt="Drag: Pan the globe. Scroll: Zoom in and out. Shift-drag: Tilt and rotate. Middle-drag works too. N: North up. R: Look straight down, north up.">

<details>
<summary>All controls and keys</summary>

| Do this | What happens |
|---|---|
| Drag | Pan |
| Scroll | Zoom |
| Middle-drag or Shift-drag | Tilt and rotate |
| N | North up |
| R | Look straight down, north up |
| F11 or F | Full screen; the panels stay |
| H | Hide the interface: only the globe and the status bar |
| Ruler → Route | Click start, stops and end: a route by car, bicycle or on foot, with distance, time, directions and elevation profile; stops can be typed as addresses. Needs a free openrouteservice key |
| Layers | Place names and borders on or off |
| Drag a window | Measuring, profile, time slider and other windows stay where you put them; double-click puts one back |
| Bar in the status bar | The scale in the middle of the map |
| Settings → Layout | Floating panels, a rail of icons with one panel, or black and white with an altitude dial |
| Drag the altitude dial (black and white) | Go to any height, from the street to space |
| Properties → Marker | Ten markers of Orbis' own, in any colour |
| Enter | Finish a drawing |
| Backspace while drawing | Take the last point back |
| Escape | Stop drawing, close a tour, show the interface, leave full screen or cancel editing |
| Ctrl or Cmd + Z | Undo |
| Ctrl or Cmd + Y, or Shift + Z | Redo |
| Ctrl or Cmd + S | Save |
| Ctrl or Cmd + C, V | Copy and paste an item |
| Delete (Cmd + Backspace on a Mac) | Delete an item |
| F2 | Properties |

</details>

<a id="status"></a>

<img src="docs/readme/head_status.svg" width="100%" alt="What works">

- KML and KMZ: open, show, edit and save.
- My Places, undo and redo, drawing and measuring.
- Tours and the time slider.
- Search for Dutch addresses, places worldwide and coordinates.
- Light and dark mode.

<details>
<summary>Not tried, not done and known issues</summary>

- Esri and Cesium keys have not been tried with real keys.
- Intel Macs have not been tried.
- Tours made by Google Earth Pro itself have not been tried. Sound in tours is not played.
- Scripts in balloons are not run; the balloon says so.
- Dutch buildings: roofs show the aerial photo, walls have one plain colour (no open facade photos found). This uses a part of Cesium that it calls experimental.
- Very large filled areas can show a thin dark arc or short streaks near the edge of the globe.
- Made after 0.2.1 and not yet in a download: aerial photos on building roofs, the new logo and design with three layouts, Orbis' own icons and map markers, the altitude dial, the scale bar, full screen, place names, the route planner and windows you can drag.
- Routes need your own free openrouteservice key (Settings); your route points are sent to openrouteservice.
- Not planned: Street View, accounts, cloud sync, mobile and telemetry.

Details per part: [viewer](docs/phase-1.md), [opening KML](docs/phase-2.md), [editing](docs/phase-3.md), [measuring](docs/phase-4.md), [time slider](docs/phase-5.md), [releases](docs/phase-6.md), [tours](docs/phase-7.md).

</details>

<a id="build"></a>

<img src="docs/readme/head_build.svg" width="100%" alt="Build it yourself">

You need [Node.js](https://nodejs.org) 22 or newer, [Rust](https://rustup.rs) and:

- **macOS:** Xcode Command Line Tools (`xcode-select --install`)
- **Windows:** Microsoft C++ Build Tools and the WebView2 runtime

```bash
npm ci
```

```bash
npm run tauri build -- --no-bundle
```

The program is then `src-tauri/target/release/orbis` (`orbis.exe` on Windows). To make an installer, leave out `--no-bundle`.

<details>
<summary>Development and releases</summary>

```bash
npm run tauri dev
```

```bash
npm test
```

```bash
npm run lint
```

After changing dependencies, run `npm run notices` to refresh `THIRD-PARTY-NOTICES.txt`. Orbis is built with [Tauri 2](https://tauri.app), TypeScript, React, Vite and [CesiumJS](https://cesium.com/platform/cesiumjs/).

**Releases** are built on your own machines and uploaded by hand. Set the same version in `package.json` and `src-tauri/Cargo.toml`, then build on each system.

Windows (the installer is in `src-tauri/target/release/bundle/nsis/`):

```bash
npm run tauri build -- --bundles nsis
```

macOS, one file for Apple silicon and Intel (the `.dmg` is in `src-tauri/target/universal-apple-darwin/release/bundle/dmg/`):

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

```bash
npm run tauri build -- --target universal-apple-darwin --bundles dmg
```

On GitHub, under **Releases → Draft a new release**, choose the tag `v<version>`, attach both files and publish when ready.

**This page:** `python tools/make_readme.py`, then `python tools/check_readme.py`. New screenshots: see the top of `tools/capture_readme.mjs`.

</details>

<a id="data"></a>

<img src="docs/readme/head_data.svg" width="100%" alt="Data and licence">

[MIT](LICENSE) for the source code. The software built into the app is listed with its licences in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). The app shows the required attribution on screen. The data is not covered by this licence.

<details>
<summary>Data sources</summary>

| Data | Source | Licence |
|---|---|---|
| Logo | Earth picture from the example files of [three-globe](https://github.com/vasturiano/three-globe), presumably NASA imagery; coastlines from Natural Earth; lettering in Cinzel | NASA imagery not verified; public domain; SIL OFL |
| Dutch aerial photos | Beeldmateriaal.nl via PDOK | CC BY 4.0 |
| Dutch terrain and buildings | Kadaster, 3D Basisvoorziening | CC BY 4.0 |
| Dutch border (`src/geo/nl-boundary.json`) | PDOK bestuurlijke gebieden | CC BY 4.0 |
| World imagery | [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016) | CC BY 4.0 |
| Older world imagery | Esri World Imagery Wayback (only with your own Esri key) | Esri's terms; not verified for this use |
| World imagery with a key | Esri World Imagery | Esri's terms |
| World terrain with a token | Cesium World Terrain | Cesium ion's terms |
| Search | PDOK Locatieserver; OpenStreetMap Nominatim | not verified; ODbL |
| Place names | PDOK BRT; EOX overlay with OpenStreetMap data | CC BY 4.0; ODbL |
| Routes | openrouteservice by HeiGIT, OpenStreetMap data | CC BY-SA 4.0 |
| World terrain | Terrain Tiles by Mapzen on AWS | [per source](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |

More on sources, terms and height references: [docs/data-sources.md](docs/data-sources.md).

</details>

<img src="docs/readme/footer.svg" width="100%" alt="Orbis">
