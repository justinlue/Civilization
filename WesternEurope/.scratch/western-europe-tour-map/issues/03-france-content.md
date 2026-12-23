# 03: France content

**What to build:** Complete, validated profiles for the 13 French Destinations, including landmark names and Lookup terms.

**Blocked by:** 02

**Status:** resolved

- [x] All 13 profiles pass validation
- [x] Capitals are the official regional prefectures
- [x] Facts, city coordinates and British English have been reviewed

## Comments

Implemented in `0e5acb9` (merged in `9c4d7ba`) and refined after code review in `17118d5` (merged in `a9334d9`) to replace the leaking `FR-BFC` specialty (`Comté cheese` -> `Morbier ash-veined cheese`) and pan-national `FR-IDF` specialty (`Traditional baguette` -> `Gâtinais forest honey`). Verified with `python scripts/validate_content.py` (54/54), `python tests/validate_content_test.py`, and `node tests/profile.cjs`.
