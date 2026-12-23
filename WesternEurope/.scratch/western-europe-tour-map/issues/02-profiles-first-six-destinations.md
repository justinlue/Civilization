# 02: Profiles, with Ireland, Luxembourg and Monaco

**What to build:** Selecting a Destination opens its complete profile: Local names, six Submenu entries with illustrations, city markers, City cards and Lookup links. The content format and validator are finished and proven on six Destinations: the four Irish provinces, Luxembourg and Monaco.

**Blocked by:** 01

**Status:** resolved

- [x] The six profiles are complete and pass validation
- [x] Capital and Main city are labelled correctly, and Monte Carlo is labelled as a district
- [x] Local names carry language codes and appear only where they differ from English
- [x] Lookup links meet the existing contract, including beside accented letters
- [x] The validator rejects each kind of bad data named in the spec, and reports Destinations still missing content
- [x] Text can be selected and copied, and the offline profile suite passes

## Comments

Implemented in `7b6e10c` (merged in `27bc54f`) and refined after code review in `17118d5` (merged in `a9334d9`) to tighten Destination-level official local language checks, distinctive-token Specialty leak detection, Leinster specialty uniqueness, and `#dest-country` / `cityKind` helpers. Verified with `python scripts/validate_content.py`, `python tests/validate_content_test.py` (20 tests OK), and `node tests/profile.cjs` (including unmodified `tests/lookup.cjs`).
