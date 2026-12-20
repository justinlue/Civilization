# 05: Mascot, FX and sound

**What to build:** An original US-flavoured inline-SVG mascot reacts in speech bubbles to hovers, selections, Stamps and quiz answers. Sparkle transitions, manga speed-lines and a sunny travel-poster palette give the anime feel. Synthesized WebAudio sound effects (tick, stamp, correct, wrong, fanfare) work behind a visible mute toggle, and reduced-motion is respected.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Original mascot reacts with speech bubbles to the core player actions
- [x] Sparkle/speed-line effects and palette are present and respect reduced motion
- [x] Synthesized sounds play after first gesture; mute toggle works and persists
- [x] Animation and audio browser tests pass

## Comments

Offline Chrome tests covered mascot reactions, reduced motion, audio and mute persistence. Simulated `tour:answer` events exercised correct and wrong answers. Ticket 06 covers the quiz itself. See 992de58 and 8b1723c.
