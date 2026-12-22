# 05: Japan: complete Lookup terms for all Prefectures and cities

**What to build:** Curated Lookup terms exist for every Japan Prefecture and city record, so proper nouns become Lookup links across all 47 Prefectures. The content validator now requires a non-empty, valid Lookup-term list on every Prefecture and city record. Prose-only proper nouns are included, generic terms are excluded, and compound `・` items and longest-match behavior apply everywhere. Browser profile tests cover all Prefectures, and the Japan generated HTML is rebuilt.

**Blocked by:** 03 — Japan: Lookup links tracer bullet for Hokkaido

**Status:** resolved

- [x] Every Prefecture record and every city record has a curated, non-empty Lookup-term list.
- [x] The content validator requires Lookup-term lists on all records and rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [x] Proper nouns in Profile taglines, 3D landmark badges, Submenu entry descriptions and lists, and City cards are linked across all 47 Prefectures; every occurrence is linked.
- [x] Compound list items joined by `・` link each proper noun separately, and longest-match behavior applies.
- [x] Proper nouns that appear only in prose are included; generic words and common nouns are excluded.
- [x] Japan browser profile tests cover all 47 Prefectures and verify links, non-links for generic terms, absence of links on controls, new-tab behavior, and safe `rel` attributes.
- [x] Loading the app still produces zero network requests, the app stays within its size and asset limits, and the generated HTML is rebuilt in sync with the content data.

## Comments

f7a0ebb required curated terms for all 47 prefectures and 155 city cards. The profile suite checked compound items, link destinations and attributes. 722f1fb added checks for repeated matches and corrected inline landmark JSON parsing.
