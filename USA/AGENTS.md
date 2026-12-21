# USA tour map

Open `index.html` directly in Chrome. This is the only runtime file. Read the
[glossary](GLOSSARY.md) and [domain notes](docs/agents/domain.md) before changing game rules.
The [spec](.scratch/usa-tour-map/spec.md) numbers the 42 stories used in verification.

## Build and verify

Run from `USA/` with Python 3.11+, Node and system Chrome. The build and Python checks
use the standard library. Browser tests use Playwright. If needed, install it once outside
the repository with `npm install --prefix "$env:TEMP/usa-tour-deps" playwright`.
Point `NODE_PATH` to the installed modules. These checks and the build work offline.

```powershell
$env:NODE_PATH = "$env:TEMP/usa-tour-deps/node_modules"
python tests/geometry.py
python scripts/validate_content.py
python build.py
node tests/verify-all.cjs
```

Keep the generated `index.html` in sync with source changes. The runner tests the file on
disk and fails on stale profile or polygon data, unexpected assets, size ≥ 4,000,000 bytes,
runtime errors or network requests. It also runs every component suite. To isolate a failure
after rebuilding, run the corresponding command.

```powershell
node tests/map.cjs
node tests/profile.cjs
node tests/stamps.cjs
node tests/mascot.cjs
node tests/quiz.cjs
node tests/a11y-touch.cjs
```

Use `tests/offline.cjs` for new journeys. Check editorial English, original artwork and
visual quality by hand alongside the automated language, SVG and interaction checks.

## Architecture

Edit `src/` and `data/`. The build embeds both JSON files and the HTML fragments into
`src/index.html`. Keep all scripts, styles and SVG in the output. Use system fonts and
WebAudio so the game works from a local file without downloads.

- The shell owns the SVG camera, projection, hover, selection, 3D extruded state relief plinth,
  51 per-state 3D isometric scenic landmark dioramas (rendered in non-interactive `#relief-3d` and
  `#landmark-3d` layers without reordering `#land` or obscuring `#markers`), and the `3D` tabletop
  perspective toggle. The profile fragment renders the 6-tab submenu (`Attractions`, `Specialties`,
  `Transport`, `Landscapes`, `Natural resources`, `Universities`), 3D-tilt postcard illustrations,
  featured `3D Landmark` badge, city markers and cards.
- Stamps listens to selection. Quiz reads profiles and outlines. Pip reacts to game events
  and provides synthesized sound. Keep these interactions on the shared window events
  described in the domain notes.

## Boundary data

`data/map.json` contains simplified outer rings derived from [GADM 4.1 USA ADM1](https://gadm.org/).
Review [GADM terms](https://gadm.org/license.html) before redistribution or commercial use.
To refresh, run `python geometry.py` with network access, or supply a local
`gadm41_USA_1.json.zip` as the first argument. Then validate and rebuild as above.
