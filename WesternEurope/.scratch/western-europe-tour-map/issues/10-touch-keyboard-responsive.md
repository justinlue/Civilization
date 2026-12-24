# 10: Touch, keyboard and small screens

**What to build:** The whole game works by keyboard, touch and screen reader. On phones the profile is a Bottom sheet.

**Blocked by:** 07, 08, 09

**Status:** resolved

- [x] Every action can be reached by keyboard with visible focus and sensible focus return
- [x] The submenu is announced as tabs, and Local names as their own language
- [x] Map gestures, the Bottom sheet and Lookup links work by touch
- [x] The tall map, legend and Inset fit both phone and desktop screens
- [x] The offline a11y-touch suite passes

## Comments

Implemented in `a20c7eb` (merged in `abaa03f`) and simplified to the USA-parity fixed `45vh` mobile Bottom sheet after code review in `2be8873` (`f00aa26`). Added `:focus-visible` outlines, guarded modal/profile/city focus return, mobile `#controls` North Sea positioning clear of Monaco Inset & Corsica, touch ghost-click suppression, and `WesternEurope/tests/a11y-touch.cjs` covering keyboard navigation, ARIA tabs, all 8 official `<span lang>` languages, touch pan/pinch/tap, fixed Bottom sheet, unmodified `tests/lookup.cjs` (desktop & touch), responsive fit across `1280x800`/`390x844`/`360x780`/`320x620`/`768x900`, and reduced motion. Verified via `verify-all.cjs`.
