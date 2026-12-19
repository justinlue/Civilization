# 05: Anime layer — mascot, sound, flavour

**What to build:** The fun factor. An original inline-SVG chibi mascot, こはる (sailor-style uniform, travel hat, camera), reacts in speech bubbles to hover, selection, stamps and quiz results. Sunny travel-poster styling with sparkle and speed-line transitions. Synthesized WebAudio effects (hover tick, stamp "pon!", correct/wrong, fanfare) that start after the first user gesture, with a mute toggle remembered across reloads. Reduced-motion preferences are respected.

**Blocked by:** 03

**Status:** resolved

- [x] こはる appears with speech bubbles reacting to hover, select and stamp events
- [x] Sparkle/speed-line transitions play on selection and stamp moments
- [x] Sound effects play after first interaction; mute toggle works and persists
- [x] Reduced-motion users get no disorienting animation; no copyrighted characters or external assets

## Comments

Verified inline-SVG chibi mascot こはる (map + quiz modal), hover/select/stamp/47-complete/quiz speech-bubble reactions, sparkle & speed-line transitions (including modal celebration bursts), reduced-motion suppression, gesture-gated 5-sound WebAudio synth, and persistent mute toggle with storage fallback. See 3048020, edee1c2, and f1d4ca6.
