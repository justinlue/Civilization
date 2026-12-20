# 01: Interactive USA map shell

**What to build:** A single self-contained app presents a zoomable, pannable vector map of all 50 states plus Washington, D.C., derived offline from GADM USA ADM1 with Alaska and Hawaii in framed insets. States are colour-grouped by the 4 Census regions with a legend. Hovering highlights a State and shows a tooltip; clicking selects it and flies the viewport to frame it; wheel/double-click zoom, drag pan, pinch and reset-view controls work. Geometry validation and offline browser map tests pass.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The map shows 50 States plus D.C. across Mainland, Alaska and Hawaii inset views, with the 4-region legend
- [x] Hover highlight/tooltip, click select/fly-to, zoom, pan, double-click and reset controls work
- [x] Insets are interactive like the Mainland
- [x] Geometry validation and offline map tests pass with zero network requests and under the ~4 MB budget

## Comments

Geometry validation and offline Chrome map tests passed for all 51 destinations, including the Alaska and Hawaii insets. The rebuilt page is 689,701 bytes. See 628707f and 8b1723c.
