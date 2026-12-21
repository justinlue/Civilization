# Spec: Japan Profile Submenu (images + descriptions)

> Project: Japan tour map. Vocabulary: see the Japan glossary.
> Status: ready-for-agent
> Design agreed in grilling round 1 ("yes to all"); no code written yet.

## Problem Statement

A prefecture profile currently shows three flat sections — Attractions, Specialties and a Transport
note. They read as plain lists with no visual or descriptive depth, and there is no place to surface
other kinds of identity content such as a prefecture's scenery or its natural resources. The player
wants to browse a profile through a submenu of entries, where each entry carries an accompanying
image and a description, and where new entries such as Landscapes and Natural Resources sit
alongside the existing ones.

## Solution

Add a **Profile submenu** to every Prefecture profile: a tab-like list of **Submenu entries**
driven by data, not hardcoded to a fixed pair. Selecting an entry shows that entry's illustration,
short description and details.

- **Entries**: Attractions (existing sightings content), Specialties (existing food content),
  Transport (existing access note), plus **Landscapes**, **Natural resources**, and
  **Universities** (知名高等学府, e.g. 東京大学, 京都大学, 北海道大学). The entry list is data-driven
  so further categories can be added later.
- **Existing content**: Attractions, Specialties and Transport become submenu entries so every
  entry has the same shape: an image, a description and its list/detail content. Existing lists are
  kept; each entry gains a category illustration and a short description.
- **New content**: Every Prefecture has Landscapes, Natural resources, and Universities entries
  (each with a short Japanese description plus 2–3 named items), all original, factual and
  placeholder-free.
- **Images**: Original inline SVG illustrations — no bitmaps, no external assets, no `url()`, no
  network requests. Each Prefecture × entry has its own illustration (47 × 6 = 282 distinct SVGs)
  produced from a per-category visual template combined with a per-prefecture motif and palette,
  with pointer-driven 3D tilt hover parallax (disabled under `prefers-reduced-motion`).
- **Placement**: The submenu lives inside the profile panel (desktop side panel and phone bottom
  sheet). City cards stay compact and do not get a submenu.
- **State**: The selected entry is preserved when switching between Prefectures; a fresh session
  defaults to the first entry (Attractions).
- **Accessibility**: Submenu uses an ARIA tablist/tab/tabpanel pattern with roving tabindex and
  arrow-key navigation, works with touch, respects reduced motion, and keeps labels readable by
  screen readers.

## User Stories

1. As a player, I want a submenu inside each Prefecture profile, so that I can browse a prefecture's content by category instead of scanning one flat list.
2. As a player, I want Attractions, Specialties and Transport to be entries in that submenu, so that existing content gains the same image-and-description treatment.
3. As a player, I want new Landscapes and Natural resources entries, so that a prefecture's scenery and natural wealth are presented alongside its sights and food.
4. As a player, I want each submenu entry to show an accompanying image and a description, so that entries feel illustrated and informative rather than bare.
5. As a player, I want every one of the 47 Prefectures to have all submenu entries fully populated, so that no profile shows a blank entry.
6. As a player, I want my chosen entry to stay selected when I click another Prefecture, so that comparing the same category across prefectures is quick.
7. As a keyboard user, I want to move between submenu entries with arrow keys and select with Enter/Space, so that the submenu is usable without a mouse.
8. As a phone user, I want the submenu to work inside the bottom sheet, so that narrow screens keep the full profile experience.
9. As a player, I want all illustrations to be original inline SVG with no external assets, so that the single file stays offline, self-contained and under the ~4 MB budget.
10. As a player, I want existing Attractions, Specialties, Transport content and city cards to keep working as before, so that nothing regresses.
11. As a player, I want the submenu labels and descriptions in the existing English-chrome, Japanese-content style, so that the profile reads consistently.
12. As a first-time player, I want a sensible default entry (Attractions) when I open a prefecture, so that the profile opens showing familiar content.
13. As a screen-reader user, I want the submenu announced as tabs and the active panel announced as its tab panel, so that the relationship between entries and content is clear.
14. As a player who prefers reduced motion, I want submenu switching to avoid non-essential animation, so that the app respects my setting.
15. As a player, I want the file to stay under ~4 MB with zero network requests, so that opening from disk stays fast.
16. As a maintainer, I want a validator to reject any prefecture missing a Landscapes or Natural resources entry, so that content gaps cannot ship.

## Implementation Decisions

- **Delivery**: stay in the single self-contained Japan HTML file; inline CSS/JS/SVG only, zero
  external assets or network requests, total under ~4 MB.
- **Data model**: each Prefecture record carries structured entries alongside its existing spots,
  foods and access fields — `landscapes`, `naturalResources`, and `universities`, each with a short
  description and 2–3 named items. Submenu entries are described by one data-driven list (id,
  label, description, content source, illustration) rather than per-tab markup; the same
  description + illustration shape applies to every entry.
- **Illustrations**: each Prefecture × entry resolves to an original inline SVG generated from a
  category template plus per-prefecture motif/palette. No raster/base64 images.
- **Rendering**: the profile panel renders a tablist and one panel at a time; the existing flat
  sections are replaced by the corresponding entries, not duplicated.
- **Selection state**: selected entry is UI state held while the page is open and preserved across
  Prefecture selection; defaults to Attractions.
- **Accessibility**: ARIA tablist/tab/tabpanel, roving tabindex, arrow-key and Enter/Space handling,
  visible focus, reduced-motion awareness.
- **Validation**: the content validator requires, for all 47 Prefectures, non-empty
  `landscapes`, `naturalResources`, and `universities` entries (description + 2–3 items), a
  description on every existing entry, and placeholder-free text.
- **Tests**: existing browser suites are updated for the submenu structure; new/extended tests cover
  tab switching, keyboard navigation, selection preservation across prefectures, content presence
  for all 47, and the zero-external-asset / size budget checks.

## Testing Decisions

- **Good tests** assert player-visible behaviour only: what renders in a profile, what a click/tap
  or key press changes, what persists — never internal selectors or data shapes beyond the public
  content contract. Content tests assert completeness and coordinate/text sanity.
- **Test seams** (fewest, highest-level, following existing seams):
  1. **Content-validator seam** — the existing Python validator that merges and checks all 47
     prefecture profiles against the map geometry; extended for the new entries and descriptions.
  2. **Offline browser-behaviour seam** — the existing Playwright suites that load the built HTML
     file offline in system Chrome and drive the UI; the profile and accessibility suites cover
     submenu switching, keyboard operation, touch/bottom sheet, and selection preservation.
  3. **End-to-end verification seam** — the existing verify-all suite that walks all user stories
     and confirms content/geometry parity, zero network requests and the size budget.
- **Prior art**: the Japan content validator and Playwright profile/a11y/verify-all suites.
- **Seam check**: confirm these three seams match expectations; no new seam is proposed.

## Out of Scope

- Raster/photographic images or any external image source.
- Submenu on city cards (they stay compact).
- New regions, new map geometry, or changes to stamps/quiz/mascot behaviour beyond what the
  submenu requires.
- Other languages beyond the existing English chrome + Japanese content.

## Further Notes

- Design decisions recorded from grilling round 1 ("yes to all"): profile-panel submenu;
  data-driven entries including Landscapes and Natural resources; inline SVG illustrations; city
  cards unchanged.
- Do not begin coding until the user approves this spec.
