# 05: United Kingdom content

**What to build:** Complete, validated profiles for the 12 UK Destinations, including landmark names and Lookup terms.

**Blocked by:** 02

**Status:** resolved

- [x] All 12 profiles pass validation
- [x] The eight English regions outside London show a Main city and never call it a capital
- [x] The city is named Derry/Londonderry, and wording on borders is neutral
- [x] Facts, city coordinates and British English have been reviewed

## Comments

Implemented in `d395248` (merged in `05e12ac`) and verified alongside all 54 Destinations after code review (`a9334d9`) with `python scripts/validate_content.py` (54/54), `python tests/validate_content_test.py`, and `node tests/profile.cjs`.
