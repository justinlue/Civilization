# Spec: Copyable Japan Entries and Proper-Noun Lookup Links

> Status: ready-for-agent
> Scope: USA and Japan tour-map apps
> Vocabulary: see `USA/GLOSSARY.md` and `Japan/GLOSSARY.md`.

## Problem Statement

The USA and Japan tour maps already show rich Profile content, but their text behaves
differently. In the USA app, a player can select and copy profile entries normally. In the Japan
app, text selection is disabled across the whole page, so players cannot copy Submenu entry
descriptions, item lists, City cards, taglines, quiz text, or other informational text. This makes
it hard to take notes, share a place name, or look up a Japanese term.

Separately, when players encounter a proper noun they do not know—such as 富士山, 東京大学,
Denali National Park, or the Alaska Railroad—they have no quick way to look it up. They have to
leave the app, open a search engine, and retype the term. The user wants proper nouns in profile
text to be directly clickable so a Google search for that exact term opens in a new tab, while
keeping the app offline and self-contained.

## Solution

- **Copyable Japan text:** Restore normal text selection for all informational text in the Japan
  app—Profile content, City cards, quiz text, the completion certificate, stamp tooltips, and
  Mascot dialogue—while keeping the map canvas and interactive controls non-selectable so dragging
  and tapping still work. No new Copy buttons are added; copying works the same way it already
  does in the USA app.
- **Lookup links in both apps:** Curated proper nouns in readable Profile text become inline
  **Lookup links**. Clicking one opens Google in a new tab searching for the exact term. Lookup
  links appear in Profile taglines, 3D landmark badges, Submenu entry descriptions and lists, and
  City cards, but not on map labels, buttons, tabs, quiz choices, or modal controls.
- **Curated, validated data:** Each place record in the content data carries its own **Lookup
  terms**—the proper nouns that actually appear in that place's displayed text. Content validators
  check these lists, and the build embeds them into the offline HTML file.

## User Stories

### Copying

1. As a Japan player, I want to select and copy a Submenu entry description, so that I can reuse
   its wording in notes or a message.
2. As a Japan player, I want to select and copy Submenu entry item lists, so that I can copy
   Attraction, Specialty, Landscape, Natural resource, and University names.
3. As a Japan player, I want to select and copy a City card's text, so that I can copy a Popular
   city's Attractions, Specialties, and Transport note.
4. As a Japan player, I want to select and copy a Prefecture's tagline and 3D landmark badge, so
   that I can copy the place's summary and landmark name.
5. As a Japan player, I want to select and copy quiz text, so that I can copy a question or
   answer for study.
6. As a Japan player, I want to select and copy the completion certificate text, so that I can
   keep or share my result.
7. As a Japan player, I want to select and copy stamp tooltip text and Mascot dialogue, so that I
   can copy any informational text the app shows me.
8. As a Japan player, I want copying to work with the mouse, keyboard shortcuts, the context menu,
   and long-press selection on touch devices, so that I can use whichever method is natural.
9. As a Japan player, I want dragging the map to pan without accidentally selecting map labels or
   UI text, so that map navigation stays reliable.
10. As a Japan player, I want buttons, tabs, the sheet handle, and modal controls to stay
    non-selectable, so that tapping and dragging controls do not create stray text selections.
11. As a USA player, I want the existing copy behavior to remain unchanged, so that the fix does
    not regress the USA app.
12. As a player, I do not want extra Copy buttons added, so that the profile stays compact and
    consistent with the existing interaction model.
13. As a player, I want copying a Lookup link to copy the plain proper-noun text, so that pasted
    text does not include HTML, URLs, or formatting.

### Lookup links

14. As a USA player, I want proper nouns in Profile text to be clickable, so that I can look up an
    unfamiliar name without leaving the app.
15. As a Japan player, I want proper nouns in Profile text to be clickable, so that I can look up
    Japanese place names, landmarks, and institutions.
