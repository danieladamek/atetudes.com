# Home neck as a demo — mockup (2026-12-17)

`tools/neck_demo.mjs` derives `neck.json` from the engine (12 keys; lenses Window, Triads, Voice leading; ~20,900 assertions).
`neck-demo.js` + `neck-demo.css` draw it on the home page in place of the static `neck-N.svg` and add a quiet control strip:
key, lens, window ‹ ›, play, and a "Scale" dimmer that fades the non-chord tones to 0. Each load picks a key, lens and window.

To view: copy `site/` somewhere, put `neck.json` in `assets/art/`, the two files in `assets/`, replace the `<img class="neck">`
with `<div class="neck"></div>` and load both files. `?key=Bb&lens=window&pos=1&step=0&dim=0` pins a view.
