# 04: Stamp rally

**What to build:** The core collection loop. The first time a Prefecture is clicked it earns its Stamp with a stamp animation; a HUD shows `n / 47` and the collected stamps. Progress persists across reloads in localStorage (with a safe fallback if storage is unavailable). A reset button clears progress behind a confirmation. At 47/47 the player gets a celebration and a 「日本一周 制覇」 certificate card.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] First click on a Prefecture awards its Stamp; repeat clicks do not double-count
- [ ] HUD shows `n / 47` and updates immediately
- [ ] Progress survives reload; reset asks for confirmation and clears it
- [ ] 47/47 triggers a celebration and shows the certificate
- [ ] Storage failures do not break the app
