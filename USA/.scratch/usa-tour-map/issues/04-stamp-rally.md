# 04: Stamp rally n / 51

**What to build:** The first click on a State awards its Stamp with animation and sound. A HUD shows `n / 51` Stamps, persisted across reloads, with a reset-progress button requiring confirmation. Reaching 51/51 triggers a celebration and an original completion certificate. Stamp persistence and celebration browser tests pass.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] First visit to a State awards its Stamp; progress shows `n / 51` and persists across reloads
- [x] Reset requires confirmation and clears progress
- [x] 51/51 shows a celebration and completion certificate
- [x] Stamp browser tests pass

## Comments

Offline Chrome tests verified first visits, persistence across reloads, confirmed reset and the certificate at 51/51. See 9079bb9 and 8b1723c.
