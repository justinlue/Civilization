# USA tour rules

Use the [glossary](../../GLOSSARY.md) for player-facing names. The two-letter State id
joins the map, profile, quiz and Stamp rally. Washington, D.C. counts once in each.

## Geography and content

The 51 ids, names and Regions must agree between `data/map.json` and `data/states.json`.
Only Alaska and Hawaii use Insets. Rings store longitude then latitude, with Alaska
unwrapped across the date line. Use `tour.project(id, lat, lon)` for both polygons and
city anchors. It maps each view onto the shared SVG canvas. When pins overlap, leader
lines preserve the connection between the visible pin and its geographic anchor.

Each English profile has a tagline, 2–3 Attractions, 2–3 Specialties, a Transport note,
2–3 Landscapes, 2–3 Natural resources and 2–3 Universities. Each Landscape, Natural resource
and University has a name and description. Each of the 2–4 cities has coordinates inside
the State, 1–2 Attractions, 1–2 Specialties and a Transport note. Exactly one city is the
capital. Georgetown is a neighborhood within Washington, D.C.

## Exploration and rewards

- Hover previews the State, capital and Stamp status. Selecting a State opens its profile,
  lifts the State visually via non-interactive `#relief-3d` extrusion and pops up its
  per-state 3D scenic landmark diorama in `#landmark-3d` (below `#markers` so pins stay
  unobstructed, without reordering `#land` button focus order). `tour.landmark(id)` exposes
  the landmark metadata for the profile's `3D Landmark` pill. Attractions is the initial tab.
  Changing States retains the active tab across all 6 categories (`Attractions`,
  `Specialties`, `Transport`, `Landscapes`, `Natural resources`, `Universities`). Postcard
  illustrations tilt gently in 3D on pointer hover, and the `3D` map button toggles a
  tabletop perspective view. A city opens a compact card within the profile. On narrow
  screens the profile uses a bottom sheet.
- The shell emits `tour:select` with `{id, name}` on a visit. A first visit emits
  `tour:stamp`. Reaching 51 emits `tour:complete` and opens the certificate, which
  remains available from the counter. Returning to a State leaves the count unchanged.
  Keyboard selection also emits `tour:focus-cities` so the profile can focus its first pin.
- Reset view closes the profile and keeps Stamps. Confirming Reset stamps clears
  the collection and resets the view. Quiz scores are independent of the rally.
- The Quiz gives four State choices per outline, capital or Specialty. Each submitted
  answer emits one `tour:answer` with a boolean `detail.correct` for Pip and sound.
  The best score is the highest number correct in a finished ten-question round.

## Returning players

Browser storage keys use the `usa-tour.` prefix for selected and hovered ids,
Stamps, mute preference and best score. When storage is unavailable, play continues
in memory. Restoring a selection emits `tour:restore` so the profile opens without
another award. Respect reduced motion for camera moves and celebrations.
