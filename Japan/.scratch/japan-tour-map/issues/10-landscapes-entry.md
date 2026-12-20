# 10: Landscapes entry for all 47 Prefectures

**What to build:** Every one of the 47 Prefectures has a Landscapes Submenu entry with a short description, 2–3 named landscapes and its own original inline-SVG illustration. The entry appears alongside the existing entries in the Profile submenu. The content validator rejects any Prefecture missing a complete Landscapes entry or containing placeholder text, and browser tests confirm it renders.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] All 47 Prefectures have a Landscapes entry with a description and 2–3 named landscapes
- [x] Each Landscapes entry displays an original inline-SVG illustration and renders in the Profile submenu
- [x] Validator fails on any missing, empty or placeholder Landscapes content
- [x] Profile tests pass with zero external assets and no visible regression to other entries

## Comments

Added factual `landscapes` entries (description + 3 named landscapes) for all 47 prefectures, inline SVG template with per-prefecture motif and palette, validator checks and unit tests, and `profile-test.cjs` coverage. Review fixes replaced the 7 `spots`↔`landscapes.items` overlaps with distinct factual landscapes and consolidated validation helpers. See `d64b405` and `86810e5`.
