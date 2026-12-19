# 04: Stamp rally

**What to build:** The core collection loop. The first time a Prefecture is clicked it earns its Stamp with a stamp animation; a HUD shows `n / 47` and the collected stamps. Progress persists across reloads in localStorage (with a safe fallback if storage is unavailable). A reset button clears progress behind a confirmation. At 47/47 the player gets a celebration and a 「日本一周 制覇」 certificate card.

**Blocked by:** 03

**Status:** resolved

- [x] First click on a Prefecture awards its Stamp; repeat clicks do not double-count
- [x] HUD shows `n / 47` and updates immediately
- [x] Progress survives reload; reset asks for confirmation and clears it
- [x] 47/47 triggers a celebration and shows the certificate
- [x] Storage failures do not break the app

## Comments

Verified a full 47-stamp tour, the certificate, reload, duplicate visits, reset confirmation and storage fallback. See 01df79b and 589bf6e.
