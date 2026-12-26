# Phase 6: release

## What there is

- `CI` workflow: lint, tests and web build on every push to `main` and on pull requests.
- `Release` workflow: a universal macOS `.dmg` and a Windows setup `.exe`, started by hand or by a `v*` tag. A tag also makes a draft release; publishing it is a manual step.
- Version 0.1.0. macOS builds get an ad-hoc signature, which Apple silicon needs for downloaded apps; Gatekeeper still asks for **Open Anyway**.
- `THIRD-PARTY-NOTICES.txt`, made by `npm run notices`, is installed with the app.
- README with screenshots, installation, first use and data credits.

## Checked (Windows, 2026-12-26)

The Windows installer builds (about 9.5 MB); the built program opens a KML file given to it and shows PDOK imagery, 3D buildings and the time slider. Tests, lint and cargo tests pass.

## Not checked

- Neither workflow has been seen running.
- The installer has not been installed; file association from an installed copy is untried.
- The macOS `.dmg`.

## Before publishing a release or making the repository public

- Esri: whether their terms allow showing Wayback tiles this way has not been verified. Orbis only offers it with the user's own Esri key.
- GitHub Actions uses up minutes on a private repository, macOS at a higher rate.
