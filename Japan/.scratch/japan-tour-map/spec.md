# Spec: 日本めぐり 47 — Japan Prefecture Tour Map

> Project: `Japan/` (greenfield, no git repo). Vocabulary: see `Japan/GLOSSARY.md`.

## Problem Statement

Travellers and Japan-curious players who want to explore Japan's 47 prefectures have no single, playful, offline place to browse them: reference maps are dry and text-heavy, and tourism sites bury each prefecture's capital, popular cities, attractions, specialties and transport in separate pages. The user wants a light-hearted, anime-flavoured tourism-promotion game—not a research report—that makes it fun to click around the whole country and collect every prefecture.

## Solution

A single self-contained `index.html` (no build step, no network, opens from disk) presenting a zoomable, pannable vector map of Japan built from real, simplified prefecture boundaries.

- Hovering a Prefecture highlights its outline. Clicking selects it, flies the viewport to frame it, lifts the polygon with a multi-layered 3D extruded relief and its signature 3D scenic landmark diorama (e.g. Mt. Fuji on 山梨県), opens its profile, and awards its Stamp. A `3D` button toggles an optional tabletop perspective view.
- The 47 Prefectures are grouped by their 8 Regions for colour and legend only. 沖縄県 and 奄美 sit in an Okinawa Inset, 小笠原諸島 in a small Ogasawara Inset.
- Each Prefecture profile shows its Prefectural capital and 2–4 Popular cities marked at real coordinates; clicking a city marker opens a compact city card. Profiles feature a 6-entry submenu (Attractions, Specialties, Transport, Landscapes, Natural resources, and Universities such as 東京大学 and 京都大学) with interactive 3D-tilt inline SVG illustrations, kanji/kana names, and English interface chrome.
- A Stamp rally tracks progress `n / 47` in localStorage, with a reset (confirm) and a 47/47 celebration plus a 「日本一周 制覇」 certificate.
- An original SVG Mascot, こはる, comments in speech bubbles; sparkle transitions, manga speed-lines, a sunny travel-poster palette and synthesized WebAudio blips (mutable) give the anime feel.
- A bonus Quiz, 旅の達人: 10 random questions of three types (outline → prefecture, prefectural capital → prefecture, specialty → prefecture), 4 choices, instant feedback, best score remembered.

## User Stories

1. As a player, I want to open a single file and see a full map of Japan, so that I can start exploring immediately without setup or internet.
2. As a player, I want the map to show Japan's real, current 47 prefectures, so that the divisions are recognisable and trustworthy.
3. As a player, I want prefectures colour-grouped by the 8 traditional Regions, so that I can understand Japan's geography at a glance.
4. As a player, I want a legend naming each Region, so that the colours mean something.
5. As a player, I want each prefecture labelled in kanji on the map, so that the map reads as Japanese.
6. As a player, I want hovering over any prefecture (e.g. 北海道) to highlight its edges, so that I know exactly which division I'm pointing at.
7. As a player, I want a hover tooltip with the prefecture name, capital and stamp status, so that hovering is informative.
8. As a player, I want to zoom with the mouse wheel and pan by dragging, so that I can inspect dense areas like 関東 and 近畿.
9. As a player, I want double-click to zoom in, so that zooming is quick.
10. As a player, I want ＋, －, reset-view buttons, so that I can control the view without a wheel.
11. As a player, I want pinch-zoom and drag on touch screens, so that the map works on phones and tablets.
12. As a player, I want clicking a prefecture to fly the viewport to frame it, so that selection feels responsive and focused.
13. As a player, I want clicking a prefecture to make it visually stand out (selected styling), so that the current selection is unmistakable.
14. As a player, I want the selected prefecture's profile panel to show its Prefectural capital and Popular cities marked with highlights at their real locations on the map, so that I can see where the cities actually are.
15. As a player, I want the Prefectural capital marker to be visually distinct from other Popular city markers, so that I can tell the government seat apart.
16. As a player, I want each profile to list 2–3 famous Attractions, 2–3 local Specialties and a Transport note, so that I get a quick tourism overview.
17. As a player, I want to click a city marker to open a city card with its own Attractions, Specialty and transport line, so that I can drill into individual cities.
18. As a player, I want all 47 prefectures fully populated with no blanks, so that every click rewards me.
19. As a player, I want names in kanji with kana where there is no kanji and romaji subtitles, so that the content is authentic and readable.
20. As a player, I want the Okinawa and Amami islands shown in a framed inset and Ogasawara in a small inset, so that no prefecture is invisible or unclickable.
21. As a player, I want the insets to be interactive (hover, click, select), so that 沖縄県 and 東京都 work like any other prefecture.
22. As a player, I want my first click on a prefecture to award its Stamp, so that exploring is rewarding.
23. As a player, I want a HUD showing `n / 47` collected Stamps that persists across reloads, so that my progress is saved.
24. As a player, I want a reset-progress button with confirmation, so that I can start a fresh tour deliberately.
25. As a player, I want a celebration and a 「日本一周 制覇」 certificate at 47/47, so that completing the rally feels special.
26. As a player, I want a Stamp animation and sound when I earn a new Stamp, so that each visit feels celebratory.
27. As a player, I want an anime Mascot, こはる, who reacts in speech bubbles to hovers, selections, stamps and quiz answers, so that the experience is fun rather than dry.
28. As a player, I want sparkle transitions, manga speed-lines and a sunny travel-poster palette, so that the app feels like an anime tourism promo.
29. As a player, I want subtle synthesized sound effects with a visible mute toggle, so that the game has audio feedback without audio files.
30. As a player, I want a 旅の達人 Quiz with 10 random questions of three types and four choices, so that I can test my Japan knowledge.
31. As a player, I want instant right/wrong feedback with mascot reactions and an end-of-round score screen, so that the quiz is engaging.
32. As a player, I want my best quiz score remembered, so that I can try to beat it.
33. As a keyboard user, I want to Tab/Enter through prefectures and cities and use +/−/0 for zoom, so that I can play without a mouse.
34. As a phone user, I want the profile panel to become a bottom sheet on narrow screens, so that the map stays usable.
35. As a player, I want a rough, tasteful use of only original art, with no copyrighted characters or external assets, so that the file is safe to share.
36. As a player, I want the game to load fast and stay under ~4 MB, so that opening and zooming are smooth.

