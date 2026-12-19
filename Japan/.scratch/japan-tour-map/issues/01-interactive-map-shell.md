# 01: Interactive map shell

**What to build:** The single self-contained `index.html` (offline, no build step) showing the whole country: Mainland, Okinawa/Amami Inset and Ogasawara Inset drawn from real simplified Prefecture geometry, 47 Prefectures grouped into 8 Region colours with a legend, kanji labels on the Mainland. Hovering any Prefecture highlights its outline; wheel zoom to cursor, drag pan, double-click zoom, ＋/－/reset buttons, and clicking a Prefecture flies the viewport to frame it and applies selected styling. Inset shapes are hoverable/clickable too.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Opening the file from disk shows all 47 Prefectures with no network requests and no console errors
- [ ] Prefectures are grouped into the 8 Regions by colour, with a legend
- [ ] Hovering any Prefecture (e.g. 北海道) highlights its edges
- [ ] Wheel zoom, drag pan, double-click zoom, ＋/－/reset all work
- [ ] Clicking a Prefecture flies the viewport to frame it and styles it as selected
- [ ] 沖縄県, 奄美 (in the Okinawa Inset) and 小笠原 (in the Ogasawara Inset) are visible and interactive
