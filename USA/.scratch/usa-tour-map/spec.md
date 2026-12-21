# Spec: USA Tour Map

> Project: USA section. Vocabulary: see the USA glossary.
> Status: resolved
> Design agreed in grilling round 1 ("yes to all"). All eight tickets are complete.

## Problem Statement

Travellers and USA-curious players who want to explore the United States have no single, playful,
offline place to browse its states: reference maps are dry and text-heavy, and tourism sites bury
each state's capital, popular cities, attractions, specialties, transport, landscapes and natural
resources in separate pages. The user has added a new USA section and wants the same
light-hearted, anime-flavoured tourism-promotion game as the Japan section, with the new profile
submenu live from day one.

## Solution

A separate self-contained HTML app mirroring the Japan app's architecture and feature set —
zoomable, pannable vector map, profiles, stamp rally, original mascot and quiz — for all 50
states plus Washington, D.C. (51 units), in English.

- Hovering a State highlights its outline. Clicking selects it, flies the viewport to frame it,
  elevates the State with a 3D extruded relief plinth and its signature 3D scenic landmark diorama
  (e.g. Golden Gate Bridge on CA, Statue of Liberty on NY, Grand Canyon on AZ, MIT Great Dome on
  MA), opens its profile, and awards its Stamp. A `3D` button toggles a tabletop perspective view.
- The 51 States are colour-grouped by the 4 Census Regions (Northeast, Midwest, South, West) for
  colour and legend only. Alaska and Hawaii sit in framed Insets.
- Each State profile has the **Profile submenu** introduced for Japan: data-driven **Submenu
  entries** — Attractions, Specialties, Transport, Landscapes, Natural resources, and
  **Universities** (e.g. MIT, Harvard, Stanford, Columbia) — each with an original interactive
  3D-tilt inline-SVG postcard illustration and description. Profiles also display a `3D Landmark`
  badge and show the State capital and 2–4 Popular cities marked at real coordinates; city cards
  stay compact.
- A Stamp rally tracks progress `n / 51` in localStorage, with a reset (confirm) and a 51/51
  celebration plus an original completion certificate.
- An original US-flavoured SVG Mascot comments in speech bubbles; sparkle transitions, manga
  speed-lines, a sunny travel-poster palette and synthesized WebAudio blips (mutable) give the same
  anime feel as Japan.
- A bonus Quiz of 10 random questions (state outline → state, state capital → state, specialty →
  state), 4 choices, instant feedback, best score remembered.
- Full keyboard, touch (pinch/drag), phone bottom-sheet support and reduced-motion handling, matching
  Japan.

## User Stories

