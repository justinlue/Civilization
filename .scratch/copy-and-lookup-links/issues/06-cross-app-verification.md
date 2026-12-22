# 06: Cross-app accessibility, offline, and end-to-end verification

**What to build:** Final verification that copyability and Lookup links work together across both the USA and Japan apps. This covers keyboard and touch activation, accessible names and focus rings, zero network requests on load, external navigation only after a click, generated-file parity, asset and size limits, and confirmation that the copy fix and Lookup links do not interfere with existing Profile, Submenu, City card, quiz, stamp, or Mascot behavior.

**Blocked by:** 01 — Japan: make informational text copyable; 04 — USA: complete Lookup terms for all States and cities; 05 — Japan: complete Lookup terms for all Prefectures and cities

**Status:** ready-for-agent

- [ ] Both apps' full offline verification suites pass with zero network requests, zero runtime errors, and generated HTML in sync with source data.
- [ ] Japan informational text remains selectable and copyable across Profile, City cards, quiz, certificate, stamp tooltips, and Mascot dialogue, while the map canvas and controls remain non-selectable.
- [ ] USA copy behavior remains unchanged.
- [ ] Lookup links across all States and Prefectures work with keyboard Tab/Enter, touch, accessible names, tooltips, and visible focus rings.
- [ ] Tests that activate Lookup links intercept or stub external navigation so the test suite remains offline.
- [ ] Lookup link activation opens the exact Google search URL in a new tab without disturbing map selection, Profile state, Submenu state, or Stamp progress.
- [ ] Both apps stay within their size and asset limits and contain no unexpected runtime assets.
- [ ] The glossary terms Lookup term and Lookup link are present in both app glossaries.
