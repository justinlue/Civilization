# 04: Netherlands and Belgium content

**What to build:** Complete, validated profiles for the 12 Dutch and 11 Belgian Destinations, including landmark names and Lookup terms.

**Blocked by:** 02

**Status:** resolved

- [x] All 23 profiles pass validation
- [x] The two Limburgs and the Belgian province of Luxembourg use their Country-qualified names everywhere
- [x] Official Capitals are used even when less famous, such as Haarlem for North Holland
- [x] Facts, city coordinates and British English have been reviewed

## Comments

Implemented in `445c1e2` (merged in `27e299c`) and refined after code review in `17118d5` (merged in `a9334d9`) to add Country-qualified map labels (`Limburg (NL)`, `Limburg (BE)`) and replace overlapping `NL-NH` specialties (`Stroopwafel`, `Alkmaar gouda`) with `Beemster polder cheese` and `Ossenworst spiced beef sausage`. Verified with `python scripts/validate_content.py` (54/54), `python tests/validate_content_test.py`, `node tests/map.cjs`, and `node tests/profile.cjs`.
