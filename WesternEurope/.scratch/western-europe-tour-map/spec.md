# Spec: Western Europe Tour Map

> Project: WesternEurope section. Vocabulary: see `WesternEurope/GLOSSARY.md`.
> Status: resolved (tickets 01–11 implemented, reviewed, and verified on `codex/western-europe-tour-map`)
> Design agreed in three grilling rounds ("yes to all" each time).

## Problem Statement

The Japan and USA tour maps let players explore a country through a playful offline map. There is
no equivalent for Western Europe. The user wants France, the Netherlands, Belgium, Luxembourg, the
United Kingdom, Ireland and Monaco built to the same standard as those two apps.

## Solution

One self-contained offline HTML app at `WesternEurope/index.html` with all seven Countries on one
map, one Stamp rally, and every feature the USA app has today. It has 54 Destinations,
coloured by Country. The text is in British English, with Local names where they differ.

### Destinations

| Country | Destinations | Count |
|---|---|---|
| France | Auvergne-Rhône-Alpes, Bourgogne-Franche-Comté, Brittany, Centre-Val de Loire, Corsica, Grand Est, Hauts-de-France, Île-de-France, Normandy, Nouvelle-Aquitaine, Occitanie, Pays de la Loire, Provence-Alpes-Côte d'Azur | 13 |
| Netherlands | Drenthe, Flevoland, Friesland, Gelderland, Groningen, Limburg (Netherlands), North Brabant, North Holland, Overijssel, South Holland, Utrecht, Zeeland | 12 |
| Belgium | Antwerp, Brussels, East Flanders, Flemish Brabant, Hainaut, Liège, Limburg (Belgium), Luxembourg (Belgium), Namur, Walloon Brabant, West Flanders | 11 |
| Luxembourg | Luxembourg | 1 |
| United Kingdom | East Midlands, East of England, London, North East England, North West England, South East England, South West England, West Midlands, Yorkshire and the Humber, Scotland, Wales, Northern Ireland | 12 |
| Ireland | Connacht, Leinster, Munster, Ulster | 4 |
| Monaco | Monaco | 1 |

Ulster here covers Cavan, Donegal and Monaghan. Its other six counties are in Northern Ireland,
and its profile says so.

### Capitals and Main cities

42 Destinations show their official Capital: all of those in France, the Netherlands, Belgium,
Luxembourg and Monaco, plus London, Scotland, Wales and Northern Ireland. The other 12 show a
Main city and never call it a capital:

- **England:** Newcastle upon Tyne (North East), Manchester (North West), Leeds (Yorkshire and the
  Humber), Nottingham (East Midlands), Birmingham (West Midlands), Norwich (East of England),
  Brighton (South East), Bristol (South West).
- **Ireland:** Dublin (Leinster), Cork (Munster), Galway (Connacht), Letterkenny (Ulster).

## User Stories

### Map

1. As a player, I want to open a single file and see all seven Countries, so that I can explore without setup or internet.
2. As a player, I want all 54 Destinations on the map, so that every part of the seven Countries is covered.
3. As a player, I want Destinations coloured by Country with a seven-colour legend, so that I can tell the Countries apart.
4. As a player, I want short place names on the map, with crowded ones appearing as I zoom in, so that it stays readable.
5. As a player, I want hovering to highlight a Destination and show its full name, Capital or Main city, and Stamp status, so that hovering is informative.
6. As a player, I want wheel zoom, drag pan, double-click zoom, and ＋, － and reset buttons, so that I can inspect dense areas such as the Benelux.
7. As a player, I want pinch-zoom and drag on touch screens, so that the map works on phones and tablets.
8. As a player, I want selecting a Destination to fly the view to it and make it stand out, so that my selection is clear.
9. As a player, I want Monaco enlarged in an Inset linked to its true position, so that I can see and select it.
10. As a player, I want Brussels and other small Destinations to have an easy target, so that I can select them without precise aiming.
11. As a player, I want Corsica and Shetland in their true positions, so that the geography is honest.
12. As a player, I want a raised 3D relief and a named landmark on the selected Destination, so that each visit feels distinctive.
13. As a player, I want a 3D view button, so that I can tilt the map like a tabletop.

