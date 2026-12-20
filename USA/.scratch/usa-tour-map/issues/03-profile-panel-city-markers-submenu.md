# 03: State profile panel with city markers and Profile submenu

**What to build:** Clicking a State opens its profile panel: the State capital and Popular cities are marked at their real locations (capital distinct), clicking a city opens a compact city card, and the profile shows the Profile submenu — Attractions, Specialties, Transport, Landscapes and Natural resources — with one panel at a time, each entry showing an original inline-SVG illustration and description. It defaults to Attractions and works in the phone bottom sheet.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] All 51 State profiles render with State capital and Popular city markers at correct locations and distinct capital styling
- [x] City markers open compact city cards with their own content
- [x] Profile submenu entries render illustration and description for every entry, defaulting to Attractions
- [x] Phone bottom sheet renders the profile and submenu correctly; profile tests pass

## Comments

Offline Chrome tests checked 51 profiles, 255 distinct illustrations and every city card. Phone tests covered marker taps and the bottom sheet. See abc863e and 8b1723c.
