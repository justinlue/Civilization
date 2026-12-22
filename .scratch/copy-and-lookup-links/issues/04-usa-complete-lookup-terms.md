# 04: USA: complete Lookup terms for all States and cities

**What to build:** Curated Lookup terms exist for every USA State and city record, so proper nouns become Lookup links across all 51 States. The content validator now requires a non-empty, valid Lookup-term list on every State and city record. Prose-only proper nouns are included, generic terms are excluded, and the existing longest-match and link behavior applies everywhere. Browser profile tests cover all States, and the USA generated HTML is rebuilt.

**Blocked by:** 02 — USA: Lookup links tracer bullet for Alaska

**Status:** ready-for-agent

- [ ] Every State record and every city record has a curated, non-empty Lookup-term list.
- [ ] The content validator requires Lookup-term lists on all records and rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [ ] Proper nouns in Profile taglines, 3D landmark badges, Submenu entry descriptions and lists, and City cards are linked across all 51 States; every occurrence is linked.
- [ ] Proper nouns that appear only in prose are included; generic words and common nouns are excluded.
- [ ] Longest-match behavior and exact-term Google URLs work across all States.
- [ ] USA browser profile tests cover all 51 States and verify links, non-links for generic terms, absence of links on controls, new-tab behavior, and safe `rel` attributes.
- [ ] Loading the app still produces zero network requests, the app stays within its size and asset limits, and the generated HTML is rebuilt in sync with the content data.
