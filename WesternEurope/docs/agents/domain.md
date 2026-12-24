# Western Europe tour rules

Use the [glossary](../../GLOSSARY.md) for player-facing names and write all player-facing text
in British English. Short, Country-prefixed Destination ids (for example `FR-BRE`, `GB-SCT`,
`IE-M`, `LU`, `MC`) join `data/map.json`, `data/destinations.json`, the map, profiles, the
Stamp rally and the Quiz.

## Geography and content

- **54 Destinations across 7 Countries:** France (13 regions), the Netherlands (12 provinces),
  Belgium (10 provinces plus Brussels = 11), Luxembourg (1), the United Kingdom (9 English
  regions plus Scotland, Wales and Northern Ireland = 12), Ireland (4 traditional provinces)
  and Monaco (1). The 54 ids, English names and Countries must match between `data/map.json`
  and `data/destinations.json`. Countries colour the map and legend only; players never hover
  or click a Country directly. Luxembourg and Monaco are each both a Country and its sole
  Destination.
- **Main map and Inset:** Every Destination except Monaco appears in its true geographic
  position on the tall Web Mercator Main map, including Corsica and Shetland. Only Monaco uses
  an Inset, linked by a dashed leader line to its true Riviera position. Rings store
  `[longitude, latitude]` and share exact simplified edges between neighbours so no gaps or
  overlaps appear at any zoom. Flemish Brabant (`BE-VBR`) preserves a clockwise inner ring for
  its Brussels enclave, rendered with `fill-rule: evenodd`. Use `tour.project(id, lat, lon)`
  for both polygons and city anchors; leader lines preserve the link between offset city pins
  and their geographic anchors.
- **42 Capitals and 12 Main cities:** 42 Destinations show their official administrative Capital
  (all of France, the Netherlands, Belgium, Luxembourg and Monaco, plus London, Scotland, Wales
  and Northern Ireland — using official seats such as Haarlem for North Holland and The Hague
  for South Holland). The other 12 — the 8 English regions outside London and the 4 Irish
  provinces — have no official capital; they show a **Main city** and must never call it a
  capital.
- **Monaco and Monte Carlo:** Monaco is its own Capital; its second Popular city marker
  explicitly labels Monte Carlo as a district (`district: true`).
- **Sensitive and disambiguated names:**
  - Ulster (`IE-U`) covers Cavan, Donegal and Monaghan; its profile explicitly notes that
    Ulster's other six counties are in Northern Ireland.
  - Always write `Derry/Londonderry` and use neutral wording about borders and sovereignty.
  - Places that share a name are always Country-qualified: `Limburg (Netherlands)`,
    `Limburg (Belgium)` and `Luxembourg (Belgium)` (with map short labels `Limburg (NL)`,
    `Limburg (BE)` and `Lux. (BE)`).
- **Local names:** Add `localNames` (`{ name, lang }`) to a Destination or Popular city only in
  an official language of that specific Destination (`fr`, `nl`, `fy`, `de`, `lb`, `cy`, `gd`,
  `ga`) and only when the Local name differs from the English name. Render each in a
  `<span lang="...">` with its BCP-47 language code so screen readers pronounce it properly.
- **Profile fields and Lookup links:** Each Destination profile contains a tagline, `landmark`
  metadata (`{ name, type, c1, c2, c3 }`, stored in `data/destinations.json` rather than
  hardcoded in the shell), 2–3 Attractions, 2–3 Specialties, a Transport note, 2–3 Landscapes,
  2–3 Natural resources, 1–3 Universities (including universities of applied sciences and named
  branch campuses) and 2–4 Popular cities whose coordinates lie inside the Destination polygon.
  Each Popular city has 1–2 Attractions, 1–2 Specialties and a Transport note. Every curated
  `lookupTerms` entry must appear in that place's profile text and renders as an inline Lookup
  link opening Google in a new tab (`rel="noopener noreferrer"`), matched longest-first with
  Unicode word boundaries that recognise accented letters.

## Exploration and rewards

