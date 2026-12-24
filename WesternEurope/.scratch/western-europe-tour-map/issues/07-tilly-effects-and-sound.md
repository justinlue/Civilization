# 07: Tilly, effects and sound

**What to build:** Tilly the fox reacts in speech bubbles to hovers, visits, Stamps and completion, with sparkles and synthesised sounds that can be muted.

**Blocked by:** 06

**Status:** resolved

- [x] Tilly is original inline SVG with a travel scarf and rail satchel
- [x] Reactions match each game event
- [x] Sound starts only after a player gesture, and the mute setting is remembered
- [x] Reduced motion is respected
- [x] The offline mascot suite passes

## Comments

Implemented in `2683164` (merged in `7c28eef`). Original Tilly the red fox inline SVG (`data-part="tail"`, `"scarf"`, `"satchel"`) with 7 moods, `WeakSet` deduplication of `tour:stamp` vs `tour:select`, sparkles respecting `prefers-reduced-motion`, gesture-gated WebAudio with 5 distinct melodies, and `western-europe-tour.muted` persistence + in-memory fallback. Verified via `node WesternEurope/tests/mascot.cjs` and `node WesternEurope/tests/verify-all.cjs` (`f00aa26`).
