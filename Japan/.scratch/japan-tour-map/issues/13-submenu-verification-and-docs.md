# 13: Submenu end-to-end verification and docs

**What to build:** The end-to-end verification suite covers every Profile submenu user story, confirms zero network requests and the ~4 MB size budget, and checks content/geometry parity. Project agent guidance is updated to describe the submenu, the new content entries and the updated verification commands.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] End-to-end verification covers all Profile submenu user stories
- [x] Zero network requests, size budget and content/geometry parity checks pass
- [x] Project agent guidance reflects the submenu entries, illustrations and validation additions

## Comments

Updated `Japan/_build/verify-all.cjs` to verify all 36 `spec.md` and 16 `submenu-spec.md` user stories offline against `Japan/index.html` (275,012 bytes, ~268.6 KB, zero external assets/requests, exact JSON parity, real-data placeholder & overlap checks, and 235 distinct motif-bearing inline SVGs), extracted shared helpers in `submenu-test-helpers.cjs`, and updated `Japan/AGENTS.md`. All Python and Playwright suites pass. See `01835ad` and `86810e5`.
