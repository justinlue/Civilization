# 03: Japan: Lookup links tracer bullet for Hokkaido

**What to build:** For Hokkaido, curated proper nouns in readable Profile text become inline Lookup links. Each Prefecture and city record carries its own Lookup terms, validated against that record's linkable text. Lookup links appear in the Profile tagline, 3D landmark badge, Submenu entry descriptions and content lists, and City cards—not on map labels, buttons, tabs, quiz choices, or modal controls. Hokkaido exercises compound list items joined by `・` (for example 大通公園・札幌時計台), longest-match terms (for example 北海道大学 rather than 北海道 plus 大学), prose-only proper nouns (for example 本州), and excludes generic terms (for example 味噌ラーメン). The Japan content validator gains support for validating Lookup-term lists, and the Japan generated HTML is rebuilt.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Hokkaido and each of its city records have curated Lookup-term lists in the content data.
- [x] The content validator validates Lookup-term lists that are present: rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [x] Proper nouns render as Lookup links across the Profile tagline, 3D landmark badge, Submenu entry descriptions and lists, and City cards; every occurrence is linked.
- [x] Compound list items joined by `・` render each proper noun as its own link while the separator remains plain text.
- [x] Generic terms are not turned into links.
- [x] Matching is longest-first, so 北海道大学 is linked as one term.
- [x] Each Lookup link points to `https://www.google.com/search?q=<encoded exact term>`, opens in a new tab, and carries `rel="noopener noreferrer"`.
- [x] Lookup links have inline link styling, pointer cursor, a descriptive tooltip and accessible name, a visible keyboard focus ring, and work with keyboard activation and touch.
- [x] Clicking a Lookup link does not trigger map selection, close the Profile, or switch Submenu entries.
- [x] No Lookup links appear on map labels, buttons, tabs, quiz choices, or modal controls.
- [x] Loading the Japan app still produces zero network requests; only activating a Lookup link opens the external Google URL.
- [x] Japan profile, accessibility, and offline tests pass, and the generated HTML is rebuilt in sync with the content data.

## Comments

5c6f1dd added Hokkaido terms, validation and rendering. Profile tests covered 北海道大学 and separate links around ・. 00a2fc5 checked keyboard and touch activation offline.
