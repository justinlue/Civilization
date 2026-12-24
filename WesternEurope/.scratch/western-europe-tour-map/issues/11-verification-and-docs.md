# 11: Final verification and documentation

**What to build:** An end-to-end check covers all 42 stories. The project has the same agent guidance and domain notes as the USA app.

**Blocked by:** 10

**Status:** resolved

- [x] The validator enforces all 54 complete Destinations
- [x] `verify-all` passes for 42 stories, zero network requests, zero runtime errors and size under 4,000,000 bytes
- [x] The generated page matches its sources
- [x] `AGENTS.md` and `docs/agents/domain.md` describe build, tests, rules and the GADM licence note
- [x] Japan and USA files are unchanged
- [x] Remaining limits and manual review results are recorded here

## Comments

Implemented in `c6d7c4f` (merged in `fa1b8e0`) and updated documentation wording after code review in `2be8873` (`f00aa26`).

### Automated Verification (`f00aa26` on `codex/western-europe-tour-map`)
- `python WesternEurope/tests/geometry.py <gadm-dir>`: `Geometry OK: 54 destinations, 193 rings, 536,175 bytes`
- `python WesternEurope/scripts/validate_content.py`: `Validated 54 of 54 destinations.` (strict full mode)
- `python WesternEurope/tests/validate_content_test.py`: `24 tests OK` (including strict 54-Destination & 4-fragment `build.py` checks)
- `python WesternEurope/build.py`: `Built WesternEurope/index.html (837,498 bytes)` (< 4,000,000 bytes, zero external/raster assets, matches sources)
- `node WesternEurope/tests/verify-all.cjs`: `Western Europe offline verification passed · 42 stories` (`map`, `profile`, `stamps`, `mascot`, `quiz`, `a11y-touch` all passing with zero network requests and zero runtime errors)
- `Japan/`, `USA/`, and `tests/lookup.cjs`: verified untouched (`git diff --name-only main..HEAD -- Japan/ USA/ tests/lookup.cjs` empty).

### Manual Review & Remaining Limits
- **Visual eye review completed:** Inspected Playwright screenshots of 2D/3D relief and all 35 landmark drawings across small (`MC`, `BE-BRU`, `GB-LND`, `LU`) and large/iconic/enclave/multi-island (`FR-IDF`, `NL-ZH`, `GB-SCT`, `NL-ZE`, `BE-VBR`, `FR-NAQ`) Destinations, Tilly across all 7 moods, and desktop (`1280x800`) + phone (`360x780`, `320x620`) responsive layouts. Visual overlaps found during review were fixed and re-verified.
- **Physical touch hardware:** Touch pan, two-finger pinch, Bottom sheet, and tap targets were verified via Chrome DevTools Protocol mobile emulation (`360x780`, `390x844`, `320x620`); native iOS Safari / Android Chrome long-press selection callouts and physical high-DPI feel remain unverified on real devices.
- **Screen-reader audio readout:** ARIA roles (`tablist`/`tab`/`tabpanel`, dialogs), focus return, and BCP-47 `<span lang="...">` attributes across all 8 official non-English languages (`fr`, `nl`, `fy`, `de`, `lb`, `cy`, `gd`, `ga`) are verified in the DOM, but live NVDA / VoiceOver / TalkBack pronunciation (including minority-language voice fallback) has not been auditioned.
- **WebAudio playback:** Gesture-gating, 5 distinct melodies, and mute persistence are verified programmatically; speaker/headphone loudness and timbre have not been auditioned by ear.
- **Editorial & licensing:** Automated checks verify British English spellings, factual schema rules, `Derry/Londonderry`, and Ulster's 3-of-9-counties note, but a human editorial pass over all 54 profiles is still recommended before public release. Review the GADM 4.1 licence (<https://gadm.org/license.html>) before redistribution or commercial use.
