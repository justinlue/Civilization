# 09: Profile submenu tracer bullet for existing entries

**What to build:** Every Prefecture profile gains a Profile submenu of data-driven Submenu entries instead of the current flat lists. Attractions, Specialties and Transport each become a selectable entry showing an original inline-SVG illustration, a short description and its existing content. The profile opens on Attractions, city cards stay compact, and the submenu works on desktop and in the phone bottom sheet. The content validator requires a description on every entry, and the profile browser tests are updated.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Every Prefecture profile shows a selectable Profile submenu with Attractions, Specialties and Transport as entries
- [ ] Each entry shows an inline-SVG illustration and a non-empty description alongside its existing content
- [ ] The profile defaults to Attractions and existing content and city cards behave as before
- [ ] Validator and profile tests pass; the app stays a single offline file with zero network requests and under the ~4 MB budget
