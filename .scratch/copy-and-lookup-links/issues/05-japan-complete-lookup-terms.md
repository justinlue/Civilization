# 05: Japan: complete Lookup terms for all Prefectures and cities

**What to build:** Curated Lookup terms exist for every Japan Prefecture and city record, so proper nouns become Lookup links across all 47 Prefectures. The content validator now requires a non-empty, valid Lookup-term list on every Prefecture and city record. Prose-only proper nouns are included, generic terms are excluded, and compound `・` items and longest-match behavior apply everywhere. Browser profile tests cover all Prefectures, and the Japan generated HTML is rebuilt.

**Blocked by:** 03 — Japan: Lookup links tracer bullet for Hokkaido

**Status:** ready-for-agent

- [ ] Every Prefecture record and every city record has a curated, non-empty Lookup-term list.
- [ ] The content validator requires Lookup-term lists on all records and rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [ ] Proper nouns in Profile taglines, 3D landmark badges, Submenu entry descriptions and lists, and City cards are linked across all 47 Prefectures; every occurrence is linked.
- [ ] Compound list items joined by `・` link each proper noun separately, and longest-match behavior applies.
- [ ] Proper nouns that appear only in prose are included; generic words and common nouns are excluded.
- [ ] Japan browser profile tests cover all 47 Prefectures and verify links, non-links for generic terms, absence of links on controls, new-tab behavior, and safe `rel` attributes.
- [ ] Loading the app still produces zero network requests, the app stays within its size and asset limits, and the generated HTML is rebuilt in sync with the content data.