16. As a player, I want proper nouns in Submenu entry descriptions to be clickable, so that I can
    look up a term mentioned in prose.
17. As a player, I want proper nouns in Submenu entry item lists to be clickable, so that I can
    look up listed Attractions, Specialties, Landscapes, Natural resources, and Universities.
18. As a player, I want proper nouns in taglines and 3D landmark badges to be clickable, so that I
    can look up the landmark named in the header.
19. As a player, I want proper nouns in City cards to be clickable, so that I can look up a
    Popular city's Attractions, Specialties, or Transport names.
20. As a player, I want proper nouns mentioned only in prose—not just those already listed as
    items—to be clickable, so that names like 本州, 津軽海峡, 関東平野, 日光, 駿河湾, Alaska
    Railroad, and Valdez can be looked up.
21. As a player, I want generic words and common nouns not to become links, so that only genuine
    proper nouns are clickable.
22. As a player, I want the longest matching proper noun to win, so that 北海道大学 is one link
    rather than 北海道 plus 大学.
23. As a player, I want list items containing several names joined by `・` to give each proper
    noun its own link, so that 大通公園・札幌時計台 has two separate lookups and the separator stays
    plain text.
24. As a player, I want every occurrence of a Lookup term in a place's text to be linked, so that
    I do not have to find the first mention to click it.
25. As a player, I want clicking a Lookup link to search Google for the exact term, so that I get
    relevant results without extra words changing the query.
26. As a player, I want the search query to be properly URL-encoded, so that Japanese characters,
    spaces, punctuation, and apostrophes work correctly.
27. As a player, I want Lookup links to open Google in a new tab, so that the map, selected place,
    and Stamp progress stay intact.
28. As a player, I want the new tab to be isolated with `noopener noreferrer`, so that the search
    page cannot access or manipulate the app tab.
29. As a player, I want Lookup links to look like links, so that I can tell proper nouns are
    clickable before I try.
30. As a player, I want Lookup links to show a pointer cursor and a descriptive tooltip, so that
    the destination is clear.
31. As a keyboard user, I want Lookup links to be reachable with Tab and activated with Enter, so
    that I can use the feature without a mouse.
32. As a keyboard user, I want a visible focus ring on Lookup links, so that I can see which link
    is focused.
33. As a screen-reader user, I want each Lookup link to have an accessible name that includes the
    term and says it opens a Google search, so that I understand what activating it will do.
34. As a touch user, I want tapping a Lookup link to open the Google search, so that the feature
    works on phones and tablets.
35. As a player, I want clicking a Lookup link not to trigger map selection, close the profile, or
    switch Submenu entries, so that looking up a term does not disturb my place.
36. As a player, I want Lookup links to appear only in readable Profile text, not on map labels,
    buttons, tabs, quiz choices, or modal controls, so that existing click actions keep their
    meaning.
37. As a player, I want Lookup link styling to have sufficient contrast in the existing theme, so
    that linked text remains readable.
38. As a player who prefers reduced motion, I want Lookup links not to add animation, so that the
    app continues to respect my setting.
39. As a player, I want the 3D-tilt illustration, profile scrolling, and bottom-sheet behavior to
    keep working around Lookup links, so that the profile remains usable.
40. As a player, I want the app to load with zero network requests even though Lookup links exist,
    so that the offline guarantee is preserved; Google is contacted only after I click a link.

### Content data and maintenance

41. As a content maintainer, I want each State, Prefecture, and city record to carry its own
    Lookup terms, so that curation and review stay local to the place.
42. As a content maintainer, I want a city's Lookup terms validated against that city's displayed
    text, so that City card links are accurate.
43. As a content maintainer, I want every place and city to have a valid Lookup-term list, so that
    the feature is complete across all 51 States and 47 Prefectures.
44. As a content maintainer, I want the validator to reject empty, duplicate, placeholder, or
    non-string Lookup terms, so that bad data cannot ship.
