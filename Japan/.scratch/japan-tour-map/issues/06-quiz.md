# 06: 旅の達人 quiz

**What to build:** An optional bonus quiz reachable from the menu/HUD. Each round has 10 random questions of three types — (1) a Prefecture outline drawn from the embedded geometry → name the Prefecture, (2) Prefectural capital → which Prefecture, (3) Specialty → which Prefecture — always with 4 choices. Answers give instant right/wrong feedback with mascot reactions; an end screen shows the score and the best score is remembered.

**Blocked by:** 02, 03

**Status:** resolved

- [x] A round runs 10 random questions across all three types with 4 choices each
- [x] Correct and wrong answers give immediate feedback and advance
- [x] End screen shows score; best score persists across reloads
- [x] Outline questions render recognisable shapes and the right answer is always among the options

## Comments

Verified 10-question rounds spanning outline, capital, and unambiguous specialty questions with 4 shuffled options, recognisable single-ring framing for Okinawa/Tokyo/Nagasaki, instant right/wrong feedback with Koharu reactions inside the modal, end-screen score, best-score persistence across reloads, and storage fallback. See 7b717ac, b1af69c, and f1d4ca6.
