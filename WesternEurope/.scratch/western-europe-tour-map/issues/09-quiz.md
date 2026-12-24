# 09: Quiz

**What to build:** A ten-question Quiz uses outlines, Capitals or Main cities, and Specialties, with four choices, instant feedback, Tilly's reactions and a saved Best score.

**Blocked by:** 03, 04, 05, 07

**Status:** resolved

- [x] No clue contains its answer's name, and each clue fits exactly one Destination
- [x] The nine Destinations listed in the spec never get a Capital clue
- [x] Destinations without a Capital are asked about by Main city
- [x] Best score survives a reload
- [x] The offline quiz suite passes

## Comments

Implemented in `12e55a4` (merged in `84cac63`) and deduplicated test helpers after code review in `2be8873` (`f00aa26`). Verified via `node WesternEurope/tests/quiz.cjs` and `verify-all.cjs`, including 57 deterministic audit rounds (570 UI questions) confirming all 33 eligible Capitals, all 12 Main cities, 0 Capital clues for the 9 excluded Destinations, zero clue name/token leaks, `evenodd` outlines, Tilly reactions, and `western-europe-tour.bestScore` persistence + `SecurityError` in-memory fallback.