## Implementation Decisions

- **Delivery**: one self-contained `index.html` with inline CSS, JS, SVG geometry and content data; no external CDN, fonts, images or audio. Total under ~4 MB (target 2–3 MB).
- **Map geometry**: derived offline from GADM 4.1 JPN ADM1 prefecture polygons by a build script: Web-Mercator projection, Douglas–Peucker simplification (~0.012°), small-island culling with a per-prefecture polygon cap, coordinates rounded to 0.1 viewBox units. Three coordinate views: **Mainland** (46 prefectures incl. 東京都's mainland polygons), **Okinawa Inset** (沖縄県 + 鹿児島県's 奄美 islands), **Ogasawara Inset** (東京都's 小笠原 islands). Each view normalised to a 1000-wide viewBox.
- **Map interaction**: a single SVG pan/zoom group with wheel zoom toward cursor, drag pan, double-click zoom, touch pinch/drag, ＋/－/reset/3D buttons, and animated fly-to framing for the selected Prefecture (including switching focus to the relevant view for inset prefectures). Hover applies an edge-highlight style; selection renders a non-interactive 3D extruded relief plinth beneath the selected polygon plus a zoom-compensated 3D isometric scenic landmark diorama (positioned below `.pins` so city markers stay unobstructed), alongside a `3D 名勝` pill in the profile header and optional tabletop 3D perspective tilt. Inset frames are separate SVG viewports whose shapes remain hoverable/clickable.
- **Projection of cities**: city latitude/longitude converted with the same Mercator formula and view transform as the polygons, so markers land at real locations.
- **Data model**: static content for 47 Prefectures: kanji, kana, romaji, Region, tagline, 2–3 Attractions, 2–3 Specialties, Transport note, 2–3 Landscapes, 2–3 Natural resources, 2–3 Universities (高等学府), and 2–4 Popular cities (one flagged as Prefectural capital) each with kanji, kana, romaji, lat/lon, 1–2 Attractions, 1–2 Specialties, transport line. A validation script checks count = 47, unique ids, capital flagged, coordinates inside Japan's bounds and near the right prefecture, and non-empty placeholder-free text across all submenu fields.
- **State**: current selection, hovered item, stamp set, quiz best score, mute flag — persisted in localStorage with try/catch fallback; reset with confirm.
- **Quiz**: generated client-side from content data; 10 random questions; three types (prefecture outline drawn from simplified geometry, Prefectural capital → Prefecture, Specialty → Prefecture); 4 options; immediate feedback; score screen; best score stored.
- **Mascot & styling**: original inline-SVG chibi character こはる with speech-bubble component driven by game events; CSS animations for sparkles/speed-lines; system Japanese font stack (no webfont downloads).
- **Sound**: WebAudio oscillators for tick, stamp, correct, wrong, fanfare; enabled after first user gesture; mute toggle in HUD.
- **Accessibility**: prefectures focusable with Tab, Enter/Space selects, +/−/0 zoom keys, aria-labels, reduced-motion respected.

## Testing Decisions

- Test external behaviour, not implementation details: what the player sees and can do.
- A content validation script/tests assert data completeness and coordinate sanity for all 47 prefectures and every city.
- A geometry validation test asserts 47 prefectures appear across the three views, every prefecture has non-empty rings, and each prefecture's Prefectural capital projects near that prefecture's polygon anchor/inside its bounding box.
- Browser-level checks (headless or manual) verify: page loads offline with no console errors; hover highlights; click selects and opens profile; city markers open city cards; stamp count increments and persists; reset works; quiz runs a full round; mute toggles; insets interactive; zoom/pan/keyboard/touch work.
- No prior art in this project (greenfield); follow the simple, dependency-free style used elsewhere in the workshop.

## Out of Scope

- Sub-prefectural administrative divisions (municipalities as polygons), real-time routing, live data, weather, and external links/logos/data fetching at runtime.
- Accounts, cloud sync, servers, build tooling.
- Other languages beyond English chrome + Japanese names/content.
- Disputed-territory boundary politics beyond using the GADM dataset as-is.

## Further Notes

- Build scripts and raw source data live under `Japan/_build/` and are not needed at runtime; the deliverable is `Japan/index.html`.
- First settling round and second round of design questions were answered "yes to all" by the user.
- Add a short `Japan/AGENTS.md` when the project is set up.
