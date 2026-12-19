# 07: Touch, keyboard and responsive layout

**What to build:** The map is playable on phones and by keyboard. Touch pinch-zoom and drag pan; on narrow screens the profile panel becomes a bottom sheet. Keyboard users can Tab/Enter/Space through Prefectures and city markers and use +, − and 0 for zoom and reset; controls carry aria labels.

**Blocked by:** 03

**Status:** resolved

- [x] Pinch-zoom and one-finger drag work on touch devices
- [x] On a phone-width screen the profile panel is a usable bottom sheet
- [x] Tab/Enter/Space reach Prefectures and city markers; +/−/0 zoom keys work
- [x] Interactive controls have accessible names

## Comments

Verified real multi-touch drag and pinch-zoom, phone-width expandable/dismissible bottom sheet without obstructing city markers, Tab/Enter/Space navigation across prefectures and city markers (preserving focus during fly-to and zoom), +/−/0/Escape shortcuts with open-dialog guard, visible focus styling, and accessible names. See 82dec47, b002778, and f1d4ca6.
