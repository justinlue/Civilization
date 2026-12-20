# 12: Submenu keyboard, ARIA and selection persistence

**What to build:** The Profile submenu behaves as a proper ARIA tablist/tab/tabpanel with roving tabindex: arrow keys move between entries, Enter/Space selects, focus is visible, and screen readers announce the active entry and panel. The selected entry is preserved when switching between Prefectures, and non-essential animation respects reduced-motion settings. It works with touch and inside the phone bottom sheet.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Submenu exposes tablist/tab/tabpanel semantics with roving tabindex and arrow-key navigation
- [ ] Enter/Space selects an entry and focus is visibly shown; screen-reader labels are correct
- [ ] Selected entry persists across Prefecture changes; fresh load defaults to Attractions
- [ ] Touch, URL-free bottom-sheet use, reduced-motion handling and accessibility tests pass
