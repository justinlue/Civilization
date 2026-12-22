# 06: Cross-app accessibility, offline, and end-to-end verification

**What to build:** Final verification that copyability and Lookup links work together across both the USA and Japan apps. This covers keyboard and touch activation, accessible names and focus rings, zero network requests on load, external navigation only after a click, generated-file parity, asset and size limits, and confirmation that the copy fix and Lookup links do not interfere with existing Profile, Submenu, City card, quiz, stamp, or Mascot behavior.

**Blocked by:** 01 — Japan: make informational text copyable; 04 — USA: complete Lookup terms for all States and cities; 05 — Japan: complete Lookup terms for all Prefectures and cities

**Status:** resolved

- [x] Both apps' full offline verification suites pass with zero network requests, zero runtime errors, and generated HTML in sync with source data.
- [x] Japan informational text remains selectable and copyable across Profile, City cards, quiz, certificate, stamp tooltips, and Mascot dialogue, while the map canvas and controls remain non-selectable.
- [x] USA copy behavior remains unchanged.
- [x] Lookup links across all States and Prefectures work with keyboard Tab/Enter, touch, accessible names, tooltips, and visible focus rings.
- [x] Tests that activate Lookup links intercept or stub external navigation so the test suite remains offline.
- [x] Lookup link activation opens the exact Google search URL in a new tab without disturbing map selection, Profile state, Submenu state, or Stamp progress.
- [x] Both apps stay within their size and asset limits and contain no unexpected runtime assets.
- [x] The glossary terms Lookup term and Lookup link are present in both app glossaries.

## Comments

00a2fc5 and 722f1fb passed Python checks, standalone browser suites and offline verification (USA 42 stories, Japan 36 plus 16) with no runtime errors or network requests. The animation check passed on retry. Tests checked link metadata across all profiles and exercised Tab, Enter and emulated touch on representative profiles with external navigation intercepted. See ticket 01 for clipboard and device coverage.