45. As a content maintainer, I want the validator to reject a Lookup term that does not appear in
    that record's linkable text, so that stale terms are caught.
46. As a content maintainer, I want Lookup terms to support both English and Japanese text, so
    that both apps use the same content model.
47. As a content maintainer, I want the curated list to exclude generic words and common nouns,
    so that the app does not create misleading links.
48. As a content maintainer, I want the build to embed Lookup terms into the single offline HTML
    file, so that the runtime needs no extra files or requests.
49. As a content maintainer, I want the generated HTML to stay in sync with source data, so that
    the checked-in app reflects the curated Lookup terms.
50. As a content maintainer, I want the existing size and asset limits to remain satisfied, so
    that the apps stay lightweight and self-contained.
51. As a maintainer, I want the domain glossary to define Lookup term and Lookup link, so that
    future changes use the same vocabulary.
52. As a maintainer, I want existing profile behavior—all Submenu entries, City cards, stamps,
    quiz, and accessibility—to keep working, so that the new feature is additive.

## Implementation Decisions

- **Japan selection policy:** Remove the page-wide `user-select: none` from the Japan app. Apply
  non-selection only to the map canvas and interactive controls (for example buttons, tabs, sheet
  handles, and modal controls). All informational text becomes selectable and copyable. No Copy
  buttons or clipboard API are added.
- **USA selection policy:** Keep the USA behavior as-is, where only the map canvas is
  non-selectable; verify it remains unchanged.
- **Lookup term data model:** Add a per-record `lookupTerms` list to the content data for each
  State and Prefecture, and for each city record. The list contains the curated proper-noun surface
  forms that appear in that record's linkable text. A place's terms cover its Profile tagline,
  3D landmark badge, Submenu entry descriptions and content, and City card text; city terms cover
  that City card. Terms are plain strings and may be Japanese or English.
- **Curation rule:** Lookup terms are proper nouns only: place names, landmarks, Attractions,
  Universities, named Landscapes and Natural resources, named transport lines, and similar named
  entities. Generic terms and common nouns (for example `Salmon`, `味噌ラーメン`, `capital`) are
  excluded. Curation is explicit; the runtime does not guess proper nouns from capitalization or
  kanji patterns.
- **Prose coverage:** Terms include proper nouns that appear only in prose and are not already
  list items, such as 本州, 津軽海峡, 関東平野, 日光, 駿河湾, Alaska Railroad, and Valdez.
- **Link rendering:** Each profile renderer gains a text-linking step that escapes text, matches
  curated terms longest-first, and wraps each match in an inline anchor. Matches must not overlap
  or nest, and separators such as `・` remain plain text. The rendered text content must stay
  identical to the source text apart from the added anchors.
- **Link contract:** Each anchor points to `https://www.google.com/search?q=<encoded exact term>`,
  opens in a new tab, and carries `rel="noopener noreferrer"`. The query is the term exactly as
  displayed, URL-encoded, with no added words such as "meaning" or "意味".
- **Accessible link markup:** Each anchor has a descriptive tooltip and accessible name that
  includes the term and says it opens a Google search. The language matches the surrounding
  content. Links are focusable with a visible focus ring matching the app's existing profile focus
  styles.
- **Link styling:** Lookup links use the app's existing accent palette with an underline and
  pointer cursor. They add no animation and respect reduced-motion settings.
- **Link surfaces:** Linkify readable Profile text only: taglines, 3D landmark badges, Submenu
  entry descriptions, Submenu entry content lists, and City cards. Do not linkify map labels,
  buttons, tabs, quiz choices, modal controls, or other interactive labels.
- **Event isolation:** Clicking a Lookup link must not bubble into map selection, profile close,
  Submenu tab activation, or other existing handlers. The link opens in a new tab so the app's
  state is preserved.
