# 12: Submenu keyboard, ARIA and selection persistence

**What to build:** The Profile submenu behaves as a proper ARIA tablist/tab/tabpanel with roving tabindex: arrow keys move between entries, Enter/Space selects, focus is visible, and screen readers announce the active entry and panel. The selected entry is preserved when switching between Prefectures, and non-essential animation respects reduced-motion settings. It works with touch and inside the phone bottom sheet.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Submenu exposes tablist/tab/tabpanel semantics with roving tabindex and arrow-key navigation
- [x] Enter/Space selects an entry and focus is visibly shown; screen-reader labels are correct
- [x] Selected entry persists across Prefecture changes; fresh load defaults to Attractions
- [x] Touch, URL-free bottom-sheet use, reduced-motion handling and accessibility tests pass

## Comments

Implemented full ARIA `tablist`/`tab`/`tabpanel` semantics (`aria-label="Profile submenu"`), manual-activation `ArrowLeft`/`ArrowRight`/`Home`/`End` + `Enter`/`Space` navigation with roving `tabindex` and `focusout` reset, visible `:focus-visible` outlines, cross-prefecture `activeSubmenuId` persistence, reduced-motion CSS guards, `390x844` touch sizing, and `a11y-touch-test.cjs` Slices 7–10. Review fixes switched tabs in place without wiping `#profile.innerHTML`. See `0583ca6` and `86810e5`.
