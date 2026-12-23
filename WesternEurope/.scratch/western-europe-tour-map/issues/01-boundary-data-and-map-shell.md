# 01: Boundary data and interactive map

**What to build:** A self-contained page shows all 54 Destinations on a zoomable, pannable map, coloured by Country with a legend. Monaco sits in an Inset linked to its true position. The boundary script applies every repair listed in the spec, including building the nine English regions.

**Blocked by:** None

**Status:** resolved

- [x] The map has 54 Destinations with the Country counts in the spec
- [x] Merged outlines are closed, cover the same area as their source units, and leave no visible gaps beside neighbours
- [x] Hover, select, fly-to, zoom, pan, pinch, double-click and reset work on the Main map and the Inset
- [x] Short labels appear by zoom level without overlapping; Brussels and Monaco are easy to select
- [x] Geometry checks and the offline map suite pass

## Comments

Implemented in `006cbd8` (merged in `9830e6d`) and refined after code review in `17118d5` (merged in `a9334d9`) to add Country-qualified map labels (`Limburg (NL)`, `Limburg (BE)`, `Lux. (BE)`), clickable Brussels leader line, and zoom-adaptive small-Destination hit targets. Verified on `codex/western-europe-tour-map` with `python tests/geometry.py` (54 destinations, 193 rings, exact shared-border topology) and `node tests/map.cjs`.