### Profiles

14. As a player, I want every Destination fully populated, so that every click rewards me.
15. As a player, I want 2–3 Attractions, Specialties, Landscapes and Natural resources, 1–3 Universities and a Transport note, so that profiles are complete without padding.
16. As a player, I want six Submenu entries, each with an original illustration and description, so that I can browse by category.
17. As a player, I want Attractions open by default and my chosen entry kept between Destinations, so that comparing places is quick.
18. As a player, I want 2–4 Popular cities at their real locations, so that I can see where they are.
19. As a player, I want the Capital or Main city marked distinctly and labelled correctly, so that I am not misled about its status.
20. As a player, I want a compact City card for each marker, so that I can look at individual cities.
21. As a player, I want Local names beside English ones where they differ, so that I recognise them on signs and tickets.
22. As a player, I want places that share a name told apart by Country, so that the two Limburgs and two Luxembourgs are never confused.
23. As a player, I want consistent British English, so that the text suits the places covered.
24. As a player, I want to select and copy informational text, so that I can reuse it in notes.
25. As a player, I want proper nouns in profile text to be Lookup links, so that I can search for unfamiliar names.
26. As a player, I want Lookup links to open Google in a new tab without changing my selection, tab or Stamps, so that I keep my place.

### Game

27. As a player, I want my first visit to a Destination to award its Stamp with animation and sound, so that exploring is rewarding.
28. As a player, I want an `n / 54` counter that survives reloads, so that my progress is saved.
29. As a player, I want to reset my Stamps after confirming, so that I can start again deliberately.
30. As a player, I want a celebration and certificate at 54 / 54, so that finishing feels special.
31. As a player, I want Tilly the fox to react to hovers, visits, Stamps and Quiz answers, so that the tour feels lively.
32. As a player, I want synthesised sound effects and a mute button, so that I control the audio.
33. As a player, I want a ten-question Quiz using outlines, Capitals or Main cities, and Specialties, so that I can test my knowledge.
34. As a player, I want clues that never contain the answer, so that every question is a real one.
35. As a player, I want instant feedback, a final score and a saved Best score, so that I can try to improve.

### Access and delivery

36. As a keyboard user, I want to reach Destinations, cities, Submenu entries, Lookup links and controls, so that I can play without a mouse.
37. As a screen-reader user, I want the submenu announced as tabs and each control named, so that the structure is clear.
38. As a screen-reader user, I want Local names marked with their language, so that they are pronounced properly.
39. As a phone user, I want the profile as a Bottom sheet, so that the map stays usable.
40. As a player who prefers reduced motion, I want non-essential animation avoided, so that the app respects my setting.
41. As a player, I want only original artwork and no external assets, so that the file is safe to share.
42. As a player, I want zero network requests until I choose a Lookup link, in a file under about 4 MB, so that it loads fast and works offline.

## Implementation Decisions

- **Delivery and architecture:** start from a copy of the USA app's structure (`src/`, `data/`,
  `scripts/`, `tests/`, `geometry.py`, `build.py`). The build produces the single `index.html`.
  Japan, USA and the shared `tests/lookup.cjs` are not modified. No package manager files or
  third-party runtime dependencies.
- **Ids:** short, stable, Country-prefixed ids (e.g. `FR-BRE`, `GB-SCT`, `IE-M`). The same id
  joins map, profiles, Quiz and Stamps.
- **Boundary source:** GADM 4.1, downloaded only by `geometry.py`: FRA 1, NLD 1, BEL 2, LUX 1,
  GBR 1 and 2, IRL 1, MCO 0. The GADM licence note from the USA app applies here too.
- **Boundary repairs**, all confirmed against the source files:
  - Match units by code, not name. England, Cork, South Holland and many English districts have
    the name `NA`; Lancashire also has no HASC code.
  - Drop the Dutch water bodies (IJsselmeer and Zeeuwse meren), leaving 12 provinces.
  - One GBR level 1 feature near Shetland has no properties. Assign it to Scotland.
  - Merge Luxembourg's 3 districts, Ireland's 26 counties into 4 provinces, and England's 117
    districts into 9 regions by removing shared edges. Merging gave closed outlines for the Irish
    provinces and for England as a whole; the nine regions still need building and checking.