- **Validation:** Extend the existing content validators to require `lookupTerms` on every place
  and city record, reject non-string/empty/duplicate/placeholder entries, and require each term to
  appear in that record's linkable text. Validation runs before the content is embedded into the
  single HTML output.
- **Build pipeline:** Keep the existing source-to-generated-HTML flow. Add the new data fields to
  the source content files, rebuild the generated HTML for both apps, and keep the generated files
  in sync.
- **Domain vocabulary:** Add **Lookup term** and **Lookup link** to both glossaries; these terms
  are the canonical names for the feature.

## Testing Decisions

- **What makes a good test:** Tests assert external behavior—what a player can select, copy, see,
  and click—plus data validity. They do not assert internal helper names, matching algorithms, or
  DOM construction details beyond the public link contract.
- **Preferred seams:** Reuse the existing content validators and browser profile suites rather than
  creating a new test harness. The highest existing seams are:
  - Content validators for each app, which already check all place and city records.
  - Browser profile tests that visit every State/Prefecture and every Submenu entry, and open City
    cards.
  - Offline/end-to-end verification suites that assert zero network requests, zero runtime errors,
    asset limits, and generated-file parity.
  - Accessibility/touch suites for keyboard focus, touch behavior, and bottom-sheet behavior.
- **Copy tests:** In the Japan browser profile suite, verify that profile text, City card text, and
  other informational text can be selected and copied, while the map canvas and interactive
  controls remain non-selectable. Exercise selection through real browser interaction where
  practical, and keep the USA copy behavior covered.
- **Lookup link tests:** Extend the USA and Japan profile browser suites to verify, across all
  places and entries, that curated proper nouns render as links with the exact Google URL, new-tab
  behavior, and safe `rel` attributes; that generic terms are not links; that longest-match and
  compound `・` cases behave correctly; and that links do not appear on map labels, buttons, tabs,
  quiz choices, or modal controls.
- **Keyboard, touch, and accessibility tests:** Extend the existing accessibility/touch suites to
  verify Tab focus, Enter activation, visible focus, accessible names, touch activation, and
  reduced-motion behavior for Lookup links.
- **Offline tests:** Keep the existing offline guarantee. Loading either app must still produce
  zero network requests; only clicking a Lookup link opens an external Google URL in a new tab.
  Tests that simulate link activation should intercept or stub the external navigation so the test
  remains offline.
- **Validator tests:** Extend the content-validator test suites to cover missing, empty, duplicate,
  placeholder, non-string, and absent-from-text Lookup terms, plus valid English and Japanese
  terms.
- **Prior art:** Follow the existing patterns: Python content validators for data checks,
  Playwright browser suites for profile/accessibility/offline behavior, and the end-to-end
  verification runners for generated-file parity and asset limits.

## Out of Scope

- Adding Copy buttons, a clipboard menu, or a custom copy interaction.
- Automatic proper-noun detection using NLP, capitalization heuristics, or kanji/script patterns.
- Linking generic words, common nouns, UI chrome, map labels, buttons, tabs, quiz choices, or
  modal controls.
- Changing the search engine, using a different Google domain, adding query suffixes such as
  "meaning" or "意味", opening results in the same tab, or showing in-app definitions or previews.
- Fetching Google content, link previews, or favicons at load time.
- Rewriting Profile content beyond adding Lookup terms and the minimum markup needed for links.
- Changing the USA copy behavior, which already works.
- Adding translations or changing the existing English/Japanese language mix.

## Further Notes

- The grilling sessions for this feature were answered "yes to all" across three rounds.
- Both glossaries already record **Lookup term** and **Lookup link**.
- The Japan app currently sets `user-select: none` on the whole body; the USA app only sets it on
  the map canvas. That difference explains the reported copy behavior.
- The existing validators accept additional fields today, but they will be extended so the new
  Lookup-term lists are required and validated rather than silently accepted.
- Offline tests must remain offline. External navigation happens only when a player clicks a
  Lookup link, and it opens in a new tab.
