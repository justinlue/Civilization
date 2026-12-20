# 11: Natural resources entry for all 47 Prefectures

**What to build:** Every one of the 47 Prefectures has a Natural resources Submenu entry with a short description, 2–3 named natural resources and its own original inline-SVG illustration. The entry appears alongside the existing entries in the Profile submenu. The content validator rejects any Prefecture missing a complete Natural resources entry or containing placeholder text, and browser tests confirm it renders.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] All 47 Prefectures have a Natural resources entry with a description and 2–3 named natural resources
- [x] Each Natural resources entry displays an original inline-SVG illustration and renders in the Profile submenu
- [x] Validator fails on any missing, empty or placeholder Natural resources content
- [x] Profile tests pass with zero external assets and no visible regression to other entries

## Comments

Added factual `naturalResources` entries (description + 3 named natural resources) for all 47 prefectures, inline SVG template with per-prefecture motif and palette, validator checks and unit tests, and `profile-test.cjs` coverage. Review fixes differentiated `okayama` vs `miyazaki` solar phrasing and consolidated validation helpers. See `8252d2f`, `ce4c694`, and `86810e5`.