1. As a player, I want to open a single file and see a full map of the USA, so that I can start exploring immediately without setup or internet.
2. As a player, I want the map to show all 50 states plus Washington, D.C., so that the divisions are recognisable and trustworthy.
3. As a player, I want states colour-grouped by the 4 Census Regions, so that I can understand US geography at a glance.
4. As a player, I want a legend naming each Region, so that the colours mean something.
5. As a player, I want each state labelled on the map, so that the map is readable.
6. As a player, I want hovering over any state to highlight its edges, so that I know exactly which division I'm pointing at.
7. As a player, I want a hover tooltip with the state name, capital and stamp status, so that hovering is informative.
8. As a player, I want to zoom with the mouse wheel and pan by dragging, so that I can inspect dense areas like the Northeast.
9. As a player, I want double-click to zoom in, so that zooming is quick.
10. As a player, I want ＋, － and reset-view buttons, so that I can control the view without a wheel.
11. As a player, I want pinch-zoom and drag on touch screens, so that the map works on phones and tablets.
12. As a player, I want clicking a state to fly the viewport to frame it, so that selection feels responsive and focused.
13. As a player, I want clicking a state to make it visually stand out, so that the current selection is unmistakable.
14. As a player, I want the selected state's profile panel to show its State capital and Popular cities marked at their real locations on the map, so that I can see where the cities actually are.
15. As a player, I want the State capital marker to be visually distinct from other Popular city markers, so that I can tell the seat of government apart.
16. As a player, I want each profile to have a submenu of entries (Attractions, Specialties, Transport, Landscapes, Natural resources), each with an image and a description, so that I can browse a state by category.
17. As a player, I want 2–3 Attractions, 2–3 Specialties, a Transport note, 2–3 Landscapes and 2–3 Natural resources for every state, so that every profile is complete.
18. As a player, I want to click a city marker to open a compact city card with its own Attractions, Specialty and transport line, so that I can drill into individual cities.
19. As a player, I want all 51 states fully populated with no blanks, so that every click rewards me.
20. As a player, I want content in English, so that it reads naturally for the USA section.
21. As a player, I want Alaska and Hawaii shown in framed insets, so that no state is invisible or unclickable.
22. As a player, I want the insets to be interactive (hover, click, select), so that Alaska and Hawaii work like any other state.
23. As a player, I want my first click on a state to award its Stamp, so that exploring is rewarding.
24. As a player, I want a HUD showing `n / 51` collected Stamps that persists across reloads, so that my progress is saved.
25. As a player, I want a reset-progress button with confirmation, so that I can start a fresh tour deliberately.
26. As a player, I want a celebration and a completion certificate at 51/51, so that completing the rally feels special.
27. As a player, I want a Stamp animation and sound when I earn a new Stamp, so that each visit feels celebratory.
28. As a player, I want an original US-flavoured mascot who reacts in speech bubbles to hovers, selections, stamps and quiz answers, so that the experience is fun rather than dry.
29. As a player, I want sparkle transitions, manga speed-lines and a sunny travel-poster palette, so that the app feels like an anime tourism promo.
30. As a player, I want subtle synthesized sound effects with a visible mute toggle, so that the game has audio feedback without audio files.
31. As a player, I want a 10-question quiz with three question types and four choices, so that I can test my USA knowledge.
32. As a player, I want instant right/wrong feedback with mascot reactions and an end-of-round score screen, so that the quiz is engaging.
33. As a player, I want my best quiz score remembered, so that I can try to beat it.
34. As a keyboard user, I want to Tab/Enter through states, cities and submenu entries and use +/−/0 for zoom, so that I can play without a mouse.
35. As a phone user, I want the profile panel to become a bottom sheet on narrow screens, so that the map stays usable.
36. As a player, I want only original art with no copyrighted characters or external assets, so that the file is safe to share.
37. As a player, I want the game to load fast and stay under ~4 MB, so that opening and zooming are smooth.
38. As a player, I want my chosen submenu entry to stay selected across states, so that comparing the same category is quick.
39. As a player, I want each submenu entry's illustration to be original inline SVG, so that no external images are needed.
40. As a player, I want a sensible default entry (Attractions) when I open a state, so that the profile opens showing familiar content.
41. As a screen-reader user, I want the submenu announced as tabs and the active panel announced as its tab panel, so that the relationship between entries and content is clear.
42. As a player who prefers reduced motion, I want non-essential animation avoided, so that the app respects my setting.

## Implementation Decisions

