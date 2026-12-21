# AGENTS.md

**日本めぐり 47** (`Japan/index.html`): a single self-contained offline HTML game with a zoomable,
pannable vector map of Japan's 47 prefectures (Mainland, Okinawa/Amami, and Ogasawara insets),
155 cities, a 3D extruded selection relief with 47 per-prefecture 3D scenic landmark dioramas
(e.g. Mt. Fuji on Yamanashi, Tokyo Tower & Skytree on Tokyo, Kinkaku-ji on Kyoto) and a `3D`
tabletop view toggle, a data-driven **Profile submenu** with 6 submenu entries (`Attractions`,
`Specialties`, `Transport`, `Landscapes`, `Natural resources`, `Universities`) and per-prefecture
interactive 3D-tilt inline SVG illustrations, a persistent `n / 47` Stamp rally with a
「日本一周 制覇」 certificate, an inline-SVG mascot (こはる) with CSS FX and mutable WebAudio SFX,
the 旅の達人 10-question quiz, and full keyboard/touch/phone bottom-sheet support.

- **Runtime deliverable**: `Japan/index.html` (~322 KB; must stay under ~4 MB with zero external
  assets, webfonts, CSS/SVG `url()`, or network requests). Edit HTML/CSS/JS directly in `index.html`;
  do not hand-edit the embedded `<script id="geometry">` or `<script id="content">` JSON blocks.
- **Build & verification artifacts**: `Japan/_build/` (raw GADM source data, Python build/validation
  scripts, and Playwright tests — not needed at runtime). Keep `Japan/` free of `node_modules` and
  `package.json`.
- **Spec & vocabulary**: `.scratch/japan-tour-map/spec.md`, `.scratch/japan-tour-map/submenu-spec.md`,
  `.scratch/japan-tour-map/issues/`, and `GLOSSARY.md`.

## Rebuilding geometry and content

Run from `Japan/` (Python 3):

```bash
# 1. Rebuild projected, simplified prefecture geometry from GADM 4.1 -> _build/mapgeo.json
python -I _build/build_geo.py _build/data/gadm41_JPN_1.json _build/mapgeo.json

# 2. Merge _build/content_1.json..content_6.json, validate all 47 prefectures, 155 cities,
#    entryDescriptions, landscapes, naturalResources, and universities -> _build/content.json
python -I _build/validate.py

# 3. Embed mapgeo.json and content.json in place into index.html
python -I _build/embed.py
```

## Running validators and browser tests

- **Content & validator tests**:
  ```bash
  python -I -B _build/validate_test.py  # Rejects missing/empty/placeholder entryDescriptions, landscapes, naturalResources, universities
  python -I -B _build/validate.py       # Content, submenu entries, placeholder & coordinate sanity for all 47 prefectures
  ```
- **Offline Playwright browser tests**: Each suite launches system Chrome (`channel: "chrome"`) with
  `{ offline: true }` against `file:///.../Japan/index.html` and asserts zero network requests and
  zero runtime errors. Install `playwright` outside `Japan/` (e.g. with
  `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`) and point `NODE_PATH` to its `node_modules`:
  ```bash
  # Run from Japan/ with NODE_PATH pointing to playwright's node_modules
  node _build/map-test.cjs          # Map geometry, hover, zoom/pan, insets, stamp imprint
  node _build/profile-test.cjs      # All 47 profiles, 6 submenu entries, 282 distinct inline SVGs, 155 cities, unobstructed markers
  node _build/stamp-test.cjs        # Stamp rally, reload persistence, reset confirm, 47/47 certificate, tooltip
  node _build/anime-test.cjs        # Koharu mascot reactions, FX, prefers-reduced-motion, WebAudio & mute
  node _build/quiz-test.cjs         # 旅の達人 10-question quiz (outline/capital/specialty), best-score persistence
  node _build/a11y-touch-test.cjs   # Touch drag/pinch, phone bottom sheet, keyboard nav, submenu ARIA/roving tabindex/persistence
  node _build/verify-all.cjs        # End-to-end check of 36 spec + 16 submenu user stories, 3D relief/landmark presence, validator contract, asset/size & JSON parity
  ```

## Agent skills

### Issue tracker

Local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.
