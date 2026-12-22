# 02: USA: Lookup links tracer bullet for Alaska

**What to build:** For Alaska, curated proper nouns in readable Profile text become inline Lookup links. Each State and city record carries its own Lookup terms, validated against that record's linkable text. Lookup links appear in the Profile tagline, 3D landmark badge, Submenu entry descriptions and content lists, and City cards—not on map labels, buttons, tabs, quiz choices, or modal controls. Alaska covers list and prose proper nouns (for example Denali National Park, Anchorage Museum, Inside Passage, Alaska Railroad, Valdez) and excludes generic terms (for example Salmon, King crab, Reindeer sausage). The USA content validator gains support for validating Lookup-term lists, and the USA generated HTML is rebuilt.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Alaska and each of its city records have curated Lookup-term lists in the content data.
- [ ] The content validator validates Lookup-term lists that are present: rejects non-string, empty, duplicate, placeholder, and absent-from-text terms.
- [ ] Proper nouns render as Lookup links across the Profile tagline, 3D landmark badge, Submenu entry descriptions and lists, and City cards; every occurrence is linked.
- [ ] Generic terms are not turned into links.
- [ ] Matching is longest-first, so a longer proper noun is not split into shorter terms.
- [ ] Each Lookup link points to `https://www.google.com/search?q=<encoded exact term>`, opens in a new tab, and carries `rel="noopener noreferrer"`.
- [ ] Lookup links have inline link styling, pointer cursor, a descriptive tooltip and accessible name, a visible keyboard focus ring, and work with keyboard activation and touch.
- [ ] Clicking a Lookup link does not trigger map selection, close the Profile, or switch Submenu entries.
- [ ] No Lookup links appear on map labels, buttons, tabs, quiz choices, or modal controls.
- [ ] Loading the USA app still produces zero network requests; only activating a Lookup link opens the external Google URL.
- [ ] USA profile, accessibility, and offline tests pass, and the generated HTML is rebuilt in sync with the content data.
