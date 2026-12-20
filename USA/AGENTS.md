# USA tour map

Open `index.html` directly in Chrome. This is the only runtime file. Edit the source in
`src/` and `data/`, rebuild, then keep the generated file in sync with those sources.

From `USA/`, use Python 3.11+ and Node with Playwright installed outside the project.
Point `NODE_PATH` at the external `node_modules`. Browser suites use installed Chrome
offline and should fail on runtime errors or any non-file requests.

```powershell
python tests/geometry.py
python scripts/validate_content.py
python build.py
node tests/map.cjs
node tests/profile.cjs
node tests/stamps.cjs
node tests/mascot.cjs
```

Run the relevant component suites in `tests/` after rebuilding. Keep the HTML under
4 MB. The build embeds the map, profiles and any present profile, stamps and mascot
fragments into the shell. No network access or package installation is needed to build.

## Quiz feedback

Dispatch `window.dispatchEvent(new CustomEvent('tour:answer', {detail:{correct}}))`
once per submitted answer. Use a boolean for `correct`. Pip supplies the reaction and
sound. Loading saved progress should never dispatch an answer or award a new stamp.

## Boundary data

`data/map.json` contains simplified outer rings derived from [GADM 4.1 USA ADM1](https://gadm.org/).
Review [GADM terms](https://gadm.org/license.html) before redistribution or commercial use.
To refresh, run `python geometry.py` with network access, or supply a local
`gadm41_USA_1.json.zip` as the first argument. Then validate and rebuild as above.

Rings use longitude then latitude, with Alaska unwrapped across the date line. The map
and city markers share `tour.project(id, lat, lon)` in the common SVG coordinate space.
