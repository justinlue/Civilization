# Western Europe tour map

Open `index.html` directly in Chrome. This is the only runtime file. Read the
[glossary](GLOSSARY.md) and [domain notes](docs/agents/domain.md) before changing game rules.
The [spec](.scratch/western-europe-tour-map/spec.md) numbers the 42 stories used in verification.

## Build and verify

Run from `WesternEurope/` with Python 3.11+, Node and system Chrome. The build and Python checks
use the standard library. Browser tests use Playwright. If needed, install it once outside
the repository with `npm install --prefix "$env:TEMP/usa-tour-deps" playwright`.
Point `NODE_PATH` to the installed modules. These checks and the build work offline.

```powershell
$env:NODE_PATH = "$env:TEMP/usa-tour-deps/node_modules"
python tests/geometry.py
python scripts/validate_content.py
python tests/validate_content_test.py
python build.py
node tests/verify-all.cjs
```

Pass a local GADM 4.1 directory to `python tests/geometry.py path/to/gadm_dir` to cross-check
merged areas directly against source archives offline.

Keep the generated `index.html` in sync with source changes. `build.py` strictly validates all
54 Destinations and requires all four component fragments before writing `index.html`.
`tests/verify-all.cjs` checks the file on disk and fails on stale source or JSON data,
unexpected assets or external URLs, size ≥ 4,000,000 bytes, runtime errors or network requests,
and then runs every component suite across all 42 stories. To isolate a failure after rebuilding,
run the corresponding suite directly:

```powershell
node tests/map.cjs
node tests/profile.cjs
node tests/stamps.cjs
node tests/mascot.cjs
node tests/quiz.cjs
node tests/a11y-touch.cjs
```

Use `tests/offline.cjs` for new journeys. Check British English editorial style, factual
accuracy, original artwork, audio auditioning and physical-device touch feel by hand alongside
the automated language, geometry, SVG and interaction checks.

## Architecture

Edit `src/` and `data/`. `build.py` validates `data/destinations.json`, embeds both JSON files
and all four HTML fragments (`profile.html`, `stamps.html`, `mascot.html`, `quiz.html`) into
`src/index.html`, and writes the single offline `index.html`. Keep all scripts, styles and SVG
inline. Use system fonts and WebAudio so the game runs from a local file without downloads.

- **Map shell (`src/index.html`)** owns the SVG camera, Web Mercator projection, Monaco Inset,
  Brussels callout and zoom-aware hit pads for small Destinations, hover tooltips, selection,
  raised 3D extruded relief plinth (`#relief-3d` with `fill-rule: evenodd`), 35 original 3D
  landmark diorama drawings (`#landmark-3d`, driven by `landmark` metadata in
  `data/destinations.json` with bespoke icons for the Eiffel Tower, Big Ben, the Atomium and
  Kinderdijk Windmills, rendered below `#markers` without reordering `#land`), and the `3D`
  tabletop perspective toggle.
- **Profile (`src/profile.html`)** renders the 6-tab Profile submenu (`Attractions`,
  `Specialties`, `Transport`, `Landscapes`, `Natural resources`, `Universities`), 324 distinct
  inline SVG postcards (`54 × 6`) with gentle 3D hover tilt, the `3D Landmark` badge, official
  Local names with BCP-47 `lang` attributes, Unicode-aware Lookup links, Popular city markers
  and City cards, and the expandable mobile Bottom sheet.
- **Stamp rally (`src/stamps.html`)** listens to selection, tracks all 54 Destinations
  (`n / 54`), animates Stamp awards, confirms resets and presents the Completion certificate
  at `54 / 54`.
- **Mascot & sound (`src/mascot.html`)** provides Tilly the red fox (with travel scarf, rail
  satchel and seven mood expressions), sparkle effects and gesture-gated WebAudio sound effects
  with a persistent Mute toggle.
- **Quiz (`src/quiz.html`)** runs ten-question rounds across outlines, Capitals or Main cities,
  and Specialties, emitting `tour:answer` for Tilly and sound while tracking the saved Best score.
- Keep cross-component coordination on the shared `tour:*` window events documented in
  [domain notes](docs/agents/domain.md).

## Boundary data

`data/map.json` contains topology-preserving simplified rings derived from eight
[GADM 4.1](https://gadm.org/) datasets: `FRA_1`, `NLD_1`, `BEL_2`, `LUX_1`, `GBR_1`, `GBR_2`,
`IRL_1` and `MCO_0`. Review [GADM terms](https://gadm.org/license.html) before redistribution
or commercial use.

To refresh `data/map.json`, run `python geometry.py` with network access, or supply a local
directory containing the eight `gadm41_*.json.zip` archives as the first argument
(`python geometry.py path/to/local/gadm_dir`). Then run `tests/geometry.py`,
`scripts/validate_content.py`, `build.py` and `tests/verify-all.cjs`.
