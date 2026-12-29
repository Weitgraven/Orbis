# Orbis

An open-source desktop 3D globe for macOS and Windows, built around opening, organising, editing and saving KML/KMZ files.

**Status: version 0.1.0, early.** KML/KMZ files can be opened, viewed, edited and saved. Tested on Windows and macOS; keep a copy of files you care about.

![Utrecht with a KML file open: Dutch aerial photos, 3D buildings, a path and a polygon](docs/screenshots/utrecht.jpg)

![The time slider showing the aerial photos of 2016](docs/screenshots/time-slider.jpg)

## What works now

- Opening and showing KML and KMZ files (see [phase 2](docs/phase-2.md) for what is covered)
- Creating and editing placemarks, paths, polygons and image overlays, My Places, saving (see [phase 3](docs/phase-3.md))
- Measuring lines, paths, areas and circles, with an elevation profile (see [phase 4](docs/phase-4.md))
- Playing tours in KML/KMZ files (not in release 0.1.0 yet; see [phase 7](docs/phase-7.md))
- A time slider for older imagery and for timed KML items (see [phase 5](docs/phase-5.md))
- 3D globe with terrain; Dutch aerial photos (8 cm), terrain and 3D buildings from PDOK
- Sentinel-2 cloudless imagery (2016) and open terrain elsewhere, with no account or key
- Optional own keys for Esri World Imagery and Cesium World Terrain (not yet tried with real keys)
- Search for Dutch addresses, places worldwide and coordinates
- Layers panel, status bar, light and dark mode, Earth Pro style navigation

## Install

Download from the [latest release](https://github.com/Weitgraven/Orbis/releases/latest):

- **macOS** (Apple silicon and Intel): `Orbis_<version>_universal.dmg`
- **Windows** (64-bit): `Orbis_<version>_x64-setup.exe`

The builds are not signed by a paid developer account, so both systems warn about them the first time.

**macOS:** open the `.dmg` and drag Orbis to Applications. Open it once; macOS refuses. Then go to **System Settings → Privacy & Security**, scroll to **Security** and click **Open Anyway** (the button stays for about an hour; see [Apple's guide](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)).

**Windows:** run the setup file. When SmartScreen says "Windows protected your PC", choose **More info → Run anyway**.

## First use

- Open a KML or KMZ file with **Open…**, by dropping it on the window, or by double-clicking it.
- Drag pans, scroll zooms, middle-drag or Shift-drag tilts and rotates, **N** turns north up, **R** resets the view.
- No key is needed. Under **Settings** you can add your own [Esri](https://location.arcgis.com) key (sharper world imagery and older imagery) and [Cesium ion](https://ion.cesium.com) token (world terrain). They are stored in the system keychain.

## Build and run

You need [Node.js](https://nodejs.org) 22 or newer, [Rust](https://rustup.rs) and:

- **macOS:** Xcode Command Line Tools (`xcode-select --install`)
- **Windows:** Microsoft C++ Build Tools and the WebView2 runtime

```bash
npm ci
```

```bash
npm run tauri build -- --no-bundle
```

The program is then `src-tauri/target/release/orbis` (`orbis.exe` on Windows). For development, use `npm run tauri dev`.

To make an installer, leave out `--no-bundle`.

### Releases

Releases are built on your own machines and uploaded by hand. Set the same version in `package.json` and `src-tauri/Cargo.toml`, then build on each system.

Windows:

```bash
npm run tauri build -- --bundles nsis
```

The installer is in `src-tauri/target/release/bundle/nsis/`.

macOS (one file for Apple silicon and Intel):

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

```bash
npm run tauri build -- --target universal-apple-darwin --bundles dmg
```

The `.dmg` is in `src-tauri/target/universal-apple-darwin/release/bundle/dmg/`.

On GitHub, under **Releases → Draft a new release**, choose the tag `v<version>`, attach both files and publish when ready.

## Development

```bash
npm test
```

```bash
npm run lint
```

After changing dependencies, run `npm run notices` to refresh `THIRD-PARTY-NOTICES.txt`.

Built with [Tauri 2](https://tauri.app), TypeScript, React, Vite and [CesiumJS](https://cesium.com/platform/cesiumjs/).

- [Data sources, terms and height references](docs/data-sources.md)
- Notes per phase: [0](docs/phase-0.md), [1](docs/phase-1.md), [2](docs/phase-2.md), [3](docs/phase-3.md), [4](docs/phase-4.md), [5](docs/phase-5.md), [6](docs/phase-6.md)

## Data and attribution

The app shows the required attribution on screen. The data is not covered by this repository's license.

| Data | Source | License |
|---|---|---|
| Dutch aerial photos | Beeldmateriaal.nl via PDOK | CC BY 4.0 |
| Dutch terrain and buildings | Kadaster, 3D Basisvoorziening | CC BY 4.0 |
| Dutch border (`src/geo/nl-boundary.json`) | PDOK bestuurlijke gebieden | CC BY 4.0 |
| World imagery | [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016) | CC BY 4.0 |
| Older world imagery | Esri World Imagery Wayback (only with your own Esri key) | Esri's terms; not verified for this use |
| World imagery with a key | Esri World Imagery | Esri's terms |
| World terrain with a token | Cesium World Terrain | Cesium ion's terms |
| Search | PDOK Locatieserver; OpenStreetMap Nominatim | not verified; ODbL |
| World terrain | Terrain Tiles by Mapzen on AWS | [per source](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |

## License

[MIT](LICENSE) for the source code. The software built into the app is listed with its licenses in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
