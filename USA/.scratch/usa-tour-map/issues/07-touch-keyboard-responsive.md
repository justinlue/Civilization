# 07: Touch, phone bottom sheet, keyboard and ARIA

**What to build:** Full phone and keyboard support: touch drag and pinch-zoom, the profile panel as a bottom sheet on narrow screens, Tab/Enter/Space across States, cities and submenu entries, +/−/0 zoom keys and Esc, ARIA labels and submenu tab semantics with roving tabindex and arrow keys. Accessibility and touch browser tests pass.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Touch drag/pinch works and the profile becomes a bottom sheet on narrow screens
- [x] States, cities and submenu entries are keyboard-operable with ARIA labels and tab semantics
- [x] Zoom/reset shortcuts and Esc work; focus handling is correct
- [x] Accessibility and touch tests pass

## Comments

Offline Chrome verified touch drag and pinch, the phone bottom sheet, keyboard shortcuts, submenu navigation and visible focus while zoomed. See cc534c1 and 3a01dfa.
