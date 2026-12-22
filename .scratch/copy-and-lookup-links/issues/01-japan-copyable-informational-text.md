# 01: Japan: make informational text copyable

**What to build:** In the Japan app, players can select and copy all informational text—Profile content (tagline, 3D landmark badge, Submenu entry descriptions and lists, City cards), quiz text, the completion certificate, stamp tooltips, and Mascot dialogue—using normal mouse, keyboard, context-menu, and touch long-press selection. The map canvas and interactive controls remain non-selectable so dragging and tapping still work. No Copy buttons are added, and USA copy behavior stays unchanged.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Japan no longer disables text selection page-wide; only the map canvas and interactive controls (buttons, tabs, sheet handle, modal controls) remain non-selectable.
- [ ] Profile text, City card text, quiz text, completion certificate text, stamp tooltips, and Mascot dialogue can be selected and copied.
- [ ] Copied text is plain text and excludes decorative SVG content.
- [ ] Dragging the map pans without selecting map labels or UI text.
- [ ] USA copy behavior remains unchanged.
- [ ] Browser tests cover the Japan selection and copying behavior, including touch long-press where practical, and the existing USA copy behavior.
- [ ] Japan's generated HTML is rebuilt and the offline verification suite passes with zero network requests and zero runtime errors.