- **Delivery**: one self-contained USA HTML file with inline CSS, JS, SVG geometry and content data; no external CDN, fonts, images or audio. Total under ~4 MB.
- **Architecture**: mirrors the Japan app — a runtime single HTML file; build and test artifacts kept separate from runtime; its own agent guidance, glossary, domain docs, specs and issues; no package manager or third-party runtime dependencies.
- **Map geometry**: derived offline from GADM 4.1 USA ADM1 polygons (fetched at build time only, never at runtime) with the same Web-Mercator projection, Douglas–Peucker simplification, island culling and coordinate rounding as Japan. Coordinate views: **Mainland** (contiguous 48 states + D.C.) and Insets for **Alaska** and **Hawaii**. Each view normalised to a 1000-wide viewBox.
- **Map interaction**: same single SVG pan/zoom group with wheel zoom toward cursor, drag pan, double-click zoom, touch pinch/drag, ＋/－/reset/3D controls, animated fly-to framing (switching focus to the relevant view for inset states), hover edge highlight, plus a non-interactive 3D extruded relief plinth (`#relief-3d`) and zoom-compensated 3D isometric scenic landmark diorama (`#landmark-3d`) rendered beneath `#markers` so city pins stay unobstructed and `#land` keyboard order stays intact.
- **Projection of cities**: the same Mercator formula and view transform as the polygons so markers land at real locations.
- **Data model**: static content for 51 States: id, name, Region, tagline, 2–3 Attractions, 2–3 Specialties, Transport note, 2–3 Landscapes (with name and description), 2–3 Natural resources (with name and description), 2–3 Universities (with name and description), and 2–4 Popular cities (one flagged as State capital) each with name, lat/lon, 1–2 Attractions, 1–2 Specialties and a transport line. A validation script checks count = 51, unique ids, one capital per state, coordinates inside the USA's bounds and near the right state, no placeholder text, and every submenu entry populated.
- **Profile submenu**: data-driven Submenu entries (Attractions, Specialties, Transport, Landscapes, Natural resources, Universities); one panel at a time; selected entry preserved across state changes; interactive 3D-tilt postcard hover (respecting reduced motion); ARIA tablist/tab/tabpanel with roving tabindex and arrow keys; works in phone bottom sheet; city cards stay compact.
- **Illustrations**: original inline SVG per State × entry (51 × 6 = 306 distinct postcards), built from a category template plus per-state motif/palette; no raster images or base64 payloads.
- **State**: current selection, hovered item, stamp set, quiz best score, mute flag — persisted in localStorage with try/catch fallback; reset with confirm.
- **Quiz**: generated client-side from content data; 10 random questions; three types (state outline drawn from simplified geometry, State capital → State, Specialty → State); 4 options; immediate feedback; score screen; best score stored.
- **Mascot & styling**: an original inline-SVG mascot with speech-bubble component driven by game events; CSS sparkles/speed-lines; system font stack (no webfont downloads); English chrome and content.
- **Sound**: WebAudio oscillators for tick, stamp, correct, wrong, fanfare; enabled after first user gesture; mute toggle in HUD.
- **Accessibility**: states focusable with Tab, Enter/Space selects, +/−/0 zoom keys, aria-labels, reduced motion respected.

## Testing Decisions

- **Good tests** assert player-visible external behaviour: what the player sees and can do, plus the
  content and geometry contracts; never implementation details. Content and geometry tests assert
  completeness, unique ids, coordinate sanity and placeholder-free text.
- **Test seams** (fewest, highest-level, following existing seams from the Japan app):
  1. **Content-validator seam** — a build-time Python validation step that merges the 51 state
     profiles, checks them against the map geometry, and rejects missing fields, bad coordinates,
     placeholder text or empty submenu entries.
  2. **Offline browser-behaviour seam** — Playwright suites loading the built USA HTML file offline
     in system Chrome, asserting zero network requests and zero runtime errors, covering map
     geometry/hover/zoom/pan/insets, all 51 profiles and cities, submenu switching/keyboard/touch,
     stamp rally and persistence, mascot/animation/audio, quiz, and accessibility.
  3. **End-to-end verification seam** — a verify-all suite walking all user stories and checking
     asset/size budget and content/geometry parity.
- **Prior art**: the Japan app's content validator and its Playwright map/profile/stamp/anime/quiz/
  a11y-touch/verify-all suites.
- **Seam check**: confirm these three seams match expectations; no new seam is proposed.

## Out of Scope

- US territories (Puerto Rico, Guam, etc.).
- Raster or photographic images and any external links/logos/data fetching at runtime.
- Accounts, cloud sync, servers, runtime build tooling.
- Languages other than English.
- Any change to the existing Japan map geometry or Japan feature behaviour beyond the shared
  submenu design.

## Further Notes

- Design decisions recorded from grilling round 1 ("yes to all"): separate self-contained USA app;
  50 states + D.C.; Alaska and Hawaii insets; 4 Census regions; GADM 4.1 USA ADM1 fetched at build
  time; English chrome/content with an original US-flavoured mascot and quiz; full Japan feature set
  including the profile submenu with inline-SVG images and descriptions.
- Build and verification instructions will be documented in the USA project's agent guidance once
  implementation starts.
- Do not begin coding until the user approves this spec.
