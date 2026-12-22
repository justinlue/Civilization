# 04: USA: complete Lookup terms for all States and cities

**What to build:** Curated Lookup terms exist for every USA State and city record, so proper nouns become Lookup links across all 51 States. The content validator now requires a non-empty, valid Lookup-term list on every State and city record. Prose-only proper nouns are included, generic terms are excluded, and the existing longest-match and link behavior applies everywhere. Browser profile tests cover all States, and the USA generated HTML is rebuilt.

**Blocked by:** 02 — USA: Lookup links tracer bullet for Alaska

**Status:** resolved

- [x] Every State record and every city record has a curated, non-empty Lookup-term list.
- [x] The content validator requires Lookup-term lists on all records and rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [x] Proper nouns in Profile taglines, 3D landmark badges, Submenu entry descriptions and lists, and City cards are linked across all 51 States; every occurrence is linked.
- [x] Proper nouns that appear only in prose are included; generic words and common nouns are excluded.
- [x] Longest-match behavior and exact-term Google URLs work across all States.
- [x] USA browser profile tests cover all 51 States and verify links, non-links for generic terms, absence of links on controls, new-tab behavior, and safe `rel` attributes.
- [x] Loading the app still produces zero network requests, the app stays within its size and asset limits, and the generated HTML is rebuilt in sync with the content data.

## Comments

9e9d68d required curated terms across all 51 USA profiles and their city cards. The profile suite checked link destinations and attributes throughout. The occurrence checks in 722f1fb detected a deliberately omitted repeat.
