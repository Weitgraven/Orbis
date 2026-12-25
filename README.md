# Orbis

An open-source desktop 3D globe for macOS and Windows, built around opening, organising, editing and saving KML/KMZ files.

**Status: early development (phase 0).** The app currently shows the globe with terrain, aerial photos and Dutch 3D buildings, and can run a benchmark. **KML/KMZ support is not built yet.** It has been tested on Windows only; macOS is next.

## What works now

- 3D globe with terrain
- Netherlands: PDOK aerial photos (8 cm), terrain and 3D buildings
- Elsewhere: Sentinel-2 cloudless imagery (2016) and open terrain tiles
- No accounts or API keys needed
- Built-in benchmark for frame rate and memory

## Planned

| Phase | Content |
|---|---|
| 1 | Viewer: search, layers, status bar, navigation |
| 2 | Opening and showing KML/KMZ |
| 3 | Creating, editing and saving KML/KMZ |
| 4 | Measuring distance and area |
| 5 | Time slider for historical imagery |
| 6 | Release builds |
| 7 | Optional: offline use, tours, 3D cities |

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

There are no prebuilt downloads yet.

## Development

```bash
npm test
```

```bash
npm run lint
```

Built with [Tauri 2](https://tauri.app), TypeScript, React, Vite and [CesiumJS](https://cesium.com/platform/cesiumjs/).

- [Data sources, terms and height references](docs/data-sources.md)
- [Phase 0 measurements and known faults](docs/phase-0.md)

## Data and attribution

The app shows the required attribution on screen. The data is not covered by this repository's license.

| Data | Source | License |
|---|---|---|
| Dutch aerial photos | Beeldmateriaal.nl via PDOK | CC BY 4.0 |
| Dutch terrain and buildings | Kadaster, 3D Basisvoorziening | CC BY 4.0 |
| Dutch border (`src/geo/nl-boundary.json`) | PDOK bestuurlijke gebieden | CC BY 4.0 |
| World imagery | [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016) | CC BY 4.0 |
| World terrain | Terrain Tiles by Mapzen on AWS | [per source](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |

## License

[MIT](LICENSE) for the source code.