- **Simplification:** neighbouring Destinations must not show gaps or overlaps along shared
  borders at any zoom level. Small Destinations (Brussels, Monaco, Luxembourg, London) keep finer
  detail. The scale is about three times the USA map's, so its tolerances cannot be reused as is.
- **Main map:** Web Mercator, roughly longitude −10.7 to 9.6 and latitude 41.3 to 60.9. That is
  about 1.6 times taller than wide, so the initial view fits the height on desktop and the free
  space at the sides can hold the legend and Monaco's Inset.
- **Labels:** short names chosen per Destination, with a zoom level at which each appears.
  Brussels has an offset label with a leader line that also selects it.
- **Data model:** the USA profile fields, plus: Country; optional Local names, each with a language
  code, for Destinations and cities; a Capital or Main city flag; and the landmark's name, drawing
  type and colours. Landmark data lives with the profile instead of in the page shell.
- **Local names:** only names in an official language of that place, and only when they differ from
  the English name. Examples: Friesland · Fryslân, Brussels · Bruxelles / Brussel, Wales · Cymru,
  Munster · An Mhumhain.
- **Sensitive names:** use "Derry/Londonderry" for the city. Use neutral wording about borders and
  sovereignty.
- **Monaco:** Monaco is its own Capital, with Monte Carlo as a second marker labelled as a district.
- **Universities:** 1–3 per Destination, allowing universities of applied sciences and named
  branch campuses. Never invent one or list one from another Destination.
- **Landmarks:** about 30 original drawings shared across 54 named landmarks by recolouring.
  Famous ones, including the Eiffel Tower, Big Ben, the Atomium and Kinderdijk's windmills, get
  their own drawing.
- **Illustrations:** 54 × 6 = 324 distinct inline SVG postcards built from category templates plus
  each Destination's motif and palette.
- **Lookup links:** the existing contract (exact term, Google URL, new tab, `noopener noreferrer`,
  accessible name, longest match first). Word boundaries must recognise accented letters.
- **Quiz:** three clue types. Skip the Capital clue whenever it contains the Destination's name.
  That affects nine: Antwerp, Brussels, Groningen, Liège, London, Luxembourg, Monaco, Namur and
  Utrecht. The 12 without a Capital are asked about by Main city. Specialty clues must not contain
  the answer's name or fit two Destinations.
- **Mascot:** Tilly, an original red fox with a travel scarf and rail satchel.
- **Storage:** `localStorage` keys use the `western-europe-tour.` prefix, because apps opened from
  disk can share storage. Play continues in memory if storage is unavailable.

## Testing Decisions

Use the USA app's three seams and test what players see and can do.

1. **Content and geometry checks (Python):** exactly 54 ids matching between map and profiles;
   correct Country counts; required fields; one Capital or Main city, with the right 12 using Main
   city; every city inside its Destination; no placeholders or duplicate names; valid Local names
   and Lookup terms; usable Quiz clues; closed outlines and no gaps between neighbours.
2. **Offline browser suites (Playwright, system Chrome):** map, profile, stamps, mascot, quiz, and
   a11y-touch. Each asserts zero network requests and zero runtime errors. Each suite can run on
   its own, so they can run at the same time. Lookup checks reuse `tests/lookup.cjs` unchanged.
3. **End-to-end check:** `verify-all` covers the 42 stories, file size, assets, and whether the
   generated page matches its sources.

Artwork quality, factual accuracy and British English also need a manual review.

## Out of Scope

- Overseas France, the Dutch Caribbean, Gibraltar, the Isle of Man, Jersey and Guernsey.
- Any feature the USA app does not already have, other than what this geography requires.
- Changes to the Japan or USA apps, or extracting a shared engine.
- Full translations or a language switch.
- Raster images, external assets, accounts, servers or analytics.

## Further Notes

- Coding starts only after the user explicitly approves it.
