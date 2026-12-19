# 03: Selection profile panel, city markers and city cards

**What to build:** Clicking a Prefecture opens its profile panel (name, tagline, Prefectural capital + Popular city list, Attractions, Specialties, Transport). City markers appear on the map at their real projected locations, the Prefectural capital visually distinct from other Popular cities, and clicking a marker opens that city's compact card (Attractions, Specialties, transport line). Works for inset Prefectures, including 東京都 selected from the Ogasawara Inset.

**Blocked by:** 01, 02

**Status:** resolved

- [x] Clicking any of the 47 Prefectures opens its full profile with all fields populated
- [x] City markers sit at the right real-world locations, with the capital marker distinct
- [x] Clicking a city marker opens its city card; closing returns to the Prefecture profile
- [x] Selecting 沖縄県 or 東京都 from an Inset focuses the right view and shows its profile
- [x] Changing selection replaces the previous Prefecture's markers and panel

## Comments

Verified every prefecture profile and all 155 city cards with browser pointer clicks. See 406edcc and 589bf6e.
