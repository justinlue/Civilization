# 06: Stamp rally

**What to build:** A first visit awards a Stamp with an animation. The `n / 54` counter survives reloads, reset asks for confirmation, and completing the rally opens a certificate.

**Blocked by:** 01

**Status:** resolved

- [x] Each Destination awards one Stamp, and repeat visits add none
- [x] Progress survives a reload and uses its own storage prefix
- [x] Reset needs confirmation
- [x] The celebration and certificate appear at 54 / 54 and can be reopened
- [x] The offline stamps suite passes, including with storage unavailable

## Comments

Implemented in `840f4df` (merged in `df55e53`). Verified on `codex/western-europe-tour-map` (`a9334d9`) with `node tests/stamps.cjs` (including `western-europe-tour.` storage prefix, reset confirmation, 54/54 certificate open/reopen, reduced motion, and `SecurityError` in-memory fallback).
