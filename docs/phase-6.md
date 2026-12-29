# Phase 6: release

## What there is

- `CI` workflow: lint, tests and web build on every push to `main` and on pull requests.
- Installers are built on the owner's own PC and Mac and uploaded to a GitHub release by hand (see the README). A release workflow was tried and removed on 2026-12-26: its macOS job was never picked up by a GitHub runner, and the owner prefers local builds.
- Version 0.1.0. macOS builds get an ad-hoc signature, which Apple silicon needs for downloaded apps; Gatekeeper still asks for **Open Anyway**.
- `THIRD-PARTY-NOTICES.txt`, made by `npm run notices`, is installed with the app.
- README with screenshots, installation, first use and data credits.

## Checked (Windows, 2026-12-26)

The Windows installer builds (about 9.5 MB); the built program opens a KML file given to it and shows PDOK imagery, 3D buildings and the time slider. Tests, lint and cargo tests pass. The CI workflow ran green on GitHub.

## Not checked

- The installer has not been installed; file association from an installed copy is untried.
- The macOS `.dmg`.

## Before publishing a release or making the repository public

- Esri: whether their terms allow showing Wayback tiles this way has not been verified. Orbis only offers it with the user's own Esri key.

## macOS results (2026-12-26, commit 0696fea)

193 tests and lint pass. `Orbis_0.1.0_universal.dmg` (22 MB) builds with `--target universal-apple-darwin --bundles dmg`. Driven by the Mac chat.

- The app from the `.dmg`, copied to Applications, holds both `x86_64` and `arm64`, passes `codesign --verify` (ad-hoc), and ships `LICENSE.txt` and `THIRD-PARTY-NOTICES.txt`.
- The installed app starts, opens a KML handed to it, and still shows My Places.
- Orbis is registered for `.kml` and `.kmz`, but where Google Earth Pro is installed that stays the default, so a plain double-click opens Earth. Choose Orbis with Finder, Get Info, Open with, Change All.

Not tested: an actual double-click in Finder; the Gatekeeper **Open Anyway** step (a locally built `.dmg` is not quarantined); the Intel half on an Intel Mac; whether a stored key survives (no key is stored on this Mac). With an ad-hoc signature macOS may ask for keychain access again after an update.

## macOS results for 0.2.0 (2026-12-29, commit a851d5f)

211 tests and lint pass. `Orbis_0.2.0_universal.dmg` (22.7 MB, SHA-256 `596a6c25a4b67b91800e00e8260cf260d5ba5e03236f1fee82b31ce0075595be`) holds `x86_64` and `arm64`, passes `codesign --verify` (ad-hoc) and ships the licence and notices. The app copied from it to Applications starts and plays `tests/fixtures/tour.kml` to the end.

Not tested: the Intel half on an Intel Mac, the Gatekeeper **Open Anyway** step, a stored key after the update.
