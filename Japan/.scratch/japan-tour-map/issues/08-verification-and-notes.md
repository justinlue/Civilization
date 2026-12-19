# 08: Verification pass and project notes

**What to build:** A final end-to-end check of every user story in the spec with the real app: offline load with no network requests or console errors, all 47 profiles and cities, hover/select/fly-to, insets, stamps and persistence, reset, 47/47 certificate, quiz round, sound/mute, keyboard, touch/responsive layout, and total file size under ~4 MB. Add a short `AGENTS.md` for the project.

**Blocked by:** 04, 05, 06, 07

**Status:** resolved

- [x] Every spec user story verified against the built `index.html`
- [x] No network requests, no console errors, size under ~4 MB
- [x] `AGENTS.md` describes the project, how to rebuild geometry/content, and how to run the validators

## Comments

Verified all 36 spec user stories offline against `Japan/index.html` (204,648 bytes, zero external requests, zero console/page errors) via `validate.py`, `map-test.cjs`, `profile-test.cjs`, `stamp-test.cjs`, `anime-test.cjs`, `quiz-test.cjs`, `a11y-touch-test.cjs`, and `verify-all.cjs`, and updated `Japan/AGENTS.md` with rebuild and validator commands. See b1af69c and f1d4ca6.
