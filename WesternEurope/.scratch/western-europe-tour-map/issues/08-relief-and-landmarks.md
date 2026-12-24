# 08: 3D relief and landmarks

**What to build:** The selected Destination rises as a 3D relief with its named landmark, and a 3D button tilts the map. About 30 original drawings cover all 54 Destinations.

**Blocked by:** 02

**Status:** resolved

- [x] Every Destination has a named landmark and a suitable drawing
- [x] The Eiffel Tower, Big Ben, the Atomium and Kinderdijk's windmills have their own drawings
- [x] City markers stay visible and keyboard order is unchanged
- [x] The relief works for Monaco's Inset and for Destinations made of many islands
- [x] Artwork has been reviewed by eye on small and large Destinations

## Comments

Implemented in `ae39d75` (merged in `cf60128`) and cleaned up dead CSS after code review in `2be8873` (`f00aa26`). Built `evenodd` `#relief-3d` plinths (preserving `BE-VBR`'s Brussels enclave hole, multi-island `GB-SCT`/`NL-ZE`, and Monaco Inset `MC`), 35 original recolourable `#landmark-3d` drawings covering all 54 Destinations (including dedicated `eiffel_tower`, `big_ben`, `atomium`, `kinderdijk_windmills`), and the `#tilt3d` tabletop toggle without obscuring `#markers` or reordering `#land`. Reviewed by eye via 23 Playwright screenshots (2D/3D across small and large Destinations + full 35-type gallery), adding bounded pin-clearance nudging and sharpening `monument`, `atomium`, `arch_station`, and `sea_cliffs`. Verified via `node WesternEurope/tests/map.cjs` and `verify-all.cjs`.