- **Map interaction and 3D presentation:** Hover previews the Destination, its Capital or Main
  city and its Stamp status. Brussels has an offset label with a selectable leader line, and
  small Destinations (`GB-LND`, `LU`, `NL-UT`, `BE-WBR`, `BE-BRU`) use zoom-aware transparent
  hit pads so they are easy to select at 1× zoom. Selecting a Destination opens its profile,
  lifts it with a non-interactive `#relief-3d` extruded plinth (`fill-rule: evenodd`) and pops
  up its named 3D landmark diorama in `#landmark-3d` (below `#markers` so city pins remain
  unobstructed, and without reordering `#land` Tab focus order). `tour.landmark(id)` exposes
  the landmark metadata for the profile's `3D Landmark` badge. The `3D` button toggles a
  tabletop perspective view (`body.view-3d`).
- **Profile submenu and Bottom sheet:** `Attractions` opens by default and the chosen Submenu
  entry persists when switching Destinations across all six tabs (`Attractions`, `Specialties`,
  `Transport`, `Landscapes`, `Natural resources`, `Universities`). Each of the 324 inline SVG
  postcards (`54 × 6`) tilts gently on pointer hover. Selecting a Popular city opens a compact
  City card within the profile. Narrow viewports (`≤ 768px`) display the profile as an
  expandable and collapsible Bottom sheet.
- **Shared window events:**
  - `tour:hover` (`{ id, name }`) — map hover change (or `{ id: null, name: undefined }` on leave).
  - `tour:select` (`{ id, name }`) — player visits a Destination.
  - `tour:restore` (`{ id, name }`) — initial load restores a saved selection without awarding a
    Stamp or playing a visit reaction.
  - `tour:reset` (`{}`) — Reset view closes the profile and clears 3D layers while keeping Stamps.
  - `tour:zoom` (`{ scale }`) — camera zoom/pan update.
  - `tour:focus-cities` (`{ id, name }`) — keyboard selection moves focus to the first city pin.
  - `tour:stamp` (`{ id, name }`) — dispatched synchronously by `stamps.html` reusing the exact
    `tour:select` `detail` object so Tilly can deduplicate first-visit vs repeat-visit reactions
    with a `WeakSet`.
  - `tour:complete` — dispatched at `54 / 54`, opening the Completion certificate (which remains
    reopenable from the counter) and moving Tilly into `#certificate-guide`.
  - `tour:answer` (`{ correct }`) — dispatched once per submitted Quiz answer for Tilly and sound.
- **Reset and Quiz rules:** Confirming Reset stamps erases all Stamps and resets the view;
  cancelling keeps both. Quiz rounds are independent of the Stamp rally. Each ten-question
  round includes all three clue types (outline rendered with `fill-rule: evenodd`, Capital or
  Main city, and a pair of Specialties) with four Destination choices and instant feedback.
  Clues never contain their answer's name or distinctive tokens, and every Specialty pair fits
  only one Destination. Capital clues skip the 9 self-naming Capitals — Antwerp (`BE-VAN`),
  Brussels (`BE-BRU`), Groningen (`NL-GR`), Liège (`BE-WLG`), London (`GB-LND`), Luxembourg
  (`LU`), Monaco (`MC`), Namur (`BE-WNA`) and Utrecht (`NL-UT`) — which still appear as
  outline/Specialty targets and distractors. The 12 Main-city Destinations use `main city`
  wording and never `capital`.

## Returning players

- Browser storage keys use the `western-europe-tour.` prefix (`selected`, `hovered`, `stamps`,
  `muted`, `bestScore`) so local `file://` apps never clash with Japan or USA storage.
- When `localStorage` is disabled or throws (`SecurityError`), play continues in memory.
- WebAudio synthesis waits for a trusted user gesture before creating an `AudioContext` and
  honours the Mute toggle.
- `prefers-reduced-motion: reduce` disables camera fly-to animations, 3D perspective
  transitions, landmark diorama motion, Stamp postmark/celebration animations and Tilly's hop
  and sparkles.
