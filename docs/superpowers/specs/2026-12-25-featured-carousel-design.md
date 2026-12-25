# Featured songs swipe row on phones

Approved by the curator 2026-12-25 from a mock-up (option A, "swipe one card", 8 songs):
https://claude.ai/artifact/XpLFtGXZgTAY38JPws3DGU

**Why.** Four stacked cards took 478px of a phone screen and pushed Browse most of a screen down.

**What.** At 600px and narrower the home page's featured songs are one row that the visitor swipes: the same
sideways card, one at a time, the next one peeking in, position dots underneath. 8 songs, picked at random from the
curator's featured songs on each load. Wider screens are unchanged (four cards).

**Not doing.** No auto-advance, arrows or tappable dots; no carousel library; no memory of the position.

**Approaches.** A: one card at a time (saves about 300px, keeps genre, year and length) - chosen.
B: small cover tiles (saves about 190px, shows more at once, drops genre and year).

**How.** Native CSS scroll snapping (touch, trackpad, Shift+wheel and keyboard focus work without script); one small
pure function picks the current dot. `/api/spotify/songs/featured` allows up to 8 (default stays 4).
