# Phase 0: spike results

## Run it on a Mac

Needed once: Xcode Command Line Tools, Rust and Node 22 or newer.

```bash
xcode-select --install
```

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

Install Node from <https://nodejs.org>, open a new terminal, and go to the project folder. Then:

```bash
npm ci
```

```bash
npm run tauri build -- --no-bundle
```

```bash
ORBIS_BENCH=10 ./src-tauri/target/release/orbis
```

The app flies its route for 10 minutes, saves `orbis-benchmark-macos-*.json` to Downloads and quits. Keep the window in front, on mains power. Send that file back.

While it runs, also note: does it stutter, does the fan spin up, and what Activity Monitor shows for memory near the start and near the end (processes named Orbis and "Orbis Web Content").

To just look around: run `./src-tauri/target/release/orbis`.

## Pass marks (both systems)

| Measure | Pass |
|---|---|
| Typical frame rate in flight | at least 50 fps |
| Slowest 5% of frames | 33 ms or less |
| 10-minute run | no crash or lost graphics, memory levels off |
| Building height error | 1 m or less |

## Windows (RTX 3080, WebView2, 144 Hz, 1440 x 900)

10-minute run, 6 laps, 101,348 frames:

| Measure | Result | Pass |
|---|---|---|
| Typical frame rate | 145 fps (the screen's limit) | yes |
| Slowest 5% / 1% of frames | 7.1 ms / 7.1 ms | yes |
| Worst single frame | 236 ms | - |
| Lost graphics context, render errors | 0, 0 | yes |
| Building memory | rises to about 535 MB, then stays there | yes |
| JavaScript memory | moves between 170 and 500 MB, no steady climb | yes |

This is a fast desktop GPU; it says nothing about the Mac.

## macOS (MacBook Pro M3 Pro, WKWebView, macOS 27.2.1, 1440 x 872 at 2x)

10-minute run on mains power, 6 laps, 41,767 frames ([data](benchmarks/orbis-benchmark-macos-1798234638.json)):

| Measure | Result | Pass |
|---|---|---|
| Typical frame rate | 58.8 fps (at the 60 fps limit of the web view) | yes |
| Slowest 5% / 1% of frames | 21 ms / 30 ms | yes |
| Worst single frame | 825 ms (lap 1, zoomed out over Europe) | - |
| Lost graphics context, render errors | 0, 0 | yes |
| Building memory | rises to about 536 MB, then stays there | yes |
| Process memory | levels off, see below | yes |

Process memory, sampled with `footprint` every 30 seconds (WebKit does not report JavaScript memory):

| Process | First sample | Peak | From minute 2 to the end |
|---|---|---|---|
| Web content | 1.2 GB | 1.7 GB | 1.5 - 1.6 GB, no climb |
| GPU | 0.87 GB | 0.88 GB | 0.79 - 0.88 GB |
| orbis | 25 MB | 25 MB | 24 MB |

Stutters: the Vaalserberg border leg had a frame of 276 - 641 ms on every lap (slowest 1% there: 50 - 91 ms). Lap 1 also had single frames of 732 ms (Utrecht) and 825 ms (Europe) while data loaded for the first time.

What the owner noticed: no stutter and no fan noise. The single-frame spikes above were measured but not noticed.

The building height check was not repeated on the Mac.

## Heights

`npm run height-check`: lowest point of each building against the PDOK terrain under it, 794 buildings at 20 places.

- Median -0.16 m (bases slightly below ground), median absolute error 0.16 m
- 95% within 1.05 m, worst 8.64 m (the outliers have not been investigated)

## Known faults

- **Step at the border in hilly, wooded areas.** Inside NL the terrain is bare ground (PDOK); outside it is a surface model that includes trees and roofs. Measured at Dutch points next to the border, world minus PDOK: median 0.6-0.7 m in flat areas, 5.2 m at the Vaalserberg (max 13.5 m). Proposed fix in phase 1: outside NL, offset the world heights to match PDOK at the border and fade that offset out over a few hundred metres. A Cesium ion token (bare-earth terrain) may reduce the step; not tested.
- **White patches over open water** (IJsselmeer) when zoomed far out, apparently where the PDOK photos have no data. To fix in phase 1.
- **Colour jump at the border:** PDOK 8 cm photos next to Sentinel-2 at 10 m.
- **Stutters while new areas load:** single frames up to about 175 ms near the border.
- **The world terrain flattens everything below sea level** outside the Netherlands to sea level.

## Recommendation: stay with Tauri

Both systems meet the frame-rate and stability pass marks, so the condition for proposing Electron (unstable or clearly not smooth on macOS) is not met. Electron was not built or measured.

Open points:

- **Retina resolution is untested.** The Mac run rendered 1440 x 872 on a 2x screen, so a quarter of the physical pixels (CesiumJS default). Rendering at full resolution will cost frame time; measure it in phase 1 before choosing a default.
- **Border stutters are worse on the Mac:** 276 - 641 ms on every lap, against 236 ms worst on Windows. Probably our own border-tile work; not verified. To fix in phase 1.
- **Memory on the Mac** is about 2.5 GB across the web content and GPU processes. Stable, but heavy for a Mac with 8 GB.
- **Not tested:** Intel Macs, older macOS versions.
