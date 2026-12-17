> **Frozen 2026-12-16 (Daniel).** No new entries. Shipped changes are one line each in `CHANGELOG.md`; the deploy records below stay verifiable by `tools/deploy_record.py`.

## 2026-11-25 — The blog is the Slog (Daniel, 261125)

- **`/blog/`** is titled **Slog**, in the navigation, on the section page and on the landing shelf. The URL, the feed
  and every post address are unchanged: `/blog/` stays.
- **The section's intro** (`content/blog/_index.md`) is a paragraph drawn from the Coda of Daniel's first post: an open
  practice journal, not an informational blog.
- **The landing card** (`content/_index.md`) reads "An open practice journal" in place of "Notes on the system".
- **Seen:** built with Hugo 0.164.0 on `5f0e98b` plus these three files; `/blog/` at 1280 and 390 and `/` at 1280 in
  Chromium, no horizontal scroll. Run before the push this time: engine tests 791/0, `check_studies.py`,
  `check_tools.py`, `etude_fence.py --no-browser` 6/0, `paths.py`. Site paths only, so no app gate.
- **Not run here:** `check_site.py`'s deploy-record step (needs GitHub access).

## 2026-11-25 — The fence test counts the site's own fences; the post's first push did not deploy

- **`662f47b` did not deploy.** The publish job failed at its last step, `tools/etude_fence.py`: 2 of 6 assertions.
  The test mounts a two-fence test post into a throwaway build and expected exactly those players in it. It was
  written when no post carried a fence, and the new post is the first. The live site stayed as it was.
- **`tools/etude_fence.py`:** the two counts add the fences found in `content/` (counted the way `check_site.py` counts
  them), so a real post with a fence no longer fails the test. Nothing else in it changed.
- **Seen:** on a clone of `662f47b` with Hugo 0.164.0: before the change, the same two failures; after it, 6/0 without
  a browser and 18/0 with one. `check_studies.py` and `check_tools.py` pass; engine tests 791/0.
- **Not run here:** the app gate (door locks, `player_door.py`), which this push owes because `tools/` changed; and
  `check_site.py`'s deploy-record step, which needs GitHub access.

## 2026-11-25 — A blog post with a live étude: C Major — Cycle of 4ths on 3rds and 7ths

- **`/blog/c-major-cycle-of-4ths-on-3rds-and-7ths/`** (`content/blog/c-major-cycle-of-4ths-on-3rds-and-7ths.md`): Daniel's
  practice-journal post, from his Obsidian note of 261123. The first post to carry an `etude` fence, so the first
  page on the site that plays an étude in place.
  - **The étude** is the block from the embed code Daniel copied in Multetudes (C major, tetrads, cycle of fourths,
    figure 3-7, strings 3-2-1 near fret 5). The fence's body is that embed's fragment decoded, checked equal by
    script; the player's own `playable()` accepts it. The pasted iframe HTML in the note was replaced by the fence.
  - **Two captures** of the shipped studies, as Daniel pasted them, in `static/assets/blog/c-major-cycle-of-4ths-on-3rds-and-7ths/`:
    `modes-from-pentatonic-boxes-box-2.png` and `cycle-of-4ths-3rds-and-7ths-on-the-staff.png`. Unedited, with alt text.
  - **The prose is Daniel's.** Spacing and four typos fixed; bare URLs became links; three corrections he ruled (below).
- **`/blog/welcome/` is hidden, not removed** (Daniel, 261125): `build: list: never` in `content/blog/welcome.md`. It is
  off `/blog/`, the feed, the navigation, the sitemap and site search. The page still serves at `/blog/welcome/`, and
  `/blog/welcome.html` still redirects to it. No URL changed.
- **Daniel's three corrections, 261125:** "back in August 2026"; G7 is (V7); CM7 is (Imaj7).
- **Seen:** built with Hugo 0.164.0 + Hextra v0.12.3 and opened in Chromium at 1280 and 390. The player loads and its
  frame takes the height it reports (477 px at 1280, 594 px at 390); both images fit the column; no horizontal
  scroll; no console errors; `/blog/` lists the post first and the feed carries it.
- **Not run here:** `tools/check_site.py` on the built artifact (CI runs it in publish). Site paths only, so no app gate.

## 2026-11-23 — An embedded étude's frame fits the étude; Multetudes v1.1.22

- **`/embed/multetudes/`** (re-published byte-identical from `hub/build/player.html`), Update Log 261123.1,
  *Player - the frame fits the étude, no white space under it*:
  - The player now tells the page holding it how tall it is. The height is the étude's tallest chord at the
    frame's width, so the frame never moves while the étude plays.
  - It ends 6 px under its last line; before, there were 60 px of empty space below it.
  - It never shows a scrollbar of its own. A frame that was briefly too short used to narrow the layout into the
    tall phone neck and stay stuck there.
- **The étude fence on atetudes.com** (`layouts/_markup/render-codeblock-etude.html`): each frame takes the height
  its own player reports. 760 px stays in the markup as the height before that message arrives and for readers
  without script. No post uses a fence yet; it was proven on a Hugo-built page in the gate.
- **Multetudes v1.1.22** (`static/studies/multetudes/study.html`): Settings → Copy embed code measures the étude in
  the real player (about 2 s, once per étude). It then writes a frame whose height follows the width of the column
  it is pasted into: a few px over the player at any width, never under.
  - If a host drops the width-following part, the code also carries one number per étude, the étude's tallest at any
    width.
  - If the player can't be reached (offline, or opened from a file), the code carries the general 760 and says so.
  - **Embed code copied before today keeps working**, with its old 760 px frame. Re-copy it to lose the white space.

## 2026-11-21 — The voices Daniel picked by ear; Multetudes v1.1.21, Tetradetudes v0.6.25

- **Multetudes v1.1.21** (`static/studies/multetudes/study.html`) and **`/embed/multetudes/`** (re-published
  byte-identical from `hub/build/player.html`), Update Log 261121.3: the five synth voices are the ones Daniel picked
  on tonight's audition pages.
  - **The pad** leaves out the root of a chord of four tones or more, so a 7th chord's pad no longer holds a
    rubbing second. It is rounder, darker, swells in more slowly, sits at half the level, is very slightly detuned,
    and holds through the barline instead of dipping to silence at every chord change.
  - **Tone and sustain** are slightly detuned.
  - **Every note voice's filter follows the note**, so high notes are as bright as low ones.
  - **The pluck** has a softer pick, a shorter ring and no click at its start.
  - **The sustain** uses softer drawbars and a longer release.
  - **The bass** is a sine and its octave.
  - Saved études and mixer levels mean what they meant: a saved étude opens the same and sounds like this.
- **Tetradetudes v0.6.25** (`static/studies/tetradetudes/study.html`): the same tone, pluck, sustain and bass voices
  (this door has no pad). Nothing on the page moved.
- **Modes from Pentatonic Boxes** (`static/studies/modes-from-pentatonic-boxes/study.html`): re-emitted by its
  generator, because it carries the shared voices file for its metronome click. Its click and every sound it makes
  are unchanged.
- **Unchanged:** Triadetudes keeps its own voices (whether it takes the new ones is Daniel's call). tetrad-voice-leading
  is frozen. The metronome study is untouched.

## 2026-11-21 — The player plays a 9th as a 9th; Multetudes v1.1.20

- **`/embed/multetudes/`** (Update Log 261121.2, *Player - the object comes from the tones, so a 9th chord plays as a
  9th*), re-published byte-identical from `hub/build/player.html`. An étude saved as a 9th, 11th or 13th chord, or as
  a scale, used to play in the player as a plain 7th chord, though its link was right. It now plays exactly what
  Multetudes plays: readout, chart line, note sequence and lit tones, checked chord by chord on every corpus étude.
  Embed links already copied are correct and now play right; nobody needs to re-copy. The embed height stays 760.
- **Multetudes v1.1.20** (`static/studies/multetudes/study.html`): behaves exactly as v1.1.19. Its bus traffic is
  byte-identical over every corpus étude. Its bytes changed because the neck's shared code gained the fix. Every other
  study is byte-identical.

## 2026-11-21 — The player's title is the logo's @; its header holds its shape; Multetudes v1.1.19

- **`/embed/multetudes/`** (Update Log 261121.1, *Player - the @ mark replaces the card title, and the header holds
  its shape*), re-published byte-identical from `hub/build/player.html`:
  - The card title "ON THE NECK" is now a small root-red @ in the logo's typeface. It links to atetudes.com in a new
    tab, and its typeface and colour are held to `static/assets/logo.svg` by a test.
  - The chord readout's box is sized to the étude's longest readout, so no chord moves the transport or the neck
    (before, a long mode name like "F#dim7 — F# Altered ♭♭7" dropped the transport a row at some widths).
  - On narrow screens, where an étude's longest readout won't fit beside the @, the mode name wraps under the chord
    instead of being cut. It was cut at 360 px on a G harmonic minor étude.
  - Same address; every embed link plays as before; the embed height stays 760 (tallest now 755).
- **Multetudes v1.1.19** (`static/studies/multetudes/study.html`): renders exactly as v1.1.18, pixel-identical at 1280
  and 390 except the version; its bytes changed because the neck's shared code changed. Every other study is
  byte-identical.

## 2026-11-20 — The player shows the chart line; Multetudes v1.1.18; embed height 760

- **`/embed/multetudes/`** (Update Log 261120.7, *Player - the chart line travels with the neck*), re-published
  byte-identical from `hub/build/player.html`: the étude's chart line under the neck (the family's drawing, the current
  chip red, its bar shaded); a chip click jumps there, playing or stopped. The chord name in the readout is never cut:
  in the player the header wraps, putting the transport on a second row, before a letter goes. Same address; every
  existing embed link plays as before.
- **Multetudes v1.1.18**: under the neck the note sequence is its own line above the colour legend at every width, so
  it no longer jumps between the legend's row and the next from chord to chord. Proven to be the only change: the old
  page with just the new foot applied is pixel-identical to the new one at 1280 and 390. Every other study is
  byte-identical.
- **The embed height is 760** (was 660): Copy embed code and the blog `etude` fence (`hugo.yaml`
  `params.etudeEmbedHeight`, held equal by `tools/check_site.py`). Re-measured with the chart line in, at the tallest
  chord of every linkable corpus étude and a 21-note figure (worst 753 px at 390 wide), and now gated: the player gate
  fails if any outgrows it. Snippets copied before today carry 660 and show an inner scrollbar on narrow screens.

## 2026-11-20 — An `etude` fence on a content page renders the player

- **New render hook `layouts/_markup/render-codeblock-etude.html`** (Update Log 261120.6; child 5 of the étude embed
  epic, *Blog - an etude fence on a content page renders the player*). A fenced `etude` block in a post's markdown —
  exactly what Multetudes' Settings → Copy note block copies — renders as the site's own player
  (`/embed/<app>/#etude=…`, the app from the block's `app:` line, 660 px tall) with a plain *Play this étude on
  At-Etudes* link beneath it. The post keeps the readable block, never pasted HTML. A fence with no `app:` line fails
  the Hugo build at its position. `hugo.yaml` gains `params.etudeEmbedHeight: 660` (the Multetudes door's measured
  height; the check holds them equal).
- **`tools/check_site.py` reads every player iframe in the built pages** through the player's own `playable()` and
  fails on a bad or custom block, naming the page and which player; it also checks the fallback link carries the same
  étude, the height matches the door, and every fence in the content became a player. No post carries a fence yet,
  so no page changed: it reports 0 fences, 0 players.
- **New gate `tools/etude_fence.py`**: a throwaway test post mounted into a temp build (never shipped). In CI's
  publish job (`--no-browser --minify`, every run) and in `tools/check.py` (with the browser: two players on the post
  play and stop each other at 1280 and 390).

## 2026-11-20 — Multetudes v1.1.17: an étude opens from its link, and Copy embed code

- **Multetudes v1.1.17** (Update Log 261120.5; child 4 of the étude embed epic, *Multetudes - open an étude from a
  link, and copy embed code*), re-ingested byte-identical from `hub/build/multetudes.html`:
  - **A link to an étude** (`study.html#etude=…` — the embed player's *Open in Multetudes ↗*) opens it on the bench,
    every setting at once, through the same reader and refusals as a pasted note block (charter §8). The fragment is
    then cleared, so a reload opens the bench as left, and it is never stored. A refused link (typed changes, §6)
    says why, and the bench opens as usual.
  - **Settings → Copy embed code** copies a player of the étude for any web page: an `<iframe>` of
    `atetudes.com/embed/multetudes/#etude=…` (lazy, borderless, titled, full width, 660 px — the player's measured
    worst case on the corpus, so no inner scrollbar at any width) and beneath it a plain link, *Play this étude on
    At-Etudes*, for sites that strip iframes. For an étude with typed changes it is disabled, showing
    `linkable()`'s reason.
- The embed player (`/embed/multetudes/`) is unchanged, byte for byte. No other page changed.

## 2026-11-20 — The étude link (engine) — nothing on the site changed

- **`engine/etude-link.mjs`** (Update Log 261120.3): an étude block carried in a URL fragment (`#etude=`,
  percent-encoded), read back through the étude block's own reader. Typed changes (`source: custom`) are refused in
  both directions (charter §6, §8). No page uses it yet; the player and Multetudes will.

## 2026-11-20 — The embed player, /embed/multetudes/ — and Multetudes v1.1.16

- **New permanent URL: `atetudes.com/embed/multetudes/`** (Update Log 261120.4; child 3 of the étude embed epic,
  *Player door — the neck, chord symbols, transport and tempo*). A Multetudes étude, played from its link
  (`#etude=…`, engine/etude-link.mjs): the neck, the current chord, play/stop and tempo, and "Open in Multetudes ↗"
  in a new tab. Nothing that changes the étude is shown or reachable. Built from `hub/doors/player.door.mjs`, copied
  byte-identical from `hub/build/player.html` to `static/embed/multetudes/index.html` (667 kB, one self-contained
  file, no request beyond its own load). A link it cannot play (typed changes under charter §6, a newer version,
  another app, a broken link, no link) shows its reason where the neck would be, and plays nothing.
  Daniel's rulings, 2026-11-20: (1) the neck is Multetudes' own module, its motif rail and bar split not shown;
  (2) the player is exempt from family spec §4.3 — its metronome card is mounted hidden (the clock runs; nothing of
  the card shows). Starting one player stops every other on the same page, across origins (BroadcastChannel).
  Framing: GitHub Pages serves no `X-Frame-Options` and no CSP `frame-ancestors` (checked on
  `/studies/multetudes/study.html` before deploy, and on `/embed/multetudes/` after), so any site may iframe it.
  Not yet: Multetudes reading the link Open sends (child 4), and a blog fence rendering the player (child 5).
- **Multetudes v1.1.16**: the neck's bpm box, emptied, asks nothing. It had asked the clock for 0, clamped to 15 —
  found by the player's gate (the field is shared), pinned on every tempo seat of every door, red without the fix.
- Re-published with nothing visible changed (DOM outside scripts, CSS rules and pixels at 1280 and 390, before vs
  after): tetradetudes (door build), triadetudes and metronome (`atchart.mjs` re-inlined: a comment named a notepad
  path), modes-from-pentatonic-boxes (re-emitted by its generator). Multetudes is identical bar its blurb's version
  and one CSS comment. tetrad-voice-leading is frozen and untouched.

## 2026-11-20 — Engine bundle 2.2.0: RiffRaft's étude chain plays extensions — nothing on the site changed

- **`build/vendor/atetudes-engine.2.2.0.mjs`** (Update Log 261120.2, Daniel's go-ahead 261120): the same 38 names as
  2.1.0, rebuilt from `4668d57` so that `selection.mjs` and `etude-timeline.mjs` carry the 261119 extensions ruling
  (Multetudes v1.1.15). A tones figure naming 9, 11, 13 beyond the chord now plays through the bundle as it does on
  the door. 367,891 bytes, 25 sources, sha256 `1093daf8f868…`. palette.mjs stays forbidden. 1.0.0–2.1.0 are
  untouched and stay pinnable; `--check` is green for all five versions.
- Smoke: repro 2 (G7 in C melodic minor, `r,3,5,9,11,13`) gives the same timeline through the bundle as through the
  source, with A, C and E♭ at s3f2, s3f5, s2f4. Shown red first against 2.1.0's bytes, which play the plain arpeggio.

## 2026-11-19 — The card shell: the family's tokens from one source — nothing visible changed

- **Shell 1.0.0** (Update Log 261119.2): the family's chrome tokens and card grammar now live in one file,
  `hub/card-shell.mjs`, which RiffRaft vendors as `build/vendor/atetudes-shell.1.0.0.mjs`. The doors build their
  chrome from it. Triadetudes and metronome carry its page-skin `:root`, and modes-from-pentatonic-boxes gets its
  tokens through the generator bridge. **Nothing on any page changed**: DOM, CSS rules and pixels are identical before
  and after at 1280 and 390, for multetudes, tetradetudes, triadetudes, metronome and modes-from-pentatonic-boxes.
  tetrad-voice-leading is frozen and untouched.
- CI: the browser gate's runner is pinned to `ubuntu-24.04`. `ubuntu-latest` moved to 26.04, where Playwright 1.55
  has no Chromium, so the gate failed and the publish was held. Multetudes v1.1.15 went live after the pin.
- Source editions: `hub/build/{multetudes,tetradetudes}.html` copied byte-identical to `static/studies/…`;
  triadetudes and metronome edited in place (their `:root`, and triadetudes' re-inlined `degree-palette.mjs`
  comment); modes re-emitted by `generators/modes_pent_interactive.py`.

## 2026-11-19 — A tones figure reaches past the chord — Multetudes v1.1.15

- **Multetudes v1.1.15** (Update Log 261119.1): a tones figure may name 9, 11 and 13 that the chord doesn't hold
  (Daniel, 261119). They sound from the field under Line, in the figure's order, and stay greyed on the neck. The
  playback ring outlines each one at the spot it was placed, never by pitch. A plain-ink line under the figure says so:
  *"G7 · the figure adds 9, 11, b13 — beyond the chord, taken from the field"*. They work inside `< >` too:
  `r,3,5,7,<9,11,13>` strums the upper structure. Under Grip they are refused, with Line named as the way through. The
  old refusal (*"9ths live in the SCALE box"*) is gone. It was false whenever Tones held the 9.
- `tools/check.py`'s engine gate now runs `node --test engine/tests/*.test.mjs`. Under Node 22 the bare directory
  failed before any test ran. CI already used the glob.
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-22 — The étude block — Multetudes v1.1.14

- **Multetudes v1.1.14** (Update Log 261022.2): the Settings card's **Copy note block** copies the étude's settings,
  never its notes, as a fenced `etude` block of plain lines. Paste it into an Obsidian note and RiffRaft plays it.
  Paste such a block into the field beside the button and the whole bench comes back. A value the page can't accept
  is skipped and named; the rest still loads. Format: `docs/etude-block-format.md` v1.
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-22 — triadetudes' footer names Spec v1.7

- **Spec v1.7** (Update Log 261022.1): the Spec's scope now covers RiffRaft; nothing in §2–§3 changed. Triadetudes'
  footer, the only page that names a Spec version, now reads v1.7 (`engine/tests/spec-version.test.mjs`). Committed
  with the Spec change so no push has the check red. Nothing else on the page moved (still triadetudes v0.9.9).
- Source edition: `static/studies/triadetudes/study.html` (the hand page is its own source).

## 2026-10-14 — Multetudes v1.1.13 — nothing visible changed

- **Multetudes v1.1.13** (Update Log 261014.5): the code that writes the Settings card's description moved into the
  engine, so RiffRaft can describe an étude in the same words. Nothing visible changed: the card's text is identical
  for every étude checked.
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-14 — The étude timeline — Multetudes v1.1.12

- **Multetudes v1.1.12** (Update Log 261014.3): what each chord plays is now worked out by one pure engine function
  (`engine/etude-timeline.mjs`), so other tools can play an étude too. Nothing sounds different: every note the page
  plays is identical to before, checked on 13 saved études.
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-14 — The chart parser refuses a lone repeat sign — Multetudes v1.1.11, Tetradetudes v0.6.24, metronome v1.5.3, triadetudes v0.9.9, modes

- Every study that reads charts (Update Log 261014.2): a `|:` at the end of a line, or a `:|` with no chord before it, is
  now refused with a message naming the sign, instead of being dropped without a word. Charts that were already
  correct read exactly as before. tetrad-voice-leading is frozen and unchanged.
- Sources: the doors rebuilt; metronome and triadetudes re-inlined (`tools/reinline.py atchart`); modes re-emitted by
  `generators/modes_pent_interactive.py`.

## 2026-10-14 — The motif line under the neck — Multetudes v1.1.10

- **Multetudes v1.1.10** (Update Log 261014.1): under the neck, beside the colour legend, the notes this bar plays in
  large type — in the order they sound, each string number beneath, then "over Eb — s5, f6". A strum shows its voicing
  low to high under a thin bracket; the readout says the same ("strummed, low to high: G D Eb Bb").
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-14 — The readout says the figure once — Multetudes v1.1.9

- **Multetudes v1.1.9** (Update Log 261013.2): with a figure typed, the readout now says it once — the figure, then the
  notes it plays in this bar, in order ("figure r537 — in sequence: G D Bb F"; a group "together"; approach notes in gray
  with an arrow). The settings description follows suit.
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`.

## 2026-10-13 — Each card's ⓘ explains that card; the readout sits under the neck — Multetudes v1.1.8, Tetradetudes v0.6.23

- **Every card's ⓘ** on Multetudes and Tetradetudes now explains that card — what it's for and how to enter or change what
  it holds, or, for a display, how to read it (Update Log 261013.1, Daniel 261013). Yesterday's repeated save sentence is
  gone; only the notepad's ⓘ speaks of saving, unchanged.
- **Multetudes:** The readout moved up, directly under the neck — On the neck → The readout → Tuning → Mixer.
- Source editions: `hub/build/{multetudes,tetradetudes}.html`, copied byte-identical to `static/studies/<slug>/study.html`;
  every other study unchanged.

## 2026-10-12 — The ⓘ no longer covers a header button — Multetudes v1.1.7, Tetradetudes v0.6.22

- Since the morning's every-card ⓘ, three ⓘ buttons lay over a header button: Multetudes' Mixer (repeat) and
  Tetradetudes' keys and étude boards (⏭). Headers with an ⓘ now keep room for it (Update Log 261012d.3).
- Source editions: `hub/build/{multetudes,tetradetudes}.html`, copied byte-identical to `static/studies/<slug>/study.html`.

## 2026-10-12 — Triadetudes' console is clean again — triadetudes v0.9.8

- **triadetudes v0.9.8** (Update Log 261012d.2): the page's own self-test expected three ⓘ popouts and logged an error
  on every load since the Mixer got its own card (it has four: Metronome, Transport, Mixer, Centricity). The test now
  derives what it expects from the page's own cards and logs a pass line. No visible change.
- Source: the hand-authored page, `static/studies/triadetudes/study.html` (its own source of truth).

## 2026-10-12 — The tuning card says "Tuning" once — Multetudes v1.1.6

- **Multetudes v1.1.6** (Update Log 261012d.1): shut, the Tuning card reads just the tuning's name ("standard", "drop D",
  "custom") under its header; open, the steppers row has no "tuning" label (the "named" row keeps its label).
- Source edition: `hub/build/multetudes.html`, copied byte-identical to `static/studies/multetudes/study.html`; every
  other study unchanged.

## 2026-10-12 — Every card says how a take is saved — Multetudes v1.1.5, Tetradetudes v0.6.21, metronome v1.5.2, triadetudes v0.9.7, modes

- **Every card's ⓘ** (Update Log 261012b.2, Daniel 261012), on the pages built from the hub doors with a notepad, now
  ends: "Everything set here is saved with each take: saving a note in the notepad files it in the Practice log at the
  bottom of the page, where any take can be brought back or written out as a file." A door without the notepad never
  says it.
- **The notepad's ⓘ** explains the pad (this tab until saved), the log (this browser, this computer, never uploaded),
  bringing a take back, and the one markdown file (`.atchart.md`) that Export, Copy and Import share. The privacy line
  stays on the notepad's face.
- **Every study with the notepad** (Multetudes, Tetradetudes, metronome, triadetudes, modes-from-pentatonic-boxes): the
  placeholder reads "Type your session notes here in plain text." and the "Note — what just happened" heading is gone.
  tetrad-voice-leading is frozen and unchanged.
- Source editions: `hub/build/{multetudes,tetradetudes}.html`; metronome and triadetudes re-carried from
  `hub/modules/notepad-card.mjs`'s own assemblies; modes re-emitted by `generators/modes_pent_interactive.py`.

## 2026-10-12 — The tuning gets its own card, shut on load — Multetudes v1.1.4, Tetradetudes v0.6.20

- **Multetudes v1.1.4** (Update Log 261012b.1, Daniel 261012): the tuning rows left the neck for a **Tuning** board
  directly under it, above the Mixer, shut on every load. Shut, it reads "Tuning · standard" (or "drop D", "custom"…) and
  stays current when a restored entry, a preset or an import changes the tuning. A non-standard tuning does not open it.
- The neck's standing line "Click the numbers to choose strings; ← → step the window." moved from under the neck into the
  neck's ⓘ, reworded: "Click a string number (right of the neck) to add or drop it; click the neck, then ← → slide the
  window." The line under the neck now speaks only when something is off, refused or silent.
- **Tetradetudes v0.6.20**: carried along — the shared shell moved (the declared start-collapsed and the live shut
  summary); nothing on the page looks or behaves differently.
- Source edition: `hub/build/multetudes.html` and `hub/build/tetradetudes.html`, copied byte-identical to
  `static/studies/<slug>/study.html`; every other study unchanged.

## 2026-10-12 — Every study gets a Download link, and Tools joins the top bar

- **Download, like RiffRaft's on `/tools/`** (Daniel, 261012). Every study page's bar now reads *One file — it keeps
  working offline. · Download · Open standalone ↗* (the sentence gives way at phone width). Every landing card and every
  `/studies/` row offers *Open →* and *Download*. Each link is `<a href="/studies/<slug>/study.html"
  download="<slug>.html">`, slug from the study's own page, so a new study gets its links with no extra edit.
- **One card style, not two.** The landing's study cards are now the tool card (`layouts/_partials/tool-card.html`,
  generalised to take a thumbnail), because a card with two actions can't be one `<a>`. `/tools/`'s RiffRaft card renders
  the same bytes as before.
- **The top bar reads At-Etudes · Tools · Blog · Search** (`hugo.yaml` `menu.main`, `pageRef: "/tools"`), desktop and the
  phone menu, marked current on `/tools/`.
- **`tools/check_site.py` checks it** (so `tools/check.py` and CI): each study's page, landing card and `/studies/` row
  must link its own `study.html` with `download="<slug>.html"`, studies computed from `static/studies/`. 18 links found;
  removing the study page's `download` dropped it to 12 with six PROBLEMs, then restored.
- Nothing else moved: every `study.html` and `/tools/riffraft/` is byte-identical in the built site. Each file saved from
  every Download link (18) is byte-identical to the published one and opens from `file://` with the network off.
  `/studies/`'s intro now says to download a study rather than "Open standalone".

## 2026-10-11 — A new section, /tools/, and RiffRaft at /tools/riffraft/

- **New URLs (permanent): `atetudes.com/tools/` and `atetudes.com/tools/riffraft/`.** Daniel ruled the URL and the
  section on 2026-09-23. `/tools/` holds things outside the At-Etudes family. They are not studies: no Design Spec, no
  `/studies/` entry, no study footer.
- **RiffRaft is pinned to its commit `ae10bfe`** (`obsidian-riffraft/native/assets/riffraft.html`, sha256
  `2085c43d…a853ddf3`). `static/tools/riffraft/index.html` is a byte-identical copy, and `static/tools/riffraft/PIN` records
  the commit and the hash. The site never edits the copy. Updating it is a deliberate re-pin: both files in one commit,
  plus an entry here.
- **`tools/check_tools.py`** fails CI if a copy's sha256 differs from its PIN. It also fails if the built copy differs
  from the pinned one, or if `/tools/` doesn't offer the tool. Proved red by flipping one byte, then green again.
  `--offline` (run by `tools/check.py`) opens the file from `file://` with the network aborted at 1280 and 390.
- **`/tools/` is a plain list** derived from `data/tools.yaml`, with name, one line, Open and Download
  (`download="riffraft.html"`). It's a stopgap until the rebuilt site shell takes the section over. The landing page
  gets a Tools heading and one card in the Hextra card family, with the line "MIDI input needs Chrome, Edge or Firefox."
- Nothing else moved: every study is byte-identical. The only other built changes are the stylesheet's fingerprint, the
  sitemap and the search index.

## 2026-10-10 — The window reaches down when the neck runs out — Multetudes v1.1.3

- **Daniel, on I–vi–ii–V in B♭ with string 2 only:** Cm7 said "this selection carries no 3rd" and F7 "no 7th". The
  window only ever widened upward and stopped at fret 15, so E♭ never got in. **Now, only when the top runs out, it
  reaches down**, minimally (to fret 4 there). The start, the anchor and stepping are unchanged.
- The readout says why it is that wide ("the neck ends at 15 — it reaches down to fret 4 so one string holds the whole
  scale"), and the neck's hint says where the reach went.
- If the window is ever the reason a role is missing, the figure says so: the note, where it sits, and the way through.
- Every window that already covered the scale is unchanged (10,470 of 10,470). On three multi-string sets the neck's
  drawing is byte-identical to v1.1.2. Heard in the browser: every chord of Daniel's setup sounds, under `357` and
  `<357>`, at 1280 and 390.

## 2026-10-10 — The bar split does something now — Multetudes v1.1.2

- **Daniel: "everything plays at 2+2 no matter what is set."** He was right. A bar with two chords ignored the split
  entirely. Ruled the same day: **every chord takes the next slot of the split, and the cycle carries across bars.** Under
  `4`, ii and V each sound a whole bar; under `1+1+1+1`, a beat each. The chart's bars stay notation: the timeline and
  the staff still draw them, and the readout says where sounding and barring part ("sounds 4 beats (split 4 — the chart
  bars it 2)").
- **"as charted" is the bar split's first option and the load default.** It is the chart's own rhythm, stored as
  `"chart"` in a saved étude, valid in every meter.
- **The split has an owner** (the approved orphan item, ruled 2026-10-02). The walk says it at boot and on a meter change,
  so a new entry always carries it. An entry saved before tonight has no split and leaves the split where it is.
- The Settings card says the split in words. It used to print the stored value raw and claimed "one chord to a bar".
- Heard in the browser, 20 of 20 cases at 1280 and 390. Corpus: 2,604 cases. Every as-charted and every one-chord-bar
  chart is unchanged; the 1,945 changes are the fix. Tetradetudes did not move (its split is its own transport card's).

## 2026-10-09 — The order bracket writes a group as `<k>` — Multetudes v1.1.1

- **Daniel's choice (option c of run note 261009e):** a group's step is written `<k>`, the figure's own sign, once on each
  string the group touches. A string holding two notes of one group reads `{1,<2>,3}`, not `{1,2,2,3}`. Figures without
  `<` draw their brackets unchanged.

## 2026-10-09 — Simultaneous groups `< >` in the figure — Multetudes v1.1.0

- **Tones inside angle brackets sound together** (Daniel, 261009; `notes/specs/motion-grammar.md` §11). `r357<53><53>`
  plays R, 3, 5, 7, then 5+3 together, twice. A group is **one step** of the even subdivision, so that figure is 6 steps.
  It has no roll and no internal order (`<53>` = `<35>`), so `<r357>` is the strum: the readout says *"strummed
  (together — the figure is one group)"* and *"all four at once — the strum"*. Works in both alphabets: `6<43>2` is a
  double-stop by string. Under Line, two notes of one group on one string are sounded and the readout says they cannot
  be fingered together.
- **Refused by name:** an empty `<>`, a nested group, a stray `>`, a group naming the same note twice, and any group
  mixed with an approach (not ruled yet). An open `<` mid-typing is incomplete, not red.
- **Fixed: the doubled prefix.** Errors from the `[ ]`/`( )` path read `figure: figure — …`; the engine's prefix is gone.
- Engine: `orderBy` returns `steps` (a group is a note array) beside the flat `order`; `walkSchedule` gives a group one
  onset; the staff writes a group as stacked heads in one slot and numbers the tuplet by steps. Every figure without
  `<` reads byte-identically (35,136 orderBy+schedule cases before/after; only the 732 doubled-prefix errors changed).
  Tetradetudes did not move.

## 2026-10-02 — Night 86: Multetudes is 1.0 — Multetudes v1.0.0, Tetradetudes v0.6.19

- **Daniel called it: Multetudes is 1.0.** His definition, verbatim (ruling 261040; his to set, and set):
  > *A visitor on a phone or a laptop can derive an étude, hear it, read it, save it and get it back unchanged — and
  > nothing they can see is mislabelled, unusable or silently lost.*
  - **What it asserts:** every defect anyone has found is fixed. **What it does not:** it is not a proof that nothing is
    wrong. The gate drives what it drives; the last two defects (night 85) were found by instruments built that week.
    The claim is Daniel's, made knowing the difference (ruling 261054 §5).
  - **1.0 is Multetudes', not the family's.** The other doors keep their own numbers: Tetradetudes moves tonight to
    v0.6.19 (its readout line below), triadetudes stays v0.9.6.
- **A version is data, not a label — measured before the bump.** Four independent sweeps and an adversarial critic over
  every tracked file: nothing reads the app version. It is printed once, into the door's header (`#doorTag`), and
  nothing reads it back. A saved entry carries its payload schema `v: 2` and lives at the fixed `multetudes.v1.log`; an
  export's `atchart:` is the file format's own. Neither derives from the app version, so the bump moved one line.
  - **Held so:** real entries saved by the published v0.6.30 and v0.6.18 pages (`hub/tests/v0630-entries.json`,
    captured through each page's own Save, never typed) must reopen exactly as those pages reopened them: every input
    control, the config, the clock's state and the mix. Checked on both doors at v1.0.0.
  - **m157** moves the practice log's address with the version (the classic "start clean at 1.0"), and every étude
    saved before the bump is silently gone. The pin bites.
    - Its first run was red by a crash, not by name: the bench read the log at its literal address and crashed on the
      empty read. Those reads now fail by name.
- **The readout speaks to the player about the music** (ruling 261054 §3). "6 assertions passed before drawing." is gone
  from the page: a pass goes to the console with the checks' names, beside where a failure goes (night 85). The line
  says something only when a check fails. The self-check guard now also fails on a passing line that shows text, and on
  any readout that says "assertion".
- **Tetradetudes' zone clause has its own line under the readout row, at every width** (ruling 261054 §3, option (b),
  rendered night 85). Same words. At 390 the readout beside Full · Follow · Box · bind stays at four lines (it was eight).
- **The gate's one namespace fails on a rebind** (ruling 261054 §3, dispatched). `hub/tests/_gate_namespace.py` runs
  before any browser opens: a block that rebinds a name a later block reads, or a name a closure reads, fails by name.
  - Red on the real case: night 84's `r`, which cost a closing run.
  - Silent on today's gate (139 blocks).
- **Proof:**
  - `tools/check.py` ALL GREEN, 547 s, on the tree as committed:
    - doors 23,693 assertions, 0 failed;
    - the bench reopened all four captured entries;
    - the self-check guard saw 1,427 renders, none failing.
  - m157 bites; the record is 156/156.
  - Looked at, 1280 and 390, before and after, zero console errors.

  Run note: `notes/working/Multetudes build run 261057 — night 86, Multetudes 1.0.md`.

## 2026-10-02 — Night 85: the last of the listed defects — Multetudes v0.6.30, Tetradetudes v0.6.18

- **"assertion failed" on a published page: the cause was the assertion's SUBJECT.** Since night 46 (2026-09-12) a
  chord's own off-key tone has been material by design. The readout's self-check still demanded "a field note", so
  every blues and every minor ii–V–i told visitors "assertion failed". Measured over the readout's own derivation, it
  failed 30,264 of 100,224 bars; every failure was the chord's own tone, none a fault.
  - The check now states today's law. It is proven still able to fail on real violations, and swept across every bar
    the readout can derive.
  - A visitor who meets a real failure now reads what is wrong and what to do. The check's name goes to the console.
  - **A guard watches every page the door gate opens:** a failing self-check in any driven state fails the gate, with
    the state named.
  - **Its first run found a second, real fault:** under a scale, with both reference strings in the set, the readout
    threw, the night-18 `.map`-on-null returned through a later branch. The offer is now named plainly.
- **Under "follows", the neck's legend was FALSE.** It said "colour = function against the key" while the selection
  was re-read against the bar's centre. Fixed, and the neck, the keys and the staff now each carry one legend line
  naming the centre they speak from (PO ruling 261053, item 2 option C). The footer gains its third clause.
- **The neck's refusal is one line UNDER the neck** (Daniel, 2026-10-02: "Under the neck for sure"). **This amends his
  260922b ruling "a red message above the view"**, because both of that night's in-SVG seats crossed marks. Same words,
  #B82929 bold, 12.5 px, borrowing 3. The absence drawn in the window when nothing is placed (260908) is untouched.
- **The chevron's only seat is a header band (a shell rule).** The chart line and the readout gain headers, THE CHART
  LINE and THE READOUT, their own collapse summaries. The shell names a header-less panel, and the gate holds every
  chevron in its band on every door at both widths.
- **The window says why it is wide, or what it lacks:** "widened so one string holds the whole scale" / "short of A
  (the neck ends …)". The neck's hint teaches the way out (item 7, C).
- **Tetradetudes' readout names the bar whose anchor left the zone** (Daniel, 2026-10-02, 2A). **This amends his
  2026-08-21 ruling narrowly: the box still never stretches and never reports; the readout names the bar.**
  - Free's sentence is now true whether bound or not ("the zone still pulls the first chord toward it", 4A).
  - The bind tooltip says what happens.
  - The tests that pinned the old silence and the false sentence were rewritten first and seen red.
- **Proposed, not built:** at 390 the readout's clause makes it grow from 4 lines to 8. Its own line under the readout
  row is rendered as the alternative (run note 261056).
- **Proof:**
  - `tools/check.py` ALL GREEN, 541 s (doors 23,627 assertions, 0 failed; the self-check guard saw 83 renders, none
    failing).
  - Three existing mutations re-anchored to the rewritten pins and re-proved (m31, m66, m67); the record is 155/155.
  - Looked at, 1280 and 390, before and after, zero console errors.

  Run note: `notes/working/Multetudes build run 261056 — night 85, the last of the defects.md`.

## 2026-10-02 — Night 84: 1.0's defects triaged; five ship, five are proposed — Multetudes v0.6.29, Tetradetudes v0.6.17

- **Why (dispatch 261055):** all of 1.0 at once — eight defects and one ruling. Measured, then triaged into SHIP (the
  fix is obvious once measured) and PROPOSE (a design decision: what a page says, where text goes). Proposals were not
  settled to close the list.
- **Shipped:**
  - **The `/studies/` tab says "At-Etudes" once.** `layouts/_partials/head.html` is a project copy of Hextra v0.12.3's
    head partial, differing by one line. `tools/check_site.py` asserts the rule on every built page, red first on that
    one page.
  - **The two designer cards no longer slice their dots.** `tools/capture_cards.py`: no frame edge may cut a drawn mark
    or a line of text; it is pushed outward and the 16:10 ratio is restored, or the capture is refused by name. Red
    first on both cards. The tetradetudes card now carries its readout line, as triadetudes' does. Both were recaptured
    and looked at full size. Three of eight edges had been cut, not every edge as the item said; the item is corrected.
  - **A custom chart and a form show chord roles.** Their chord tones carry the key degree at the source
    (`engine/progression.mjs`). The door gate compares them with the cycle chord by chord: 35 of 41 checks were red on
    the published page.
  - **Two silent narrowings are refused by name:** a duplicate figure slot (`drill.orderFor`) and a chord with more than
    four tones (`coreTetrad`). Each assertion was seen failing first. The class is noted in `engine/README.md`. No shipped
    path reaches either.
  - **A hand-typed chart opens on pinned values** (Daniel, 2026-10-02): Line, arpeggiated, 120. They are declared as
    literals by the door, never the live defaults. A stated `tempo:` or an `apps.multetudes` block wins. The gate moves
    the live state off the pins before opening, and m156 (the pins not applied) bites. **The format wording is
    drafted for Daniel's approval; `docs/` is not edited.**
- **Proposed, rendered at 1280 and 390, NOT built:**
  - which centre each face speaks from;
  - where the neck's refusal text goes;
  - the collapse chevron on a header-less board;
  - what the widening window says;
  - the audit's places 2 and 4.

  See `notes/working/AtEtudes proposals 261055`.
- **Found, filed:**
  - The metronome card's capture refuses: its frame drifted to v1.5.1. Its PNG is unchanged.
  - In blues-12 in C the readout shows a failing assertion on the face.
- **Proof:** `tools/check.py` ALL GREEN, 526 s (doors 23,400 assertions, 0 failed · check_studies 6/6 · titles 20 read
  once). m156 BITES; the record is 155/155. Looked at, 1280 and 390, on the published files and the built site:
  - the chip row's roles before and after;
  - a hand-typed chart opening over a moved state;
  - the tab titles;
  - both cards on the landing page;
  - zero console errors.

  Run note: `notes/working/Multetudes build run 261055 — night 84, all of 1.0, triaged.md`.

## 2026-10-01 — Night 83: a saved étude comes back as the whole bench — Multetudes v0.6.28, Tetradetudes v0.6.16

- **Why (Daniel, 2026-10-01; ruling 261050 §5):** a saved étude comes back as the whole bench. The practice log kept the
  config plus `bpm` and `meter`, by two hand-written checks. Everything else on the bench was lost on save, silently.
  Night 66's census, night 72's click and this were one bug: **the record named what it KEPT, so forgetting to include
  was invisible.**
- **Now `hub/etude-record.mjs` absorbs whole messages and names only what it EXCLUDES**, each with its reason at the site:
  the clock's `running` ("loading an étude may not start playback") and `owner` (session-local), the mixer's `on` (the
  audio a Play armed), and the derived `object`/`dyad` (night 59). Restore moved into the record, beside the snapshot it
  inverts.
- **Given a message for the first time:** the metronome's accents, click level (the mute is the level at zero) and click
  voice now ride `CLOCK_STATE`. The mix is saved under its own key, `mixer`: its `bass` and `pad` mean other things on the
  config, so a flat merge would have saved a level as the reference tone. The Mixer card and the mixer strip now listen
  to the mix, so a restore moves their sliders, not only the sound. Tetradetudes' Transport card had two more orphans,
  found by the gate: the **bar split** (it rode only an event) and the **count-in** (said nowhere). Both now ride the
  config. The mixer strip says its levels, sounded bass and pad at boot. A setting said only when it moves is never
  recorded at its default.
- **Old entries are bench-blind** (Daniel, 2026-10-02: "leave them where they are"). An entry saved before tonight
  restores only what it has, and the click stays muted. This follows the `.atchart` v1.2 tuning precedent. The gamut's
  night-48 rule ("absent means the whole field") stays as ruled: it is the one place a restore reads silence as a value.
  **Known and accepted:** loading an étude can change your volume. That is what "the whole bench" means.
- **Checked:**
  - **The bench gate**, `hub/tests/_bench_record.py`, runs in the door gate on every door that keeps a log:
    - every key the real cards say is either saved or named as excluded;
    - the computed bench (37 controls) round-trips, both when moved and at its defaults;
    - an étude saved while playing restores without starting the clock;
    - a REAL pre-tonight entry, captured from the previous build (`hub/tests/pre-n83-entries.json`), moves nothing of
      the bench.
  - **Mechanism tests** in node (`etude-record.test.mjs`).
  - **Six mutations bite**, among them the record keeping a list again, a restored étude starting to play, and silence
    restoring the default. Three older mutations were re-anchored and re-proved.
  - **By hand, on the published files:** an entry saved on the pre-tonight page, restored over a moved bench, moved only
    the tempo it carries. Tonight's entry came back whole after a reload, and again after export and import into a cold
    page.
- **Census, night 66's script:** before, 11 controls never reached the log; after, all 25 do.
- **Filed, not fixed:** Multetudes' bar split is said only when it moves, and it has no owner to say it, so an étude
  saved at one-chord-to-a-bar does not bring it back. It needs a decision; two shapes are proposed.
- **Proof:** `tools/check.py` ALL GREEN, 493 s (doors 23,327 assertions, 0 failed · check_studies 6/6). Run note:
  `notes/working/Multetudes build run 261054 — night 83, the record names what it leaves out.md`.

## 2026-10-01 — Night 82: the site build and the app gates separate; the deploy does not (CI and tools only — no study moved)

- **Why (Daniel, 2026-10-01; ruling 261045):** "I want to separate the site build from the apps build." **Measured first**
  (median of the last six runs): a push cost **554 s**, and **488 s of it was the browser door gate**. Installing Go and
  Hugo plus the build was 3 s. So a site-only push (a blog post) paid ~8 min for a gate it cannot affect.
- **Now:** `tools/paths.py` is the ONE partition: every tracked path in exactly one set (app · site · all · meta), and a
  path in no set is an ERROR. CI runs `classify`, then an `app-gate` (the browser gate and generator identity) only when an
  app or all path changed, then `publish` on every run: engine and hub suites, Hugo build, the studies check, the site
  check. Publish proceeds only if the app gate succeeded, or classify proved none was owed. `trap-a` asserts that on every
  run's own results. **Proved on a real runner** (branch `ci-proof/night-82`, never deployed):
  - an app change ran the gate;
  - a site-only change skipped it and published in **105 s**;
  - a path in no set failed loudly;
  - the gate forged to skip while owed blocked the publish and turned the run red;
  - the final tree ran green.
- **`check_site.py` split by subject:** the site (links, CNAME, `.nojekyll`, deploy records) and `tools/check_studies.py`,
  the **permanent-URL guard**: every study present in the built site and byte-identical. It runs on EVERY publish,
  because it protects the studies from the site, so it is never gated on an app change. Generator identity moved to the
  app gate.
- **THE DEPLOY DOES NOT SEPARATE.** One Pages site takes one artifact, so a broken site build still blocks every deploy,
  studies included. Splitting the gates BOUNDS the studies' exposure to a site failure — a bad site build fails before it
  can publish, and no build that alters a study can pass — it does not ELIMINATE it. Every way out changes URLs, and
  published URLs are permanent. **Not solved; bounded.**
- **Drafted, not ratified:** web contract §9.5 — "a study is a self-contained file … the site may never modify it, and
  may never be required for it to work" — in its ratification item. Daniel ratifies §9.
- **Proof:** `tools/check.py` ALL GREEN, 477 s (engine · hub · doors strict · check_site · check_studies 6/6 · generator
  identity · paths 236/236). Report: `notes/working/Multetudes build run 261049 — night 82, the gates separate, the deploy does not.md`.

## 2026-10-01 — Night 81, fix: the empty-lookup guard's report creates its own directory (CI's first run of it failed)

- Actions run 36917970203 FAILED on `87ec9bf`: the door gate passed every check, then crashed writing its census report to
  `hub/tests/out/`, which is gitignored and so absent on a fresh checkout. Nothing deployed; the live site kept night 80's
  bytes (4/6 matched, the two night-81 pages not yet live). The report now creates its directory. Red first: the write
  failed into a missing directory exactly as on the runner; with the fix, the gate run with no `out/` at all completes
  (plain: 9,471 assertions, 0 failed).

## 2026-10-01 — Night 81: the gate sees what it guards — a lookup that finds nothing is an error; the Root's red is checked on the pixels; Spec v1.6; Tetradetudes v0.6.15, triadetudes v0.9.6

- **Spec v1.6 committed** (Daniel approved the wording 2026-10-01). Borrowing 3 is now "refusal, error and destructive
  actions — the places the app says no, and the controls that discard"; the 26 sites are unchanged. **`spec-version.test.mjs`
  caught the PO's bump AGAIN, the second time in two days:** triadetudes' footer said v1.5. It now says v1.6, read from
  the Spec; triadetudes is v0.9.6. **And the ledger had resolved borrowings by NUMBER ALONE:** `degree-red.test.mjs` stayed
  green through v1.6's rewording. Grants now carry the Spec's wording and must match rule 8's text. Red first: the
  v1.5-worded grant failed against v1.6; it was re-read and re-granted under the new words.
- **The Root's red, checked on the pixels** (`hub/tests/_red_effects.py`, run by the door gate). Each page is loaded from a
  copy in which every lawful source of the red (the palette's Root, the key, and each granted ledger line) is re-tinted
  with its own sentinel. A painted element still exactly #B82929 is a leak. A granted rule painting outside its
  borrowing's role is a spill. It covers the four doors and the three maintained pages, hidden elements, three states
  (open, a note saved, the metronome running), every paint property in any alpha, and ::before/::after. **Red first, three
  ways:** Save's red restored ungranted → 30 leak failures; granted as Play (night 79's state) → 30 spill failures; and a
  spill **the line check passes** — `.transport button.primary,` prefixed onto Play's own granted line on triadetudes. The
  line check stayed green and the effect-scan went red, naming the line. That is the Save miss, caught.
- **STATED PLAINLY — what it still cannot see** (in the file): furniture that READS the palette (painted "musical", it
  passes); borrowing 3's role is by name; refusal states the scan does not drive. 24 of 33 granted lines were never seen
  painting in the scanned states, and they are named every run with counts, never silent. The Spec's "the check enforces
  it" is now true of the pixels in the states the scan enters, not of every state.
- **A fifth red, found by the scan's design review:** the score's current-chord highlight was the Root's red at 6% alpha
  (an rgba form). It was live at rest on tetradetudes and triadetudes, and invisible to a check that only knew the hex. Both
  checks now know every form. It is now neutral ink (Spec §7 rule 8, as night 78 did for the staff band). **Studies moved:**
  tetradetudes v0.6.15 and triadetudes; the red root noteheads are unchanged.
- **A lookup that finds nothing is an error** (`hub/tests/_empty_guard.py`, strict in the door gate). It watches every
  empty `querySelector`/`querySelectorAll`/`getElementById` the gate makes, on both the Python and the JS side, unless
  absence is DECLARED where it is the point (`absent_ok` / `__may`). Never a central list. **Red first on the real
  instance:** `.hp-strip`, as it stood, fails strict. **Turned on, it found 215 call sites.** 54 asserted absence, 139 were
  state probes, 8 were third-party or crash-proof; all are declared at their site with a reason. **6 were VACUOUS** —
  `.hp-strip` ×2 (fixed: the panel is found by role, and the check now compares 13 controls, 78 pairs), plus four more,
  all fixed:
  - a notepad-placement check that passed with the keys missing;
  - "the score draws the figure as a line", which passed on barlines alone;
  - a retune check that never read a fret;
  - a measured field never asserted.

  **8 were WRONG-DOOR** (a check skipped silently when a carried feature vanished): 5 fixed by keying on the door's own
  facts, and 3 LEFT, declared at their site as "WRONG-DOOR, LEFT", in the tempo-face checks. Full list in the run note.
- **Found, not fixed:** the metronome STUDY's first beat is white, not red. Its `LAMP.bar` is `#FFFFFF` and its granted
  `#beatLamp span.acc` rule paints nothing, so N3's red first beat is on the doors and triadetudes but not the appliance.
  Filed.
- **Proof:** `tools/check.py` — doors GREEN in strict mode (23,076 assertions, 0 failed; guard: 1,401 lookups, 0
  undeclared; effect-scan: 20 page-states, 328 paints read, 0 leaks, 0 spills) · hub 14/14 · check_site green · engine
  714/714 after rewording a version comment that quoted the red in prose (the line check, rightly, does not strip
  comments). Both moved pages rendered before/after at 1280 and 390, with no new console errors.

## 2026-10-01 — Night 80: Spec v1.5 — the Root's red borrowed in three places only; Play narrowed to Play (Save is ink); the ledger cites the Spec's closed list; modeSeg removed; Multetudes v0.6.27, Tetradetudes v0.6.14, triadetudes v0.9.5; five studies moved

- **Spec v1.5 committed** (`docs/design-language-and-engine-spec.md`; Daniel approved 2026-10-01). Rule 8's
  "alarm states use a hue that is not in the palette" is replaced by a CLOSED LIST: the Root's red is borrowed for (1)
  the transport's Play, (2) the metronome's first beat, and (3) refusal and alarm text. *"A fourth borrowing is a Spec
  amendment, not a judgement."* The Update Log entry is in the vault (`notes/` is not tracked).
- **Last night's check caught it the next day.** The PO's version bump turned `spec-version.test.mjs` red, because
  triadetudes' footer still said v1.4. That's the exact species the check was built for, one day later, triggered by the
  PO. The footer now says v1.5, read from the Spec; triadetudes is v0.9.5.
- **A fourth red the Spec did not list: Save.** A rendered scan of all five maintained pages found the notepad's
  `#saveEntry` painted the Root's red on every one. The shell's `.transport button.primary`, the rule granted as "Play",
  reached every primary button in a transport row. Daniel: *"nobody decided Save should be red — a selector did."*
  **Narrowed:** Play keeps its red BY ROLE (`#playBtn`, owned by transport-card; triadetudes' own Play likewise). Every
  other `.primary` is weight and neutral ink (shell, generator bridge, metronome and triadetudes pages). **Studies
  moved:** metronome, triadetudes, modes-from-pentatonic-boxes (generator), multetudes v0.6.27, tetradetudes v0.6.14.
  Re-scan after the narrowing: exactly three categories (Play ×2, first beat ×3, refusal/alarm ×6), everything else
  musical.
- **The ledger flips to the Spec's closed list.** Grants now cite borrowings 1–3, which the check reads from rule 8's own
  text: Play 2 sites, first beat 5, refusal/alarm 26. The alarm question is answered and closed. A grant citing a borrowing
  the Spec doesn't list is malformed, and so is a listed borrowing with no grant. **Proven to bite on a fourth:** Save's
  red returning unclaimed fails, and granting it as "borrowing 4" fails with "a fourth borrowing is a Spec amendment, not
  a judgement". No colour moved except Save.
- **STATED PLAINLY — A GAP:** the closed list is enforced by a LINE-KEYED check plus a ONE-OFF HAND SCAN, not yet by
  effect. A check keyed on source lines cannot see what a rule paints; that's how Save hid under Play's line. The
  effect-scan (every element painted the Root's red traces to a granted entry, in the door gate's browser) is the next
  night's work. Until it lands, the Spec's "the check enforces it" is true of lines, not of pixels.
- **A wording gap, reported:** borrowing 3 says "refusal and alarm *text*". Draft 261046 ratified the 26 sites as they
  stand, and 6 of them are danger buttons (Delete) and an errored chip's border, not text. That's for Daniel to word or
  leave.
- **Field-board, rendered (a report, not a veto):** a real refusal ("missing 7th — both R and 7 on string 3 — Line takes
  both") with nine root-red marks on the same neck. It reads as a message, but it is drawn ON the neck over the lower
  strings' dots, including a faded root. At 390 it's crowded: the text's own "R" lands beside a pale-red R dot. Shipped as
  ruled. Renders: `notes/working/attachments/261047 field-board refusal beside root dots {1280,390}.png`.
- **`modeSeg` removed** (Daniel, 2026-10-01) from the Centricity panel (`harmony-panel.mjs`). Its six-week promise of
  typed charts is now the post-1.0 item *"tetradetudes takes typed charts"*. The gate's two checks are re-aimed (no mode
  segment, no "Break down" promise; the panel addressed by role through `#keySel`) and proven red. **Found:** the panel's
  "no overlap" check has queried `.hp-strip`, which matched nothing since 2026-08-17. Filed, not fixed.
- **Proof:** `tools/check.py` ALL GREEN, 441 s (engine 714/714 · hub 14/14 · doors · check_site). Every moved page
  rendered before/after at 1280 and 390: Save went from the Root's red to ink on all five, and Play stays red on both of
  its pages. No new console errors (triadetudes' existing "three popouts … got 4" unchanged).

## 2026-10-01 — Night 79: triadetudes names the Spec it follows (v1.4, read from the Spec); a check that no page claims a Spec version the Spec does not; the red ledger tells a grant from a question; triadetudes v0.9.4

- **Triadetudes' footer said "Colors per At-Etudes Design Spec v1.1".** The Spec's own frontmatter says `doc_version: v1.4`,
  and the footer now says v1.4, read from there. The page's other "v1.4" mentions are code comments that cite where a
  clause came from, and they stay. Version bumped to v0.9.4 (tag line and footer). No other study moved.
- **New check, `engine/tests/spec-version.test.mjs`:** a page's VISIBLE text may name only the Spec version the Spec
  claims. It covers every maintained study and the site's content/ and layouts/. Not covered, named in the file:
  scripts, styles and comments (provenance citations), runtime-written text, the frozen study, and generator comments.
  Red first: it failed on the v1.1 footer, then went green.
- **The red ledger split (PO ruling 261042 §2):** Play (N2) and the first-beat lamp (N3) are now GRANTED entries. They cite
  Daniel's 2026-08-19 decisions, never expire, and a grant pins its site count, so they can't be removed without a new
  ruling. The 26 alarm sites stay AWAITING the open question and expire when it closes. A pure `judgeLedger` is pinned on
  synthetic ledgers: closing a question expires its awaiting entries and never a granted one, and no entry can pass for
  the other kind. Red first: the old model expired a granted entry. On the real ledger, closing the alarm question
  expires exactly its 26 and none of the 10 granted.
- **Proof:** `tools/check.py` ALL GREEN, 435 s (engine 713/713 · hub 14/14 · doors green · check_site). Triadetudes rendered
  before/after at 1280 and 390, with no new console errors (its existing "three popouts … got 4" is unchanged).

## 2026-10-01 — Night 78: the Root's red leaves the interface furniture where the Spec already rules it; golden rule 8 becomes a check; Multetudes v0.6.26, Tetradetudes v0.6.13; four studies moved

- **The authority is the Spec, §7 golden rule 8:** *"In interactive studies, emphasis is weight and neutral ink, and alarm
  states use a hue that is not in the palette."* `#B82929` is the Root; `--red` is that red, and register 35 gives it to
  the key alone.
- **Moved to neutral ink (selection and emphasis):** the timeline's current bar (`engine/chart-line.mjs`), the clock
  view's beat pulse, and the staff's current-chord band. Plus modes-from-pentatonic-boxes' toured box title (fixed in its
  generator) and, on triadetudes, its chip and chip-editor selection and a relabelled chord name. The stage's root ring
  is MUSICAL, so it now reads the palette (`FAM_COLOR.R`) instead of typing the hex; same pixels.
- **Studies moved:** multetudes v0.6.26 and tetradetudes v0.6.13 (rebuilt, ingested), triadetudes (hand, re-copied from
  the modules), and modes-from-pentatonic-boxes (generator, re-ingested byte-identical). metronome did NOT move (its only
  sites are held). tetrad-voice-leading keeps all its red (frozen, R3), printed EXMT by the check.
- **Held for Daniel — named in the ledger, not changed:**
  - Play (shell parity N2: Daniel chose red on 2026-08-19, after rule 8).
  - The first-beat lamp (shell parity N3: Daniel asked for "a red first beat of a measure" the same day).
  - Every alarm and status use (26 sites — part B: the Spec grants a non-palette alarm hue; its value, or no colour at
    all, is his).
- **New check, `engine/tests/degree-red.test.mjs`:** both forms (`var(--red)` and `#B82929`) across hub, engine, the
  generator bridge and every maintained page. Allowed: the token, the key and the palette's definition. Every other use
  is a ledger entry naming the open ruling it waits on. It fails on a new site, on a stale entry, and on an entry whose
  ruling is answered — each proven red first. Its uncovered scope is named in the file.
- **Proof:** `tools/check.py` ALL GREEN, 440 s (engine 711/711 · hub 14/14 · doors 23,015/0 · check_site). Before/after
  renders at 1280 and 390 of every changed element. Every one computes to ink (rgb 33,33,38) where it was the Root's
  rgb 184,41,41. No new console errors (triadetudes' existing "three popouts … got 4" unchanged). The chip row's `.cur`
  red was already overridden on screen before tonight, so that edit is source-only.

## 2026-09-30 — Daniel's ruling: the overnight full mutation chain is no longer part of the process (tools/harness only — no study moved)

- **Why:** a 9.5-hour audit was blocking every small change — a one-line refinement cost a night. The gates plus each
  change's own mutations are the proof that matters. A change now closes on: every gate in full (`python3 tools/check.py`,
  ~7–8 min), the change's own new mutations when it adds any, and a look at 1280 and 390 for any page that moved.
- **Retired, named here so nothing goes silently:** `tools/chain_due.py` (the scheduler — its 7-day interval, its trigger
  list, its selftest); mutation **m139** (it only pinned the scheduler); `tools/preflight.py close` (it only ever ran the
  scheduler — it now prints that it is retired and exits 0); the record's `trigger_hashes` block.
- **Kept:** `hub/tests/bite.py` and every other mutation. The full chain stays runnable by hand (`python3 hub/tests/bite.py`)
  as an optional audit nobody is required to run.
- **`--new` fixed:** it runs every mutation the record does not hold as BITES, and a green run MERGES the verdicts that bit
  (computed — never a hand-typed list). Mutations that no longer exist are dropped from the record by code. With nothing to
  run it says so and exits at once — no build, no gate. Without this, every `--new` would have re-run every mutation added
  since the last full chain, forever.
- **New:** `tools/check.py` — every existing gate in one command (engine · hub · build · the door gate in every door · hugo ·
  check_site), each with its seconds and log path.
- **Proof:** `tools/check.py` ALL GREEN, 437 s (engine 710/710 · hub 14/14 · doors 23,015/0 · check_site green);
  `bite.py --new` ran m140 once (last night's harness-rot NO BITE) → BITES, merged — record 151/151; a second `--new` ran
  nothing and exited in 0 s; `git grep chain_due` finds nothing outside `notes/` and this log.
- **Deploy records:** from now on optional — `tools/deploy_record.py emit <sha>` still spot-checks live against the repo;
  committing its output is no longer required (it cost a second commit and a second deploy per change).

## 2026-10-01 — DEPLOYED: the m140 re-site live — harness only; no study moved; written from the run

- record: run 36802480191 · success · commit fd5b0e5 · fetched 2026-10-01T01:53Z · 6/6 studies byte-identical · digest 42028b2fae03
- Actions run 36802480191 green on `fd5b0e5` — https://github.com/danieladamek/atetudes.com/actions/runs/36802480191 (created 2026-10-01T01:43:52Z, finished 2026-10-01T01:53:06Z).
- metronome: repo 1a53fca4355b · live 1a53fca4355b — matches.
- modes-from-pentatonic-boxes: repo 61f762da9d8d · live 61f762da9d8d — matches.
- multetudes: repo f92d7955273a · live f92d7955273a — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 738b2a097804 · live 738b2a097804 — matches.
- triadetudes: repo 67043cba6363 · live 67043cba6363 — matches.

## 2026-09-30 — DEPLOYED: the m95 fix live — harness only; no study moved (every hash equals night 77's); written from the run

- record: run 36657484582 · success · commit 0299000 · fetched 2026-09-30T02:14Z · 6/6 studies byte-identical · digest 5cb784eca45f
- Actions run 36657484582 green on `0299000` — https://github.com/danieladamek/atetudes.com/actions/runs/36657484582 (created 2026-09-30T01:56:30Z, finished 2026-09-30T02:13:55Z).
- metronome: repo 1a53fca4355b · live 1a53fca4355b — matches.
- modes-from-pentatonic-boxes: repo 61f762da9d8d · live 61f762da9d8d — matches.
- multetudes: repo f92d7955273a · live f92d7955273a — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 738b2a097804 · live 738b2a097804 — matches.
- triadetudes: repo 67043cba6363 · live 67043cba6363 — matches.

## 2026-09-30 — DEPLOYED: night 77 live — the tempo is typeable in every seat; Multetudes v0.6.25, Tetradetudes v0.6.12; five studies moved, tetrad-voice-leading unchanged (frozen); written from the run

- record: run 36656704162 · success · commit 98f9b91 · fetched 2026-09-30T01:55Z · 6/6 studies byte-identical · digest 8542c8b83a43
- Actions run 36656704162 green on `98f9b91` — https://github.com/danieladamek/atetudes.com/actions/runs/36656704162 (created 2026-09-30T01:46:21Z, finished 2026-09-30T01:55:38Z).
- metronome: repo 1a53fca4355b · live 1a53fca4355b — matches.
- modes-from-pentatonic-boxes: repo 61f762da9d8d · live 61f762da9d8d — matches.
- multetudes: repo f92d7955273a · live f92d7955273a — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 738b2a097804 · live 738b2a097804 — matches.
- triadetudes: repo 67043cba6363 · live 67043cba6363 — matches.

## 2026-09-29 — Night 77: the tempo is typeable in every seat; the drift pins let the frozen study go; Multetudes v0.6.25, Tetradetudes v0.6.12; five studies moved

- **Why (Daniel, 261035; PO rulings 261036, 261037):** "I'd like the tempo field in the metronome to be editable not just
  controlled by the slider … like it is everywhere else." The family had one typeable bpm (the clock view's) and two
  read-only readouts (the Metronome card's `#bpmVal`, the Transport card's `#bpmVal2`). All three seats are now ONE field,
  `hub/bpm-field.mjs` (its markup and its look, stated once); each asks the clock, the Metronome card owns and clamps it
  (15–300), every face paints the owner's echo. Ids kept. Its tooltip now says "one state, every view".
- **The drift pins scoped to what they are about (261036 §4, 261037 §2):** a frozen study is never edited and cannot
  drift. ONE function, `driftScope` (engine/tests/_carriers.mjs, reading the register's `isMaintained`), scopes all six
  drift checks — the card carriers, the census, the metronome and note-events verbatim pins, the chart line's styles, and
  `tools/generator_identity.py` — each printing `EXMT` with R3's own words, never a pass. They bind every maintained page
  exactly as before. The census alone had frozen 16 engine modules through `tetrad-voice-leading`.
- **PUBLISHED STUDIES THAT MOVED, AND WHY:**
  - `metronome` (hand-authored) — **a published hand-authored study moved:** its BPM is now typeable; the card's tempo
    row re-copied from the module (the pin requires it), its own script paints and reads the field.
  - `triadetudes` (hand-authored) — the same, plus its Transport's tempo box; both fields paint one `st.bpm`.
  - `modes-from-pentatonic-boxes` (**generator-built**, `generators/modes_pent_interactive.py`) — fixed UPSTREAM and
    re-ingested byte-identical. The generator bridge now reads a card as the module EVALUATES it (it read raw source text,
    so a `${…}` would have shipped unfilled — the root of night 72's pinned 72). One page-local `border-box` line keeps the
    field 58 px there.
  - `multetudes` v0.6.25, `tetradetudes` v0.6.12 (doors) — rebuilt and ingested.
- **Did NOT move: `tetrad-voice-leading`** (frozen, §5.2.1/R3). Its tempo stays read-only; the divergence is recorded in
  the register beside R3 (261036 §6 option (a)); (b) supersede at a new URL is back on the table for Daniel (261037 §2).
- **Night 72's stopgap retired:** the card's pinned `value="72"`/`72` and the mount's paint over it are gone; the markup
  takes `hub/tempo.mjs`'s constant.
- **Proof:** engine 710/710 · hub 14/14 · every door gate green (plain 9 s/9,384 · scribe 12 s/6,764 · tetradetudes
  87 s/4,298 · multetudes 292 s/2,572) · `bite.py --new` 12/12 BITES (`hub/tests/out/n77-new.log`) plus m151/m152 BITES ·
  `check_site` green · before/after renders at 1280 and 390 of every moved page, and of the frozen one (unchanged).
- **Full chain OWED:** stopped by PO amendment 261037b after 2 h 10 m (m1–m29 all BITES, `hub/tests/out/n77-chain.log`);
  no record written. It does not run until m95 is fixed (261037 §5): the anchor preflight's run of m95 copies the current
  build over published tetradetudes — found tonight, restored to its committed bytes before tonight's deliberate ingest.
- Report: `notes/working/Multetudes build run 261037 — night 77, one bpm field three seats.md`.

## 2026-09-29 — DEPLOYED: night 75 live — harness only; no study moved (every hash equals night 72's); written from the run

- record: run 36561981137 · success · commit 147e4ba · fetched 2026-09-29T11:38Z · 6/6 studies byte-identical · digest 03b31e47f73c
- Actions run 36561981137 green on `147e4ba` — https://github.com/danieladamek/atetudes.com/actions/runs/36561981137 (created 2026-09-29T11:28:41Z, finished 2026-09-29T11:37:58Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 2917fdcc946c · live 2917fdcc946c — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 83842d05edd2 · live 83842d05edd2 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-29 — Night 75: the full chain becomes a schedule, not a nightly cost; the gate's dead waits deleted (harness only — no study moved)

- **Why (Daniel, 261032; PO rulings 261033, 261034):** a one-line change cost a 9–13 h chain. The full chain now runs
  weekly and before any night that touches a trigger path; a normal night runs every gate in full plus its own NEW
  mutations (`bite.py --new`). No mutation is excluded — only its timing changes.
- **Self-enforcing:** `hub/tests/chain-record.json` (written by every full chain) · `tools/chain_due.py` (DUE or NOT DUE,
  loud, by content) · `tools/preflight.py close` refuses a close while a full chain is due · m139 pins the scheduler.
  The interval (7 days) and the trigger list are PROPOSED for Daniel's ruling.
- **The dead waits:** 518 reaction sleeps that waited for nothing deleted; 402 kept (time waits, delayed renders, and
  the 32 after a resize or navigation — found when deleting one broke tetradetudes' header pin at 390). Multetudes' gate
  434 → 290 s; every door's assertion count identical.
- **Proof:** full chain 140/140, suite green (`hub/tests/out/bite-0928-1724.log`); against night 72's log 136 identical,
  m14/m24 NO BITE → BITES (re-aimed after night 72), m138/m139 new. Engine 707/707 · hub 14/14.
- **Not deployed:** committed to `multetudes/night-75` only; no study's bytes changed.
- Report: `notes/working/Multetudes build run 261034 — night 75, the schedule, not the speed.md`.

## 2026-09-28 — DEPLOYED: night 72 live — the chip row across the wrap; Line + arpeggiate; tempo 120; Multetudes v0.6.24, Tetradetudes v0.6.11; two studies moved; written from the run

- record: run 36444275699 · success · commit 268594a · fetched 2026-09-28T15:44Z · 6/6 studies byte-identical · digest 41966062f8dc
- Actions run 36444275699 green on `268594a` — https://github.com/danieladamek/atetudes.com/actions/runs/36444275699 (created 2026-09-28T15:31:50Z, finished 2026-09-28T15:43:46Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 2917fdcc946c · live 2917fdcc946c — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 83842d05edd2 · live 83842d05edd2 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-28 — Night 72: the chip row stays lit across the wrap; the neck opens on Line, arpeggiated; the tempo opens at 120; Multetudes v0.6.24, Tetradetudes v0.6.11

- **A — the chip row went dark "when the chord repeats" (Daniel, live).** Measured: the trigger is the WRAP. The row
  keyed its lit set to a step REQUEST's raw index (8 from the last bar, −1 from the first); the owner echoed the
  wrapped index (0, 7), so the row cleared a second time after the new bar's notes had lit it. Every cycle comes home,
  so the wrap always landed on the first bar's chord. The audio was never affected. Fixed in the chip row
  (`hub/modules/harmony-card.mjs`): an echo that answers a request belongs to the same move. Pinned (the whole bar
  lit, its roles and numeral) for next from bar 8, prev from bar 1, the wrap playing and a custom repeat, at 1280 and 390.
- **B — a ruled default: the neck opens on Line, arpeggiated** (Daniel, 2026-09-27: "default the neck to 'line' rather
  than grip"). Under Grip a chord whose tones collide on a string lost one (Bb melodic minor, Dbmaj7#5); Line places
  every tone, and a line is arpeggiated. Only `notesPer` and `movement` moved, at the owner and every mirror; key,
  object, strings, window and bar unchanged (divergence register 11, addendum). Every save since v0.1.0 carries both
  keys, so saved études open as saved.
- **C — a ruled default: the tempo opens at 120** (Daniel, 2026-09-27). One constant, `hub/tempo.mjs`, replaces eleven
  hand-typed 72s. The metronome card's markup keeps its pinned `72` (carried verbatim by the hand-authored metronome
  study, which does not move) and paints the face from the constant at mount (PO ruling, option a). Tetradetudes opens
  at 120 too (it shares the card). The engine's own default, the published metronome study and saved études did not move.
- **Found, not fixed:** custom charts show no chord-role labels (night 71's gap — their tones carry no key degree).
- **Gates:** engine 707/707 · hub 14/14 · door gate **22,995/0** (`hub/tests/out/doors-n72-final-0928-1021.log`) ·
  chain **136/138** (`hub/tests/out/bite-0927-2054.log`) — the two misses (m14, m24) were checks written for the old
  Grip boot, re-aimed by setting the old state explicitly, and both bite alone; m134–m138 bite · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261031 — night 72, the chip row relights (STOPPED — item C touches a pinned file).md`.

## 2026-09-27 — DEPLOYED: night 71 live — the chip row says the chord role; Multetudes v0.6.23; one study moved; written from the run

- record: run 36332169211 · success · commit b2911c9 · fetched 2026-09-27T16:19Z · 6/6 studies byte-identical · digest 9d3146446922
- Actions run 36332169211 green on `b2911c9` — https://github.com/danieladamek/atetudes.com/actions/runs/36332169211 (created 2026-09-27T16:09:13Z, finished 2026-09-27T16:19:18Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo cfcca8dce522 · live cfcca8dce522 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 29c625848058 · live 29c625848058 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-27 — Night 71: the chip row says the chord role — each lit chord tone's role above its chip, the chord's numeral under the root; one role speller (stackRole) and a numeral spelled by the roman grammar; the harness reads a broken build whole; Multetudes v0.6.23

- **Rulings 261028, 261029, 261029b.** Night 71 first STOPPED: the three role tables do not consolidate — *an interval
  does not name a chord role; the stack position does* (5 semitones is 11 or 4; 6 is b5 or #11). Step A approved.
- **`engine/role.mjs` — `stackRole(degree, semitones)`** (named so because `chord.mjs` already exports a different
  `spellRole`, byte-pinned into hand pages): the accidental computed against the major distance. The chord symbol
  (`reference.mjs`) spells every slot through it — identical output over all 2,048 interval sets — and the chip labels
  read it, so a chip can never say b5 under a readout saying #11. **The named second vocabulary:**
  `engine/upper-structure.mjs` (triadetudes only, byte-pinned) keeps its own tables until step B; untouched tonight.
- **The numeral — `engine/numeral.mjs`, `grammarRoman`:** spelled by the roman GRAMMAR (`ROMAN_RE`) — case the third,
  the mark the fifth, the suffix the seventh: `IVmaj7`, `ii7`, `viiø7`, `vii°7`. Every numeral the door can produce is
  asserted to parse (`engine/tests/numeral.test.mjs`, the whole enumeration). Centred under the root, clamped inside
  the card; quiet under a scale.
- **The harness finding:** `bite.py` kept only the LAST line of a broken build's output — Node's banner — so a load-time
  refusal was unreadable; m132 recorded NO BITE on a refusal that fired. Fixed (the whole output kept) and guarded at
  import. It could only ever produce a false NEGATIVE, so the chain stands at **132/133 + m132 proven separately**. The
  class it exposes — every load-time block in the engine never mutation-proven — is listed in the run note, proposed,
  none fixed.
- **The roman estate** (filed, not consolidated): four spellers disagree; `tetrad-sequence`'s `romanOf` and the Python
  generator emit `-7`, which the grammar rejects; `chord.mjs:285`'s docstring documents `parseRoman("iim7")`, which
  returns null.
- **Gates:** engine 707/707 · hub 14/14 · door gate **22,957/0** (`hub/tests/out/doors-n71-final-0927-1059.log`) —
  night 68's page width and night 70's row pin green · chain **132/133** (`hub/tests/out/bite-0926-2258.log`), m132
  proven alone (`bite-n71-m132-proven.log`), m133 (a numeral that does not parse) bites, m128–m131 re-bitten after the
  numeral change · triadetudes' census unmoved, tetradetudes byte-identical · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261028 — night 71, the chord role (STOPPED — the role tables do not consolidate cleanly; mapped).md`.

## 2026-09-27 — DEPLOYED: night 70 live — the chip row's ratified mark; Multetudes v0.6.22, Tetradetudes v0.6.10; two studies moved; written from the run

- record: run 36287195108 · success · commit 6a82754 · fetched 2026-09-27T02:10Z · 6/6 studies byte-identical · digest fad395ba595f
- Actions run 36287195108 green on `6a82754` — https://github.com/danieladamek/atetudes.com/actions/runs/36287195108 (created 2026-09-27T01:59:48Z, finished 2026-09-27T02:10:12Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 1a730dc0fdc2 · live 1a730dc0fdc2 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 29c625848058 · live 29c625848058 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-26 — Night 70: the chip row's ratified mark — held a solid ink border and a white band, the chord root dashed; the chip's flex basis so a held chord never moves the row; Multetudes v0.6.22, Tetradetudes v0.6.10

- **The mark (ratified 261026c):** held = 2 px solid ink border + a 2 px white inset band; held AND the chord root = 4 px
  dashed; unheld unchanged. `box-sizing:border-box` and `background-clip:padding-box` — the clip is why the dashed root's
  gaps show the card's ground on the ink-black 5. Nothing is a hue (golden rule 8). Replaces night 69's inset ring.
- **The root from ONE source:** `hub/readout.mjs` now exports `chordNow` — the readout's own derivation, lifted out of
  `mountReadout` (now one caller of it); the chip row is the second. Under a scale no chip is dashed.
- **The second item — the flex basis (PO ruling 261027):** night 70 first STOPPED because a held chord moved the row at
  390 (a flex item cannot be smaller than its border; the chips were `flex:1 1 0`). Approved and applied:
  `.hc-chip{flex:1 1 8px}` — twice the widest border — so every chip starts equal. The unheld row is identical to night
  69's live build at 390 and 1280. A permanent pin, in every door with a chip row, at both widths.
- **Also:** the shelf's white space re-measured into its item (Centricity 206 px empty, Settings 132 at 1280); the
  Centricity select clip measured GONE at 390 (for the PO to close); a comment in `hub/mini.mjs` on why the clock is
  markup and the mini a mount. The chord-role labels (item 5) NOT started — its own pass.
- **Tetradetudes' bytes** moved on the mini's comment alone; its face is unchanged.
- **Gates:** engine 704/704 · hub 14/14 · door gate **22,630/0** (`hub/tests/out/doors-n70-full-0926-1008.log`),
  night 68's page-width check green at 390 and 1280 · m124–m127 bite (the solid mark, the dashed root, the padding-box
  clip, the basis back to 0); m43 and m122 re-anchored · chain **128/128**, suite green
  (`hub/tests/out/bite-0926-1016.log`, 10:16–20:58) · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261027 — night 70, the chip mark (STOPPED — the row moves at 390; item 5 not started).md`.

## 2026-09-26 — DEPLOYED: night 69 live — the clock is a view; Multetudes v0.6.21; one study moved; written from the run

- record: run 36215987892 · success · commit 6bc65c3 · fetched 2026-09-26T03:59Z · 6/6 studies byte-identical · digest 61b64f46a0f2
- Actions run 36215987892 green on `6bc65c3` — https://github.com/danieladamek/atetudes.com/actions/runs/36215987892 (created 2026-09-26T03:49:30Z, finished 2026-09-26T03:58:50Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 29b7e6a746d7 · live 29b7e6a746d7 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo b372070c62c5 · live b372070c62c5 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-25 — Night 69: the clock is a view — mounted on the neck (unchanged) and in Progression (two declared rows); an eighth mini in Settings; the readout's fourth host under Centricity's chips; a held chip's ring; row 2 at 3fr 2fr 2fr; Multetudes v0.6.21

- **Why (PO ruling 261026, D5 and E1 approved):** the transport was a primitive and the clock was hand-written markup
  in one board — the only reason it could live in one place. `hub/clock.mjs` (new) is ONE clock view: `clockMarkup`
  interpolated into a host's own markup (so the resolver still sees every declared control; the neck keeps its four
  ids) and `mountClock` wiring it by data-role to the bus — no state, no timer. Its look is the clock grammar in
  `hub/tools/build.mjs`. A split set at one view is now painted at every other.
- **The neck did not move:** its header pixel-identical to the published page at 1280 and 390.
- **Progression** carries a second clock view in two DECLARED rows (bar split · bpm, then metronome · pulse); a late
  view paints the current state from the bus's replay. **Settings** carries an eighth mini (the host list computed).
  **Centricity** carries the readout's fourth host in its body under the chip legend — the box whole, only its seat new.
  Row 2 re-proportioned 2fr 1fr 1fr → 3fr 2fr 2fr (Centricity 562 → 482, approved); the v0.9 proportion pin holds the
  ruled 3:2:2. ROW_COUNTS unchanged.
- **The chip ring:** a held chip wears an inset ink ring over its full fill (a mark, not a hue — golden rule 8).
- **Stopped before the commit** on two differences from the approved picture; **both ruled ACCEPTED AS BUILT by PO
  ruling 261026b:** (1) Settings' transport sits under the title at every width — the picture's 390 inline seat was a
  mockup artefact; (2) the ring stands — on F it is redundant, not broken. The offset ring is filed, not built.
- **Gates:** engine 704/704 · hub 14/14 · multetudes 2,509/1 (the proportion pin, rewritten for the ruled row) →
  2,522/0 · door gate **22,578/0** (`hub/tests/out/doors-n69-full-0925-1203.log`), night 68's page-width check green at
  390 and 1280 in every door · m119–m123 bite, m16 re-anchored · chain **124/124**, suite green
  (`hub/tests/out/bite-0925-1216.log`, 12:16–22:24) · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261026 — night 69, the clock is a view (STOPPED before the commit — two differences from the approved picture).md`.

## 2026-09-25 — DEPLOYED: night 68 live — the page fits the phone; Multetudes v0.6.20; one study moved; written from the run

- record: run 36146745161 · success · commit c5ae479 · fetched 2026-09-25T14:30Z · 6/6 studies byte-identical · digest 8289d174617f
- Actions run 36146745161 green on `c5ae479` — https://github.com/danieladamek/atetudes.com/actions/runs/36146745161 (created 2026-09-25T14:19:50Z, finished 2026-09-25T14:30:13Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 82229e91f76f · live 82229e91f76f — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo b372070c62c5 · live b372070c62c5 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-25 — Night 68: the page fits the phone — the card rows stack below 600 px (the published multetudes was 790 px wide at 390); a page-width check in every door; Multetudes v0.6.20

- **Why (ruling 261025, doctrine):** a width check measures the PAGE, not an element. Night 67 found the published
  multetudes 790 px wide on a 390 viewport — no card row stacked — while every earlier 390 check measured one element.
- **The check** (`hub/tests/door_locks.py`, every door, no exemption): the document's scroll width never exceeds the
  viewport, at 390 and 1280. Red on the published build (`hub/tests/out/doors-n68-red-0924-2145.log`, 22,347/1 —
  multetudes, 790 px), green on the fix (`doors-n68-green-0924-2155.log`, 22,347/0). m118 re-arms it.
- **The fix** (`hub/tools/build.mjs`, the row primitive): below the shell's existing 600 px breakpoint every card row
  is one column — stack, do not shrink. Only multetudes declares rows, so only multetudes moves.
- **Approved by Daniel (261025)** having seen full-page before/after shots of every published study at 390 and 1280
  (`notes/working/shots-261025-n68/`): multetudes 790 → 390 px at 390; all six pixel-identical at 1280. ROW_COUNTS
  unchanged. Not the shelf's white space (1280), untouched.
- **Gates:** engine 704/704 · hub 14/14 · door gate 22,347/0 · m118 bites · chain **119/119**, suite green
  (`bite-0924-2211.log`, 22:11–07:41) · 24 full-page loads, zero page errors.
- Report: `notes/working/Multetudes build run 261025 — night 68, the page fits the phone (STOPPED before the commit — awaiting Daniel).md`.

## 2026-09-25 — DEPLOYED: night 67 live — the header slot stacks at 390; the clock joins the transport; Multetudes v0.6.19, Tetradetudes v0.6.9; two studies moved; written from the run

- record: run 36086818607 · success · commit d08c3b3 · fetched 2026-09-25T02:45Z · 6/6 studies byte-identical · digest 869faa3a89d1
- Actions run 36086818607 green on `d08c3b3` — https://github.com/danieladamek/atetudes.com/actions/runs/36086818607 (created 2026-09-25T02:34:33Z, finished 2026-09-25T02:44:51Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 60880af0d78a · live 60880af0d78a — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo b372070c62c5 · live b372070c62c5 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-24 — Night 67: the shell's header slot no longer covers the header's words at 390 (it did on two published pages); the clock joins the transport in the neck's header; Multetudes v0.6.19, Tetradetudes v0.6.9

- **Item 1 (night 53's #8, PO ruling 261024):** the shell sat a panel's header slot (the notepad's title field) absolute
  with no room reserved. At 390 it covered 99 px of "Practice log — 0 saved" in scribe and the **published**
  tetradetudes, 59 px of "Notepad" in the **published** multetudes. `hub/shell.mjs` now seats it by measurement: in the
  band while the words end left of it, otherwise on its own line under the header; re-measured on resize. 1280 unchanged.
  Pinned in every door that renders a slot.
- **Item 2:** bar split · bpm · metronome moved from the under-neck band into the neck's header, just left of the
  transport (the clock one idea again — night 58's constant). 1280: a 615 px seat, the clock 283 px, not sliding with the
  readout. 390: three rows — readout, clock, transport — stack, do not shrink. Same ids and messages; the under-neck band
  opens with the tuning rows. ROW_COUNTS unchanged.
- **Found, not fixed (for a ruling):** the published multetudes is 790 px wide at 390 — no card row stacks. Night 68.
- **Gates:** engine 704/704 · hub 14/14 · the two published doors 6,035/1 → 6,596/2 → **6,594/0** (`doors-n67-two-0924-0757.log`, `…-0802b.log`, `…-0810c.log` — the 260919 clock-row pin re-sited to the header, `.fd-railrow select` retired) · plain+scribe 15,746/0 (`doors-n67-plain-…log` — the slot pin guarded on the rendered page) · door gate **22,339/0** (`doors-n67-full-0924-0840b.log`) · m116, m117 bite; m110 re-anchored (the clock now sits between the spacer and the mini) and bites · chain **118/118**, suite green (`bite-0924-1216.log`, 12:16–21:33; a first run killed at m8 when the session ended — the file restored, rebuilt, restarted) · renders `shots-261024b-n67/`, zero page errors · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261024b — night 67, the shell's 390 clip, and the clock joins the transport.md`.

## 2026-09-24 — DEPLOYED: night 66 live — Presets becomes Settings; Multetudes v0.6.18, Tetradetudes v0.6.8; two studies moved; written from the run

- record: run 36000708463 · success · commit bf24bcc · fetched 2026-09-24T12:52Z · 6/6 studies byte-identical · digest d9624d60a335
- Actions run 36000708463 green on `bf24bcc` — https://github.com/danieladamek/atetudes.com/actions/runs/36000708463 (created 2026-09-24T12:42:00Z, finished 2026-09-24T12:52:19Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 1c2cf55fa4f0 · live 1c2cf55fa4f0 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo faa884963884 · live faa884963884 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-24 — Night 66: Presets becomes Settings — the card says what the étude is, from the one record the practice log saves; the shut Motif rail keeps its word; Multetudes v0.6.18, Tetradetudes v0.6.8

- **Why (Daniel, 261014):** one place to read back the étude, and it "should echo what then gets saved in the
  practice log". One list (rule 6): `hub/etude-record.mjs` holds the snapshot (moved from `notepad-card.mjs`
  verbatim); the notepad's save and the card's description read the same instance per page; the words live in
  `hub/etude-describe.mjs`, imported only by the card. A key the log carries without words is still said.
- **The census, measured by saving entries:** the log carries key, scale, gamut, centre, tones, progression,
  window, the motif's parts, repeat, reference, bass, pad, tuning, bar split, bpm and meter. It does NOT carry the
  metronome card's subdivision, accents, click voice/level/mute, the neck's metronome switch, or the mixer — they
  ride no message the log hears. Closing that is an ownership decision, proposed to the PO.
- **The face renames, the module id does not.** No leg hunted the card by its caption; the v0.9 section census gained
  `presets → settings` in its rename table.
- **Item 0:** a shut rail keeps `Motif` — down the 30 px column at 1280, across the bar at 390. Night 65's hide undone.
- **Item 0b:** `.git/_stale_locks` and 51 garbage objects removed, `git gc` (4.04 MiB, garbage 0); `AGENTS.md`
  ignored and reduced to a pointer at CLAUDE.md.
- **Gates:** engine 704/704 · hub 14/14 · the two published doors 6,582/2 → **6,582/0** (`doors-n66-two-0923-2155.log`, `…-2203b.log` — a CSS rule matching nothing at boot, and the record naming the describer's path in a door that prunes it) · door gate **22,318/0** (`doors-n66-full-0923-2230.log`; night 65 22,005) · m113, m114, m115 bite (`bite-n66-m11{3,4,5}_…log`) · chain **116/116**, suite green (`bite-0923-2238.log`, 22:38–07:41) — a first start refused at its anchor preflight (m79 and m97 still pointed at the snapshot line that moved to the record; re-anchored) · renders `shots-261024-n66/`, zero page errors · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261024 — night 66, the Settings card and the Motif label survives the fold.md`.

## 2026-09-23 — DEPLOYED: night 65 live — the motif is named; Multetudes v0.6.17; one study moved; written from the run

- record: run 35934757041 · success · commit f51be5e · fetched 2026-09-23T23:50Z · 6/6 studies byte-identical · digest 8da9e06f0195
- Actions run 35934757041 green on `f51be5e` — https://github.com/danieladamek/atetudes.com/actions/runs/35934757041 (created 2026-09-23T23:40:29Z, finished 2026-09-23T23:50:20Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo fb150110a54d · live fb150110a54d — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo ed75914f2c3b · live ed75914f2c3b — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-23 — Night 65: the motif is named — the neck's rail headed Motif, the readout says the movement; the Settings card is night 66; Multetudes v0.6.17

- **Why:** Daniel approved `motif` 261022 — the smallest unit of an étude that keeps its identity while the changes
  move under it; the name of the span Take/Movement → figure, not a new step. PO ruling 261023: it is recorded in the
  multetudes spec notes beside the chain's terms, NOT in the Design Spec, which defines none of them (night 65's stop);
  the Spec is unchanged at v1.4. Update Log 261023.1.
- **The rail** (`hub/modules/field-board.mjs`): headed Motif — the rail's name, not the button's (rule 12); in the
  rail's top band, 62 px clear of the neck's set/pattern headers at 1280, in a different band at 390; hidden only
  in the 30 px shut column at 1280. Figure keeps its name.
- **The readout** (`hub/modules/neck-readout.mjs`): it said the placement and the figure and never the movement —
  confirmed absent before building. It now says *strummed (together)*, *arpeggiated (in sequence, low to high)*, or
  under a resolving figure *arpeggiated (in sequence — the figure orders it)*; nothing under a scale with no figure.
- **Split, by the licence:** the Settings card is night 66.
- **Gates:** engine 704/704 · hub 14/14 · multetudes 2,492/0 (`doors-n65-mult-0923-0728.log`) · door gate **22,005/0** (`doors-n65-full-0923-0746.log`; night 64 21,929) · m111, m112 bite (`bite-n65-m111_…-0923.log`, `bite-n65-m112_…-0923.log`) · chain **113/113**, suite green (`bite-0923-0754.log`, 07:54–18:40) · renders `shots-261023-n65/{rail,neck}-{1280,390}.png`, zero page errors · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261023 — night 65, the motif is named (the Settings card is night 66).md`.

## 2026-09-23 — DEPLOYED: night 53 live — the preflight and the axe restatement; the metronome door not published; no study moved; written from the run

- record: run 35814966229 · success · commit 5dc4ec2 · fetched 2026-09-23T03:46Z · 6/6 studies byte-identical · digest 151cf8a0c2da
- Actions run 35814966229 green on `5dc4ec2` — https://github.com/danieladamek/atetudes.com/actions/runs/35814966229 (created 2026-09-23T03:35:57Z, finished 2026-09-23T03:46:09Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 06e2d2eaf701 · live 06e2d2eaf701 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo ed75914f2c3b · live ed75914f2c3b — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-22 — Night 53: the metronome door — built, gated, diffed, rendered, and STOPPED at the publish step; the active-account preflight and the lock measured (item 0); no published study moved

- **The pilot's verdict (dispatch 261011, re-headed 261022):** `hub/doors/metronome.door.mjs` (`{notepad:true}`, the
  page's own words as its present) builds, the census sees it by construction (five doors; a mutation to
  `engine/notepad-surface.mjs` gates it, one to `hub/modules/field-board.mjs` does not — from bite's per-mutation
  log), and its gate is **6.66 s, 6,423/0 — scribe-sized, the good case** (plain 4, scribe 7, tetradetudes 95,
  multetudes 266). **Its output is a different page** from `static/studies/metronome/study.html`: the same 29
  controls, zero errors, but the shell's composition (the metronome on its own row, the pad seated inside the log
  board), the shell's white ground against the Spec's grey, chevrons and summaries, the card's own prose in place of
  the host's (the appliance saying *the étude subscribes to this grid*), the page's two hints gone, the empty-log
  sentence the module's, the lamp's first dot red at rest, and at 390 the log header clipped by the title field.
  Twelve differences, every one explained, seven visible. *Any UI change to the metronome* is not in this night, so
  the door's output does NOT replace the published file, the census entry stays `detected`, and the door's text
  waits in the run note for the ruling. Two engine modules the page never carried (`open-string`, `tunings`) are
  reached because `notepad-card.mjs` imports them — the hand page's copy of the card LOGIC is older than the module
  (host-conformance pins the markup, not the script): a drift finding. With a `metronome` door on the tree above the
  hand page the carrier census pin goes red on exactly those two — the instrument working. **Children 2 and 3 should
  be scheduled off the ruling on the visible differences, not off the seconds.**
- **Item 0(a), `tools/preflight.py` (new):** the active GitHub handle (`gh api user`) must be origin's owner,
  DERIVED from origin's URL (rule 6); a mismatch REFUSES (exit 2) naming both handles and the human's remedy, pointing
  at night 58's ruling; the tool never switches the account. Nine-pin `selftest` red-first without touching the
  machine; hooked into `hub/tests/bite.py` `main()` so the chain does not start on a refusal (the line rides the
  chain log: *preflight account: active GitHub handle danieladamek is origin's owner danieladamek — proceed*).
- **Item 0(b), the stale `index.lock`, measured:** the one on the tree at session start (0 bytes, no host git) was held
  open by `com.apple.Virtualization.VirtualMachine` — the Cowork device bridge's VM, started at 12:36, with 949 files
  of this repo open. Git run INSIDE that VM against the host's `.git` leaves the lock; the host cannot see the
  process. The 24 corpses and 27 of the 51 `tmp_obj_*` cluster on 260816 22:01–22:07 beside `HEAD.lock` and
  `maintenance.lock` copies — sessions killed mid-write on the outage evening. `preflight.py lock` reports age, size,
  holder and host git, refuses on a running git or a young lock, names an old one STALE with the one-line remedy and
  never removes it. Proposed, not done: clear `.git/_stale_locks/` and `git gc` the garbage (Daniel's yes); Cowork
  sessions not to run git against this checkout. Tonight's lock removed by hand before the commit after re-reading
  its holder.
- **The gate learned the fifth door:** axe's 260923 exemptions were keyed by door, by hand, four times over, and the
  metronome door arrived red on the metronome card's own five nodes (two unlabelled sliders, three caption-less
  selects). Rule 6: the card's five are stated once and applied to every door the census lists, loud both ways; the
  per-door extras stay per door (`hub/tests/door_locks.py`). The count did not move: 6,423 both ways on the
  metronome door; the four doors' 21,929 unmoved.
- **ROW_COUNTS untouched.** `tools/reinline.py` still governs the metronome and the three other carriers.
- **Gates:** preflight selftest 9/9 (`hub/tests/out/preflight-n53-0922-1333.log`) · engine 704/704 (with the door
  702/704, the census pin's two) · hub 14/14 · metronome door 6,423/2 → **6,423/0** (`doors-n53-metronome-0922-1334.log`,
  `…-1336b.log`) · five doors **28,351/0** (`doors-n53-full-0922-1336.log`, 7:56) · four doors after the door's removal
  **21,929/0** (`doors-n53-four-0922-1402.log`) · singles m37 and m110 as the census proofs (`bite-n53-singles-0922.log`,
  `bite-n53-single-m110-0922.log`) · chain ****111/111**, suite green (`hub/tests/out/bite-0922-1410.log`, 14:10–22:35; its first line the account preflight)** · renders `notes/working/shots-261022-n53/{page,door}-{1280,390}.png`,
  zero errors · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261022 — night 53, door the metronome appliance (the pilot stops at the publish step).md`.

## 2026-09-16 — DEPLOYED: night 64 live — Object and Tones cross to Progression, every mini seated right, the clock-row repeat gone; Multetudes v0.6.16, Tetradetudes v0.6.7; two studies moved; written from the run

- record: run 35045811234 · success · commit 3799199 · fetched 2026-09-16T02:03Z · 6/6 studies byte-identical · digest a6014c456b77
- Actions run 35045811234 green on `3799199` — https://github.com/danieladamek/atetudes.com/actions/runs/35045811234 (created 2026-09-16T01:53:01Z, finished 2026-09-16T02:02:52Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 06e2d2eaf701 · live 06e2d2eaf701 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo ed75914f2c3b · live ed75914f2c3b — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-15 — Night 64: Object and Tones cross to Progression — one editor per card, Tones read-only under a scale and typed in roles; every mini seated right (injection 261015); the clock-row repeat goes (ruling 261015); Multetudes v0.6.16, Tetradetudes v0.6.7

- **Why (dispatch 261014e):** the étude section re-staged — the object belongs to the progression, not to the
  centricity. Centricity keeps the key, the scale, the gamut and its chips, and the centre; Progression owns the
  object and its tones. One editor per card.
- **The pause condition, confirmed first:** the letters' reach (`parseNoteNames` through `normalizeGamut`) and the
  chips' reach (one toggle at a time through the same function) are the same space — the subsets of the key's seven,
  none and all collapsed to the whole field. Pinned on `1,4,6`, a set no named option holds: four clicks from the
  whole field reach it, four more return. No set is lost, so the read-only Tones shipped.
- **The move (three sites):** `hub/modules/progression-card.mjs` gains Object and Tones at its top, above Source,
  stacked (a narrow column's own idiom — two selects side by side would clip the object's longest name at 390), with
  the `OBJECTS` table, night 59's tones rules verbatim and the state: `cfg.tones` the stored truth, `cfg.object` a
  derived label; key, scale and gamut are mirrors, for the letters. The ids `hcObj` / `hcTones` are kept — every pin,
  message and saved étude addresses them. `hub/modules/harmony-card.mjs` loses them: a two-track grid (Key · Scale),
  `object` a mirror and no longer announced, `push` announcing its own half only; the gamut drop under a chord is one
  rule at one site, deriving the message's own object through the engine's one function (`objectOf(tonePick(m))`),
  never a stored mirror — a v2 scale étude restored into a page under a chord had lost its gamut to a stale mirror,
  found and fixed on the gate. `hub/bus.mjs` gains `announceAfter` — night 61's deferred correction, one site now
  that two cards need it.
- **The ruling made true:** at Object = scale, Tones READS the field's notes (repainted from the model, never edited
  into the gamut) under the label *Tones — the material, by note in C major; typed by role*, and is TYPED in roles:
  `R,3,5` derives a triad and leaves scale; note names set no gamut and are refused, red, by a sentence drawn from
  night 59's vocabulary and standing on the face (`#pgObjNote`) — it names no caption (rule 14). The refusal is
  cleared when the field's mirrors move (a standing refusal had outlived the model beneath it). Progression is fully
  live under a scale — bars, readout, Source, Cycle, Start on, the centre picker; follows and a pedal pinned. Only
  the tones are stored: the snapshot carries `"tones"` and no `"object"`, re-asserted.
- **After:** Centricity 562 × 466 (chord) / 499 (scale) at 1280, 250 × 482 / 516 at 390; Progression the same —
  the row grew (366 → 466 under a chord) because the stacked pair and its note are taller than the select and field
  were in Centricity's grid. Reported, not tuned. The Gamut, the chips and the centre untouched; ROW_COUNTS untouched.
- **Injection 261015 — every mini sits right.** The census computed (`grep -oh 'mountMini(ctx, byId("[A-Za-z]*"))'
  hub/modules/*.mjs | sort -u`): seven hosts. The neck's and the mixer's sat left, and the neck's slid with the
  readout's text (355 in C, 370 in F♯); the mixer's ran 19 px under the shell's chevron; at 390 the staff's and keys'
  own-row minis sat left because an id rule out-ranked the shell's basis. Fixed by the order of two spans
  (`field-board.mjs`, `mixer-strip.mjs`), a band padding on the mixer's head, and the shell's row rule seating the
  mini by `margin-left:auto` (`hub/tools/build.mjs`). After: 13 · 21 · 13 · 47 px from the band at 1280, the neck's
  left edge 977 in C and in F♯, every mini right on its own row at 390. Pinned in both doors; armed as m110.
- **Ruling 261015 — a view is per surface.** Night 63 left two repeats on the neck: the header mini's and the clock
  row's `#fdRepeat`, a lone glyph among worded controls. The clock-row button goes, with its paint and its handler;
  `cfg.repeat` stays a mirror so the neck's own announce carries the value. The clock row is bar split · bpm ·
  metronome; the 260919 comment updated, not deleted. Every address moved to the mini's repeat by role
  (`#fdMini button[data-role="repeat"]`): the 260913 walk-repeat leg, the night-63 agreement pins, the night-58 seat
  list, the injection-261014c pin, m106.
- **Both doors moved** (the shared bus, mini and shell): tetradetudes' face unchanged.
- **Gates:** engine 704/704 · hub 14/14 (two runs refused on the way: an import line carrying a trailing comment,
  and a backtick in a CSS comment inside `build.mjs`'s template string — both fixed) · red first
  `hub/tests/out/doors-n64-red-0915-1017.log` (6,321/6, the night's by name) · the two doors 6,454/8 → 6,456/3 →
  **6,456/0** (`doors-n64-doors-0915-1046.log`) · door gate **21,929/0** (`doors-0915-1102.log`), re-run at the close
  **21,929/0 (`doors-n64-close-0915-2044.log`)** · singles m99, m100, m102, m103, m106 (re-anchored), m110 and m109 (two sites) bite
  (`bite-n64-singles-0915.log`, `bite-m109b-0915.log`) · chain **110/111 on the run (`bite-0915-1205.log`, 12:05–20:30, all 111 ran; a SIGTERM after the last, sources clean) — m108 red by a 30 s timeout, not a named line (a deaf mini never shows repeat, the 260913 leg hung on the click); the leg now names a hidden toggle, m108 bites (`bite-m108-close-0915.log`); harness-only, the chain not re-run** · hugo 0 · check_site clean · renders
  both doors, 1280/390.
- Report: `notes/working/Multetudes build run 261014e — night 64, Object and Tones cross to Progression.md`.

## 2026-09-15 — DEPLOYED: night 63 live — repeat joins the mini and becomes a transport state; Multetudes v0.6.15, Tetradetudes v0.6.6; two studies moved; written from the run

- record: run 34985464750 · success · commit 8e10119 · fetched 2026-09-15T15:10Z · 6/6 studies byte-identical · digest 05b3b2034cf3
- Actions run 34985464750 green on `8e10119` — https://github.com/danieladamek/atetudes.com/actions/runs/34985464750 (created 2026-09-15T15:00:17Z, finished 2026-09-15T15:10:08Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo ec2f5737b71a · live ec2f5737b71a — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 9cf184f2739d · live 9cf184f2739d — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-15 — Night 63: repeat joins the mini and becomes a transport state; the header wraps at phone width; Multetudes v0.6.15, Tetradetudes v0.6.6

- **Why (Daniel, 261014):** the same transport set, repeat included, on the staff and the keys views — both carried
  ⏮ ▶ ⏹ ⏭ and lacked only repeat, for a structural reason: `hub/mini.mjs`'s buttons were stateless bus requests
  and repeat was one board's setting (the neck's `cfg.repeat`).
- **Repeat moved onto the bus.** It rides on `CONFIG {repeat}` — the message the neck's board already adopts, the
  walk already consults at the bar boundary, the notepad already snapshots, and the bus already REPLAYS to a late
  subscriber. That is the answer to the mount-mid-repeat question (rule 11): a view mounted after the last
  announcement hears the current value on subscribe. Pinned at the mechanism (`hub/tests/bus-replay.test.mjs`, a
  minimal document: a listener subscribed after two announces hears the merged last CONFIG once; STEP replays
  nothing — night 62's finding) and on the door (the replay store reads `repeat: true` after any view toggles).
- **The mini:** a fifth button, 🔁, after the reference's four unchanged, named by its word (`aria-label`),
  announcing `CONFIG {repeat}` and painting `aria-pressed` and the pressed look (the neck's idiom, inline) from what
  it hears back; addressed by `data-role="repeat"`, never by glyph. **Shown only where the bus carries the state:**
  the hosts are computed from the sources — seven — and the three in the tetradetudes door keep the button hidden,
  because nothing there consults repeat (its transport is the pass-walker); a control nobody consults is a lie.
  Its header updated, not replaced: the mini holds its own copies of what it reads back from the bus — the
  position, the clock's running and now repeat — *"kept honest by the move: repeat stopped being one board's
  setting the night it joined; no view owns it, every view reads it."* No timer, no markup, no piece of the walk.
  The neck keeps its clock-row button as one more view (ruled 261015 since: the clock-row copy goes at night 64).
- **The agreement pin:** 🔁 at the mixer's view → every view, the neck's own button and the replayed CONFIG read
  on; off at the neck's → every view off; on from the staff's, off from the keys'; pressed, every copy paints alike.
- **Found and fixed at 390 (doctrine rule 3):** with five buttons the cluster is 158 px; under the shell's readhead
  grid the staff's and keys' readouts shrank to 98 px and ellipsised the CHORD ("Bbm…") while the 260920 pin still
  called it whole — it measured the span's rectangle, not the ellipsis. The pin now reads the clip point. A fixed
  grid could not serve all three boards (the staff's long title left a shared row 93 px), so the shell's readhead
  grammar (`hub/tools/build.mjs`) is a WRAPPING header at ≤ 480 px: the box stays beside its title where it has
  ≥ 140 px (the neck 171, the keys 173) and takes a full row where it has not (the staff 266); the mini always a
  row of its own — derived from the content, never a per-board rule. The neck's own night-62 stack rules retired
  to it (one site).
- **Both doors moved** (the shared mini): tetradetudes' face unchanged — the hidden button, and a grammar it does
  not reach. A first hub run refused it because `mini.mjs`'s comments named an id that door prunes (`#fdRepeat`;
  the prune check reads comments) — reworded to the role.
- **Gates:** engine 704/704 · hub 14/14 · red first `hub/tests/out/doors-n63-red-0915-0052.log` (the night's by name)
  · the two doors 6,432/0 (`doors-n63-doors-0915-0111.log`; a first run 6,432/6 — four-button pins from nights 62
  and Shell 4, rewritten) · door gate **21,903/0** (`doors-0915-0119.log`) · singles m105 (re-targeted to the
  readout's floor), m107, m108 bite (`bite-n63-singles-0915.log`, `bite-m105c-0915.log`) · chain **109/109**, suite
  green (`bite-0915-0158.log`, 01:58–09:59) · hugo 0 · check_site clean · renders both doors, 1280/390.
- Report: `notes/working/Multetudes build run 261014d — night 63, repeat joins the mini and becomes a transport state.md`.

## 2026-09-15 — DEPLOYED: night 62 live — the transport comes up to the header and takes a seat at the mixer; the repeat button loses its word; Multetudes v0.6.14; written from the run

- record: run 34933576639 · success · commit 11a0434 · fetched 2026-09-15T05:49Z · 6/6 studies byte-identical · digest 9a236ae99c31
- Actions run 34933576639 green on `11a0434` — https://github.com/danieladamek/atetudes.com/actions/runs/34933576639 (created 2026-09-15T05:38:42Z, finished 2026-09-15T05:48:43Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo adba67dcc46f · live adba67dcc46f — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 9a37556973aa · live 9a37556973aa — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-15 — Night 62: the transport comes up to the header and takes a seat at the mixer — and the repeat button loses its word (injection 261014c); Multetudes v0.6.14

- **Why (Daniel, 261014):** the transport was *"buried down there under … very hard to find"* — a UX defect on
  the control a player reaches for most; and *"a second view is what I intended"* (ruled): a transport view per
  surface is the established pattern of `hub/mini.mjs`, mounted in every host that has a surface.
- **Item 1 — the neck's own transport moves up, within its board.** `#fdMini` left the under-neck clock row for the
  neck's header, in flow after the readout (*"right next to where the chord and the mode are displayed"*).
  Measured first: 785.6 px free beside the readout at 1280, **13 px at 390** — not a seat; so at phone width the
  neck's own id-scoped rules keep title and readout on their one row and give the transport a full row below
  (night 51's answer: stack, do not shrink — the readout still ends 13 px before the band, unchanged). The row it
  left runs repeat · bar split · bpm · metronome, closed up; the 260919 clock-row pin rewritten to say so, the 260920
  readout pin taught that a mini below it clears it.
- **Item 2 — a view at the mixer.** `mountMini` mounted in the mixer strip's header (`#mxMini`), hidden when the
  strip collapses; `mini.mjs` untouched, no state, no behaviour. **A census finding:** the dispatch counted five
  existing mounts; the sources hold six (`staff-board.mjs`'s `#stMini` was missed) — the mixer's is the **seventh**.
  The gate computes the hosts from the sources and checks every one this door carries is live (rule 6 — the PO's
  correction is in the dispatch). `ROW_COUNTS` untouched: the mixer is a board outside every `<h2>` region.
- **The agreement pin:** ▶ at the mixer's view and both views read playing (`CLOCK_STATE.running`, Play greyed);
  ⏹ at the neck's and both read stopped; ⏭ at one moves the one position, ⏮ at the other moves it back — the
  position read from the canonical STEP event, which the bus does not replay.
- **Injection 261014c — the repeat button loses its word:** `🔁 repeat` → `🔁`, with the word as its accessible
  name (`aria-label`), in the mini's button box (32 × 22.5 beside 29 × 22.5), `aria-pressed` and the pressed paint
  untouched; addressed by id everywhere — no gate line matched it by glyph or text; no sentence quotes its caption.
  Found: axe accepts an emoji as a button's text, so the explicit word is held by the gate's own name pin.
  Repeat does not join the mini tonight (night 63's).
- **Gates:** engine 704/704 · hub 12/12 · red first `hub/tests/out/doors-n62-red-0914-1532.log` (6 by name) ·
  door 2,452/0 (`doors-n62-multetudes-0914-1601.log`) · door gate **21,878/0** (`doors-0914-1619.log`) · m104,
  m105, m106 bite (`bite-n62-singles-0914.log`, `bite-n62-singles-b-0914.log`, `bite-m106c-0914.log`) · chain
  **107/107**, suite green (`bite-0914-1657.log`, 16:57–00:38) · hugo 0 · check_site clean · renders 1280/390.
- Report: `notes/working/Multetudes build run 261014b — night 62, the transport comes up to the header and takes a seat at the mixer.md`.

## 2026-09-14 — DEPLOYED: night 61 live — the census answered, the Key already weighted, two sentences that turned out reachable; Multetudes v0.6.13; written from the run

- record: run 34892134001 · success · commit 147e95a · fetched 2026-09-14T20:28Z · 6/6 studies byte-identical · digest 8c5c42bc6ab1
- Actions run 34892134001 green on `147e95a` — https://github.com/danieladamek/atetudes.com/actions/runs/34892134001 (created 2026-09-14T20:18:39Z, finished 2026-09-14T20:27:47Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo ac2844c440f6 · live ac2844c440f6 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 9a37556973aa · live 9a37556973aa — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-14 — Night 61: the census answered, the Key already weighted, and two sentences that turned out reachable — a Centricity-card correction lands after the message it corrects; Multetudes v0.6.13

- **The dispatch (261014) asked for three things; said plainly, what shipped:** the night-56 census errand answered
  from the logs (read-only); the Key-field item measured and found already shipped by night 28 (nothing built; the
  backlog item to review); and the two neck gamut sentences night 60 had called unreachable ENUMERATED AND MEASURED
  before any deletion — **neither is dead, nothing was retired**, and the measurement found a painted defect that
  this night fixes.
- **Item 0 — the census:** the two slow targeted runs of night 56 (`doors-n56-multetudes-0912-{0942,1004}.log`) had
  the SAME census as the fast one (`--doors multetudes`) and were NOT the same work — each died on one 30-second
  Playwright timeout having done less of the door (1,890 / 2,286 assertions) than the run that finished (2,299,
  `4:57.90 total`, `…-1035.log`); the slow logs carry no stamp of any kind. The seven-door budget stands.
  Recommendation, not a ruling: count only completed, stamped runs; close the item.
- **Item 1 — the Key field:** measured on the served build at both widths: 59 × 52.2 px, 18 px bold, the palette's
  R; Scale and Object 30 px; ratio 1.74; a shared bottom edge; the grid `minmax(0,1fr)` × 3. Shipped 260922 (night
  28) and pinned relatively since (`door_locks.py`, band 1.6–1.9 — the pin the dispatch names, already reversed).
- **Item 2 — two sentences:** `field-board.mjs:637` (*the gamut leaves nothing in this window*) is REACHABLE at a
  string's end, where the octave extension stops at fret 15 — night 60's report corrected; pinned there, armed as
  m101. `field-board.mjs:608` and its readout mirror `neck-readout.mjs:122` (*the R of Cmaj7 is outside the gamut…*)
  are reachable through a restore of a chord étude carrying a gamut — the neck builds once with both, unpainted; and
  **the READOUT was painting it**, with the dropped gamut, and (night 59's shape) *this dyad's stack* over a triad:
  the Centricity card announced its corrections from inside its own CONFIG listener, so a listener registered after
  it (the readout) heard the correction first and the stale value last. §4.4's silent divergence, on the face.
- **The fix, one site:** `correct()` in `harmony-card.mjs` announces a correction in a microtask — after the outer
  message has reached everyone, before anything is painted. Pinned on the face for both restores (the neck draws
  the chord whole and neither the hint nor the readout names a gamut; the readout names the triad, never the saved
  word); armed as m102 and m103. `field-board.mjs` and `neck-readout.mjs` untouched — the centre's four read sites
  untouched; the chord-branch prose left in place per the dispatch's own rule (reachable → say so and leave it), its
  retirement Daniel's once the restore routes the harmony keys through their owner.
- **Gates:** engine 704/704 · hub 12/12 · red first `hub/tests/out/doors-n61-red-0914-0712.log` (1 by name) · the
  block's own pin finding the readout defect `doors-n61-multetudes-0914-0720.log` (2,435/1) · door 2,437/0
  (`…-0725.log`) · door gate **21,743/0** (`doors-0914-0734.log`) · singles m101, m102, m103 bite
  (`bite-n61-singles-0914.log`) · chain **104/104**, suite green (`bite-0914-0759.log`, 07:59–15:20) · hugo 0 ·
  check_site clean · renders 1280/390, zero console errors.
- Report: `notes/working/Multetudes build run 261014 — night 61, the census answered, the Key already weighted, and two sentences that turned out reachable.md`.

## 2026-09-14 — DEPLOYED: night 60 live — the Gamut becomes a dropdown and the chips become a readout; Multetudes v0.6.12; written from the run

- record: run 34828354908 · success · commit 3ebc4ba · fetched 2026-09-14T09:40Z · 6/6 studies byte-identical · digest 1c500091e577
- Actions run 34828354908 green on `3ebc4ba` — https://github.com/danieladamek/atetudes.com/actions/runs/34828354908 (created 2026-09-14T09:30:38Z, finished 2026-09-14T09:40:10Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 89e1b704dca7 · live 89e1b704dca7 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 9a37556973aa · live 9a37556973aa — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-14 — Night 60: the Gamut becomes a dropdown and the chips become a readout — the Centricity re-cut, second half; Multetudes v0.6.12

- **Why (Daniel's 261011 mockup, dispatched 261012, ruled 261013b):** night 59 made Tones the truth; this night
  builds the surfaces. Daniel: *"they fix the tones that are played from the scale, so that would only be useful
  when you have scale selected under object"* — a gamut narrows the scale, so the control is live in exactly
  one state; and *"have the colour chip display be active there below the gamut dropdown … those colours light
  up with the chords/notes as they are passing … and they stay fixed in Gamut mode."*
- **The Gamut:** a SINGLE select of the same kind and type size as Scale and Object, at its own width (the box's
  532 px at 1280 — its longest option is *F + G — 1 2 4 5 6 7 of C, omitting the 3*; not normalised, pinned);
  disabled under a chord object with the reason on its own label (*Gamut — narrows the scale; a tetrad has
  already narrowed it*); the whole field its own first option, by role — the 261011c stopgap (a way back inside
  a multi-select) is gone and this option does its job. Selection by EQUALITY, said before it changed: night 48
  lit every option the gamut contained and their union was the gamut; a single dropdown shows the one option
  that equals it, an unnamed set by its own letters (*D E G A — 2 3 5 6 of C*), and the union's job passed to
  the chip row. Choosing a chord object with a gamut set drops it and says so once.
- **The chip row:** seven chips below the Gamut, the KEY's degrees in the §2.1 palette (the neck legend's own
  table), named by note. Lit-ness is the FILL's opacity — the same rgb in every state, alpha 1 lit and the
  neck's field opacity 0.28 unlit, pinned by computed colour in every state; the label keeps §2.1's text rule so
  an unlit chip still names its note at AA (the mockup's whole-chip fade failed axe; proposed, Daniel's to
  reverse). Under a scale the row holds the gamut's set and is a picker (a click toggles a degree; the seventh
  chip is the other way back). Under a chord it is a readout of the walk's own NOTE — the bar's notes light as
  they pass and hold until the next bar (no second source of what is sounding). Two standing marks in its
  caption: the ORIGIN, *colour = function against the key* — the neck legend's own words, adopted, not coined —
  and the MEANING, *held* / *following the changes* / *…stopped — the notes that last passed stay lit* (the
  still frame after Stop is told from a held set by the words, never by a hue). Beside a re-rooted neck (centre
  = D in C major) the row stays keyed to the key — D green, 2, while the neck's D reads R under *against the
  reference tone* — both origins stated on the face in one frame (ruled 261012: the divergence is the lesson).
- **The migration, ruled 261013b and built:** a saved gamut with a chord object drops the gamut, keeps the object
  and its tones, and says once: *This étude was saved with a gamut (D E G A B); its object is a tetrad, and a
  gamut narrows only the scale — the gamut is dropped, the tones are the truth.* The count of reachable saved
  études in the repo holding the combination: **0** (the two oracles, the presets — no gamut); the one wild
  shape is an export from v0.6.3 (night 48) through v0.6.11 saved under a chord object with a gamut set.
- **Found and fixed (doctrine rule 3):** a saved SCALE étude applied into a page under a chord restored as that
  chord — night 59's derivation guarded on an array of tones and skipped a null pick (v2 carries no object).
  Derived null included now; pinned with a cold fixture; armed as m100. Also: field-board's two chord-mode gamut
  sentences are unreachable under the one-state rule — left in place (the centre's file, untouched), night 61's
  to retire by name.
- **Gates:** engine 704/704 · hub 12/12 · red first `hub/tests/out/doors-n60-red-0913-2019.log` (7 by name) ·
  first full run 21,716/7 (`doors-0913-2025.log`, each a finding, fixed) · door gate **21,729/0**
  (`doors-0913-2056.log`) · singles m85 and m87 (re-targeted), m98, m99, m100 bite
  (`bite-n60-singles-0913.log`, `bite-m87b-0913.log`) · chain **101/101**, suite green (`bite-0913-2138.log`,
  21:38–04:29) · hugo 0 · check_site clean · renders 1280/390.
- Report: `notes/working/Multetudes build run 261013 — night 60, the Gamut becomes a dropdown and the chips become a readout.md`.

## 2026-09-14 — DEPLOYED: night 59 live — Tones becomes the truth and Object becomes a label; Multetudes v0.6.11; Tetradetudes' build moved for the notepad's snapshot; written from the run

- record: run 34794644626 · success · commit fa9d8dc · fetched 2026-09-14T01:13Z · 6/6 studies byte-identical · digest 095590960aca
- Actions run 34794644626 green on `fa9d8dc` — https://github.com/danieladamek/atetudes.com/actions/runs/34794644626 (created 2026-09-14T01:03:28Z, finished 2026-09-14T01:12:35Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 004bb01e73dd · live 004bb01e73dd — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 9a37556973aa · live 9a37556973aa — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-13 — Night 59: Tones becomes the truth and Object becomes a label — the Centricity re-cut, first half; Multetudes v0.6.11 (Tetradetudes' build moved for the notepad's snapshot)

- **Why (Daniel's 261011 mockup, dispatched 261012):** the Centricity card stored two things that could
  disagree — an Object chosen from a list and a Tones field it policed (a 9 typed under a tetrad was refused
  "not a tone of a tetrad"; under a scale the field was hidden). The mockup makes the tones the material and
  the object a word for them. This night takes the first half: the derivation and the field; the Gamut
  dropdown and the chip row are night 60's, untouched.
- **The derivation, one site:** `objectOf(tones)` in `engine/selection.mjs` — null → scale; a preset's own
  default wins exactly (3,7 → dyad, R,3,7 → shell); anything else the smallest stack that holds every tone
  (triad · tetrad · ninth · eleventh · thirteenth). Every non-empty set of chord degrees has one, so nothing
  refuses for the object's sake any more — a tone that is not a chord degree, an empty field and a duplicate
  still refuse by name. Behaviour is unchanged either way (the pick is the pick); only the LABEL is decided,
  once, here. Choosing an Object still populates Tones; editing Tones re-names the Object.
- **The field, visible in both modes, in two vocabularies:** under a chord object *Tones — the material, by
  role against the chord root* (R 3 5 7 9 11 13); under Object = scale *Tones — the material, by note in
  C major*, showing the key's letters (the gamut fills it — a copy, not a translation; letters typed become
  degrees, and survive a key change). The numerals never move across an Object change (`I · IV · vii° · iii`
  through tetrad, ninth, shell, scale) — pinned on the chart line's romans.
- **The 390 precondition:** the card's three-column grid used `1fr` tracks whose auto floor is the Object
  select's longest option; at 390 the Object's right edge sat 100 px past the card. `minmax(0, 1fr)`; measured
  before and after, nothing changes at 1280, the Key's 1.74 ratio and shared bottom edge hold at 390.
- **The centre NOT retired — proof:** `field-board.mjs` diff empty; `hcRef` / `hcCentreSrc` / `cfg.ref` /
  `cfg.centreSrc` untouched; centre = D in C major still re-roots the neck (D reads R, the legend reads
  *against the reference tone*).
- **Migration, proposed and shipped as proposed (rule 11, Daniel's to reverse):** only `tones` is stored; the
  notepad's snapshot drops `object` (and the legacy `dyad` alias), payload `v` 1 → 2, the `.atchart` format
  untouched (§2.6: entry contents are the entry's own). A v1 entry's `object` is a label to compare: where the
  tones make another word the tones win and the card says so once — *This étude was saved as a dyad; its tones
  make a triad — the tones are the truth.* Pinned with a v1 fixture imported cold. Open in the spec: a saved
  gamut with a non-scale object — ruled 261013b for night 60.
- **Gates:** engine red first (`objectOf is not a function`) then 704/704 · hub 12/12 · gate red first
  `hub/tests/out/doors-n59-red-0913-1308.log` (15 failed, the night's by name) · door gate 21,361/0
  (`doors-0913-1322.log`; a first run red on an old pin asserting the retired hidden field — updated, rule 7 —
  and a refusal under a scale that never reached the face, fixed) · m96 (the derivation forgets the presets)
  and m97 (the snapshot stores the object again) bite (`bite-m96-97-0913.log`) · chain 98/98, suite green
  (`bite-0913-1344.log`, 13:44–20:02) · hugo 0 · check_site clean · renders 1280/390.
- Report: `notes/working/Multetudes build run 261012e — night 59, Tones becomes the truth and Object becomes a label.md`.

## 2026-09-13 — DEPLOYED: night 58 live — the mixer strip and the row-count re-cut; Multetudes v0.6.10, Tetradetudes v0.6.5, Triadetudes' Mixer card; written from the run (the second run — the first, 34773107358, failed on the night's own chevron pin, re-stated in 61a09df)

- record: run 34773674522 · success · commit 61a09df · fetched 2026-09-13T18:23Z · 6/6 studies byte-identical · digest 577e44bff535
- Actions run 34773674522 green on `61a09df` — https://github.com/danieladamek/atetudes.com/actions/runs/34773674522 (created 2026-09-13T18:07:53Z, finished 2026-09-13T18:16:41Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 0468a2f1ea39 · live 0468a2f1ea39 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 7bc851369156 · live 7bc851369156 — matches.
- triadetudes: repo 2901317552a7 · live 2901317552a7 — matches.

## 2026-09-13 — Night 58: the mixer strip and the row-count re-cut — ROW_COUNTS re-cut across the family; Multetudes v0.6.10, Tetradetudes v0.6.5, Triadetudes' Mixer card

- **Why (Daniel's 261009 mockup, ruled 261010 as a family-standard decision):** the Transport card had carried
  the clock AND a mixer under one name since the grammar was set — rows 3–5 of five. Night 55 moved the transport,
  night 57 built the contents; this night builds the strip that holds them and re-cuts the constant.
- **The constant, re-cut — not edited to fit:** `ROW_COUNTS = { Metronome: 4, Transport: 3, Mixer: 3 }` — *a
  Transport card is the clock (play · BPM · time signature with the bar split); a Mixer card is what sounds
  (voice · chord · bass); every host with the clock has the mixer beside it.* Changed FIRST, the floor red on
  triadetudes, then the markup moved until green on all six (engine 703/703); the door gate's DOM pin says the
  same numbers. `voice` travels with the mixer — a timbre, what sounds — PROPOSED, Daniel's to reverse.
- **The re-housing (every id, bus message and state as before):** tetradetudes' Transport card → `transport-card`
  (three rows) + a new `mixer-card` (voice · chord · bass, the MIXER announce and the mute rule with it);
  triadetudes' hand page the same split, its JS untouched; Multetudes' three mixer rows out of the neck into
  `mixer-strip`, a board below the neck with its own header — the voice and harmony level, the reference tone,
  the sounded bass and the bass level, the pad and its level; the neck keeps its clock row (the 260919 ruling)
  and its tuning rows. Nothing waits for a control: night 57 built the pad. At 390 the strip stacks at the
  neck's width, every slider at 195 px. The chevron item stays open (the chart line gained no header).
- **Gates:** engine 703/703 (the §4.3 grammar over all six pages) · hub 12/12 (the divergence register's census
  gained `mixer-strip`, entry 37) · red first `hub/tests/out/doors-n58-red-0913-0044.log` · door gate 21,205/0
  (`doors-0913-0102.log`; a first run red on two axe exemptions that now matched nothing — retired — and an
  older pin re-pointed to the Mixer card) · m95 (a level row returns to the Transport card) bites in both pins
  (`bite-m95-0913.log`) · chain 96/96, suite green (`bite-0913-0112.log`, 01:12–07:17) · hugo 0 · check_site clean.
- Report: `notes/working/Multetudes build run 261012d — night 58, the mixer strip and the row-count re-cut.md`.

## 2026-09-13 — DEPLOYED: night 57 live — the bass and the reference part company, and the pad takes a seat; Multetudes v0.6.9; five studies moved; written from the run

- record: run 34740757601 · success · commit 3acc4b8 · fetched 2026-09-13T05:51Z · 6/6 studies byte-identical · digest f4ae3726d540
- Actions run 34740757601 green on `3acc4b8` — https://github.com/danieladamek/atetudes.com/actions/runs/34740757601 (created 2026-09-13T05:37:28Z, finished 2026-09-13T05:46:25Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 6dda49039160 · live 6dda49039160 — matches.
- multetudes: repo 93eadfd28233 · live 93eadfd28233 — matches.
- tetrad-voice-leading: repo 879365e1ff6a · live 879365e1ff6a — matches.
- tetradetudes: repo 047e12eb8497 · live 047e12eb8497 — matches.
- triadetudes: repo 7b22018bdbd2 · live 7b22018bdbd2 — matches.

## 2026-09-13 — Night 57: the bass and the reference part company, and the pad takes a seat; Multetudes v0.6.9; five studies moved for note-events and voices

- **Why (Daniel's ruling 261006, dispatched 261012):** `Bass / reference tone` was one control with a slash and
  two jobs. The reference tone is fretted, drawn and chord-naming, so it is not always offerable — a set using
  strings 5 and 6 leaves it nowhere (the unfretted offer, night 37). A bass that sounds needs none of that.
  And Daniel asked for a chord pad under the material.
- **Item 1 — two controls:** the reference tone unchanged (id, fill, refusal, the offer); a SOUNDED BASS — a
  pitch with no string, from the same vocabulary (one list), seated below the voicing's lowest note by the
  register rule that already existed (`bassSeat`), on ANY set, never drawn, naming nothing, on the bass bus.
  The proof is the six-string set: the reference offered unfretted and silent, the sounded root sounding as a
  bass-role note flagged `unfretted: true` and a source started at the AudioContext. G11 reached, not
  re-invented: the flag is the exemption now (`note-events.mjs`); the register's `g11-bass-exemption` entry
  did its own `then` and left.
- **Item 2 — the pad, a seat and a bus:** register chosen by measurement over 1,632 voicings (the guitar's
  voicings sit 45–73, the bass seat 35–53; the one free register is above 73) — `PAD_REGISTER` [74, 86); a
  described voice (`PAD_VOICE`) on a third bus with its own level and mute; the bar's harmony seated there,
  held for the bar (a NOTE may carry a duration), never drawn. No scheduler, no second clock.
- **Saved études:** both settings announce, snapshot, export and restore into a cold page; the field board's
  own CONFIG allowlist names them (m93 removes them and the cold-page pin bites). `ROW_COUNTS`, the Transport
  card and the mixer strip untouched — the rows sit under the neck until night 58.
- **Gates:** engine 703/703 (four tests red first) · hub 12/12 · gate red first against the old build
  (`hub/tests/out/doors-n57-red-0912-1805.log`) · door gate 21,065/0 (`doors-0912-1819.log`; a first run red on
  the pad slider's missing accessible name — named, not exempted) · m93, m94 bite (`bite-m93-94-0912.log`) ·
  chain 95/95, suite green (`bite-0912-1837.log`, 18:37–00:36) · hugo 0 · check_site clean.
- **Carriers:** note-events.mjs (triadetudes re-inlined; the two generator pages re-emitted; both doors) and
  voices.mjs (the generator pages, both doors) — five studies move; the metronome carries neither.
- Report: `notes/working/Multetudes build run 261012c — night 57, the bass and the reference part company, and the pad takes a seat.md`.

## 2026-09-12 — DEPLOYED: night 56 live — the cap is a voicing's rule, a line is uncapped; Multetudes v0.6.8 moved; written from the run

- record: run 34720161569 · success · commit f3fee6a · fetched 2026-09-12T21:40Z · 6/6 studies byte-identical · digest 9d5de803aa00
- Actions run 34720161569 green on `f3fee6a` — https://github.com/danieladamek/atetudes.com/actions/runs/34720161569 (created 2026-09-12T21:30:42Z, finished 2026-09-12T21:39:25Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 16a276505fe6 · live 16a276505fe6 — matches.
- multetudes: repo b8355544e6a5 · live b8355544e6a5 — matches.
- tetrad-voice-leading: repo e546d476530d · live e546d476530d — matches.
- tetradetudes: repo 18efde69d068 · live 18efde69d068 — matches.
- triadetudes: repo 89d02273d7e2 · live 89d02273d7e2 — matches.

## 2026-09-12 — Night 56: the cap is a voicing's rule — a line is uncapped; Multetudes v0.6.8

- **Why (Daniel's ruling 261012 on injection 261011c's item 2):** the per-string cap exists because a
  voicing is only what can sound together and two notes on one string cannot. Grip is a voicing; a LINE is
  not — its notes sound one after another along the set, no hand holds them — and the cap had been applied
  to it anyway. Daniel's own case: Gm7 — G Aeolian, one string, Line, arpeggiate, tones R,3,7,5, figure
  7-5-3-R — drew three notes, dropped the 5 and refused the figure (honestly). Movement is not the axis
  (the 260905 severance: Take chooses the material, Movement together-or-sequence); placement is.
- **What changed (the engine, one site):** `capOf(notesPer)` in `engine/selection.mjs` — Grip's stored 1 is
  its cap; Line's stored 3 names the placement and no longer bounds it (`UNCAPPED`). `gripFit` passes an
  uncapped stack through; `oneOfEach` and `everyOccurrence` admit the uncapped line and their ceiling
  assertions say what they govern (a voicing's 1..3, a line's UNCAPPED); the derived escape reaches the
  uncapped line; the dropped role's sentence words it. The stored value, the format and saved études are
  untouched. In Multetudes the placement was already in scope at all five boards as `cfg.notesPer`, so
  every site calls the one rule — no new plumbing.
- **On the face (multetudes v0.6.8):** the same case draws all four tones on the one string and the walk
  sounds them in the figure's order, 7 5 3 R, at 1280 and 390. Grip is byte-identical: the 5 still drops by
  the grip rule and the refusal still names the cause and the escape. Line + strum: with a resolving figure
  the override law already sequences and disables strum; without one, strum sounds the take at one onset —
  unchanged, stated in the engine's header, Daniel's to reverse. The Line button's caption says what a line is.
- **Gates:** engine 700/700 (the night-56 test red first on `capOf is not a function`) · hub 12/12 · gate red
  first against the old build (`hub/tests/out/doors-n56-red-0912-0925.log`, the night's six by name) · door
  gate 20,682/0 (`doors-0912-1041.log`) · m92 (the cap returns under a line) bites in the engine and the gate
  (`bite-m92-0912.log`) · chain 93/93, suite green (`bite-0912-1053.log`, 10:53–16:29) · hugo 0 · check_site clean.
- **Found:** injection 261011c's gate block pinned the retired behaviour and now proves its sentence under
  Grip, where the cap still binds; a door crash in the gate now names its own line and locator; two targeted
  gate runs took 20 and 30 minutes where the next took five on the same build — unexplained, recorded.
- Report: `notes/working/Multetudes build run 261012b — night 56, the cap is a voicing's rule.md`.

## 2026-09-12 — DEPLOYED: night 55 live — the transport off the chart line; Multetudes v0.6.7 moved; written from the run

- record: run 34698793823 · success · commit 010cd67 · fetched 2026-09-12T14:26Z · 6/6 studies byte-identical · digest 18202a058af2
- Actions run 34698793823 green on `010cd67` — https://github.com/danieladamek/atetudes.com/actions/runs/34698793823 (created 2026-09-12T14:16:13Z, finished 2026-09-12T14:24:39Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 16a276505fe6 · live 16a276505fe6 — matches.
- multetudes: repo 8c3761502049 · live 8c3761502049 — matches.
- tetrad-voice-leading: repo e546d476530d · live e546d476530d — matches.
- tetradetudes: repo 18efde69d068 · live 18efde69d068 — matches.
- triadetudes: repo 89d02273d7e2 · live 89d02273d7e2 — matches.

## 2026-09-12 — Night 55: the transport off the chart line — the strip's floating mini deleted; Multetudes v0.6.7

- **Why (Daniel, 261009, with a screenshot):** the chart line's ⏮ ▶ ⏹ ⏭ floated `position:absolute`
  over the scroller's right end and covered the last chord of a long progression — measured before the
  change at 39 % of the last chip's area at 1280 and at 390 (the twelve-bar blues in C). The 130 px
  reservation the item cites had already left with night 43, so nothing reserved room for it at all.
- **What changed (multetudes only):** the strip's mini is deleted whole — its declaration, markup, the
  absolute rule, the import and the mount — because its four buttons were a second copy of the neck's
  own cluster under the neck (the 260919 clock row). The transport is the neck's, once; the chart line
  is chips only; the scroller reserves nothing. Beside the neck's readout there is 808 px free at 1280
  and 13 px at 390, so the seat that exists at both widths is the one the neck already has; the header
  seat is the re-cut's second half, with the mixer strip and `ROW_COUNTS`, untouched here.
- **Rule 8, red first:** with the markup gone and the declaration kept, the resolver refused by name
  (`declares control "tlStripMini" but its markup has no id`); then the declaration was reconciled —
  75/40 controls present/locked (76 before). The gate's 34 clicks on the strip's mini now click the
  neck's; a night-55 block names every floater over the scroller and probes the last chord's symbol
  and roman at nine points each, both widths; m91 (an overlay returns) bites.
- **Found:** the shell's collapse button ▾ also floats over this header-less board and touches the last
  chip's corner (94 px², pinned ≤ 120) — the shell's, proposed not settled; the page scrolls
  horizontally at 390 (790 against 390, a card at 528) — the Centricity item's shape.
- **Gates:** engine 699/699 · hub 12/12 · door gate 20,638/0 (`hub/tests/out/doors-0912-0306.log`; red
  first `doors-n55-red-0912-0259.log`) · m91 bites (`bite-m91-0912.log`) · chain 92/92, suite green
  (`bite-0912-0317.log`, 03:17–09:08) · hugo 0 · check_site clean · Playwright at 1280/390.
- Report: `notes/working/Multetudes build run 261012 — night 55, the transport off the chart line.md`.

## 2026-09-12 — DEPLOYED: night 46 live — a chord-supplied chromatic tone is material; Multetudes v0.6.6; all six studies moved (chord.mjs re-inlined); written from the run

- record: run 34681240958 · success · commit 7fc4e4a · fetched 2026-09-12T07:48Z · 6/6 studies byte-identical · digest 60f68aa5eca4
- Actions run 34681240958 green on `7fc4e4a` — https://github.com/danieladamek/atetudes.com/actions/runs/34681240958 (created 2026-09-12T07:38:06Z, finished 2026-09-12T07:46:09Z).
- metronome: repo 3ecf07b99a3a · live 3ecf07b99a3a — matches.
- modes-from-pentatonic-boxes: repo 16a276505fe6 · live 16a276505fe6 — matches.
- multetudes: repo 0faacfbb5f72 · live 0faacfbb5f72 — matches.
- tetrad-voice-leading: repo e546d476530d · live e546d476530d — matches.
- tetradetudes: repo 18efde69d068 · live 18efde69d068 — matches.
- triadetudes: repo 89d02273d7e2 · live 89d02273d7e2 — matches.

## 2026-09-12 — Night 46: CR-1 role A — a chord-supplied chromatic tone is material; Multetudes v0.6.6; six studies re-inlined for chord.mjs

- **Why:** the twelve-bar blues in C drew C7 as three notes and said *"the 7 of C7 is not in the key —
  the field cannot carry it"* — true of the field, false of the chord. Design Spec §2.6 gained the
  material clause, ratified by Daniel 261010 (Update Log 261011.1): where the harmony supplies a tone
  the key does not contain, that tone is a member of the chord for as long as the chord holds — full
  radius, solid, wearing v1.4's non-diatonic mark. The register's `chromatic-chord-alterations` entry
  fired on that sentence and left with the work.
- **What changed (engine):** `chordAt` hands every chord tone through, the off-key ones flagged and
  spelled by their chord (`spellRole` — the 7th of C7 is B♭, never A♯); `chordSupply` / `materialFor`
  in selection.mjs add the chord's own supply to the field's pool, from the field's own tuning;
  `alteredDegree` takes the chord's spelling for a member; one sentence, `chordSuppliedSentence`.
  fieldPartition's holding comment replaced by CR-1 §4's ratified text; the loop untouched.
- **What changed (Multetudes, v0.6.6):** the neck draws a member as a solid starburst in the altered
  degree's colour with its interior label (the b7 of C7: amber, "b7"); the keys and the staff colour
  and spell it the same way; the walk sounds it; the readout and the neck say *"the chord's own — the
  field does not supply it; the chord does, for as long as it holds"*. The guards are stronger: an
  off-field note without a role still throws on every board, by name.
- **Six studies move:** `engine/chord.mjs` is carried by all six; metronome and triadetudes
  re-inlined (`tools/reinline.py chord`), modes-from-pentatonic-boxes and tetrad-voice-leading
  re-emitted by their generators (byte-identical to what they emit), both doors rebuilt.
- **Gates:** engine 699/699 (marks.test new — §2.6's starburst and weight pinned by value; the role-A
  selection test) · hub 12/12 · door gate 20,660 assertions, 0 failed (`hub/tests/out/doors-0911-2114.log`)
  · singles m88–m90 bite (`bite-m88-90-0911.log`) · chain 91/91, suite green after the revert
  (`bite-0911-2121.log`, 21:21–02:36) · hugo 0 · check_site clean · Playwright at 1280/390.
- **Found on the way:** the door gate's closing console check printed the console and not the page
  errors, so a thrown guard read as `[]`; it prints both now (m88 read NO BITE once for that reason).
- Report: `notes/working/Multetudes build run 261011e — night 46, role A.md`.

## 2026-09-12 — DEPLOYED: night 51 live — the neck at 390, fewer frets full size; Multetudes v0.6.5 moved; written from the run

- record: run 34664047471 · success · commit 25028d9 · fetched 2026-09-12T01:19Z · 6/6 studies byte-identical · digest b5f63793513f
- Actions run 34664047471 green on `25028d9` — https://github.com/danieladamek/atetudes.com/actions/runs/34664047471 (created 2026-09-12T01:11:03Z, finished 2026-09-12T01:19:15Z).
- metronome: repo 42f2fd02ca47 · live 42f2fd02ca47 — matches.
- modes-from-pentatonic-boxes: repo 03cedd9c7bb4 · live 03cedd9c7bb4 — matches.
- multetudes: repo 5fec0eeb1515 · live 5fec0eeb1515 — matches.
- tetrad-voice-leading: repo ae9c1b7d7cab · live ae9c1b7d7cab — matches.
- tetradetudes: repo 8a1214d04533 · live 8a1214d04533 — matches.
- triadetudes: repo b3b658db02e7 · live b3b658db02e7 — matches.

## 2026-09-11 — Night 51: the neck at 390 — fewer frets, full size; Multetudes v0.6.5

- **Why (the item, promoted by Daniel 261011 for its immediate value):** at phone width the neck
  rendered 150 × 30 px — scale 0.117, a 4.7 px hit target on the set squares — because the rail's
  170 px sat beside it in a 332 px wrap. The 4.7 px control was the symptom; the board was the
  defect.
- **What changed (inside the neck's board only):** under 600 px the rail stacks beneath the neck
  and the SVG shows a fret window at the 1280 geometry — the position's frets and whatever the
  selection reaches, never fewer than five — with the set squares' column at the window's edge, so
  a finger can hit them; the arrow keys step the window as before. Measured after: at 390 the neck
  is 332 px wide at scale 0.717, the square 17 × 16 px with a 28.7 × 24.4 px hit (WCAG 2.5.8's 24),
  the dot 18.6 px. At 1280 nothing moved: the neck's markup, every board's DOM and the readout are
  byte-identical to before in six states. Nothing the neck teaches changed, and nothing outside the
  board — the transport, the mixer and the cards' rows are the re-cut's.
- **Verified:** engine 698/698, hub 12/12, the door gate 20,522/0 with the window, the hit size,
  the click and the whole neck at 1280 asserted and the gate's own axe pass at 390 clean, the bite
  chain 88/88, hugo and check_site clean; rendered before and after at both widths and looked at
  (`notes/working/shots-261011d/`).
- Report: `notes/working/Multetudes build run 261011d — night 51, the neck at 390.md`.

## 2026-09-11 — DEPLOYED: injection 261011c live — the figure names the cause; the Gamut's way back; Multetudes v0.6.4 moved; written from the run

- record: run 34640264299 · success · commit 908acfa · fetched 2026-09-11T19:50Z · 6/6 studies byte-identical · digest e1364299a03c
- Actions run 34640264299 green on `908acfa` — https://github.com/danieladamek/atetudes.com/actions/runs/34640264299 (created 2026-09-11T19:42:15Z, finished 2026-09-11T19:50:09Z).
- metronome: repo 42f2fd02ca47 · live 42f2fd02ca47 — matches.
- modes-from-pentatonic-boxes: repo 03cedd9c7bb4 · live 03cedd9c7bb4 — matches.
- multetudes: repo bfa77ddaef2f · live bfa77ddaef2f — matches.
- tetrad-voice-leading: repo ae9c1b7d7cab · live ae9c1b7d7cab — matches.
- tetradetudes: repo 8a1214d04533 · live 8a1214d04533 — matches.
- triadetudes: repo b3b658db02e7 · live b3b658db02e7 — matches.

## 2026-09-11 — Injection 261011c: the figure names the cause and the way through; the Gamut's obvious way back — Multetudes v0.6.4

- **Why (Daniel, 261011, in normal use):** on one string with up to three notes on it and four
  tones, the figure said *this selection carries no 5th* while the 5 sat on the string in front of
  him — the placement had dropped it by the grip rule and the resolver reported the consequence as
  the cause. And the Gamut list had no obvious way back to the whole field.
- **What changed:** `engine/selection.mjs` — the figure resolver reaches what the placement dropped
  (gripFit's `dropped`, oneOfEach's `dropped` and `resolvesAt`, everyOccurrence's `capped`, carried
  by every caller) and says the cause and the escape, derived from the numbers: *the 5th could not
  be placed — the set holds one string, up to three notes on it, and it already carries R, 3 and 7
  — a second string would carry it*; at the neck, in the readout, and the walk sounds exactly what
  draws. A role the chord does not hold reads as before. The Field card's gamut list gains one
  option, first, that is the whole field — lit whenever no gamut is set, and landing on the whole
  field by a plain click or added to any union — a stopgap ahead of the control's own night. The
  per-string cap is unchanged; whether it should bind under arpeggiate on a single string is put to
  Daniel with a render.
- **Verified:** engine 698/698 (the refusal's test red first), hub 12/12, the door gate 20,471/0
  with Daniel's state replayed and the three sites asserted, m86–m87 biting singly, the bite chain
  88/88, hugo and check_site clean, the n48 capture byte-identical with the first option lit;
  rendered before and after and looked at (`notes/working/shots-261011c/`).
- Report: `notes/working/Multetudes build run 261011c — the figure names the cause; the gamut's way back.md`.

## 2026-09-11 — DEPLOYED: night 50 live — the harness targeted; no study moved; written from the run

- record: run 34576095631 · success · commit 9277a8c · fetched 2026-09-11T07:58Z · 6/6 studies byte-identical · digest 4a05a08967ed
- Actions run 34576095631 green on `9277a8c` — https://github.com/danieladamek/atetudes.com/actions/runs/34576095631 (created 2026-09-11T07:48:11Z, finished 2026-09-11T07:58:06Z).
- metronome: repo 42f2fd02ca47 · live 42f2fd02ca47 — matches.
- modes-from-pentatonic-boxes: repo 03cedd9c7bb4 · live 03cedd9c7bb4 — matches.
- multetudes: repo 42326517a259 · live 42326517a259 — matches.
- tetrad-voice-leading: repo ae9c1b7d7cab · live ae9c1b7d7cab — matches.
- tetradetudes: repo 8a1214d04533 · live 8a1214d04533 — matches.
- triadetudes: repo b3b658db02e7 · live b3b658db02e7 — matches.

## 2026-09-11 — Night 50: the bite harness is the night — the split measured, the gate targeted by reach, the scratch-file class closed; no study moved

- **Why (the item, and Daniel's 261010 sequencing):** the mutation chain had become the whole
  night, and three door conversions were gated on its cost. Measured first: the rebuild of every door
  is 0.27 s, the engine suite 4.7 s, the door gate 371 s — of which multetudes is 266 s. A mutation
  that runs the gate is 97 % gate. The week's "8.8 → 5.1 min" drop was a recovery error: every
  verified chain ran 4.3–5.0 min per record.
- **What changed (harness only):** `hub/tests/door_locks.py` takes `--doors`; `hub/tests/bite.py`
  runs each mutation's gate over the doors whose reach holds the file it patched, derived from the
  resolver's census (a file outside every reach, or a mutation that wrote its own module, runs every
  door; the closing suite runs every door), and logs the doors and the reason per mutation. m6
  rebuilds in its `finally`, the chain builds once after preflight, the signal handler removes a
  registered scratch file, and the preflight refuses to start over an untracked module in
  `hub/modules/`, naming it. No mutation added.
- **Verified:** the full chain before (`bite-0910-1451`, 86/86) and after (`bite-0910-2159`, 86/86, 4h47m against 6h20m) compared record by
  record — same bites, same sentences; the anchor preflight unchanged; m6 in chain position behind
  m5 green. No study changed: the deploy record shows six of six unmoved.
- Report: `notes/working/AtEtudes build run 261010c — night 50, the bite harness is the night.md`.

## 2026-09-11 — DEPLOYED: night 48 live — Gamut: the partial collection on Multetudes v0.6.3; multetudes and tetradetudes moved; written from the run

- record: run 34553783108 · success · commit 1735321 · fetched 2026-09-11T02:22Z · 6/6 studies byte-identical · digest 1de86a8f9a99
- Actions run 34553783108 green on `1735321` — https://github.com/danieladamek/atetudes.com/actions/runs/34553783108 (created 2026-09-11T02:13:32Z, finished 2026-09-11T02:22:07Z).
- metronome: repo 42f2fd02ca47 · live 42f2fd02ca47 — matches.
- modes-from-pentatonic-boxes: repo 03cedd9c7bb4 · live 03cedd9c7bb4 — matches.
- multetudes: repo 42326517a259 · live 42326517a259 — matches.
- tetrad-voice-leading: repo ae9c1b7d7cab · live ae9c1b7d7cab — matches.
- tetradetudes: repo 8a1214d04533 · live 8a1214d04533 — matches.
- triadetudes: repo b3b658db02e7 · live b3b658db02e7 — matches.

## 2026-09-10 — Night 48: the partial collection — Gamut: pentatonics, triad pairs and any degree subset narrow the neck's offer; Multetudes v0.6.3

- **Why (Daniel, 261006; ruled 261006 and 261008):** *"look at your pentatonics and your paired
  triads in the context against each degree of the scale."* A collection drawn from INSIDE the
  field — the field stays seven; a pentatonic from C major is five of the seven, and seeing which
  two it leaves out is the teaching. The control is called Gamut (Daniel, 261008): the range of
  notes available in a system, a musical idea in the model's own sentence, field → gamut →
  position → object.
- **What changed:** `engine/gamut.mjs` derives every collection from its rule — the anhemitonic
  pentatonics per scale (four in major and melodic minor, none in harmonic minor, which refuses by
  name), the seven stepwise triad pairs with the degree each omits (IV + V omits the 3), the stacks,
  the degrees; nothing is tabled. `engine/position.mjs` applies the gamut as one predicate at
  `materialIn`, the single site the window's offer is computed; the CR-1 throw is untouched.
  Multetudes' Centricity card gains the Gamut list under Key · Scale · Object (the union of what is
  chosen is the gamut; nothing chosen is the whole field); the neck, the readout and the hint say
  what is lit, and refuse by name a role the gamut omits, a window it empties, and a pentatonic a
  scale change no longer yields (the degrees stay in force). The pair reads `F + G`; the slash keeps
  its one meaning. The stored key is `gamut` — degrees, absent meaning the whole field — and an
  étude saved before tonight restores to the whole field. Silent: no audio in this item.
- **The red-run:** with nothing chosen the page is byte-identical to before — the neck SVG, every
  board's DOM, the readout, the neck's stylesheet and its rasterization — in twelve states.
- **Verified:** engine 697/697, hub 12/12, the door gate 20,351/0, the bite chain 86/86 with four new
  mutations (the predicate ignoring the gamut, the pentatonic rule admitting a semitone, a restored
  étude acquiring a gamut, an omitted role placed quietly), hugo and check_site clean; rendered at
  1280 and 390 on a served build and looked at (`notes/working/shots-261010b/`).
- Report: `notes/working/Multetudes build run 261010b — night 48, the partial collection.md`.

## 2026-09-10 — DEPLOYED: night 49 live — a saved étude carries its tuning; .atchart.md v1.2; all six studies moved; written from the run

- record: run 34498897529 · success · commit c5af628 · fetched 2026-09-10T16:04Z · 6/6 studies byte-identical · digest 2ca223bf9c78
- Actions run 34498897529 green on `c5af628` — https://github.com/danieladamek/atetudes.com/actions/runs/34498897529 (created 2026-09-10T15:56:22Z, finished 2026-09-10T16:04:18Z).
- metronome: repo 42f2fd02ca47 · live 42f2fd02ca47 — matches.
- modes-from-pentatonic-boxes: repo 03cedd9c7bb4 · live 03cedd9c7bb4 — matches.
- multetudes: repo 165f93ec267b · live 165f93ec267b — matches.
- tetrad-voice-leading: repo ae9c1b7d7cab · live ae9c1b7d7cab — matches.
- tetradetudes: repo b5ed961560cd · live b5ed961560cd — matches.
- triadetudes: repo b3b658db02e7 · live b3b658db02e7 — matches.

## 2026-09-10 — Night 49: a saved étude carries its tuning — `.atchart.md` v1.2 gains the `tuning` key; Multetudes v0.6.2; every carrier of the format republished

- **Why (Daniel, 261010, in real use):** all fourths built on the Multetudes face, the étude
  exported to send to a friend as a demonstration of that selection, and the tuning absent on
  import — the notepad's snapshot had stripped it since night 47, so the file described the étude
  as if in standard. Ruled: no interim warning; the cause goes, and the record is written.
- **The format (`docs/atchart-format.md` v1.2, ratified 2026-10-08, the licensed exception):**
  §2.1 gains `tuning` — a top-level map from string number to a semitone offset from standard,
  absent meaning standard, so every v1 and v1.1 file remains valid and unchanged; a parser refuses
  a malformed map by name, naming the string, through the field's own well-formedness law. Files
  written before v1.2 are tuning-blind, not tuning-standard, and nothing retro-interprets them
  (Update Log 261010.1). A file with no key is never rewritten to carry one.
- **What changed:** `engine/atchart.mjs` reads, validates and replays the key (a hand-typed line
  survives verbatim; it was being rewritten with quotes before); `engine/notepad.mjs` writes the
  file-level key when every note agrees on one tuning and exposes it on read; the notepad surface
  offers a file's tuning as a click; `engine/shared-config.mjs` gains `tuning` as its eighth concept
  and stays a leaf, the strip's one namer handed in by the notepad card, so a foreign note reads
  "DADGAD" on every notepad door and a door that keeps standard withholds by name. Metronome,
  Triadetudes, Modes from Pentatonic Boxes, Tetrad Voice Leading, Tetradetudes and Multetudes all
  republished (the four non-door pages re-inlined or re-emitted; `tools/reinline.py` is tracked).
- **Verified:** engine 691/691, hub 12/12, the door gate 19,786/0 with Daniel's case replayed on a cold page
  (the file's key quoted, offered, restored — the neck and the ear in all fourths), the bite chain
  82/82 with three new mutations (the snapshot stripping again, the parser passing a crossed map,
  the shared map dropping the tuning), hugo and check_site clean with both generator pages
  byte-identical to their generators; rendered at 1280 and 390 on a served build and looked at
  (`notes/working/shots-261010/`).
- Report: `notes/working/Multetudes build run 261010 — night 49, a saved étude carries its tuning.md`.

## 2026-09-10 — DEPLOYED: the 261009 tuning-strip injection live — Multetudes v0.6.1 with the global stepper, all fourths and the shifted-tuning reading; multetudes and tetradetudes moved; written from the run

- record: run 34457250446 · success · commit f0bf89c · fetched 2026-09-10T08:57Z · 6/6 studies byte-identical · digest d18ca06d5f75
- Actions run 34457250446 green on `f0bf89c` — https://github.com/danieladamek/atetudes.com/actions/runs/34457250446 (created 2026-09-10T08:49:27Z, finished 2026-09-10T08:57:01Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo 708fb6ce3b3a · live 708fb6ce3b3a — matches.
- tetrad-voice-leading: repo 01403fdc0117 · live 01403fdc0117 — matches.
- tetradetudes: repo b35337dcd0f0 · live b35337dcd0f0 — matches.
- triadetudes: repo dcf77288ba41 · live dcf77288ba41 — matches.

## 2026-09-09 — The 261009 tuning-strip injection: a global stepper, a six-name row, a shifted tuning that says so, open D's F♯ — Multetudes v0.6.1

- **Why (Daniel, 261009, on the live night-47 strip):** a global − / + that moves all six strings
  together; the named row losing the entries the stepper makes redundant; a shifted named tuning
  made visible; the cells reading as cells; and the ruling that a NAMED tuning may carry its own
  spelling (open D's F♯).
- **What changed:** `engine/tunings.mjs` — `canStepAll`/`steppedAll` (a uniform move never crosses,
  so only the ±6 window refuses, WHOLE, naming the string that ran out — one window clause serves
  the per-string step too); the table is drop D · DADGAD · open G · open D · open E · all fourths
  (all fourths derived as a stack of fourths, E A D G C F; half-step down, whole-step down and
  drop C retired; open E = open D +2 kept by ruling, and a test asserts it is the only uniform-shift
  pair left); `readTuning` reads exact first then by shape and `describeTuning` says it once —
  "drop D, a whole step down", "standard, a half step down" — so nothing the retired names said is
  lost; `openLabel` prefers a name's own spelling on an exact match only, the overrides derived
  from the table and pinned at exactly one. `hub/modules/field-board.mjs` — the global pair after
  the name, the shape-matched name's button marked and titled with the same words, the
  between-cell gap widened (26 px; a hairline was tried at render time and not shipped).
- **Verified:** engine 685/685, hub 12/12, the door gate 19,868/0, m76–m78 biting singly (a
  clamped global step; shape read before exact, naming open D / open E; a second spelling
  override, naming open G), the bite chain 79/79 (`bite-0909-2158`; a first chain, `bite-0909-1451`, read 78/79 with m6 — the one positive control — red for a reason its leg could not name; the harness now records the suite's FAIL lines in that leg, and the first red stands recorded as unexplained for night 50), hugo and check_site clean; rendered at 1280
  and 390 on a served build — the refusal naming string 6, drop D two steps down, uniform −1,
  open D at its name and one step away, the cells both ways — zero console errors, looked at
  (`notes/working/shots-261009d/`).
- Report: `notes/working/Multetudes build run 261009d — the tuning strip injection.md`.

## 2026-09-09 — DEPLOYED: night 47 live — the tuning editor under Multetudes' neck (v0.6.0); multetudes and tetradetudes moved; written from the run

- record: run 34379297935 · success · commit bca312f · fetched 2026-09-09T17:01Z · 6/6 studies byte-identical · digest f440408a0625
- Actions run 34379297935 green on `bca312f` — https://github.com/danieladamek/atetudes.com/actions/runs/34379297935 (created 2026-09-09T16:51:05Z, finished 2026-09-09T16:59:29Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo b658afa15d66 · live b658afa15d66 — matches.
- tetrad-voice-leading: repo 01403fdc0117 · live 01403fdc0117 — matches.
- tetradetudes: repo b35337dcd0f0 · live b35337dcd0f0 — matches.
- triadetudes: repo dcf77288ba41 · live dcf77288ba41 — matches.

## 2026-09-09 — Night 47: the string labels are the editor — Multetudes v0.6.0 gains the tuning editor under the neck; the neck and the ear agree in every tuning

- **Why (dispatch 261008d, alternate tunings item 2; multetudes only):** night 44 made the tuning
  the field's fact (`field({…, tuning})` → `fld.opens`); nothing yet let a player set one. The six
  string labels become the control. Measured first (rule 4): at 390 px the whole neck SVG renders
  150 px wide and a set square 2.8 × 2.6 px, so a stepper drawn inside it would be 4.7 px — refused
  by the dispatch. Layout (a): the editor is its own HTML surface under the neck; the set squares
  are left as they are, still filed.
- **What changed:** `engine/tunings.mjs` — THE NAMED TABLE stated once (drop D · DADGAD · open G ·
  open D · open E · half-step down · whole-step down · drop C) and read both ways: a name applies
  its offsets, and the row names itself by comparing total offsets against the same table (a
  comment-blind one-table pin over engine/ and hub/modules/); `canStep`/`stepped` refuse a crossing
  or a move out of the ±6 window AT THE POINT OF THE MOVE, before `assertOpens`'s throw, naming the
  neighbour by number and by what it sounds. `hub/modules/field-board.mjs` — six steppers with the
  open string's name, a moved string underlined with its offset, an inert stepper that says why
  under its cell when pressed, the named row with `standard` first; `cfg.tuning` announced on push,
  adopted on intake; every multetudes board that builds a field (etude-walk, keys-board,
  staff-board, neck-readout, timeline-strip) builds it with the tuning. The notepad's snapshot
  leaves `tuning` out (item 3's key). Tetradetudes republished only because the engine's new
  module is inlined and pruned by its build; nothing else moves.
- **The retune pin:** standard → DADGAD moves `tuning` and nothing else in the config (slots and
  degrees stay), while the drawn frets change; nothing announces the retune. **The ear gate:** in
  drop D with string 6 in the set, what the walk sounds (the NOTE stream `audio-card` plays, on
  the walk's own audition) is the set the neck draws, string 6 at 38 + fret; shown failing first
  against the pre-item-1 call site (the walk's field without the tuning sounded 45 where the neck
  drew 43), then green. An earlier probe that clicked a field dot heard the neck echo its own
  midi and could not bite — replaced.
- **Found and reported, not settled:** the direction rule spells open D's third string G♭ (down
  one from G) where players say F♯ — a consequence of the 261008 ruling.
- **Verified:** engine 682/682, hub node 12/12, the door gate 19,648/0 with three state rules
  entered before the orphan sweep, the bite chain 76/76 with three new mutations (m73 the crossing refusal removed, m74 a second name list, m75 the walk's field without the tuning), hugo clean,
  check_site clean; rendered in Chromium at 1280 and 390 on a served build — standard, DADGAD by
  six clicks and by one click of its name, the refusal at string 5 — zero console errors, and
  looked at (`notes/working/shots-261009b/`).
- Report: `notes/working/Multetudes build run 261009b — the string labels are the editor.md`.

## 2026-09-09 — DEPLOYED: night 45 live — violet gone for good; Triadetudes v0.9.3, multetudes and tetradetudes moved; written from the run

- record: run 34321147427 · success · commit f6622a6 · fetched 2026-09-09T07:01Z · 6/6 studies byte-identical · digest 66cc49a57330
- Actions run 34321147427 green on `f6622a6` — https://github.com/danieladamek/atetudes.com/actions/runs/34321147427 (created 2026-09-09T06:53:31Z, finished 2026-09-09T07:01:06Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo 71be919dd433 · live 71be919dd433 — matches.
- tetrad-voice-leading: repo 01403fdc0117 · live 01403fdc0117 — matches.
- tetradetudes: repo 7bb68d8f80bb · live 7bb68d8f80bb — matches.
- triadetudes: repo dcf77288ba41 · live dcf77288ba41 — matches.

## 2026-09-09 — Night 45: violet, for good — Triadetudes v0.9.3 takes v1.4's mark; the violet constant leaves the palette; a by-value pin on every study

- **Why (Daniel, 261008: "remove the violet colour function for good"):** Design Spec v1.4 struck
  the v1.3 rule that painted a chromatic approach violet (Update Log 260930.1) — chromaticity is
  carried by SHAPE and colour tracks the degree the note alters. Night 36 retired every hub
  consumer, but the hand-authored Triadetudes page inlines the raw hex and kept painting by the
  struck rule at seven sites for eight nights on a published study; a sweep by identifier could
  not see it. The sweep is now by value.
- **What changed:** Triadetudes' seven sites draw v1.4's mark — a non-diatonic approach is a
  hollow starburst (the family's one geometry, carried verbatim from the hub) in the colour of the
  degree it alters, derived from the letter of its chromatic spelling; a diatonic one stays a
  circle; radii unchanged. The palette's violet constant is gone (and with it the inlined copies in
  multetudes and tetradetudes, rebuilt); its guard now asserts the class — exactly seven degree
  colours, distinct, well-formed — and a test asserts the seven by value against the Spec's own
  §2.1 table, parsed from `docs/`. A pin asserts the struck hex appears in no published study and
  no built door, proven to bite.
- **Not touched:** `docs/`. §2.1 still reserves the hue as an annotation channel; whether it should
  stop reserving it is Daniel's, with an Update Log entry if so.
- **Verified:** engine 677/677, hub 12/12, the door gate, the bite chain with one new mutation,
  hugo clean, check_site clean; rendered in Chromium at 1280 and 390 on a served build, a chromatic
  approach on the neck, the staff and the keyboard, before (eight violet marks) and after (eight
  starbursts), zero console errors, and looked at (`notes/working/shots-261009/`).
- Report: `notes/working/AtEtudes build run 261009 — violet, for good.md`.

## 2026-09-09 — DEPLOYED: the 261008c injection live — Ebmaj7#5 reads III+ on every chart line; multetudes, tetradetudes and tetrad-voice-leading moved; written from the run

- record: run 34296870363 · success · commit 1c3a3cb · fetched 2026-09-09T01:00Z · 6/6 studies byte-identical · digest 3f4b0a22a0a1
- Actions run 34296870363 green on `1c3a3cb` — https://github.com/danieladamek/atetudes.com/actions/runs/34296870363 (created 2026-09-09T00:52:58Z, finished 2026-09-09T01:00:10Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo 71d71b7b6cac · live 71d71b7b6cac — matches.
- tetrad-voice-leading: repo 01403fdc0117 · live 01403fdc0117 — matches.
- tetradetudes: repo fc2be27c9d25 · live fc2be27c9d25 — matches.
- triadetudes: repo 12bb30d3d5d4 · live 12bb30d3d5d4 — matches.

## 2026-09-08 — The 261008c injection: the roman names the triad — Ebmaj7#5 reads III+ on every chart line, not III

- **Why (PO ruling 261008c, sharpening 261006):** the roman names the TRIAD — case for the third,
  ° or + for the fifth; the seventh is the symbol's job wherever the symbol is present. Measured
  and reproduced on the live face first: degree 3 of both harmonic and melodic minor is an
  augmented chord (Ebmaj7#5 in C) in every key, and every chart line read `III` for it — a major
  triad — while the Start-on selector read `III+7` beside it. The root was Multetudes' own roman,
  which marked a diminished fifth only under a minor third and an augmented fifth never.
- **What changed:** `engine/progression.mjs` reads the fifth on its own (° diminished, + augmented,
  nothing perfect); `engine/roman.mjs` keeps the + as it keeps the °. The two spellings are asserted
  equal over every diatonic tetrad of every key and scale, a part that now includes the altered
  fifth in both directions. A major third over a diminished fifth arises on no degree of the three
  scales, measured, so that half is latent. Multetudes, tetradetudes and tetrad-voice-leading
  republished; nothing else moved.
- **Also, first and alone:** the PO's `CLAUDE.md` process ruling (ratified 261008) committed as its
  own commit, `50387e5`, so it is attributable.
- **Verified:** engine 673/673, hub 11/11, the door gate, the bite chain with four new mutations
  (one positive), hugo clean, check_site clean with both generated pages byte-identical; rendered in
  Chromium at 1280 and 390 on a served build, before and after, in both minors, zero console
  errors, and looked at (`notes/working/shots-261008c/`).
- Report: `notes/working/AtEtudes build run 261008c — the augmented triad.md`.

## 2026-09-08 — DEPLOYED: the 261006 injection live — Tetradetudes v0.6.4 and tetrad-voice-leading moved (the chip's roman, the panel sentence, the bind title); four studies unmoved; written from the run

- record: run 34231086838 · success · commit bb76499 · fetched 2026-09-08T13:26Z · 6/6 studies byte-identical · digest 26854bc82efc
- Actions run 34231086838 green on `bb76499` — https://github.com/danieladamek/atetudes.com/actions/runs/34231086838 (created 2026-09-08T13:17:47Z, finished 2026-09-08T13:25:28Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo 8eb99d4e5d11 · live 8eb99d4e5d11 — matches.
- tetrad-voice-leading: repo 6afbe5149739 · live 6afbe5149739 — matches.
- tetradetudes: repo 406d964f2fdc · live 406d964f2fdc — matches.
- triadetudes: repo 12bb30d3d5d4 · live 12bb30d3d5d4 — matches.

## 2026-09-08 — The 261006 injection: Tetradetudes v0.6.4 — the Grip/Free sentence names the mechanism that measures, the bind control's title stops reporting, and the chart line spells the roman as function on every study

- **Night 42's parenthetical (PO ruling 261006):** the shipped sentence blamed the bars where Grip
  and Free differ while bound on "a bar with no candidate on the zone" — measured again (864
  bars, majors, fourths), that cause fires in none of the 33 differing bars; the mechanism is the
  two placements' tie rules, with Free reaching an open position on most of them. The sentence
  now says so, and a corpus test fails any exception the sentence names that the corpus cannot
  show.
- **The bind control's title:** "the box says so" struck (the box never reports — the 2026-08-21
  retraction stands, untouched) and "Off, the zone only pulls (today's behaviour)" replaced by
  what release actually does: a pull under Grip, none under Free.
- **One roman spelling (PO ruling 261006, which night 43 never received):** the roman names
  function; quality is the symbol's job wherever the symbol is present. The chart line's chip
  always carries the symbol, so its roman is reduced through one named function
  (`engine/roman.mjs`: viiø7 → vii°, Imaj7 → I) on tetradetudes and, upstream in its generator,
  on tetrad-voice-leading (the inversion word stays). The "Start on" selector shows the roman
  alone and keeps its tags. Multetudes was already function-only; triadetudes' triad romans are
  function-only already and were left alone. The reduction is asserted equal to Multetudes'
  spelling on every diatonic tetrad of every key and scale.
- **Verified:** engine 673/673, hub 11/11, the door gate with the ruling pinned and the selector
  proved unchanged, the bite chain with two new mutations (the parenthetical returning, the
  reporter returning), hugo clean, check_site clean with both generated pages byte-identical;
  rendered in Chromium at 1280 and 390 on a served build, before and after, zero console errors,
  and looked at (`notes/working/shots-261008-inj/`).
- Report: `notes/working/Tetradetudes build run 261008b — the injection.md`.

## 2026-09-08 — DEPLOYED: night 44 live — the tuning is the field's fact, no study changes what it shows; multetudes and tetradetudes republished with the repointed modules; written from the run

- record: run 34198460724 · success · commit 72b90e2 · fetched 2026-09-08T07:23Z · 6/6 studies byte-identical · digest 79d2c0fd82cf
- Actions run 34198460724 green on `72b90e2` — https://github.com/danieladamek/atetudes.com/actions/runs/34198460724 (created 2026-09-08T07:15:45Z, finished 2026-09-08T07:23:10Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo 8eb99d4e5d11 · live 8eb99d4e5d11 — matches.
- tetrad-voice-leading: repo d19ccd358b64 · live d19ccd358b64 — matches.
- tetradetudes: repo b3019a97ae58 · live b3019a97ae58 — matches.
- triadetudes: repo 12bb30d3d5d4 · live 12bb30d3d5d4 — matches.

## 2026-09-08 — Night 44: alternate tunings, item 1 of four — the tuning becomes the field's fact; no visible change on any study

- **What:** plumbing only, on purpose. `engine/field.mjs`'s `field()` takes an optional `tuning`
  (a map from string number to a semitone offset from standard, `{6: -2}` reading "drop the
  sixth") and carries `opens`, derived and asserted well-formed — six strings 1..6 each once,
  each within ±6 semitones of standard, strictly ascending from string 6 to 1 (a crossed tuning
  is refused, because a stored figure means pitch-ordered slots). Every consumer of the open
  strings — the selection, the reference, the string run, the tetrad pass, and every hub site
  that passed the opens along — now takes them from the field it is handed; the module constant
  is the default and nothing reads it as the tuning. The open string's name is spelled by the
  direction of its move (Daniel, 261008): down flat, up sharp, unmoved natural — drop D reads D,
  down one E♭ — derived in `engine/open-string.mjs` from the twelve names, and the reason for
  departing from the key's speller is written down (divergence register 36: the label names the
  instrument, not the field). The notepad card's string-set labels are derived by the same rule
  instead of restated.
- **The gate, met:** every door renders byte-identically in standard tuning — every SVG's markup,
  the settled DOM outside the inlined scripts and the pixels, before and after, on all four doors;
  the plain door's built file is identical byte for byte. No control, no preset, no format key,
  no door exposes a tuning; those are items 2, 3 and 4.
- **Pinned:** a DADGAD field builds and a crossed one throws; the old assertions' three cases
  (a swapped pair, a missing string, a transposed digit) are still caught; in drop D the sixth
  string sounds a D everywhere a midi is derived; the one-declaration-site pin restated and green.
- **Verified:** engine 667/667 (eight new), hub 11/11, the door gate, the bite chain, hugo clean,
  check_site clean; multetudes and tetradetudes republished with the repointed modules, no other
  study moved.
- Report: `notes/working/Multetudes build run 261008.md`.

## 2026-09-08 — DEPLOYED: night 43 live — one chart line across the family, the root-degree dot on four studies; the metronome and the modes map unmoved; written from the run

- record: run 34172487337 · success · commit 54a17ef · fetched 2026-09-08T00:18Z · 6/6 studies byte-identical · digest 199bfa028820
- Actions run 34172487337 green on `54a17ef` — https://github.com/danieladamek/atetudes.com/actions/runs/34172487337 (created 2026-09-08T00:10:59Z, finished 2026-09-08T00:18:07Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo a2704c1dfdf9 · live a2704c1dfdf9 — matches.
- tetrad-voice-leading: repo d19ccd358b64 · live d19ccd358b64 — matches.
- tetradetudes: repo 46be1f712cfb · live 46be1f712cfb — matches.
- triadetudes: repo 12bb30d3d5d4 · live 12bb30d3d5d4 — matches.

## 2026-09-07 — Night 43: one chart line across the family — the root-degree dot on every chip that has a degree, in four studies

- **Why (Daniel, 260907, ruling 260907b):** "can we get this standard across the etudes please?" —
  Multetudes' chart line (bars of chips, widths from beats, the current chip ringed, the
  ROOT-DEGREE DOT in the one palette, the roman under the symbol) is now the family's:
  `engine/chart-line.mjs` draws every strip from data the host supplies. Multetudes v0.5.8,
  tetradetudes v0.6.3, triadetudes v0.9.2 and tetrad-voice-leading (re-emitted from its generator)
  carry it. modes-from-pentatonic-boxes and the metronome do not: the map has no ordered chord
  sequence and the metronome has no chords — a chart line there would chart nothing.
- **The dot:** derived from each chip's degree, coloured by `engine/degree-palette.mjs` (the seven
  hexes, stated once; the hub's palette binds to it). An off-key root wears no dot — not grey,
  not the nearest degree: `Db7` in B♭ major shows the dash and nothing else.
- **The roman is data:** each app keeps its own spelling (`vii°` in Multetudes, `viiø7` in the
  tetrad apps) — the spelling gate was built for KEEP; ONE is a one-line change at the caller.
- **One set of names:** `.tl-bar .tl-cur .tl-dot .tl-rn …` everywhere; the near-miss twins the
  tetradetudes and triadetudes strips carried (`.tlbar .tlrn .cur`) are gone.
- **Fixed on Multetudes (item 3, confirmed on the face first):** under a root reference every chip
  read the chord twice — `Bbmaj7 / I / Bbmaj7` — because the composite's name had no "adds
  nothing" guard while the slash had one. It has it now; under the third as reference the
  sub-line lives (`Gm9 · Bbmaj7/G`). No other study has a bass reference and none gets a sub-line.
- **Position ownership unchanged and pinned:** Multetudes' strip answers step requests; the
  tetradetudes strip asks the transport; the hand page and the generated page keep their own.
- **Verified:** engine 659/659, hub 11/11, the door gate with a chart-line block on both doors,
  bite with six new mutations (one positive), hugo clean, check_site clean with both generated
  pages byte-identical; rendered in Chromium at 1280 and 390 on a served build, all four strips
  before and after, zero console errors, and looked at (`notes/working/shots-261007/`).
- Report: `notes/working/Multetudes build run 261007.md`.

## 2026-09-07 — DEPLOYED: night 42 live — Tetradetudes v0.6.2 says what a family costs, and the truth about Grip and Free while bound; only tetradetudes moved; written from the run

- record: run 34145341548 · success · commit f0f184f · fetched 2026-09-07T17:02Z · 6/6 studies byte-identical · digest 79a431b927e4
- Actions run 34145341548 green on `f0f184f` — https://github.com/danieladamek/atetudes.com/actions/runs/34145341548 (created 2026-09-07T16:54:18Z, finished 2026-09-07T17:01:35Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo d8e06f4c7b19 · live d8e06f4c7b19 — matches.
- tetrad-voice-leading: repo 160d44296961 · live 160d44296961 — matches.
- tetradetudes: repo 800961f2b06c · live 800961f2b06c — matches.
- triadetudes: repo 22a193c3de36 · live 22a193c3de36 — matches.

## 2026-09-07 — Night 42: Tetradetudes v0.6.2 — the Shape & Motion panel says what a family costs, and stops lying about Grip and Free while bound

- **Why (ruling 260907):** close voicings on four adjacent strings are unreachable in most bars
  — and that is not a regression and not a defect. Close packs four pitches inside an octave
  onto strings that span a tenth, so the frets must spread (measured at 148fda6, majors,
  fourths, twelve keys × three sets × bound and unbound: close spans more than four frets in
  349 of 576 bars, drop-3 in 462, drop-2 in none). The box's width comes from the scale; the
  voicing's width from the string geometry; they were never going to agree. The voicings, the
  box and its hint stay exactly as they were. What changes is words.
- **Item 1 — the family says what it costs.** Under close the panel now reads "close voicings
  reach past a hand position — that is the shape, not a fit to find"; drop-3 likewise; drop-2
  says nothing. The clause is a fact about the family, derived from the family key and nothing
  else — it reads no pass, no voicing, no fret, no zone — and is pinned as such: byte-identical
  over a corpus of keys, scales, sets, zones, both bind states, placements and figures, and on
  the artifact across a set change, a zone move and a bind release. The 2026-08-21 retraction
  (the box hint never reports a reach) stands untouched.
- **Item 2 — Grip and Free stop lying while bound.** Bound is the default, and bound the anchor
  voice is already pinned to a zone fret, so Grip's pull toward it costs nothing and Grip and
  Free reach the same grip (identical passes in 92 of 108 configurations, 831 of 864 bars).
  The panel used to say the opposite. Now, bound: "the anchor voice is held to the zone, so
  Grip and Free reach the same grip (a bar with no candidate on the zone excepted) — releasing
  the anchor on the neck is what makes them differ"; unbound, the old sentence stays. The
  placement's three sites — the button's title, the narration, the dependency clause — are one
  source. Nothing about placement behaviour changed; a saved étude restores as before.
- **Unmoved:** `engine/` (zero diff), the fretboard stage, multetudes, triadetudes, the
  metronome and both generator pages.
- **Verified:** engine 650/650 (five new), hub 11/11, the door gate with the rewritten narration
  block and a new family block, bite with five new mutations (one positive), hugo clean,
  check_site clean; rendered in Chromium at 1280 and 390 on a served build, zero console
  errors, and looked at (`notes/working/shots-261006/`).
- Report: `notes/working/Tetradetudes build run 261006.md`.

## 2026-09-07 — DEPLOYED: night 41 live — every note carries the family's shared config, a foreign note is offered and applied by a click; all six studies moved; written from the run

- record: run 34096799999 · success · commit 148fda6 · fetched 2026-09-07T07:49Z · 6/6 studies byte-identical · digest a4a7abbeb035
- Actions run 34096799999 green on `148fda6` — https://github.com/danieladamek/atetudes.com/actions/runs/34096799999 (created 2026-09-07T07:42:35Z, finished 2026-09-07T07:49:39Z).
- metronome: repo ccd194aed122 · live ccd194aed122 — matches.
- modes-from-pentatonic-boxes: repo f8ef1e5bc327 · live f8ef1e5bc327 — matches.
- multetudes: repo d8e06f4c7b19 · live d8e06f4c7b19 — matches.
- tetrad-voice-leading: repo 160d44296961 · live 160d44296961 — matches.
- tetradetudes: repo 32427f455a0c · live 32427f455a0c — matches.
- triadetudes: repo 22a193c3de36 · live 22a193c3de36 — matches.

## 2026-09-06 — Night 41: SHARE WHAT YOU MAKE — every note carries the family's shared config; a foreign note is offered, and applied by a click

- **What:** `engine/shared-config.mjs` is the one definition of the seven concepts every study
  genuinely has — key · scale · progression · start-on · string set · bpm · meter. A note saved
  in any of the six studies now carries the writer's shared form beside its own settings
  (`shared` next to `data` in the entry's JSON line; `engine/notepad.mjs`). Opened in another
  study, the row reads the shared summary ("triadetudes · v1 — Eb harmonic minor · Cycling 6ths ·
  start on III · strings 4-3-2 · 84 bpm · 4/4 — its own settings carried untouched") and raises an
  OFFER naming what this study takes ("apply the key, scale, progression, start-on, bpm and meter
  from this note"); what it cannot take is named under the row with the reason ("not offered:
  string set — tetradetudes works in sets of 4 strings; this set has 3"). Nothing applies until
  the click. Files from before tonight load, summarise and restore exactly as before.
- **Each study's map:** multetudes takes all seven (any set of one or more strings);
  tetradetudes all seven (four-string sets); triadetudes all seven (4ths/6ths/3rds, three
  adjacent strings); the metronome bpm and meter; modes-from-pentatonic-boxes key and bpm (major
  keys only — the modes are the boxes); tetrad-voice-leading key, scale, progression and
  four-adjacent string sets (it steps at its own pace — bpm and meter are not its).
- **Found by the served round trip, pinned:** the door build had not carried the door's
  declaration into the artifact (`DOOR.shared`; `hub/tests/door_build.test.mjs`); the two
  generator pages had carried the notepad card's styles without the shell's tokens since nights
  39/40 — borderless buttons, a black Delete, a 16px import message — now carried through the
  bridge (`bridge.shell_css()`), re-emitted byte-identical, asserted by host-conformance.
- **Versions:** metronome v1.5.1 · triadetudes v0.9.1 · tetradetudes v0.6.1 · multetudes v0.5.7;
  the two generator pages re-emitted from their generators (generator identity green).
- **Verified:** engine 645/645, hub 11/11, the door gate with a new offer block on both doors,
  the bite chain, hugo clean, check_site clean; rendered in Chromium at 1280 and 390 on a served
  build, all six pages, zero console errors, and looked at (`notes/working/shots-261005/`).
- Report: `notes/working/Multetudes build run 261005.md`.

## 2026-09-05 — DEPLOYED: the new landing copy live — Interactive Fretboard Logic, the site description aligned; no study moved; all six checked; written from the run

- record: run 33994613898 · success · commit beed84f · fetched 2026-09-05T22:07Z · 6/6 studies byte-identical · digest 46f30c1e36b1
- Actions run 33994613898 green on `beed84f` — https://github.com/danieladamek/atetudes.com/actions/runs/33994613898 (created 2026-09-05T21:59:38Z, finished 2026-09-05T22:07:39Z).
- metronome: repo 47cd79f8adb2 · live 47cd79f8adb2 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 82dcfbadceac · live 82dcfbadceac — matches.
- triadetudes: repo df4404bee0a4 · live df4404bee0a4 — matches.

## 2026-09-05 — the landing page's intro copy: "Interactive Fretboard Logic"

- **What:** the hero subtitle *Interactive études* and the two intro paragraphs (the "living
  chart" paragraph and the "one convention ties it all together" colour paragraph) are replaced
  by Daniel's new copy: subtitle **Interactive Fretboard Logic**; lead line *See the shapes. Hear
  the relationships. Understand the fretboard.*; two paragraphs (the patterns across the neck;
  each étude a living, interactive fretboard study that adapts to what you're working on); the
  kicker **Study. Explore. Keep Track.**; and the Journal paragraph (notepad and practice log).
  Copy verbatim except the hyphen in "guitar - chords" set as the house em dash.
- **Unchanged:** the logo, the degree legend and its caption (which now carry the colour
  convention on their own, since the paragraph that introduced them is gone), both shelf
  sections, Blog. Two neutral-ink classes added to `assets/css/custom.css` for the lead line
  and the kicker (`.home-lead`, `.home-kicker`); nothing else styled.
- **Verified:** `hugo` clean; rendered in Chromium at 1280 and 390 on a served build, zero
  console errors, no overflow, and looked at.
- **Aligned the same day at Daniel's word:** the site `description` in `hugo.yaml` (the home
  page's meta description and Open Graph text) — "Interactive jazz études for guitar and
  keyboard — modes, voicings, and voice leading in every key. See it, flip it, hear it." →
  "Interactive Fretboard Logic — see the shapes, hear the relationships, understand the
  fretboard. Living, interactive études for guitar: chords, scales, modes and intervals across
  the neck." Verified in the built `<meta name=description>` and `og:description`.

## 2026-09-05 — DEPLOYED: the shelf live — two sections and six cards on the landing page, /studies/ one study at a time, nav At-Etudes; no study moved; all six checked; written from the run

- record: run 33993302403 · success · commit b236e6c · fetched 2026-09-05T21:40Z · 6/6 studies byte-identical · digest 7e58088b7624
- Actions run 33993302403 green on `b236e6c` — https://github.com/danieladamek/atetudes.com/actions/runs/33993302403 (created 2026-09-05T21:31:40Z, finished 2026-09-05T21:38:42Z).
- metronome: repo 47cd79f8adb2 · live 47cd79f8adb2 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 82dcfbadceac · live 82dcfbadceac — matches.
- triadetudes: repo df4404bee0a4 · live df4404bee0a4 — matches.

## 2026-09-05 — the shelf reads ragged: four things the assertions could not catch (follow-up to the AptÉtudes/SolÉtudes shelf item)

- **§1 The orphaned fourth card.** Both sections now lay out at `cols: 2` — 4 becomes a clean 2×2,
  2 becomes one full row. The column count is a fact about the section, stated in
  `data/study_sections.yaml` beside its name and standfirst; the `study-section` shortcode reads
  it (default 3 if absent). Side effect checked: at 1280 **no** card subtitle clamps any more
  (three of six did at `cols=3`); at 390, in the single column, five of six still clamp at
  Hextra's three lines — Daniel's copy untouched, reported in the scrum.
- **§2 The ragged thumbnails — a re-capture, not CSS.** `tools/capture_cards.py` gained two
  ASSERTED rules and four of the frames were re-cut under them: **crop close** (the subject is
  the content's own box with a 6 px hairline pad, and the 16:10 cover may add at most 1.25× the
  subject's area, else the capture is refused) and a **1400 px long-edge floor** (the frame is
  chosen in CSS px; the device scale factor is raised per capture — 3×, 4×, 5× — until the clip
  clears it). Both are also asserted over every PNG on disk at the end of any run, so a card a
  subset run did not touch cannot sit under the floor. Re-cut: **triadetudes** (660×412 →
  1570×980; the readout and the neck under the window, to 16:10), **tetradetudes** (1046×654 →
  1404×876; the neck region widened along the neck, shifted off the neck's edge), **modes**
  (1340×838 → 1974×1233), **tetrad-voice-leading** (1408×880 → 2088×1305), each the same
  Daniel-named subject with the page margin cut away. **multetudes** re-captured from the
  v0.5.6 canon (2284×1426 → 2320×1450): its pinned readout was the v0.1.0 wording, updated to
  the night-34 words for the same ratified boot, and its subject is now named honestly as the
  strip's board and the ON THE NECK board. Six cards 345 kB total (was 274). Screenshots are
  now `full_page`, since Playwright clamps a clip to the viewport otherwise.
- **§2, not done — metronome.** The script REFUSES the metronome frame on this working tree:
  the study here is the night-35 **v1.5.0** (another session's uncommitted work) and the frame
  Daniel picked asserts v1.4.4. `metronome.png` is unchanged (1688×1054, fills its frame, clears
  the floor); its frame is to be re-derived against v1.5.0 by whoever ships that study.
- **§3 The cramped Blog heading — root cause.** Hextra's compiled Tailwind ships `hx:mt-8` but
  **not** `hx:mt-10`, so the Blog `<h2>`'s top margin was silently a no-op. All three shelf
  headings now carry one house class, `.shelf-heading`, whose margins are stated once in
  `assets/css/custom.css` (2.5rem above; a heading with a standfirst under it takes a small
  bottom margin, a plain one the standard gap). Measured after: SolÉtudes and Blog both sit
  40 px below what precedes them.
- **§4 The index standfirst measure — Daniel's call, not made here.** Shipped unchanged (option
  B, `max-width: 46rem`, wraps mid-clause on the index). Option A (the standfirst at the row
  width, index only) rendered by injecting one rule and screenshotted beside B; both handed to
  Daniel. A is a two-line change (a class on the index's `<main>`, one CSS rule).
- **Verified:** `hugo` clean; `check_site.py` 21 pages clean; the shelf item's §8 re-run
  (Playwright + Chromium, served build, `/` and `/studies/` at 1280 and 390, zero console
  errors, twelve study addresses 200, nav At-Etudes, Open and thumbnail links exercised) — and
  the four pages rendered and looked at, which is the instrument that found these.
- Out of scope, both filed: the Hextra sidebar; the "At-Etudes – At-Etudes" browser title.

## 2026-09-05 — AptÉtudes and SolÉtudes: the landing page gets two sections, /studies/ becomes one study at a time, the nav says At-Etudes (URL unmoved)

- **What:** the landing page's single *Studies* heading and its three cards become two named
  sections with a one-line gray standfirst each — **AptÉtudes** (Metronome · Multetudes ·
  Triadetudes · Tetradetudes) and **SolÉtudes** (Tetrad Voice Leading · Modes from Pentatonic
  Boxes). Triadetudes and Tetradetudes are relisted (delisted 2026-09-01; the premise withdrawn by
  Daniel's 260923 ruling) and Tetrad Voice Leading is on the front page for the first time — every
  card that has ever been on this page is on it. `/studies/` is a real index now: one study per
  row, thumbnail left, title + long blurb + Open right, grouped under the same two headings;
  stacks to one column below 700px. The `main` menu label *Studies* → **At-Etudes**; `pageRef`
  and weight unchanged. `content/studies/_index.md` title → At-Etudes; **the path, and so the
  URL, does not move** — all six `/studies/<slug>/` and `/studies/<slug>/study.html` unchanged.
- **Why:** Daniel, 260929 (item *AptEtudes and SolEtudes — the landing page gets two sections,
  and the index becomes one study at a time*). His cut: AptÉtudes are highly flexible and
  shapeable; SolÉtudes are more predefined. Site chrome only — not the Spec, not the app-family
  taxonomy; `hub/` and `engine/` do not learn the words.
- **How it is derived, not listed:** each study's front matter gained `section`, `order`,
  `blurb` (the six §4 blurbs verbatim) and `subtitle` (the landing card's copy — the three
  existing subtitles verbatim, the three new ones from §5). Section names and standfirsts live
  once in `data/study_sections.yaml`. The landing page's two blocks are
  `{{< study-section key="apt" >}}` / `key="sol"` — a thin shortcode that renders Hextra's own
  card partials over the front matter, so the markup is what a hand-listed `{{< cards >}}` block
  produces. `layouts/studies/list.html` reads the same three sources. Hextra's `cards`/`card`
  shortcodes cannot iterate, which is why the shortcode wraps their partials rather than them.
- **The sixth thumbnail:** `static/assets/cards/tetrad-voice-leading.png` (1408×880, 37 kB),
  captured by `tools/capture_cards.py` — the study at Cycling 4ths, C major, step 2 of 8: Fmaj7
  (IVmaj7, 2nd inversion) sounding on the neck and the keyboard together, the 5 and the 7 ringed
  as the voices about to fall; asserted by the timeline readout, the narration line, the four
  sounding labels on both staves, and the ringed pair. Frame is the build session's pick under
  Daniel's 260929 ruling. The script takes slugs now (`capture_cards.py tetrad-voice-leading`)
  so the five existing captures were not re-rasterised; the total-budget assertion is over the
  directory. Cards on disk: 6, 274 kB total (was 5, 243 kB).
- **Chrome:** new rules under a commented heading at the end of `assets/css/custom.css`; house
  neutrals only (`#ECECEE` / `#FFFFFF` / `#212126` / `#73737A` / `#D8D8DC`, 10px radius); the
  13 `--primary-*` lines untouched. The landing page's legend remains the one degree-color use.
  Hextra's sidebar on `/studies/` still lists the content tree — out of scope, per the item.
- **Verified:** `hugo` clean (one deprecation fixed: `hugo.Data`); `check_site.py` 21 pages, all
  links resolve; Playwright + Chromium on a served build at 1280 and 390 for `/` and `/studies/`
  — zero console errors, no horizontal overflow, all six thumbnails loaded, rows two-column at
  1280 and one-column at 390, standfirst computed `rgb(115,115,122)`, navbar *At-Etudes* →
  `/studies/`, both É headings in the built HTML; the twelve study addresses plus `/studies/`
  all 200; Open and thumbnail links exercised → `/studies/metronome/` with its iframe. The
  exercise step caught one defect before ship (thumbnails linked to `/studies/` — `$` vs the
  study inside a `with`), fixed and re-verified.
- **Death date:** `layouts/studies/list.html` and its CSS go with *Site shell — study overview
  pages*; the front matter and `data/study_sections.yaml` survive it.
- **Not committed by this session** — the working tree also carries the night-35 changes
  (`engine/`, `hub/`, the metronome and triadetudes studies, the SITELOG entry below), which are
  another session's; the two sets should land in separate commits.

## 2026-09-07 — DEPLOYED: night 40 live — tetrad-voice-leading carries the cards, emitted by its generator; the generator pin in the deploy; all six checked; written from the run

- record: run 34068301307 · success · commit 80ed7f9 · fetched 2026-09-07T00:04Z · 6/6 studies byte-identical · digest 126662f490ee
- Actions run 34068301307 green on `80ed7f9` — https://github.com/danieladamek/atetudes.com/actions/runs/34068301307 (created 2026-09-06T23:57:16Z, finished 2026-09-07T00:04:00Z).
- metronome: repo b7d02cedc3d0 · live b7d02cedc3d0 — matches.
- modes-from-pentatonic-boxes: repo 805c4365aac7 · live 805c4365aac7 — matches.
- multetudes: repo 0c101aa7df29 · live 0c101aa7df29 — matches.
- tetrad-voice-leading: repo 4bf7690e75d6 · live 4bf7690e75d6 — matches.
- tetradetudes: repo 465e4e5defdc · live 465e4e5defdc — matches.
- triadetudes: repo 9ba42843b4d0 · live 9ba42843b4d0 — matches.

## 2026-09-06 — night 40: tetrad-voice-leading joins the family through the generator bridge; the generator-identity pin

- **What:** `generators/cycles_interactive.py` calls night 39's bridge (unchanged): the page gains
  the family's metronome card (its own clock) beside the notepad's pad and the practice log as a
  board below the stage; an adapter snapshots the key, scale, cycle, string group, bottom tone
  and step; the study's own code, subject and URL are untouched; the iframe wrapper verified in
  a browser after the change. Measured first: the generator already reproduced its page byte for
  byte. **The rider:** `tools/generator_identity.py` — each generator declares where its output is
  published, and check_site (locally and in CI, reportlab installed) runs every declared
  generator to scratch and asserts the published page is byte-identical, naming the remedy (fix
  upstream, re-ingest, never edit the page); proven to bite on one changed byte. The emitted
  `study.html` is ingested byte-identical.
- **Why:** Daniel, 260923 — "Yes — port it"; and the drift aac92a0 hid for two months because
  nothing asserted a generator still reproduces its page.

## 2026-09-06 — DEPLOYED: night 39 live — modes-from-pentatonic-boxes carries the cards, emitted by its generator; the other five unmoved; all six checked; written from the run

- record: run 34060785966 · success · commit d02787a · fetched 2026-09-06T21:27Z · 6/6 studies byte-identical · digest b6985bebe4e4
- Actions run 34060785966 green on `d02787a` — https://github.com/danieladamek/atetudes.com/actions/runs/34060785966 (created 2026-09-06T21:20:48Z, finished 2026-09-06T21:27:45Z).
- metronome: repo b7d02cedc3d0 · live b7d02cedc3d0 — matches.
- modes-from-pentatonic-boxes: repo 805c4365aac7 · live 805c4365aac7 — matches.
- multetudes: repo 0c101aa7df29 · live 0c101aa7df29 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 465e4e5defdc · live 465e4e5defdc — matches.
- triadetudes: repo 9ba42843b4d0 · live 9ba42843b4d0 — matches.

## 2026-09-06 — night 39: the generator bridge — modes-from-pentatonic-boxes carries the metronome card and the split notepad/log, emitted by its generator

- **What:** `generators/atetudes_bridge.py` reads engine/*.mjs and the hub cards and emits them
  inline in the hand-inline convention (import lines removed, `export ` stripped, one IIFE per
  module, byte-faithful), so a generator-emitted page is a carrier the census detects and every
  existing drift pin covers. `generators/modes_pent_interactive.py` calls it: the page gains the
  family's metronome card (first block; its slider is the map's tempo now, 15–300) beside the
  notepad's pad, and the practice log as a board below the map — the subject and the URL are
  untouched. The page joins NOTEPAD_HOSTS, METRONOME_HOSTS, GRAMMAR_HOSTS and the lexicon list.
  Found first and fixed: the generator had not reproduced its published page since a hand edit on
  2026-08-08 (`aac92a0`, 157 lines) — absorbed into the template and proven byte-identical before
  the bridge was added. The emitted `study.html` is ingested byte-identical.
- **Why:** Daniel, 260923 — "The generator inlines them"; the split notepad/log "in all".

## 2026-09-06 — DEPLOYED: night 38 live — one address family on tetradetudes and triadetudes, multetudes rebuilt; all six checked; written from the run

- record: run 34060339857 · success · commit 174e60e · fetched 2026-09-06T21:19Z · 6/6 studies byte-identical · digest 5bea98588b4b
- Actions run 34060339857 green on `174e60e` — https://github.com/danieladamek/atetudes.com/actions/runs/34060339857 (created 2026-09-06T21:12:17Z, finished 2026-09-06T21:19:14Z).
- metronome: repo b7d02cedc3d0 · live b7d02cedc3d0 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 0c101aa7df29 · live 0c101aa7df29 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 465e4e5defdc · live 465e4e5defdc — matches.
- triadetudes: repo 9ba42843b4d0 · live 9ba42843b4d0 — matches.

## 2026-09-06 — night 38: one address family — tetradetudes v0.6.0 and triadetudes v0.9.0 take multetudes' pattern (string numbers) and tones

- **What:** Daniel, 260923 — "123, 234, 345, 456 and tones R-3-5". The figure's PATTERN address is
  real string numbers on both surfaces (6-5-4-3 on tetradetudes' low set; 1-2-3 on E–B–G);
  H·M·L and "slots 1–4" retire from the faces. `engine/figure.mjs` derives the pattern material
  from the set; "slots" stays a saved-étude alias and a saved slot figure is migrated against its
  stored setIndex; triadetudes keeps H/M/L as a typed alias only and translates at its boundary
  to motion.mjs's pinned shape grammar. THE COST, not silent: a pattern names absolute strings, so
  a set change refuses a stale figure BY NAME ("string 6 carries nothing in this set (strings
  5-4-3-2)") and OFFERS the shift as a button, never applied by the change and never dropped —
  triadetudes' silent translation is gone. `engine/selection.mjs` orderBy is unchanged;
  multetudes is unchanged. drill.mjs's refusal sentence is the house one now. Proven on two real
  saved études from the shipped pages.
- **Why:** one address family, the instrument's own; Daniel's trade, made knowingly.

## 2026-09-06 — DEPLOYED: night 37 live — the unfretted reference offered on multetudes, both doors moved for rule 14; all six checked; written from the run

- record: run 34044195517 · success · commit 5a079da · fetched 2026-09-06T16:09Z · 6/6 studies byte-identical · digest 5add5d6f0570
- Actions run 34044195517 green on `5a079da` — https://github.com/danieladamek/atetudes.com/actions/runs/34044195517 (created 2026-09-06T16:02:53Z, finished 2026-09-06T16:09:44Z).
- metronome: repo b7d02cedc3d0 · live b7d02cedc3d0 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo d5ea1939909f · live d5ea1939909f — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo e8ee9cb8d244 · live e8ee9cb8d244 — matches.
- triadetudes: repo 17ea7c389b74 · live 17ea7c389b74 — matches.

## 2026-09-06 — night 37: the unfretted reference offered (U4), rule 14's two strings, the approach half verified under v1.4

- **What:** `engine/reference.mjs` — both reference strings in the set is a named OFFER now, not
  a refusal: the reference exists as a degree with nowhere to sit, and the neck draws its own mark
  (hollow dashed circle, degree colour) in the gutter below the strings, left of the nut, with the
  word "unfretted" beside it (Daniel's ruling on night 36's render); it claims no string, asserts
  no fret, and does not sound (the stringless bass is G11's exemption — a register entry watches
  it). `engine/figure.mjs` and `engine/selection.mjs` — two refusals reworded under rule 14 (name
  the mode and the value, never the caption; the reach's "at the window's edge" said only at the
  edge) plus a load assertion the new assertion caught. The approach half of CR-1 verified clause
  by clause on the artifact; the material's role guard pinned by name. multetudes and
  tetradetudes rebuilt; the hand-authored studies untouched.
- **Why:** Daniel's rulings 260928 (rule 14) and 261001 (U4).

## 2026-09-06 — DEPLOYED: night 36 live — Design Spec v1.4, the starburst on both doors, the hand-authored carriers re-inlined; all six checked; written from the run

- record: run 34023951203 · success · commit 900cda7 · fetched 2026-09-06T09:18Z · 6/6 studies byte-identical · digest 5351f6206549
- Actions run 34023951203 green on `900cda7` — https://github.com/danieladamek/atetudes.com/actions/runs/34023951203 (created 2026-09-06T09:11:38Z, finished 2026-09-06T09:18:53Z).
- metronome: repo b7d02cedc3d0 · live b7d02cedc3d0 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 2b3d340430ec · live 2b3d340430ec — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 4933d7340aac · live 4933d7340aac — matches.
- triadetudes: repo 17ea7c389b74 · live 17ea7c389b74 — matches.

## 2026-09-05 — night 36: the non-diatonic mark — Design Spec v1.4, the starburst, violet returns

- **What:** `docs/design-language-and-engine-spec.md` → v1.4 (Update Log 260930.1): chromaticity
  is SHAPE — a non-diatonic note draws as a starburst (eight points, inner radius 0.70), a
  diatonic note a circle; colour is the §2.1 colour of the degree the note alters, named by the
  letter of its spelling; the interior is the altered degree with its accidental; the v1.3 violet
  clause struck with its measurement. Rendered first at true size in all seven colours, filled
  and hollow, greyscale, the stacked case, the staff head (`notes/working/shots-260930/`); the
  two stop conditions (silver hollow vanishing, ink closing to a blob) did not fire at eight
  points. Code: `hub/marks.mjs` (the shape once), `engine/chord.mjs` `alteredDegree` (from the
  speller's letter), the neck's approach mark, the staff's and the score's cue heads, the
  sounding pulse's stroke — five violet sites retired; `VIOLET` stays exported, unused. The
  door-built studies (multetudes, tetradetudes) move; the hand-authored studies carry no
  approach mark and are untouched.
- **Why:** Daniel's ruling 260927–28 — hue alone is separable for no one who cannot read it.

## 2026-09-06 — DEPLOYED: night 35b live — subdivision in the core, all four apps moved (the two chart studies unmoved); all six checked; written from the run

- record: run 34010631539 · success · commit ad7e5b9 · fetched 2026-09-06T08:47Z · 6/6 studies byte-identical · digest a44632bfea43
- Actions run 34010631539 green on `ad7e5b9` — https://github.com/danieladamek/atetudes.com/actions/runs/34010631539 (created 2026-09-06T04:05:46Z, finished 2026-09-06T04:12:48Z).
- metronome: repo c9afa5eb3a8f · live c9afa5eb3a8f — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 7f305093e0ab · live 7f305093e0ab — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 10ca81c78ea1 · live 10ca81c78ea1 — matches.
- triadetudes: repo 72ba53ef2071 · live 72ba53ef2071 — matches.

## 2026-09-05 — night 35b: subdivision lives in the metronome core — all four apps click their 8ths, triplets and 16ths

- **What:** Daniel, 260929 — Subdivision did nothing on Multetudes and Tetradetudes. The door's
  card validated the value and discarded it; `engine/metronome.mjs` had `setBpm` and `setMeter`
  and no subdivision; the two hand-authored pages scheduled `SUB_OFFSETS` themselves. Now the
  core has it — `sub`, `setSub(n)` (a meaningless value refused by name), and `pump` emitting the
  sub events at SUB_OFFSETS' fractions of each beat (`sub: 1..k`; the beat grid, joins and bar
  lines untouched). `hub/modules/metronome-card.mjs` wires `subSel` as `bpmRange` and `meterSel`
  are wired, announces sub events on BEAT at the voice table's own level −1, and lights the lamp
  on beats only; the transport, the étude walk and the neck's pulse ignore sub events. Both
  hand-authored pages converged onto the core (their stored `clickSub` unchanged; the core
  schedules, the page voices) — `createMetroCore` re-inlined per definition. Doors rebuilt.
- **Proven by count, at the artifact:** 4/4 at 60 bpm, clicks per bar beats/8ths/triplets/16ths
  = 4/8/12/16 on multetudes, tetradetudes, the metronome study and triadetudes, offsets on the
  grid. Before: the doors clicked 4 whatever the select said.
- **Held by:** three new core tests; `hub/tests/decorative.test.mjs` — a predicate for the
  DECORATIVE control (a change/input handler that neither writes state nor calls anything),
  seen red on the old handler (41 handlers, 1 decorative) and green after (0); no other found.
- Not a stored-value change; no URL moved. Studies moved: all four apps; the two chart studies
  unmoved.

## 2026-09-05 — DEPLOYED: night 35 live — the metronome study (v1.5.0) and triadetudes (v0.8.14) re-housed onto the hub's cards, the other four unmoved; all six checked; written from the run

- record: run 33998706664 · success · commit efb5e60 · fetched 2026-09-05T23:35Z · 6/6 studies byte-identical · digest b5bfa657439c
- Actions run 33998706664 green on `efb5e60` — https://github.com/danieladamek/atetudes.com/actions/runs/33998706664 (created 2026-09-05T23:27:08Z, finished 2026-09-05T23:34:19Z).
- metronome: repo 4793e1343a7b · live 4793e1343a7b — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 82dcfbadceac · live 82dcfbadceac — matches.
- triadetudes: repo bab572c45008 · live bab572c45008 — matches.

## 2026-09-05 — night 35: the metronome study and triadetudes re-housed onto the hub's cards (the pad/log split in all)

- **What:** `static/studies/metronome/study.html` (v1.4.4 → **v1.5.0**) and
  `static/studies/triadetudes/study.html` (v0.8.13 → **v0.8.14**) now carry
  `hub/modules/notepad-card.mjs`'s markup and styles and `hub/modules/metronome-card.mjs`'s four
  row groups and styles VERBATIM, in the build's own assemblies — the metronome study with the
  pad part seated beside the metronome as the multetudes door seats it, the practice log a board
  below (its "Saved notes" card retired into it); triadetudes unseated, both columns in the board.
  Both gain the title field (the export's name, pre-populated, persisted), the per-capability
  message slots, an explicit Copy and palette mount (triadetudes' Copy was auto-appended — the
  loss `engine/notepad-surface.mjs`'s header cites), and the pad/log split. The surface's
  capability set is unchanged: six rendered before, six after. Stored data untouched (same
  storage keys, same schema); the metronome's default export filename is now
  `metronome-journal-<date>.atchart.md` (the family's one naming rule).
- **Why:** Daniel, 260923 — "we'll want to put the same split notepad/log in all including the
  metronome"; the approved epic *The shared app shell — converging the door on Triadetudes*.
- **How it is held:** host-conformance's new `§4.3 card carriers` pin — carriers detected, the
  card's bytes required verbatim in one of `hub/tools/parts.mjs`'s assemblies (moved out of
  build.mjs so a test can import it; every door rebuilt byte-identical). Red by mutation; bite m53.
  Carrier census identical before and after; OWED_DRIFT empty at both ends. Round trips, Copy and
  a reload proven in a real browser on both pages at 1280 and 390.
- The other four studies are untouched. Multetudes v0.5.6 stays the canon.

## 2026-09-05 — DEPLOYED: night 34 live — tetradetudes and triadetudes moved (the canon's words), the other four unmoved; all six checked; written from the run

- record: run 33982707799 · success · commit 5602ae9 · fetched 2026-09-05T18:08Z · 6/6 studies byte-identical · digest 6c8476647bda
- Actions run 33982707799 green on `5602ae9` — https://github.com/danieladamek/atetudes.com/actions/runs/33982707799 (created 2026-09-05T18:00:38Z, finished 2026-09-05T18:07:21Z).
- metronome: repo 47cd79f8adb2 · live 47cd79f8adb2 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 82dcfbadceac · live 82dcfbadceac — matches.
- triadetudes: repo df4404bee0a4 · live df4404bee0a4 — matches.

## 2026-09-06 — night 34: the vocabulary sweep — tetradetudes and triadetudes take multetudes' words

- **Canon is Multetudes for every word** (Daniel, 260923; "Centricity for sure across all"). The
  report in `notes/working/Multetudes build run 260928.md`. Multetudes itself is unchanged.
- **Renamed on tetradetudes and triadetudes (labels only, no stored value):** the key/scale card
  Harmony → **Centricity**; the caption Playback → **Movement** and its words Strum / Arpeggiated /
  Both → **strum / arpeggiate / both** (the values `strum`, `arpeggiated`, `both` untouched); the
  figure's alphabet caption Figure addresses / Motion follows → **The figure is**; the bass label
  "Hear the tetrads over a bass" / "Hear the triads over a bass (extension)" → **Bass / reference
  tone**; triadetudes' derived set label takes the family's en dash (E–B–G); the direction trap in
  one card reworded so each statement names what it orders (the set's label reads highest first;
  the slots count up from the low string) — no slot renumbered, no set reordered.
- **Kept, deliberately:** Both, Free, Build up / Break down (feature differences); Grip / Line
  (already the canon's case); the figure input alphabets (night 37); "Key" as a label on the two
  (the unnamed-selects ruling).
- **The lexicon** (`hub/lexicon.mjs`) gained the canon words and compares EXACTLY now — case is
  the canon's too; host-conformance green over all four shipped studies. notepad-card's CYCLE
  literal guarded like SETS (update the literal, do not import).
- **Studies moved:** tetradetudes (rebuilt, cmp-identical) and triadetudes (the hand-authored page).
- **Gates from their logs:** engine green · doors 18,756/0 (`hub/tests/out/doors-0905-0828.log`) · bite
  53/53 (`bite-0905-0834.log`) · hugo 0 · check_site with the record verify · served ritual on both
  renamed surfaces, both widths.

## 2026-09-05 — DEPLOYED: night 32 live — triadetudes moved (Strum), the other five unmoved; all six checked; written from the run

- record: run 33964864646 · success · commit 405048a · fetched 2026-09-05T12:09Z · 6/6 studies byte-identical · digest fe892ef293a2
- Actions run 33964864646 green on `405048a` — https://github.com/danieladamek/atetudes.com/actions/runs/33964864646 (created 2026-09-05T12:01:11Z, finished 2026-09-05T12:08:08Z).
- metronome: repo 47cd79f8adb2 · live 47cd79f8adb2 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 39a85617acc0 · live 39a85617acc0 — matches.
- triadetudes: repo da4c0468c257 · live da4c0468c257 — matches.

## 2026-09-05 — night 32: the floor, declared and asserted — the family's words as a fourth host list; Block → Strum reaches triadetudes

- **No door moved** (multetudes and tetradetudes builds byte-identical to the served copies);
  **triadetudes moves** (hand-authored). The report in `notes/working/Multetudes build run
  260926.md`.
- **The lexicon (item 1):** `hub/lexicon.mjs` states the family's control vocabulary once — meter,
  subdivision, voice, BPM, Vol, scale, placement (Grip/Line), playback (Strum) — Multetudes the
  reference (Daniel, 260923); a helper with no engine import, so scribe can reach it.
  `engine/tests/host-conformance.test.mjs` gains its fourth host list, asserting every word on the
  four shipped studies' own `<option>`s and segment buttons (and, where a door fills a control at
  mount, the literal the page ships). An unwired host fails naming the surface, the control, the
  expected word and the found word. Excluded, each with its reason and each a ruling for Daniel:
  arpeggiate/Arpeggiated, Both, the Playback/Movement caption, Key, Free, Build/Break, slots, the
  extension select, the notepad nouns (already a host list).
- **Block → Strum in triadetudes (item 2):** the segment's value and label, every branch on the
  stored value, the two hints, the notebook summary, and the restore — which now applies
  engine/figure.mjs's `playbackWord` alias (tetradetudes' own migration shape), inlined as one
  guarded line, so a saved étude carrying "block" still loads. Two engine tests that pinned the old
  word rewritten.
- **The SETS literal's guard (item 3):** host-conformance imports STRING_SETS and reads
  notepad-card's literal from source; unequal fails with "UPDATE THE LITERAL … do NOT import";
  proven biting through redrun (a lowercase e); shape-motion's docstring asserted too, with the
  reason. Reported, not fixed: notepad-card's CYCLE (the same pattern), FAMILY and SCALE (a
  lowercase register).
- **Gates from their logs:** engine 615/615 · doors 18,757/0 (`hub/tests/out/doors-0905-0655.log`; no
  door moved, bite not re-run) · hugo 0 · check_site with the record verify (5 checked) · served ritual
  on triadetudes, both widths.

## 2026-09-05 — DEPLOYED: v0.5.6 live — multetudes, tetradetudes, metronome and triadetudes moved; all six checked; written from the run

- record: run 33955281681 · success · commit d04029e · fetched 2026-09-05T08:35Z · 6/6 studies byte-identical · digest 0025a6f524b6
- Actions run 33955281681 green on `d04029e` — https://github.com/danieladamek/atetudes.com/actions/runs/33955281681 (created 2026-09-05T08:26:52Z, finished 2026-09-05T08:33:52Z).
- metronome: repo 47cd79f8adb2 · live 47cd79f8adb2 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 6dc7eba5a198 · live 6dc7eba5a198 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo 39a85617acc0 · live 39a85617acc0 — matches.
- triadetudes: repo 419c23b9b6f9 · live 419c23b9b6f9 — matches.

## 2026-09-05 — Multetudes v0.5.6: night 31, the speller and the reach

- **Source edition v0.5.6** (night 31; the report in `notes/working/Multetudes build run
  260925.md`; two engine laws ruled 260923).
- **The chromatic speller, rule C (item 1):** a chromatic note is spelled as the alteration of
  whichever diatonic neighbour needs the fewest accidentals, ties to the nearer, remaining ties to
  the parent collection's side — the relative major for harmonic and melodic minor (derived from
  the scale's own ♭3), the tonic's for major. The retired "keep the letter" law was resolveRoman's,
  correct for a degree and a category error for a pitch class with no degree; it spelled 55 double
  accidentals across the app's 432 spellings. Now one (D♭ harmonic minor). C harmonic minor reads
  `C Db D Eb E F Gb G Ab A Bb B`; D♭ replaces C♯ on the staff, D♭ G♭ E B♭ replace C♯ F♯ A♯ on the
  score. PITCH HONESTY verbatim and passing; the ±2 guard kept; resolveRoman untouched.
- **The approach reach (item 2):** an approach is placed relative to its target, may sit outside
  the window and is drawn there, but must lie within k frets of it — k the field's largest scale
  step, derived (harmonic minor's augmented second gives 3; major 2). No reachable position refuses
  by name on the face: "the approach +9 to the root sits 6 frets beyond the hand — the root is at
  fret 6, at the window's edge (frets 3–7), and the reach is 2". The window is required of every
  caller (four, each passing its own pos; a fitness test keeps a fifth honest); placeNear's tie
  rule reused, motion.mjs untouched.
- **Studies moved:** multetudes and tetradetudes (rebuilt); metronome and triadetudes
  (hand-authored, chord.mjs re-inlined, +1,541 bytes each). Shell 18,040 unchanged.
- **Gates from their logs:** engine green with the census · doors 18,757/0 (`hub/tests/out/doors-0904-2243.log`)
  · bite 52/53 (`bite-0904-2248.log`; m51, m52 bite) + m46 re-sited and biting alone (`bite-m46-0905-0315.log`) · hugo 0 ·
  check_site with the record verify · served ritual on all six studies, both widths.

## 2026-09-05 — DEPLOYED: v0.5.5 live — multetudes moved, the other five unmoved; written from the run

- record: run 33941582417 · success · commit b3f14b3 · fetched 2026-09-05T03:29Z · 6/6 studies byte-identical · digest ac72b6817dda
- Actions run 33941582417 green on `b3f14b3` — https://github.com/danieladamek/atetudes.com/actions/runs/33941582417 (created 2026-09-05T03:20:31Z, finished 2026-09-05T03:27:31Z).
- metronome: repo 3ec34d6a2d92 · live 3ec34d6a2d92 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo dfeb5070db1a · live dfeb5070db1a — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo e5649851a1bb · live e5649851a1bb — matches.
- triadetudes: repo f2eecb6ce637 · live f2eecb6ce637 — matches.

## 2026-09-04 — Multetudes v0.5.5: night 30, the board stops lying about what it placed

- **Source edition v0.5.5** (night 30; the report in `notes/working/Multetudes build run
  260924.md`; PO rulings 260922b, three of four rulings as one item; closes the 260909 complaint).
- **The engine (ruling 2):** while any role is capped, every-occurrence's leftover pass does not
  run — a doubled tone disguised the loss as a full grip; a silent string is the honest picture.
  On the Cmaj7 case (C major, strings 4–1, frets 0–3, R and 7 both only on string 2) the
  selection goes from `3@s4f2 5@s3f0 R@s2f1 5@s1f3` to `3@s4f2 R@s2f1 5@s1f3`, string 3 silent
  (the dispatch expected string 1: the matching's own 5 sits on string 1, the leftover was string
  3's). Proven on a corpus of 90,720 configurations: 87,024 uncapped byte-identical, 960 capped
  shed only leftovers. All-tones under Grip keeps its meaning (the stop condition pinned).
- **The board (rulings 1 and 3):** a capped loss goes on the window in Daniel's words — "missing
  7th — both R and 7 on string 2 — Line takes both" — with the collide derived and the escape
  resolvesAt; one-of-each draws its PARTIAL beside the verbatim refusal, the partial derived once
  in the engine so the neck, the staff, the keys, the readout and the walk agree. The message sits
  clear of the drawn notes and inside the neck at any window.
- **The captions (item 3):** `.fd-cap` from #B9B9BF (1.87:1) to the ramp's annotation gray
  (4.51:1 on the card ground by axe's measurement); the night-29 contrast exemption retired, so
  axe gates the captions at AA. No other text under 4.5:1 on any door.
- **Studies moved:** multetudes only. Shell 18,040 unchanged.
- **Gates from their logs:** engine 605/605 (a corpus of 90,720 selections: 87,024 uncapped
  byte-identical, 960 capped shed only leftovers) · doors 18,715/0 (`hub/tests/out/doors-0904-1737.log`)
  · bite 50/51 (`bite-0904-1743.log`; m49, m50 bite) + m27 re-aimed and biting alone
  (`bite-m27-0904-2208.log`) · hugo 0 · check_site 21 with the record verify (3 checked) · served ritual
  both widths, console clean.

## 2026-09-04 — DEPLOYED: v0.5.4 live — multetudes moved, the other five unmoved; written from the run

- record: run 33843923257 · success · commit f0f2c3d · fetched 2026-09-04T06:28Z · 6/6 studies byte-identical · digest 4aa05d877669
- Actions run 33843923257 green on `f0f2c3d` — https://github.com/danieladamek/atetudes.com/actions/runs/33843923257 (created 2026-09-04T06:20:00Z, finished 2026-09-04T06:27:01Z).
- metronome: repo 3ec34d6a2d92 · live 3ec34d6a2d92 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 5469123ca1e6 · live 5469123ca1e6 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo e5649851a1bb · live e5649851a1bb — matches.
- triadetudes: repo f2eecb6ce637 · live f2eecb6ce637 — matches.

## 2026-09-04 — Multetudes v0.5.4: night 29, axe-core joins the door locks; the set squares become controls

- **Source edition v0.5.4** (night 29; the report in `notes/working/Multetudes build run
  260923.md`; the item in `notes/Backlog/The set squares are not controls - a cursor is the whole
  affordance.md`).
- **The accessibility check (item 1):** axe-core 4.10.3 (MPL-2.0, vendored under
  `hub/tests/vendor/`, a local test dependency shipped in nothing) runs in the door locks on
  every door at 1280 and 390. The floor is WCAG 2 A and AA; the 260923 findings Daniel has not
  ruled on are exempt by rule and control id, named and counted per door in the gate line, and
  loud both ways (an unexempted violation fails; an exemption that matches nothing fails). The
  whole list before any change is in the report: multetudes 3 rules / 17 nodes under A/AA (four
  captions failing contrast, four unlabelled sliders, nine unnamed selects), tetradetudes 2 / 17,
  scribe and plain 2 / 5. Reported, not fixed — Daniel rules.
- **The set squares are controls (item 2):** each string-set square on the neck is a named
  button with a pressed state, a title, an enlarged hit target in the neck's own idiom, hover
  and focus in neutral ink (never a degree colour), and Enter/Space toggling; the bracket gutter
  beside them stays prose. The `set` caption is left as is, alternatives proposed.
- **The pairing, measured:** axe catches a square that loses its role (`aria-pressed` on a bare
  `g`); it cannot catch a lost name, because the numeral inside names a button from content —
  the door's own pin watches the name. bite m47 and m48 prove each.
- **Studies moved:** multetudes only (one module's markup and CSS). Shell 18,040 unchanged.
- **Gates from their logs:** doors 18,629/0 (`hub/tests/out/doors-0903-2114.log`, axe 0 failed on
  all eight door-width pairs, exemptions named) · bite 49/49 (`bite-0903-2120.log`) · engine 601/601 ·
  hugo 0 · check_site 21 with the record verify.

## 2026-09-04 — DEPLOYED: v0.5.3 live — multetudes moved, the other five unmoved; written from the run

- record: run 33826549185 · success · commit bf8318c · fetched 2026-09-04T01:46Z · 6/6 studies byte-identical · digest f5fa91230879
- Actions run 33826549185 green on `bf8318c` — https://github.com/danieladamek/atetudes.com/actions/runs/33826549185 (created 2026-09-04T01:38:41Z, finished 2026-09-04T01:45:22Z).
- metronome: repo 3ec34d6a2d92 · live 3ec34d6a2d92 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 2f55ffdd86e0 · live 2f55ffdd86e0 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo e5649851a1bb · live e5649851a1bb — matches.
- triadetudes: repo f2eecb6ce637 · live f2eecb6ce637 — matches.

## 2026-09-04 — Multetudes v0.5.3: night 28, the Key field wears its weight

- **Source edition v0.5.3** (night 28, a light night; the report in
  `notes/working/Multetudes build run 260922.md`; the item in `notes/Backlog/The Key field
  wears its weight - the Centricity card's touch-up.md`; Daniel's rulings 260921: bottom-aligned,
  the caption dropped).
- **The Centricity card's Key select** grows to 18px bold in the palette's red (the hue
  unchanged: colour is function, size and weight are the emphasis channel) and to about
  1.75× the height of Scale and Object, which do not move; the three fields share a bottom
  edge and the Key rises above it. The "Key" caption is gone — it named an appearance, and
  will not hold under a chromatic collection — and the select carries the card's own word as
  its accessible name (it had none before). The card stays 562×283 and 250×283.
- **The pin reversed, not dropped:** the 260918 "size untouched" claim now pins a RATIO band
  of 1.6–1.9 against the neighbours (never a pixel: CI renders a select 29px where this
  machine renders 30), the neighbours as an unmoved baseline, the shared bottom edge and the
  accessible name; the bold-red claim stands. Red-run through redrun: the ratio out of its band
  reddens the size pin alone.
- **Studies moved:** multetudes only. Noticed, not fixed: the card's three columns clip Object
  at 390px, before and after.
- **Gates from their logs:** doors 18,558/0 (`hub/tests/out/doors-0903-2032.log`; the red-run
  `doors-0903-1632-red-keyratio.log`, the size pin alone red) · bite 47/47 (`bite-0903-1643.log`) ·
  engine 601/601 · hugo 0 · check_site 21 with the record verify (1 checked) · served ritual both
  widths console clean · shell 18,040 unchanged.

## 2026-09-03 — DEPLOYED: night 27 live — no study moved; the first record written from the run

- record: run 33803981536 · success · commit 2025ba4 · fetched 2026-09-03T20:52Z · 6/6 studies byte-identical · digest e457c9b9ca6c
- Actions run 33803981536 green on `2025ba4` — https://github.com/danieladamek/atetudes.com/actions/runs/33803981536 (created 2026-09-03T20:44:09Z, finished 2026-09-03T20:51:21Z).
- metronome: repo 3ec34d6a2d92 · live 3ec34d6a2d92 — matches.
- modes-from-pentatonic-boxes: repo 59f73b76f87b · live 59f73b76f87b — matches.
- multetudes: repo 3ff21bf2b072 · live 3ff21bf2b072 — matches.
- tetrad-voice-leading: repo ce9df25cd930 · live ce9df25cd930 — matches.
- tetradetudes: repo e5649851a1bb · live e5649851a1bb — matches.
- triadetudes: repo f2eecb6ce637 · live f2eecb6ce637 — matches.

<!-- deploy records below this line predate tools/deploy_record.py (260921); records above it are written from the run -->

## 2026-09-03 — night 27: protection in the path — the build refuses an unbindable import, the pin-independence sweep, the deploy record written from the run

- **No study moved.** All four doors rebuild byte-identical to the bytes live as v0.5.2
  (the report in `notes/working/Multetudes build run 260921.md`).
- **The build refuses an import it cannot bind (item 1).** One import parser in
  hub/tools/resolve.mjs reads every import statement for the resolver's graph and the
  build's binds and blanks; any spelling other than `import { a, b } from "./x.mjs";` —
  a trailing comment, a comment inside the braces, a default, namespace or side-effect
  import — is refused by name with the file and the line. Until tonight a trailing comment
  built "successfully" and broke in the browser (twice). Unit tests in the door build gate
  prove the eight spellings refused and the tree's 170 reached imports accepted.
- **The pin-independence sweep (item 2).** Twenty-six pins around the four unifications
  examined by mutation: one vacuous (the readout's emptied-then-stepped pin could not catch
  a copier) rewritten to detach each box in turn; one gap (no pin read the palette's hexes
  off the artifact) filled with Design Spec §2.1's table on the neck's dots; four bite
  mutations added (m43 a copying readout, m44 the palette drifting by one hex digit, m45 a
  second tuning declared, m46 a flat key spelling sharp).
- **The deploy record is written from the run (item 3).** `tools/deploy_record.py emit
  <sha>` fetches the Actions run and the six live studies' bytes and prints the record's
  factual half with a digest; `verify` re-fetches every recorded run above the mechanism
  marker at the top of this file and is run by tools/check_site.py locally and in CI
  (GH_TOKEN added to the workflow's check step). A hand-typed record cannot pass the path.
- **Gates from their logs:** engine 601/601 · door build gate 7/7 · doors 18,537/0
  (`hub/tests/out/doors-0903-0935.log`) · bite 47/47 (`hub/tests/out/bite-0903-0940.log`) ·
  hugo 0 · check_site 21 with the record verify in its path · door bytes unmoved.

## 2026-09-03 — DEPLOYED: v0.5.2 live, all four moved studies spot-checked byte-identical

- Actions run 33729408189 green (full gates in CI, commit `5c54b54` on main; items 1+2 in
  `88be55b` before it). Every moved study's live shasum matches the repo byte-for-byte:
  multetudes 3ff21bf2b072 · tetradetudes e5649851a1bb · metronome 3ec34d6a2d92 · triadetudes
  f2eecb6ce637; all four wrappers answer 200; the multetudes blurb serves v0.5.2. Read from
  the run and the live bytes.

## 2026-09-02 — Multetudes v0.5.2: night 26, one rule applied twice — one tuning, one speller, and the readout on every étude representation

- **Source edition v0.5.2** (night 26; the report in `notes/working/Multetudes build run
  260920.md`; the item in `notes/Backlog/The tuning is stated twice - one OPEN_MIDI, derived,
  exported once.md`). Standing rule 6 — never hand-maintain a list the code can compute —
  applied twice in the tetrad path, then the harmonic readout shared as one component.
- **One OPEN_MIDI (item 1):** the tuning is declared once, derived from its named rule in
  `engine/field.mjs`; `engine/tetrad-sequence.mjs` no longer states the six numbers and
  imports the one; every consumer (audio-card, score-board, fretboard-stage and three tests)
  repoints. The test that pinned the two copies EQUAL now pins that ONE declaration exists,
  and the door gate reads the same off every built page's bytes. Nothing visible changed:
  every board's SVG byte-identical and every door pixel-identical at 1280 and 390.
- **One chromatic speller (item 2):** `chromaticSpeller(key, scale)` lives in
  `engine/chord.mjs` beside LETTER_PC and resolveRoman's law (keep the letter, move the
  accidental, refuse past ±2); score-board's and staff-board's copies are gone. Flatness is
  read from the key signature, so the hand-kept `|| key === "F"` falls out unsaid. The two
  copies shared a defect (letter + one accidental drew a wrong pitch beside an altered
  degree); fixed at the owner and pinned as pitch honesty over every key and scale. Reading
  the scale's own collection was measured to change three minor keys and was NOT shipped —
  Daniel's ruling.
- **Two more palette copies retired on the way:** fretboard-stage's violet literal (a real
  copy, mounted in tetradetudes) and keys-board's whole degree table (a sixth copy night 24's
  sweep missed).
- **The readout on every étude representation (item 3):** the étude end to end and the keys
  now carry the harmonic readout in their headers, as the neck does — ONE component
  (`hub/readout.mjs`, mini.mjs's shape), three instances, each deriving the bar's chord and
  mode from the bus itself; pinned by emptying all three boxes and stepping the bar. The two
  boards' mini transports move into the header row (they were absolutely positioned over the
  new box at phone width); at phone width the box shares the mini's row and the neck keeps
  its single row. The grammar is the page's (three boards render it) and ships from the build half of
  the shell for exactly the doors that reach the helper; shell.mjs stays at 18,040 bytes.
- **Studies moved:** multetudes and tetradetudes (rebuilt, cmp-identical); metronome and
  triadetudes (hand-authored; chord.mjs re-inlined verbatim, +2,666 bytes each).
- **Gates from their logs:** engine 601/601 · doors 18,533/0 (`hub/tests/out/doors-0903-0227.log`)
  · red-run: the inverted flatness reds exactly the two F-major pins (`doors-0902-2226-red-speller.log`)
  · bite 42/43 (`bite-0902-2258.log`) + m10 re-sited to the neck's dots and biting alone
  (`bite-m10-0903-0233.log`) · hugo 0 · check_site 21 · served ritual over http, five pages, two
  widths, console clean · shell.mjs 18,040 unchanged.

## 2026-09-02 — DEPLOYED: v0.5.1 live, multetudes spot-checked byte-identical, the other three unmoved

- Actions run 33709899718 green (full gates in CI, commit `e24b3fc` on main, the work in
  `b4d9087`). The live multetudes shasum matches the repo byte-for-byte: ce4fa5191acf (was
  bb670646c099); tetradetudes 55ff32a66a09 · metronome bb1d4196dd35 · triadetudes 9682210722a3
  unchanged and still matching; all four wrappers answer 200; the multetudes blurb serves
  v0.5.1. Read from the run and the live bytes, not from the push's word — the first push
  from the night branch moved nothing (the run note has it).

## 2026-09-02 — Multetudes v0.5.1: night 25, the layout pass and the prose trim — the readout into the neck's header; the readout says what is, the hint says why not

- **Source edition v0.5.1** (night 25; the report in `notes/working/Multetudes build run
  260919.md`; the rulings in `notes/working/Multetudes PO rulings 260919 — the neck card's
  layout pass.md`). No engine change, no new derivation, no new module.
- **The readout into the header (item 1):** the harmonic readout box (`● Bbmaj7 — Bb Ionian`)
  leaves the clock row for the neck card's own header, immediately after ON THE NECK, before
  a spacer; ⓘ and ▾ keep the right edge. One line at every width; under a long name at phone
  width the ellipsis eats the mode and the chord survives whole (pinned at 360px, where it
  actually clips). The shell is untouched (18,040 bytes). The old geometry pins (level with
  Repeat, above the sliders) are rewritten to the new claims, not deleted.
- **The clock closes ranks (item 2):** transport · repeat · bar split · bpm · metronome,
  contiguous, in that order.
- **The prose split (item 3):** THE READOUT SAYS WHAT IS; THE HINT SAYS WHY NOT, AND WHAT YOU
  CAN DO. The under-neck hint drops every state clause the readout already narrated (the key
  and field, the strings, the window, the take and shape, the reference's seat) and the
  Placement reason its own cap has carried since night 23; it keeps the refusals, the forced
  follow, the silent reference and the affordance. Three facts the readout never carried
  MOVED there in its voice rather than vanishing: the figure ("figure 2 steps (tones, with
  approaches)"), the field's own count ("the whole field, 57 notes") and the take word
  ("grip, one of each" / "every occurrence the grip allows"). The neck's whole narration goes
  from 123 words to 93 with no fact lost; the ordinary hint is one sentence. 22 door pins
  re-sited from the hint to the readout with dated reasons.
- **The centre named (item 4):** the figure's approach sentence reads "approached from the
  key's ♭3" (or "the centre's ♭3" when the field is re-rooted) — motion's grammar untouched;
  the readout re-addresses the degree item. Alternatives proposed in the report.
- **Studies moved:** multetudes only (638,604 bytes, cmp-identical build → static → public);
  tetradetudes, metronome, triadetudes unmoved (cmp).
- **Gates from their logs:** engine 596/596 · doors 18,645/0 (`hub/tests/out/doors-0902-2134.log`,
  up 65 from 18,580) · hugo 0 · check_site 21 · served ritual over http, both widths,
  console clean · bite 41/43 in the full run (`bite-0902-1733.log`) and the two re-run alone
  both bite (`bite-m10m27-0902-2139.log`) — m10 had exposed a pin re-sited to the wrong face,
  corrected (the run note has it).
- **Noticed, not fixed:** `fretboard-stage.mjs:420` carries a raw violet literal — the module
  is not mounted in Multetudes (a tetradetudes-door matter, registered); the neck SVG renders
  at 150×30 at 390px in v0.5.0 and v0.5.1 alike (pre-existing).

## 2026-09-02 — DEPLOYED: v0.5.0 live, all four moved studies spot-checked byte-identical

- Actions run 33678678808 green (full gates in CI, commit `f6df323`, with the palette export `636e4d7`
  before it). Every moved study's live shasum matches the repo byte-for-byte: multetudes
  bb670646c099 · tetradetudes 55ff32a66a09 · metronome bb1d4196dd35 · triadetudes 9682210722a3;
  all four wrappers answer 200; the multetudes blurb serves v0.5.0. The approach note is live.

## 2026-09-02 — Multetudes v0.5.0: night 24, the approach note — Design Spec §2.6 on the neck; the degree dot; the nearest reference

- **Source edition v0.5.0** (night 24; the report in `notes/working/Multetudes build run
  260918b.md`; the ruling in `notes/specs/multetudes-doctrine-CR1-chromatic-roles.md`; the
  marks in `docs/design-language-and-engine-spec.md` §2.6, ratified 2026-08-10).
- **The approach note (item 1):** a figure carrying `( … )[ … ]` under the tones address —
  `(b3)[3]`, `(-s)[3]`, `(-1,+2)[R]` — now parses through the motion grammar and draws per
  §2.6: 0.6 of the host radius, hollow; violet when chromatic, the degree colour when diatonic;
  no ring, no label; a slur to the target in the annotation gray, under the dots; engraved on
  the staff as cue-size heads. Drawn while the figure is live; the ordinary pulse on play.
  The refusal "the field's rendering law for off-field notes is undecided" is answered: an
  off-field note is legal only as a role-carrying approach, and the guards name the missing
  role (register 34).
- **The degree dot (item 2):** the chord's root degree as a filled dot beside its name in the
  readout box and on every chip; selection on outline + fill; `--red` means the key and
  nothing else (register 35). The palette is stated once in `hub/palette.mjs` (five hand
  copies retired; rendering proven identical).
- **The reference picks the nearest note (item 3):** across both free strings, string 6 the
  tiebreak only; the doctrine sentence rewritten; the stretch flag means what it says.
- **Deferred, watched:** chromatic chord tones (role A) until the v1.4 Spec amendment.
- **Studies moved:** multetudes (634,365 bytes, cmp-identical) · tetradetudes (449,042,
  cmp-identical — the palette, the strip's selection ink, motion's exported names) · metronome
  (165,289) and triadetudes (342,000), hand-authored, `motion.mjs` re-inlined verbatim.
  OWED_DRIFT stays EMPTY. The shell did not move (18,040).
- Verified: engine 596/596 · four-door gate 18,580/0 (`hub/tests/out/doors-0902-1155.log`) · hub tests 4/4 · family floor
  20 surfaces 13/7-exempt/0 · bite 42/42 (`hub/tests/out/bite-0902-1201.log`; m40 and m41, the two colour branches, both bit) · hugo exit 0 · check_site 21 pages · the ritual on all
  four moved studies at 1380px and 390px on the served build, zero console errors.

## 2026-09-02 — DEPLOYED: v0.4.3 live (second run), the one moved study spot-checked byte-identical

- Actions run 33652997145 green (full gates in CI, commit `467a157` — the night's commit `6e00fce`
  plus one pin rewritten). The live multetudes study's shasum matches the repo byte-for-byte
  (e3b47200207d) and its blurb serves v0.4.3; tetradetudes, metronome and triadetudes are
  byte-identical to the repo as before; all four wrappers answer 200. The first run's failure
  and its cause are recorded in the entry below, corrected in place.

## 2026-09-02 — DEPLOYED: v0.4.3 live, the one moved study spot-checked

- **CORRECTION (the record above was written before the run was read — wrong, and left here
  struck through in words rather than deleted):** Actions run 33651192864 FAILED at the door
  gate — one pin of mine asserted the key select's height as an absolute 30 px, and CI's Linux
  Chromium renders it 29 px (a platform pixel, not a size change); the deploy job was skipped
  and the site kept serving v0.4.2. The pin now makes the relative claim (the same font and
  height as the card's neighbour selects), proven locally before the re-push; the deploy that
  actually landed is recorded in the entry above this one.

## 2026-09-02 — Multetudes v0.4.3: night 23, the light night — the key in red, the harmonic readout up and always on

- **Source edition v0.4.3** (night 23; the report in `notes/working/Multetudes build run
  260918.md`; the rulings in `notes/working/Multetudes PO rulings 260918 — the v0.4.2 review,
  the harmonic readout.md`). Two UI items, one note; no engine change, no carried module.
- **The Key selector reads in bold red** — the degree palette's own R (the shell's `--red`),
  because the key IS the root and the legend's law ("colour = function against the key") now
  holds at its origin. The card's proportions are unchanged (measured 562×283 / 250×283).
- **The harmonic readout** moved up beside Repeat, boxed, larger, bold, above the sliders, and
  reads the chord AND its mode — `Bbmaj7 — Bb Ionian` — for EVERY object (register 33: night
  22's gate on the mode lifted; nothing new computed, something existing no longer withheld).
  Daniel's mockup as drawn (the chord name in red) is what ships; the degree-dot form (b) is
  prototyped and screenshotted beside it for his choice (`notes/working/shots-260918/`).
- **Captured, not built:** the non-diatonic-collections backlog item now carries its
  motivating case (blues and rhythm changes under a key/scale that cannot supply their chords).
- **One study moved:** multetudes, republished cmp-identical (614,386 bytes, was 610,575). The
  shell did not move (18,040); plain, scribe, tetradetudes byte-identical; the hand-authored
  studies untouched. OWED_DRIFT stays EMPTY.
- Verified: engine 589/589 · four-door gate 18,296/0 (`hub/tests/out/doors-0902-0740.log`) · hub tests 4/4 · family floor
  20 surfaces 13/7-exempt/0 · bite 40/40 (`hub/tests/out/bite-0902-0745.log`) · hugo exit 0 · check_site 21 pages · the ritual at 1380px
  and 390px on the served build, the readout and the key exercised, zero console errors.

## 2026-09-02 — DEPLOYED: v0.4.2 live, all four moved studies spot-checked; the landing page delisting live

- Actions run 33600470502 green (full gates in CI, commit `8740c3f`, which carries Daniel's delisting
  `cff477f` and night 22's item-0 commit `5e7c8e1`). Every moved study's live shasum matches the
  repo byte-for-byte: multetudes 40048453622d · tetradetudes 4f08c4642f8f · metronome
  4d0286872a93 · triadetudes 8961724a8894; all four wrappers answer 200; the multetudes blurb
  serves v0.4.2. The landing page's CARD GRID no longer carries Triadetudes or Tetradetudes (four cards remain); their URLs serve — and the theme's sidebar navigation still enumerates every study page, the two included, because Hextra builds that list from the content tree, not from the cards (measured at the built page; a sidebar delisting would be a theme/front-matter change, not made).
  Daniel's v0.4.0 review is complete on the site.

## 2026-09-01 — Multetudes v0.4.2: night 22, the tones and the neck — Daniel's v0.4.0 review completed; four studies move

- **Source edition v0.4.2** (night 22; the full report in `notes/working/Multetudes build run
  260917.md`; the rulings in `notes/working/Multetudes PO rulings 260917 — night 21's open
  points.md` and `… PO finding 260917 — the title describes the pad.md`).
- **The notepad, on every carrier (item 0, committed first):** THE TITLE DESCRIBES WHAT IS IN THE
  PAD — restore fills it with the entry's name, save empties the pad and resets it to the dated
  default, so a stale name can no longer misfile the next note; the restore confirm now appears
  in the row that was pressed (it was displaced, not silent); Clear and Restore ask only over
  DIRTY text — a just-restored note asks nothing (register 30: shipped behaviour changed).
- **Multetudes' Centricity and neck:**
  - **Tone selection for every stacked object** (item 1) — the Tones field, in the figure's own
    notation (R,3,5,7), parsed by the figure's own parser: Triad picks three, Tetrad four, the
    extensions their depth's worth, fewer is legitimate, a tone the object cannot hold refuses by
    name. The dyad's pair menu is gone into it. **Shell is a preset of it** (item 2): choosing
    Shell fills R,3,7 visibly.
  - **The bass defaults to the root** and is chosen from the tones the object actually holds,
    with a 3rd below and a 5th below kept and explained (item 3); at boot the neck now draws the
    root under the B♭ block and the readout names the stack over it.
  - **The Centricity bass window is closed** (item 4, register 31) — the control lives under the
    neck beside the mixer; the centre picker stays on the card in scale mode.
  - **Each passing chord names its mode** beside `voice` under the neck (item 5), derived from the
    scale's own mode table.
  - **Row collapse** (6a): a card's chevron collapses its row, and its title says so —
    "collapse this row: Metronome and Notepad". `hub/shell.mjs` moved for the third time
    (18,040 bytes); every door republished with it.
- **Recorded, not built:** the centre stays in Centricity and the object keeps the name "Scale
  or mode" (register 32 carries Daniel's reversal and its reason); the mechanism that makes an
  unsnapshotted red-run impossible or loud is PROPOSED in the report (item 7).
- **Four studies moved:** multetudes (610,575 bytes) and tetradetudes (445,614) republished
  cmp-identical; metronome (164,086) and triadetudes (340,797) re-inlined verbatim
  (`notepad-surface`). OWED_DRIFT stayed EMPTY.
- Verified: engine 589/589 · four-door gate 18,222/0 (`hub/tests/out/doors-0901-2229.log`) · hub tests 4/4 · family floor
  20 surfaces 13/7-exempt/0 · bite 39/40 (`hub/tests/out/bite-0901-2236.log`) + m38 re-aimed and proven alone (`hub/tests/out/bite-m38-0902-0136.log`) — all forty behaviours · hugo exit 0 · check_site 21 pages · the ritual on ALL FOUR
  moved studies at 1380px and 390px on the served build, exercised, zero console errors.
- The harness: 56 text-addressed seg clicks re-aimed by attribute BEFORE any edit (6b); the
  build and the gate print bytes beside the kB (6d).

## 2026-09-01 — Landing page: Triadetudes and Tetradetudes delisted (URLs stay live)

- Daniel removed the two cards from `content/_index.md` — a DELISTING only. The study pages
  and their wrappers are untouched and keep serving at `/studies/triadetudes/` and
  `/studies/tetradetudes/` (published URLs are permanent); the site's link check still walks
  them. Committed on its own, apart from night 22's work.

## 2026-09-01 — DEPLOYED: v0.4.1 live, all four moved studies spot-checked

- Actions run 33580933446 green (full gates in CI, commit `5164f4a`). Every moved study's live shasum
  matches the repo byte-for-byte: multetudes 8da4534b4a4f · tetradetudes 3376da62ef23 ·
  metronome b66e5e39b18d · triadetudes feb69187bda6; all four wrappers answer 200; the
  multetudes page's blurb serves v0.4.1. Night 21 is live; night 22 (the tones and the neck)
  is next.

## 2026-09-01 — Multetudes v0.4.1: night 21, the notepad — three of Daniel's v0.4.0 findings land; four studies move

- **Source edition v0.4.1** (night 21; the full report in `notes/working/Multetudes build run
  260916.md`; the rulings in `notes/working/Multetudes PO rulings 260916 — the v0.4.0 review,
  all ten.md`). The first of two nights: the notepad and the shell. The shell did NOT move
  (`hub/shell.mjs` 16,401 bytes, unchanged); item 4, row collapse, was measured and PROPOSED.
- **What changed on every notepad face** (the shared surface, so every carrier):
  - **Restore never silently overwrites the pad** (item 1, the live defect — Daniel lost work to
    it). Unsaved pad text now asks through Clear's own row, worded for restoring: *Save and
    restore · Discard and restore · keep writing*. An empty pad restores at once, as before.
  - **The title field is real** (item 2): pre-populated with `multetudes journal — <date>` (the
    export convention Daniel approved, in the placeholder's format), editable, and the single
    source of the name for the export file AND each entry filed while it stands. **An untouched
    field writes exactly v0.4.0's file name** — `multetudes-journal-<date>.atchart.md`, pinned
    as an exact equality. New entries lead with their name; the derived summary follows.
  - **Every practice-log entry exports on its own** (item 3), named from its title, through the
    one download path; success and refusal both speak in the row.
- **Four studies moved, and why:**
  - **multetudes** — republished cmp-identical (589,642 bytes, was 579,495): the three items
    above and the v0.4.1 note.
  - **tetradetudes** — republished cmp-identical (439,420 bytes, was 429,273): carries the same
    surface; wears v0.4.1 with a note saying nothing of its own changed.
  - **metronome** (159,804, was 151,984) and **triadetudes** (336,515, was 328,695) — the
    hand-authored studies: `notepad-surface` re-inlined verbatim. Both gain the restore guard
    and the row export; neither has a title field, so their entries file exactly as before.
    OWED_DRIFT stayed EMPTY — re-inlined the same hour, nothing recorded, nothing re-opened.
- **The harness re-aimed by role** (rule 12): five text/glyph lookups in the door gate
  re-aimed to `data-cap`/`data-intent`; 57 text-addressed seg-button clicks reported for
  night 22 with the attribute each already carries.
- Verified: engine 576/576 (570 at the open; six new pins, each shown red first through
  `redrun.py`) · four-door gate 17,818/0 (`hub/tests/out/doors-0901-1749.log`) · hub tests ·
  family floor 20 surfaces 13/7-exempt/0 · bite 38/38 (`hub/tests/out/bite-0901-1755.log`, m37 in) · hugo exit 0 · check_site 21 pages ·
  the ritual on ALL FOUR moved studies at 1380px and 390px on the served build, the new
  behaviour exercised, zero console errors on all eight loads.

## 2026-09-01 — DEPLOYED: v0.4.0 live, all four moved studies spot-checked

- Actions run 33552618431 green (full gates in CI). Every moved study's live shasum
  matches the repo byte-for-byte: multetudes 2170d2a034ce · tetradetudes f175cb409a31 ·
  metronome 2b2288fb69d7 · triadetudes d9664d89350d; all four wrappers answer 200; the
  multetudes page serves v0.4.0. The reviewed baseline is live.

## 2026-09-01 — v0.4.0, THE STABLE PASS: the beta reconciliation — four studies move

- **Source edition v0.4.0** (night 20; Update Log 260915.1; the full report in the night's
  working note). The reconciled family baseline: **OWED_DRIFT is EMPTY** — the debt this
  version's name depends on is actually gone.
- **Four studies moved, and why:**
  - **multetudes** — republished cmp-identical (579,495 bytes): the night's fixes (the CC-1
    audit's hcRef paint fix), the honest-unnamed symbol sentence, and the family changes below.
  - **tetradetudes** — republished cmp-identical (429,273 bytes) for the first time since
    260830: clears the standing 517-byte marker drift AND the accumulated owed drift
    (figure, voices, notepad, notepad-surface).
  - **metronome** and **triadetudes** — the hand-authored studies: `notepad` and
    `notepad-surface` re-inlined verbatim (the four OWED_DRIFT entries removed as each
    module landed); both exercised in-browser.
- **The house skin is v0.9's** (register entry 3, direction 2026-08-28, RESOLVED tonight):
  white ground, #FAFAFB cards with #E6E6EA edges, the system font stack, the 17px title —
  one shell change, every door republished with it.
- **A live sentence changed on every notepad face**: the privacy promise now reads
  "Your notes stay on this computer — nothing is uploaded…" (same guarantee, a player's
  words; was "the file is the handoff channel: nothing leaves this machine"). The notepad's
  chart refusal says "block" where it said "fence". The doors' page `<title>` reads
  "· At-Etudes" (was "— At-Etudes hub door" — our word, not a visitor's).
- Verified: engine 570/570 · four-door gate 17,747/0 · family floor 20 surfaces 13/7-exempt/0 ·
  bite 37/37 (hub/tests/out/bite-0901-1215.log) · hugo exit 0 · check_site 21 pages · the ritual on ALL FOUR moved studies at
  1380px and 390px, exercised, zero console errors.

## 2026-08-31 — DEPLOYED: Multetudes v0.3.0 live

- Actions run 33465344361 green (full gates in CI); the live study's shasum matches the
  repo byte-for-byte (57324cd6a079), serving v0.3.0; the wrapper answers 200.

## 2026-08-31 — Multetudes v0.3.0: centricity — the centre's source, and the stacks past four

- **Source edition v0.3.0** (night 19; Update Log 260914.1, the full report in the night's
  working note). `static/studies/multetudes/study.html` refreshed byte-identical to the door
  build (cmp-asserted, 576,214 bytes; v0.2.1 was 561,552 — +14,662).
- **A live page's visible vocabulary changed, twice.** The **Harmony card is now CENTRICITY**
  (register 27, ruled — the card defines the material and its organising centre; harmony is
  Progression's). And the centre control now names its **source**: *fixed* (a pedal under the
  moving chords) or *follows the changes* (each bar re-centres) — register 26, resolving the
  fixed-centre/moving-progression contradiction raised on the v0.2.0+centre build.
- The harmony menu gains **9th, 11th and 13th chords**; where the strings cannot carry the
  stack, the grip drops tones by a named rule and the face SAYS which ("the 5, 11, 9 dropped
  by the grip rule — 4 slots carry R 3 7 13"); register 28, omission order proposed.
- The notepad **title now persists** with the pad across reloads (ruled, overruling v0.9).
- Verified: engine 570/570 · four-door gate 17,722/0 · bite 37/37
  (hub/tests/out/bite-0831-1926.log) · hugo exit 0 · check_site 21 pages · the ritual at
  1380px and 390px with the night's changes exercised, zero console errors (wrapper verified
  over http).

## 2026-08-31 — DEPLOYED: Multetudes v0.2.1 live

- Pages run 33448510918 green; the live study.html shasum-identical to the committed copy
  (d00fc8988e39), serving v0.2.1.

## 2026-08-31 — Multetudes v0.2.1: the centre works; the notepad has its title back

- **Source edition v0.2.1** (night 18; Update Log 260913b.1, the full report in the night's
  note). On the page: scale mode's CENTRE now works — the bass places against it (neck,
  keys, staff, and the sound), figures address degrees from it (R-3-5-7 up to the 9/11/13
  compounds), movement returns once a figure resolves, and Placement alone stays off with
  its reason on its own cap. The mixer sliders sit level with what they govern. The
  notepad's title field is back in the card's top bar — type a title and the export is
  named by it — via the shell's first header slot in seventeen nights
  (**hub/shell.mjs 15,279 → 16,037**, reported, not absorbed). The neck's pulse ring now
  survives shared-pitch rebuilds (the keys' livePulses idiom, ported).
- Bite **37/37** from `hub/tests/out/bite-0831-1516.log` — the first night whose bite line
  has a durable log behind it (item 0: line-buffered --log, SIGTERM-proven clean restore).
- Verified per the ritual: hugo exit read properly · check_site 21 pages · both widths with
  the night's changes exercised, zero console errors · the study refreshed by plain copy,
  cmp-identical post-harness · live spot-check after deploy recorded below.

## 2026-08-31 — DEPLOYED: Multetudes v0.2.0 live, card restored

- `4b7d1ab` deployed (Pages run 33426572489 green, build 5m31s with the full gate in CI).
  Live spot-checks: `/`, the wrapper and the standalone all answer 200; the live study.html
  is **shasum-identical** to the committed copy (a6dd99fce99e) and serves v0.2.0; the
  landing card is back on `/`. Bite 37/37 from its log before the merge; the byte deltas in
  the night-17 report were measured from the post-harness builds (the mid-harness read was
  m3's artifact and went in the bin).

## 2026-08-31 — Multetudes v0.2.0: the interface pass (the wireframe lands), card restored

- **Source edition v0.2.0** (hub door, Update Log 260913.1; the night-17 report has the full
  story). The published study refreshed by plain copy, `cmp`-identical to the build. What
  changed on the page: Take is the neck rail's **all tones** checkbox beside Placement (D8 —
  the take value unchanged, pinned); Harmony reads Key | Scale | Object in one row; the
  movement buttons speak the ruled words **strum / arpeggiate** (and the engine renamed with
  them — one word, one meaning, register 24); the under-neck block carries bpm and the
  Bass/reference as second views beside the transport mini and the new **🔁 repeat** (loops
  the current bar); the chips show the roman AND the derived slash spelling when a reference
  changes it.
- **The landing card returns** — the 260911 ruling was live-unlisted *until the interface
  pass lands*; it landed tonight, so the card is back at `/`, same thumbnail asset.
- Verified per the ritual: hugo exit read properly (the lesson stands) · check_site 21
  pages · both widths rendered with zero console errors · the changed controls EXERCISED on
  the served page (repeat presses, bpm drives the metronome card, the checkbox switches the
  take) · live URL spot-checked after deploy, recorded below.

## 2026-08-31 — CORRECTION: the Multetudes landing card comes down (the URL stays live)

- The 260911 ruling was **live URL, unlisted, until the interface pass lands** — the publish
  added the card anyway: a ruling overwritten by the work rather than by a decision. The card
  is removed from `/`; the wrapper page and `static/studies/multetudes/study.html` are
  untouched (the URL is permanent and stays live), and the thumbnail stays on disk
  (`assets/cards/multetudes.png` — deleting published assets needs approval, and it will be
  wanted again). **The card goes back up when the interface pass ships — possibly the same
  night.** A correction, not a deletion.

## 2026-08-31 — DEPLOYED: Multetudes v0.1.0 live

- `9d5a468` deployed (Pages run 33387299249 green: build 5m10s with the full door-lock suite
  now running in CI, deploy 8s). Live spot-checks: `/studies/multetudes/`, the standalone
  `study.html`, the card PNG and `/` all answer 200; the live study.html is
  **shasum-identical** to the committed file (75677294230a); the landing page references the
  new card; the wrapper renders the door at v0.1.0 over the live URL, inspected in a real
  browser.
- The first deploy attempt (`d1e54dd`) FAILED in CI and the failure was a find: the door
  gate's v0.9 oracle lived in the gitignored vault, so the runner that decides deploys could
  not run the comparison — doctrine rule 2's silent skip, caught by the deploy gate itself.
  A byte-identical copy now ships at `hub/tests/oracles/multetudes-v0.9.html` and the gate
  points there; the vault file remains the working home.

## 2026-08-31 — Multetudes v0.1.0 published: atetudes.com/studies/multetudes/

- **The first public edition of the Multetudes door** — source edition v0.1.0
  (hub/doors/multetudes.door.mjs, built by hub/tools/build.mjs; Update Log 260911.1 and the
  sixteen build-night reports behind it). The built page is copied **byte-identical** to
  `static/studies/multetudes/study.html` (asserted by `cmp` at ingest); the wrapper page
  `content/studies/multetudes.md` (`layout: study`) serves the permanent URL with the site
  navbar over the full-viewport iframe and the "Open standalone" link. The door's footer
  line "Not a published study" retired with the publish — true until this build, false the
  moment the file landed.
- **The census took the study as a first-class carrier**: engine/tests/_family.mjs and
  host-conformance.test.mjs gained multetudes as an app (engine suite 552 → 558, the derived
  no-drift pin green against the byte-identical copy); tools/family_floor.py now walks 20
  surfaces, 13 passing. The host-conformance nouns entry corrected to `item: "note"` — the
  door's shipped word (D12), not the pre-260911 "entry".
- **The landing card** joined `/` between Tetradetudes and Modes, its thumbnail captured by
  `tools/capture_cards.py` — the tool extended with `cap_multetudes` at the RATIFIED BOOT
  (the note-for-note gate-pinned block: Bb, frets 3–7, bar 1 of 8), asserted by the door's
  own readout before capture; frame choice is the session's, pending Daniel's pick. All five
  cards recaptured through the tool (the four existing frames still reachable); 95 kB for
  the new card, 237 kB total, within budget.
- **One defect caught at the gate's own doctrine**: the wrapper's unquoted YAML summary
  broke the whole hugo build — and the first "green" was false (the exit code read off a
  pipeline's `head`, not hugo; `public/` was ten days stale and check_site had blessed the
  old site). Summary quoted, exit read properly, 21 pages checked, all links resolve.
- Also riding: Daniel's `.gitignore` tidy (.bevel/.vscode/scratch pad) and his welcome-post
  edit ("The Metro Journal"). Note: the welcome post still says "the three below" — with
  Multetudes published that sentence is due an edit, left for Daniel (his authored prose).
- Verified per the ritual: hugo exit 0 · tools/check_site.py 21 pages, all internal links
  resolve · wrapper, landing, blog and standalone rendered at 1380px and 390px with zero
  console errors · the standalone boots its pinned block offline-style over file:// and
  http alike. Live spot-check after deploy recorded below the push.

## 2026-08-21 — DEPLOYED: the four card thumbnails live

- `579a99e` deployed alone (the dispatch's four piggyback commits had already shipped earlier
  today); Pages run green, head `579a99e`. All four PNGs live and shasum-identical to the
  committed files; the landing page references them and answers 200.

## 2026-08-21 — The cards show the chart: four thumbnails captured from the shipped studies

- The four study cards on `/` gain images — CAPTURED headlessly from the published studies by
  `tools/capture_cards.py` (Playwright, file://, fresh context per study), never drawn, never
  hand-edited. Each frame's state is asserted by the study's own readout BEFORE capture; a study
  that drifts fails the script by name. One ratio (16:10, dsf=2), enforced on the saved artifact.
- The frames: Metronome at its defaults (v1.4.4 — the frame table said v1.4.3; the range item
  shipped v1.4.4 the same day); Triadetudes `D I · 2nd inv. · 1 of 8 · D major` (key D, pivots
  seeded at string 2 fret 0); Tetradetudes `Dm7 iii-7 · drop2 · 1st inv. · 4 of 8 · Bb major`
  (key Bb, zone at its lowest scale triple, stepped to 4 of 8 — Daniel's frame predates the
  window ruling, and this is the reachable state that produces his exact readout); Modes
  `Box 2 · frets 4–7 — A Ionian` with its full legend (captured at a 700px viewport, where the
  page's own layout stacks board and legend into a near-16:10 union).
- **Total added page weight: 142 kB** (73 + 14 + 21 + 34), all ≤120 kB each, quantized via
  Pillow (neither oxipng nor pngquant is installed here — recorded in the script). Zero external
  requests, zero console errors on `/`; `check_site.py` green; inspected at 1280 and 390.
- Stopgap per the item: these four PNGs and the script die in the same commit that lands
  `Site shell - live chart miniatures`.

## 2026-08-21 — DEPLOYED: the 15–300 range live in all three apps

- Daniel authorized mid-session; `b0b0c6f` deployed (Pages run green, head `b0b0c6f`). Doctrine
  spot-check: **all five study raw files shasum-identical** to the committed files; the widened
  range (`min="15" max="300"`) confirmed in the served bytes. URLs unchanged.

## 2026-08-21 — The metronome range is 15–300 bpm — three studies changed

- Metronome → **v1.4.4**, Triadetudes → **v0.8.13**, Tetradetudes → **v0.1.13** (door rebuilt,
  republished byte-identical). URLs unchanged. Update Log **260821.2**.
- Range 30–200 → 15–300 in all three (Daniel's call): slider markup, the transport mirrors, and
  the tap clamp in byte-pinned `metronome.mjs`, re-inlined per the census. Asserted BY SOUND at
  both extremes (red first on all three old builds). Tap tempo bottoms out at ~25 bpm (maxGap) —
  recorded and pinned, Daniel's UX call whether to widen. The two untouched studies byte-identical.

## 2026-08-21 — The window is a position — Tetradetudes v0.1.12

- `static/studies/tetradetudes/study.html` → **v0.1.12** (door rebuilt, republished byte-identical,
  2.3 kB SMALLER; URL unchanged). Update Log **260821.1**; ruling: *The window is a position*
  (`Authorized: 2026-08-21`, C5).
- The isolation box is one rigid rectangle — the zone's span by the set's strings, a setting never
  derived from the voicings — that dragging TRANSLATES (pinned; the old stretch demonstrated red
  against v0.1.11 first). Binding is the default; notes outside the window are stretches in full
  colour, unmarked. Deleted: the overhang tint, the anchor strip, brokeLeft, the reach counter,
  every reporting sentence.
- Gates: engine 485/485 (identity pins deliberately rewritten to the legacy path with reasons) ·
  door_locks 6994/0 · bite 10/10 · floor 9/7/0 · four other studies byte-identical. Committed,
  not pushed.

## 2026-08-20 — Binding, opt-in — Tetradetudes v0.1.11

- `static/studies/tetradetudes/study.html` → **v0.1.11** (door rebuilt, republished byte-identical;
  URL unchanged). Update Log **260820.11**.
- A bind toggle on the neck board: the anchor voice hard-lands on the three zone notes; bars that
  cannot reach outside and the hint counts them; the grip and arrows now write scale TRIPLES
  (e5ba874 un-flattened at the user's seam). **Off = the pinned v0.1.10 path** — the engine's three
  identity pins stayed green, untouched. Bind rides the zone in the stored config; a restored
  entry reproduces bound (gate-asserted).
- Gates: engine 487/487 (4 new pins, red first) · door_locks 7040/0 (+102, red first vs v0.1.10) ·
  bite 10/10 · floor 9/7/0 · four other studies byte-identical. Committed, not pushed.

## 2026-08-20 — The box looks draggable — Tetradetudes v0.1.10

- `static/studies/tetradetudes/study.html` → **v0.1.10** (door rebuilt from source, republished
  byte-identical; URL unchanged). Update Log **260820.9**.
- The isolation box: a corner grip at bottom-left sets the left edge (the box grows rightward);
  seed renders solid, consequence dashed; when a block chord must reach below the anchor the box
  extends left and SAYS SO — `brokeLeft` in the derivation, a tinted overhang plus a hint message
  on the page. Grip-only by derivation; free never breaks (no wall exists there), pinned.
- Gates: engine 483/483 (three soft-wall pins, red first) · door_locks 6938/0 (+49, corner-drag
  and overhang gates, red first vs v0.1.9) · floor 9/7/0 with F3 green · four other studies
  byte-identical. Committed, not pushed.

## 2026-08-20 — The neck sounds — Tetradetudes v0.1.9

- `static/studies/tetradetudes/study.html` → **v0.1.9** (door rebuilt from source, republished
  byte-identical; URL unchanged). Update Log **260820.8**.
- Clicking any neck dot now sounds it — the stage announces `NOTE`, the audio card's existing
  listener realises it (the keyboard's seam; no new audio). The zone drag is untouched: drag
  starts only on the zone's rects, a moved drag suppresses its click, and a still press over the
  zone's hit rect falls through to the dot beneath. The family floor is green for the first time
  (9 pass · 7 exempt · 0 failed).
- Gates: engine 480/480 · door_locks 6889/0 · floor F3 red→green (the existing gate, no new
  assertion) · four other studies byte-identical. Committed, not pushed.

## 2026-08-20 — DEPLOYED: the family standard's machinery — no study changed

- Daniel authorized the push; `37e09f5` + `d13c11c` deployed in one Pages run (green, head
  `d13c11c`). Governance-only: the family register + its CI gate, the floor suite, the corrected
  carrier procedure, the ratified kinds, spec §4.5–§4.6, and CLAUDE.md v2.1 (verification
  doctrine). **No user-visible change; no version bumps.**
- CI now runs the register gate (480 engine tests) — it passed in the deploy run.
- Doctrine spot-check live: **all five study raw files shasum-identical** to the committed files;
  landing 200. Nothing on the site moved, which is exactly what this deploy claims.

## 2026-08-20 — DEPLOYED: the card grammar + the info button back-ports live

- Daniel authorized the push; `1a7d763` + `a6b873a` deployed as one Pages run (green,
  head `a6b873a`). Three studies changed live in one deploy — Tetradetudes **v0.1.8**,
  Triadetudes **v0.8.12**, Metronome **v1.4.3** — every URL unchanged.
- Doctrine spot-check: ALL FIVE study raw files answer 200 and are **shasum-identical** to the
  committed files (the two untouched studies included); wrappers and landing 200. Rendered check
  on the three changed pages live: version in the tag, the info popouts open and Escape-dismiss,
  every Metronome card renders exactly 4 row groups, zero console errors.

## 2026-08-20 — The info button back-ports — two studies changed

- `static/studies/triadetudes/study.html` → **v0.8.12** (3 info buttons: Metronome, Transport,
  Harmony), `static/studies/metronome/study.html` → **v1.4.3** (1: the metronome card, standing
  alone — the appliance has no chevrons and none were invented). Update Log **260820.5**.
- The tetrad app's idiom, ported verbatim from `hub/shell.mjs` `initInfo` — same placement, popout,
  dismissal (click-outside + Escape), aria and keyboard behaviour. Static instructional prose moved
  into the popouts; live readouts and the P1P3 guarantee blocks stay on the faces. Tetradetudes
  unchanged.
- In-page self-tests now assert the popouts WORK and the faces are clean (shown red first against
  three sabotaged builds); both pages verified `file://` network-off, zero console errors;
  screenshots at 1280/390 with popouts open, inspected; `hugo` + `tools/check_site.py` green.
  URLs unchanged. Committed, not pushed.

## 2026-08-20 — The card grammar: four rows, no row wasted on a checkbox — three studies changed

- `static/studies/tetradetudes/study.html` → **v0.1.8** (door rebuilt from
  `hub/doors/tetradetudes.door.mjs`, republished byte-identical), `static/studies/triadetudes/study.html`
  → **v0.8.11**, `static/studies/metronome/study.html` → **v1.4.2**. Update Log **260820.4**.
- The move, identical in all three: accents → the selects row's end; metronome + count-in → the
  Play row's end; voice → the sig row's end; the two checkbox-only rows deleted. Every metronome
  card is four row groups, every transport card five — asserted statically across all three apps
  and on the door's live DOM, with the moved controls exercised (not counted) and the gates proven
  to bite.
- The appliance also traded its `Sound: on/off` button for the family's mute icon (the 260820.3
  divergence closed): icon = a view of the click level, stash restored on unmute, default 80,
  pre-icon localStorage reconciled on load.
- All three pages verified `file://` with the network disabled, zero console errors (the
  appliance's in-page self-tests ran clean); screenshots at 1280 and 390 inspected; `hugo` +
  `tools/check_site.py` green (19 pages, all links). URLs unchanged. The two untouched studies are
  byte-identical. Committed, not pushed.

## 2026-08-20 — Deployed: the welcome post says five studies in two groups, and "derived by code"

- **Deployed `317b3aa`** — Daniel's approved rewrite of the welcome post: five studies, "The études"
  (metronome · triadetudes · tetradetudes, voice-count order, the family logic in prose) separated
  by a rule from "The maps" (modes · tetrad voice leading, with why they sit outside the étude
  family). One factual correction rode the phrasing: "derived by a Python generator" → **"derived by
  code"** — Tetradetudes is composed by the JS hub from a door lock, so the Python claim was false
  for one of five.
- **Verified on the RENDERED page** (cache-busted): all five studies linked and resolving 200; the
  two sections render with exactly one visible `<hr>` between them (the bare `---` rendered as a
  rule — looked at, not assumed); no literal "---" or ">" in the visible text; **"Python" appears
  nowhere on the page**.

## 2026-08-20 — Deployed: the mute icons + Daniel's landing page — v0.1.7 and v0.8.10 live

- **Deployed `1c2449d`** (two commits: the mute icons f925fe9, and Daniel's landing-page/copy edits
  with two riding repairs — his paste artifact removed, the welcome summary matched to his
  jazz→music body edit). Pages workflow green.
- **Live spot-check:** all five study URLs answer 200; triadetudes and tetradetudes are
  shasum-identical to their committed files with **v0.8.10** and **v0.1.7** reading live; the
  landing page renders five cards — FOUR study cards (Metronome · Triadetudes · Tetradetudes ·
  Modes, his order) plus exactly ONE Blog card, no blockquote, no stray ">" anywhere in the
  rendered text. **Noted:** tetrad-voice-leading has no landing card in his layout — the URL stays
  live and permanent; presumed deliberate, flagged in the scrum for his confirmation.
- **Flagged, not fixed** (his prose, his voice): the welcome post still says "Two interactive
  studies are live today" — there are five.

## 2026-08-20 — One mute icon per slider: Tetradetudes v0.1.7, Triadetudes v0.8.10 (Update Log 260820.3)

- **Both apps** (Ruling 1): a speaker icon at the left of every level slider — chord, bass, and the
  metronome's Vol — muting to zero and restoring on a second press; the tetrads/triads slider is
  now called **chord**. v0.8.7's mute-is-the-slider-at-zero rule made universal; the `mute chords`
  checkbox and the metronome's `Sound` button retired into it. The icon is a view of the level
  (dragging to zero shows muted), unmute restores the stash or the default, aria-pressed + titles
  carried. A muted voice schedules no audio sources, so the gates count silence honestly.
- Tetradetudes rebuilt and republished byte-identical; Triadetudes hand-edited (it is the source),
  with old saved entries reconciled on restore. URLs unchanged; the metronome, modes and
  tetrad-voice-leading studies byte-identical. The metronome APPLIANCE keeps its Sound button —
  out of scope, recorded as a pending back-port.
- **Verified:** engine 474/474, door_locks 6859/0 (icon gates demonstrated failing against the
  pre-icon build first), bite 7/7, both apps file:// network-off zero console errors, side-by-side
  screenshots at 1280/390 inspected.
- **Committed, NOT pushed** — the deploy is Daniel's.

## 2026-08-20 — Deployed: v0.1.5 + v0.1.6 are live — the uppercase E and the working Sound button

- **Daniel's deploy of `be7ecb6`** (two commits: N4's uppercase E via the re-inline procedure's
  first customer run, and the Sound-button fix). Pages workflow green end to end.
- **Live spot-check, all five URLs:** every study answers 200 and is **shasum-identical** to its
  committed file. The live Tetradetudes tag reads **v0.1.6**; the string sets read E–B–G–D with zero
  lowercase occurrences; the other four studies unchanged.
- The Node.js-20 runner deprecation annotation, again — still filed for workflow maintenance.

## 2026-08-20 — Tetradetudes v0.1.6: the metronome's Sound button works (Update Log 260820.2)

- **What changed:** the Metronome card's Sound on/off button now silences and restores the click —
  it had flipped a variable nothing read (Daniel found it live). The click's on/off is now the clock
  owner's state (`CLOCK_STATE.click`); the transport's metronome checkbox is its second view — one
  state, two views, either moves both, asserted in both directions by counting real audio sources
  (demonstrated failing against the inert build first). The button's label states the state, its
  title states the action; the metronome's collapse summary is live (running/stopped · bpm · meter ·
  click on/off).
- **Republished byte-identical** from the door build; URL unchanged; the other four studies
  byte-identical. Engine 474/474, door_locks 6827/0, bite 7/7, file:// clean.
- **Filed, not fixed here:** the practice log does not round-trip the click state (the reference
  saves it); and the control-read sweep found one more declared control nothing reads
  (harmony-panel's modeSeg, benign today) — both as backlog items.
- **Committed, NOT pushed** — the deploy is Daniel's.

## 2026-08-20 — Tetradetudes v0.1.5: the high E is uppercase (Update Log 260820.1)

- **What changed:** the string-set labels read **E–B–G–D · B–G–D–A · G–D–A–E** — uppercase
  everywhere, as the triad app already is (Daniel: *"no likelihood a user who understands standard
  tuning mistakes which E that is"*). One character in `engine/tetrad-sequence.mjs`, plus the
  notepad summary's label list, carried through the carrier re-inline procedure's first run by a
  non-author. `carriersOf("tetrad-sequence")` = tetradetudes alone; door rebuilt and republished
  byte-identical (shasum `654bc3e…`); **the other four studies byte-identical**; URL unchanged.
- **Verified:** census pin red for exactly the one carrier, then green; engine 474/474; door_locks
  6817/0 (the saved-étude restore round-trip confirms setIndex identity unmoved); file://
  network-off zero console errors; screenshots at 1280/390 inspected.
- **The procedure's first customer filed three findings** (no app-side-consumer step — it ran green
  while the artifact still shipped the old label in the notepad's summary list; a redundant double
  door-rebuild; under-specified pinned-test handling) — recorded in Update Log 260820.1 for the
  family-standard item.
- **Committed, NOT pushed** — the deploy is Daniel's.

# SITELOG — atetudes.com

Newest first. Every change to the site is recorded here: date, what changed, why, and for
ingests the source vault edition (per the Site Charter, `CLAUDE.md`).

---

## 2026-08-20 — Deployed: the census-driven triple re-inline is live — Metronome v1.4.1, Triadetudes v0.8.9, Tetradetudes v0.1.4

- **Daniel's deploy of `2d11439`** (the carrier census + the +M7 re-inline). The Pages workflow ran
  green end to end.
- **Live spot-check, all five URLs per the doctrine:** the three changed studies answer 200 and are
  **shasum-identical** to their committed files — v1.4.1, v0.8.9 and v0.1.4 read live in their tags —
  and the two untouched studies (modes-from-pentatonic-boxes, tetrad-voice-leading) answer 200,
  byte-identical to the repo. First deploy in the site's history to change three published studies
  in one push; every URL unchanged.
- The Node.js-20 runner deprecation annotation appeared again — still a warning, still filed for a
  future workflow-maintenance item.

## 2026-08-19 — chord.mjs reads +M7: the first carrier re-inline touches three studies at once (Update Log 260819.6)

- **What changed, and why three studies:** `engine/chord.mjs` gained a SPELLING alias — `+M7` (the
  augmented-major seventh, harmonic and melodic minor's III) now routes through the existing `maj7`
  rule and `#5` transform; no new interval data. chord.mjs is byte-pinned into every study that
  carries it, and the census (`carriersOf("chord")`) names three: **Metronome, Triadetudes,
  Tetradetudes**. Each was re-inlined BY ITS OWN SHAPE — the two hand-authored studies had the
  identical block applied at the identical seam; the door was rebuilt from source and republished
  byte-identical. **All URLs unchanged.**
- **Versions:** Metronome **v1.4.1** · Triadetudes **v0.8.9** · Tetradetudes **v0.1.4** — a
  re-inline changes shipped behaviour in every carrier, so every carrier bumps.
- **The oracle opened up:** the tetrad payload's 1,440 previously-unreadable `+M7` voicings (8.3%)
  are now checked — the oracle assertion widened from 15,840 to the full **17,280**, and the
  self-dissolving GAP pin (asserting `C+M7` throws) was replaced by its designed successor
  (every payload symbol parses; a shrinking oracle names what shrank).
- **The procedure is now written down** in `engine/README.md` ("The carrier re-inline procedure") —
  census-driven, covering both carrier shapes, for the other eleven modules.
- **Verified:** census + module pins green (they went red for exactly the three carriers on the
  engine edit — the checklist working); engine **474/474**; `door_locks.py` 6817/0; `bite.py` 7/7;
  all three changed studies loaded `file://` network-off with zero console errors; the two untouched
  studies byte-identical.
- **Committed, NOT pushed** — the deploy is Daniel's.

## 2026-08-19 — Deployed: the four-commit day is live — Tetradetudes v0.1.3, Triadetudes v0.8.8

- **Daniel pushed `ca64c5c`** (four commits: metroOwner v0.1.1 · the ATTACK message v0.1.2 · the
  artifact-level gate conversions · shell parity v0.1.3 + v0.8.8). The Pages workflow ran green end
  to end.
- **Live spot-check:** both changed apps answer 200 and are **shasum-identical** to the committed
  files — the tags read v0.1.3 and v0.8.8 live; the three untouched studies still answer 200.
- The Node.js-20 runner deprecation annotation appeared again — still a warning, still filed for a
  future workflow-maintenance item.

## 2026-08-19 — Shell parity: Tetradetudes v0.1.3 and Triadetudes v0.8.8, one commit, both directions (Update Log 260819.4)

- **Tetradetudes v0.1.3** (rebuilt from the hub, republished byte-identical, shasum `a836a92…`):
  the metronome and transport cards share a row height (the triad app's stretch rule — the sizing
  rule fixed, not a card nudged); the Play button is the house red `.primary` (Daniel reversed the
  earlier retire-the-red call); the piano keys sound when pressed (a new event-shaped `NOTE` bus
  message; the audio card plays the note with the triad app's own duration and velocity).
- **Triadetudes v0.8.8** (hand-authored — the study file IS the source): the first beat of the bar
  flashes RED on the beat lamp (`LAMP.bar` → #B82929, the tetrad rule back-ported per Daniel's
  recap), runtime-verified; the keyboard board gains the "On the keys" header. **A contradiction
  reported on N6:** the key-name labels the finding names (C2–C6, dot labels) already existed
  identically in both apps — the header was the one visible labelling difference; if Daniel meant
  something else, it needs his eyes. **No anti-drift pin fired** — the edits stayed clear of every
  inlined engine module, and the 66 carrier-pin + 88 characterization assertions pass untouched.
- **NOT done: N4** (the lowercase `e` in the string-set labels) — one character inside byte-pinned
  `engine/tetrad-sequence.mjs`; it rides the first coordinated carrier re-inline rather than being
  hand-poked into a published file.
- **Verified:** both apps `file://` network-off, zero console errors; side-by-side screenshots at
  1280 and 390 inspected; the three untouched studies byte-identical; engine 457/457, tetrad pins
  8/8, door_locks 6816/0 (with new artifact assertions: card heights equal, a pressed key starts
  real audio sources), bite 7/7.
- **Committed, NOT pushed** — the deploy is Daniel's; v0.1.1 → v0.1.3 and v0.8.8 all ride it.

## 2026-08-19 — Tetradetudes v0.1.2: the first chord sounds — an attack is not a position request (Update Log 260819.2)

- **What changed:** on a cold Play (and Pause → Play) the FIRST chord now sounds. The transport's
  attack rode the position request, the step owner rightly swallowed "go to step 0" when already at
  step 0, and the audio card — which sounds on the owner's echo — was never reached. Sound now travels
  on its own event-shaped `ATTACK` message, transport → audio directly; position still flows on the
  request and the render guard is untouched. A silent extra: the sounding-note pulse fires for that
  first chord too. **v0.1.2.**
- **`static/studies/tetradetudes/study.html` rebuilt and republished byte-identical** (shasum
  `be3c81b…`). No engine module changed — the eight anti-drift pins pass unchanged.
- **The gate grew artifact-level ears:** a new block counts REAL audio sources at the first attack of
  a cold Play (≥4 sounded, ≤9 so the echo did not double it), demonstrated failing against v0.1.1 —
  where the step-0 attack was announced and 0 sources started. The prior pins had asserted the
  message and passed over the silence.
- **Verified:** published file from `file://`, network aborted — zero console errors; other four
  studies untouched; full suite green (engine 457/457, pins 8/8, door_locks 6796/0, bite 7/7);
  screenshots at 1280 and 390 inspected (tag reads v0.1.2).
- **Committed, NOT pushed** — the deploy is Daniel's.

## 2026-08-19 — Tetradetudes v0.1.1: the transport owns the clock it starts (Update Log 260819.1)

- **What changed, and why it is a version bump.** Shipped behaviour changed: Pause now stops a
  metronome the transport started; Play after Pause gives ONE count-in bar and sounds chord 1; a
  metronome the user started by hand survives a transport Pause; the metronome's own Stop stops a
  running étude. Three symptoms Daniel found in the side-by-side recording, one defect (the play path
  was asymmetric — Play started the clock, Pause never stopped it) plus one ordering defect it had
  hidden (the arm landed one beat late). Fixed in the hub's transport and metronome cards by carrying
  the reference's `metroOwner` rule by name — **v0.1.1**.
- **`static/studies/tetradetudes/study.html` rebuilt and republished byte-identical** from the build
  (shasum `0466ed8…`). **No engine module changed** — the eight anti-drift pins pass unchanged
  against the new file, so the §4.2.4 carrier state is exactly as it was: eighteen modules
  byte-pinned, none moved.
- **Verified:** published file from `file://`, network aborted — zero console errors, zero network
  attempts; the other four studies byte-identical and still loading; full suite green (engine
  457/457, pins 8/8, characterization 88/88, door_locks 6767/0 with three new pins that were
  watched to fail first, bite 7/7); screenshots at 1280 and 390 inspected.
- **Committed, NOT pushed** — the deploy is Daniel's.

## 2026-08-18 — Deployed: Tetradetudes is live at atetudes.com/studies/tetradetudes/ (Update Log 260818.24)

- **Daniel pushed `a7a6d2c`** (his call, per the entry below) and the Pages workflow ran green end to
  end — engine suite, door build gate, browser lock suite, site integrity, deploy.
- **Live spot-check, per the verification doctrine:** the wrapper answers 200 at the permanent URL and
  renders its iframe; the served `study.html` is **shasum-identical** to the committed file
  (`77e0806…`), so the byte-identity chain now runs build → `static/` → live, unbroken. All four
  sibling studies still answer 200.
- Worth a line: the workflow run carried a GitHub annotation that **Node.js 20 actions are deprecated
  on runners** (checkout@v4, setup-python@v5, etc. forced onto Node 24). A warning, not a failure —
  flagged for a future workflow-maintenance item rather than acted on here.

## 2026-08-18 — Tetradetudes goes live as door #1 — the first hub-built study on the site (Update Log 260818.24)

- **What shipped.** `static/studies/tetradetudes/study.html` — the Tetradetudes door, built by
  `hub/tools/build.mjs` and copied **byte-identical** (shasum `77e0806…` matches the build output;
  the published file is never hand-edited, charter §5). Its Hugo wrapper `content/studies/tetradetudes.md`
  (`layout: study`, summary in the siblings' register) serves the permanent URL. This fulfils the
  2026-08-16 decision that **Tetradetudes becomes door #1** after Triadetudes could not be
  regenerated without breaking its characterization suite.
- **The permanent URL: `atetudes.com/studies/tetradetudes/`.** Permanent from this commit (charter);
  a change would need Daniel and a redirect stub. The slug matches the door id and the sibling
  naming (`triadetudes`, `metronome`).
- **Version: v0.1.0**, riding the header tag as every sibling's does (Triadetudes v0.8.7, Metronome
  v1.4.0). A deliberate FIRST release: the family versions conservatively — Triadetudes is more
  mature and still pre-1.0 — and this door's own roadmap (child 4's narrator and guide-tones) is not
  built yet, so 1.0.0 would overclaim. Set at the door (`present.blurb`) and rebuilt, not hand-edited;
  the same rebuild dropped the build's "Not a published study" footer, now false.
- **§4.2.4 CONSEQUENCE, stated plainly: publishing byte-pins EIGHTEEN engine modules into this study.**
  Ten were already carried by other studies; **eight had never been carried by anything** — `drill`,
  `figure`, `isolation`, `tetrad-sequence`, `tetrad-voicings`, `transport`, `voice-identity`,
  `voices`. **From this commit, changing any of the eighteen is a coordinated carrier re-inline** —
  edit `engine/`, rebuild every door that carries the module, re-publish, re-verify in a browser.
  The free-module window (§4.2.4) is now closed on purpose; both free modules were audited first
  (`73bb9a2`, `a458dd6`).
- **The eight got anti-drift pins in the same commit** (`engine/tests/door-carrier-drift.test.mjs`),
  following `metronome.test.mjs`'s shape: every exported definition of each module must appear
  verbatim in the published study. **Each was proven to bite** — edit a definition without rebuilding
  and its pin fails — then reverted. A carrier with no pin is worse than an unpublished door.
- **Verified.** The published file loaded from `file://` with the network aborted: **zero console
  errors, zero network attempts.** The four existing studies re-verified **byte-identical** and still
  loading — Triadetudes, Metronome, Modes clean; `tetrad-voice-leading` emits its pre-existing
  AudioContext autoplay *warnings* (it creates its context at load; the door correctly waits for a
  gesture), unchanged by this publish. Full engine suite **457/457** (+8 pins), characterization
  **88/88 untouched**, `door_locks.py` green, `bite.py` 7/7. Screenshots at 1280 and 390 inspected.
- **Committed, NOT pushed** — the deploy is Daniel's; pushing triggers the Pages build.
- **One divergence flagged, not fixed:** the studies index says its studies are *"generated in the
  At-Etudes vault and published here."* Tetradetudes is generated by the **hub**, not the vault — a
  small copy inaccuracy left for Daniel rather than silently rewritten.

## 2026-08-16 — Playwright joins CI as a devDependency; Triadetudes is NOT republished (Update Log 260816.5)

- **No published study changed.** `static/studies/triadetudes/study.html` is byte-identical to
  `HEAD`. Stage 3 would have regenerated it as door #1 and **stopped at its own gate instead** — the
  door build cannot reproduce the study without breaking the characterization suite that protects it.
  `/studies/triadetudes/` is untouched and permanent, as it was before. Full findings in Update Log
  260816.5; the decision — accept the domain limit, Tetradetudes becomes door #1 — is 260816.6.
- **The dependency decision, recorded as the item required.** Playwright is now a **CI
  devDependency**, approved by Daniel 2026-08-16. It is a build-time tool and **ships in nothing**,
  so charter §5's single-file offline promise is untouched — no study page gains a byte. This is a
  deliberate exception to "no new frameworks, bundlers or services", scoped to the CI runner.
- **What it buys:** `.github/workflows/pages.yaml` gains a **Door lock suite (browser)** step —
  `node hub/tools/build.mjs` then `python3 hub/tests/door_locks.py` — so the authoritative half of
  the door gate now guards the branch that deploys. Until today it ran local-only: the rendered
  control partition, the orphan-selector check, and `file://` load with the network aborted and zero
  console errors. A door that grows a locked control, or a stylesheet that grows a rule matching
  nothing, now fails the deploy instead of failing on someone's laptop.
- **Pinned on purpose** (`playwright==1.55.0`, the version the gate was developed against) so a
  browser bump is a deliberate act with a log entry, not a silent change in what "green" means.
  `actions/setup-python@v5` added alongside so `pip install` is not fighting ubuntu's
  externally-managed system interpreter; `check_site.py` is stdlib-only and is indifferent to which
  interpreter it gets.
- Verified: the exact CI command sequence run locally — **1966 assertions, 0 failed, exit 0**;
  workflow YAML parsed and step order confirmed; engine **323/323**, door build gate **3/3**;
  `git status` clean under `static/`.

## 2026-08-16 — Stage 2 re-verified cold; the CI door gate's spec citation now resolves (Update Log 260816.3)

- **No site change, again.** All four published studies re-verified byte-identical to `HEAD` and
  loading from `file://` with every http(s) request aborted — zero console errors, zero network
  attempts. Triadetudes is still **not** republished; that is stage 3.
- **The door gate re-run from a cold session and green throughout**: engine 323/323, the CI door
  build gate 3/3, the local browser suite 1966 assertions / 0 failed, 7/7 bite mutations biting.
  Doors rebuilt to the same shape and their screenshots re-inspected at 1280 and 390.
- **Why this touches the site build:** `.github/workflows/pages.yaml`'s door-gate step cites *family
  spec §4.2.2* for the rule it enforces, and that section did not exist — stage 2's results were
  logged but never ratified into the spec the way stage 1's were. §4.2.2 is now written, so the
  build file's stated authority resolves. `engine/README.md` carried the same dangling citation.
- **`engine/README.md`'s test command was wrong where a human would copy it** (a quoted glob, which
  `node --test` cannot resolve before Node 21). CI used the working unquoted form and was never
  affected. Fixed, and the hub gate's command documented beside it.
- Noted for the record: the frozen `tetrad-voice-leading` study emits Chrome autoplay-policy
  *warnings* for its `AudioContext` on load — pre-existing, not errors, file byte-unchanged, and
  §5.2.1 freezes that study. Recorded so a future run's warnings are not read as new.

## 2026-08-16 — Door mechanism stage 2: CSS and markup prune from the lock; the hub's first two modules (Update Log 260816.2)

- **No published study changed.** All four are byte-identical to `HEAD` and were re-verified loading
  from `file://` with the network disabled, zero console errors. Triadetudes is **not** republished —
  that is stage 3.
- **The site-relevant result:** a door's single file can now be driven from its lock in all three
  materials — script, markup and styles. `hub/` builds two proving doors: `scribe` (metronome +
  notebook) at 148 kB and `plain` (metronome alone) at **21 kB**, the smaller one containing no trace
  of the notepad card or the six engine modules behind it. Greped on the artifact, not the config.
  **Charter §5's single-file offline promise holds for a door that prunes real UI**, which is the
  version of the promise the pentatonic door will actually need.
- **Why this is a site change even though no page moved:** every future study page will be built this
  way, and the rule that makes it work is a *stylesheet* rule. A study's CSS must be owned by the
  module whose markup it matches; page-level rules for one module's markup (`#journalIn`, `.jcol`,
  `.hist …` in Triadetudes today) cannot be pruned and are now refused by the build.
- **Dead CSS found in the shipped study** by the new orphan-selector check: `.hist .sum` matches
  nothing — `notepad-surface.mjs` builds no such element. Left in place (nothing shipped is touched
  in this item); it goes when Triadetudes is regenerated at stage 3.
- **CI gains a door gate** (`hub/tests/door_build.test.mjs`, zero dependencies, beside the engine
  suite): style ownership, the static-derivation bans, and the artifact greps run on every push. The
  browser half (rendered partition, `file://` offline, orphan selectors) stays a local gate —
  Playwright in CI would be a new dependency and is Daniel's call.
- Chrome and palette untouched; the hub's page grammar is the study's own, neutral, no degree color.
  Engine suite 323/323. Full findings in Update Log 260816.2.

## 2026-08-16 — Door mechanism stage 1: the gate passes, nothing on the site changed (Update Log 260816.1)

- **No site change.** No published study, wrapper page, layout, or CSS was touched; nothing was
  extracted from Triadetudes. Logged here because the result governs how every future study will be
  built and published, and because the charter §5 promise it tests is a *site* promise.
- **The question:** can a door's locked config drive which modules get inlined into its published
  single file (family spec §4.2)? **Answer: yes.** Three throwaway doors, module set derived from
  the lock end to end, each built to one self-contained HTML file that loads from `file://` with the
  network aborted and **zero console errors**, exercised rather than merely loaded, screenshots at
  1280 and 390 taken and inspected. **Charter §5's single-file offline promise survives the
  consolidation** — the kill condition did not fire.
- **What that means for published pages:** a door's page keeps the site's guarantees for free rather
  than by discipline. Beta's built file contains **none** of material-a's source (greped on the
  artifact, not the config), so a locked door's download is genuinely smaller — the promise the
  pentatonic door will need when it must not ship a chord parser.
- **Chrome untouched, palette untouched.** The toy doors are ink/gray/ground only; no degree color
  appears anywhere, since there is no musical function to color.
- Engine suite 309/309, unchanged. Prototype (throwaway, gitignored):
  `notes/prototypes/door-mechanism-stage1/`. Full findings in Update Log 260816.1.

## 2026-08-14 — Triadetudes v0.8.7: the mixer — triads and bass, one mute (Update Log 260814.2)

- **Two level sliders in the Transport card — triads and bass** — each a gain bus spliced
  into an existing voice path (`NOTE_VOICES` → `TRIAD_BUS`, `BASS_VOICE` → `BASS_BUS`).
  **No click level added**: `st.clickVol` keeps its one control in the Metronome card — the
  metronome is the shared family component and owns its own sound.
- **Why it is a feature, not polish:** bass + click with triads at zero is the true
  play-along mode — the app holds the harmonic floor and the beat, the player supplies the
  triads. Unreachable before v0.8.4 gave the bass its own timbre; confirmed live under
  Playwright (bass events into a unity bus, triad bus at 0, click running), final judgement
  by ear.
- **Mute chords unified with the triads level** — `st.metroOnly` deleted; the checkbox is a
  view of `st.triadVol === 0` in both directions, with the last non-zero level restored on
  uncheck. One piece of state, asserted in `engine/tests/triadetudes-mixer.test.mjs`.
- **Pre-mixer notebook entries restore and sound identical**: levels default `?? 1` in
  `applyRaw` (the `noteVoice` serialization pattern); unity gain is transparent. Asserted
  with a pre-item entry, not just a round-trip.
- **Report-back (the item asked):** the play-along balance is bass against click, and those
  two levels sit in different cards (Transport / Metronome). On screen this read fine — both
  cards share the clock row, side by side at 1280 and adjacent at 390 — but the real answer
  is Daniel's, playing. No duplicate control invented to pre-empt it.
- Suite 309/309 · Playwright offline 390-first + 1280, zero console errors · `hugo` +
  `tools/check_site.py` clean. Supersedes v0.8.6 (git history holds it).

## 2026-08-12 — Triadetudes v0.8.6: the sketch speaks shape (Update Log 260812.7)

- **Daniel on v0.8.5: "The bug is still there." He was right** — v0.8.5 fixed the manners
  and left the bug. `emitFromClicks` hardcoded `mode:"tones"`; there was no shape path, so
  the switch was never a judgement about approaches — it was unconditional, and the v0.8.5
  announcement made a limitation look like a decision.
- **The emitter now speaks both languages.** `ctx.mode:"shape"` emits a slot pattern (H/M/L)
  from chord-tone clicks — click three chord tones in Shape mode and you get exactly a slot
  pattern, and **the mode never changes**: no switch, no announcement, nothing to forgive.
  The slot is derived at click time (the string was being dropped at `sketchSync`): a
  fretboard click takes its string's place in the set, a keyboard click the grip note with
  the same midi.
- **A non-chord-tone in shape mode is the user's decision.** It is held out with the reason
  — "shape has no approaches — switch to the tones to use this note" — and if they switch,
  **the sketch survives the toggle and re-speaks in the new language** (the buffer re-emits;
  no text ever crosses the parsers, so v0.7.7's rule holds). Tones mode is byte-unchanged
  from v0.8.5 — characterization-pinned.
- **The readout split by lifetime**: status stays in `#sketchNote`; the always-true help
  line ("tap a mark…") moved to its own `#sketchHelp`; the event message class no longer
  exists because nothing switches automatically anymore. Both elements asserted wrapping,
  never clipping, at 1280 and 390 px.
- Verified: suite 304/304 (shape emission parse→serialize fixed points, refusals named by
  index, the absent-ctx.mode tones pin); Playwright regression at both widths — Daniel's
  chord-tones-only sequence stays in Shape start to finish, asserted on the mode itself;
  rawCfg round-trips with slot/heldOut never serialized; MOTION re-inlined in both carriers.

## 2026-08-12 — Triadetudes v0.8.5: the sketch bug — coercion speaks, orphans hold, invariants only (Update Log 260812.6)

- **Daniel's field report against v0.8.4** ("Shape mode… switches to tones and adds sometimes
  very odd approach notes") — three defects, fixed at their own layers:
- **The coercion now speaks.** Sketching still moves Motion to tones — shape has no
  vocabulary for approaches, the substance was right — but the readout announces it
  ("approaches need the tones — Motion switched from Shape"), and an orphan click alone no
  longer flips the toggle: the mode changes only when a figure actually reaches the field.
- **Orphan clicks are no longer conscripted.** At click time the readout says what a pending
  approach was taken to mean: held until you click its target — the reading locks then, not
  before. When the target arrives, a pending click with no relative reading against it is
  **held out by name** ("F# has no relative reading against the target — held out of the
  figure, not renamed"), drawn dashed at reduced opacity, still removable by double-tap.
  The tap/remove hit mapping now routes through the emitted list, so held-outs don't shift it.
- **The emitter refuses coordinates.** `emitFromClicks`'s absolute-degree fallback is gone:
  a bare degree in an approach slot is absolute against the key and silently stops following
  a key or scale change — v0.7.5's defect in another path. Where no relative form exists the
  emitter returns `{error, at}` naming the click. The grammar still parses hand-typed degree
  approaches — user input is the user's (charter §7 boundary clause).
- Asserted: a 132-case emit corpus greps clean of unsigned degrees in approach positions;
  key/scale changes translate every sketch-emitted figure (v0.7.5's property, on sketch
  output specifically); Daniel's exact sequence and its far-orphan variant pinned in
  Playwright; rawCfg byte-unchanged, `heldOut` never serialized. MOTION re-inlined in both
  carriers (metronome verified clean). Suite 300/300; offline `file://` at 1280/390 px,
  zero console errors.

## 2026-08-12 — Triadetudes v0.8.4: the voice table, and a bass of its own (Update Log 260812.5)

- **Roadmap §2 Sound, pulled forward — and it ships ready-to-play, not done: no assertion
  can tell you a voice sounds good, so the item stays open until Daniel has heard it.**
- `NOTE_VOICES`, the CLICK_VOICES pattern one level up: **tone** (today's triangle voice,
  verbatim, still the default — existing études sound identical), **pluck** (Karplus-Strong,
  noise burst into a lowpassed feedback delay, rendered synchronously into cached
  AudioBuffers from a deterministic seed — no worklet, no async load, charter §5 intact:
  zero assets), **sustain** (drawbar-ish additive partials; notes hold to the chord change,
  so the common tone audibly holds while one voice moves — the thing the app teaches, which
  the fast decay was hiding). The **bass has its own voice** regardless of the picker:
  triangle into a 520 Hz lowpass, a pedal that no longer smears into the triads.
- **The (a)/(b) decision**: shipped (a), hold-to-the-chord-change, bass pedal included. The
  switch is the one-word const `SUSTAIN_HOLD` in study.html (search for it; `"chord"` → (a),
  `"slot"` → (b) legato). Daniel decides by playing, not by reading.
- The timing law is asserted, not promised: `voiceSchedule` consumes the v0.6.5 onset seam
  and varies only duration — note count, onsets, midis and roles pinned identical across
  every voice; tone's schedule byte-equal to the raw event list (anti-drift). Selector in
  the Transport card beside *mute chords*; `noteVoice` serialized with `?? "tone"` so
  pre-item notebook entries restore unchanged (asserted byte-identical in-browser).
- Node hygiene: every source counted, whole chain disconnected on ended. Worst case
  (160 bpm, 16-note pattern, sustain voice, bass sounding) peaked at **34 live nodes**
  against an asserted ceiling of 64, and drained to 0 after stop.
- Verified: suite 298/298 (new triadetudes-voices.test.mjs; all characterization pins
  green); Playwright offline `file://` at 1280/390 px, zero console errors, voice-select ↔
  voice-table drift guard, rawCfg round-trips; Transport card inspected at both widths.

## 2026-08-12 — The music palette: Metronome v1.4.0 · Triadetudes v0.8.3 (Update Log 260812.4)

- **The notepad arc's child 3 — palette output that is valid app input by construction.**
  A `Palette` button now sits in both notepads' control rows (a declared surface
  capability, so the §4.3 conformance suite asserts it in every host). The panel offers:
  tier 1 glyphs (♭ ♯ ♮ ° ø △ • | |: :| ->, typographic only — **no notation font**, per
  the 2026-08-09 decision; the U+1D1xx block is not offered at all); tier 2 a chord
  chooser whose whole 12-root × 17-quality matrix is load-asserted through `parseChord`;
  tier 3 structures (ii–V–I, minor ii–V–i, turnaround, twelve-bar blues, rhythm changes A,
  cycle of fourths) inserted **in any key** as `.atchart.md` chart blocks; tier 4 changes
  lines, figure snippets and slot patterns — each canonical through the target field's own
  parser (`engine/motion.mjs` parse→serialize fixed points; slot patterns derived by
  permutation, never listed).
- **Nothing is hand-typed**: structures live once as roman degree patterns and transpose
  through `engine/chord.mjs`'s `resolveRoman` (enharmonics spelled per key — Fm7 B♭7 E♭maj7
  in E♭, G♯m7 C♯7 F♯maj7 in F♯); chart bodies are canonicalized through the format engine
  itself. Grep tests forbid literal progression strings in both new modules.
- **The chart lift**: a chart fence the palette (or the user) puts in the pad becomes the
  file's chart block on export — positioned where typed, rendered back on import, byte
  fixed-point pinned. One chart per file still refuses by name where it must.
- Inserts go through `applyEdit`; cursor, selection, scroll and focus survive every insert
  (tested headless and in Chromium — the failure mode that makes palettes useless).
- **Size delta, attributable entirely to code (no webfont)**: metronome/study.html
  101,423 → 140,256 bytes (+38.8 KB: gains the motion grammar, structures, palette);
  triadetudes/study.html 283,108 → 301,730 bytes (+18.6 KB: structures, palette).
- Verified: engine suite 291/291 (structures 12-key corpus, palette caret contract, lift
  byte fixed-points, conformance with the new capability); Playwright offline `file://`
  both hosts × 1280/390 px, zero console errors, palette exercised end-to-end (glyph,
  chord, chart block, figure, pattern, persistence, lift through export); visual
  inspection of the open panel at both widths; `hugo` + `tools/check_site.py` green.

## 2026-08-12 — The host conformance suite (Daniel's dispatch; family spec §4.3)

- **§4.3 implemented as one small suite, not a framework**:
  `engine/tests/host-conformance.test.mjs` declares a host list per shared module and
  runs the SAME assertions against every entry. Adding a host is one list entry; an
  unwired host fails with messages that ARE the wiring specification — "[triadetudes]
  mount \"saveBtn\" expects #saveEntry in the page — add the element, or update this
  host list if it moved" / "no mount for declared capability \"export\" — provide
  els.exportBtn or els.controls" — tested by mounting a bare third host and pinning the
  named failure.
- **Everything asserts on the artifact**: the ids present in the shipped pages, the
  adapter nouns declared in the page source, and the controls that actually RENDER when
  the shared surface mounts over exactly the elements each page provides (the stub is
  built from the host list's mounts, so Triadetudes' Copy arrives by auto-append there
  exactly as it does live). Per host: identical rendered capability set, the §5/§6
  handoff guarantee text, and the behavioural contract (save clears the pad, the note
  files, the label composes from the nouns).
- **The suite caught its first real divergence on its first run**: the two carriers
  stated the metronome's shared-component guarantee in DIFFERENT WORDS ("The same
  metronome every At-Etudes study carries…" vs "every At-Etudes app carries this
  metronome, first block, this look"). Unified on the family wording; the metronome
  widening asserts the control inventory (12 ids) and the guarantee line in both
  carriers from the same one-line-per-host list.
- **The README inventory is now asserted, never retyped**: engine/README.md was missing
  motion.mjs, notepad.mjs and notepad-surface.mjs — the exact defect §4.3 exists to
  prevent, in the document describing the engine. The layout now lists all ten modules,
  the suite CI-asserts every engine/*.mjs appears in the README (failure names the
  missing module), and the Rules section points at §4.3. The test stubs themselves were
  deduplicated into `_dom-stub.mjs` — one source per fact, applied to the suite's own
  scaffolding.
- Suite 271/271 (7 conformance tests); both studies re-verified rendering from
  `file://` offline with zero console errors (the guarantee-wording fix touched
  Metronome's page). Update Log 260812.3.

## 2026-08-12 — Notepad: the surface declares capabilities, the host places them (Daniel's dispatch)

- **The extraction's rule had a gap, fixed at the right level**: "share behaviour, not
  layout" collapsed two axes and let Triadetudes silently lose Copy — a capability the
  component spec named from the start. The corrected law: **the surface declares the
  capability set (save, clear, export, import, copy); the host chooses placement, never
  existence.** A host mounts a capability explicitly, or provides a controls container
  and the control is auto-appended — and a host that provides neither **fails loudly by
  capability name** ("no mount for declared capability \"copy\" — provide els.copyBtn
  or els.controls"), tested exactly as dispatched: remove the mount, assert the named
  failure. Triadetudes v0.8.2 gains Copy through the auto-append path, exercised live;
  Metronome v1.3.1 keeps its explicit mount — both mechanisms proven in production
  pages.
- **Labels compose from the adapter's declared nouns** — `nouns:{item, apply}` —
  "Save entry"/"Restore étude" vs "Save note"/"Apply settings" remain legitimate host
  vocabulary, but no save or apply verb is hand-written in any page: the HTML buttons
  are empty and the surface fills them (a planted "HAND-WRITTEN RELIC" is overwritten,
  tested). A new verb is one line in one adapter.
- **The handoff sentence is a charter guarantee, not helper prose**: "The file is the
  handoff channel: nothing leaves this machine." is now emitted by the surface in every
  host into a host-placed mount, stamped `data-cap="handoff"` — Triadetudes had been
  missing it entirely; Metronome's hand-typed copy is removed in favour of the emitted
  one.
- **The divergence-stopper asserts on the artifact**: both headless (the stub DOM walks
  `data-cap` stamps across both host configurations) and in the real pages (Playwright
  enumerates rendered `[data-cap]` controls in both studies and asserts the identical
  set: clear, clear-discard, clear-save, copy, export, handoff, import, save) — what
  actually renders, not what the code registers, the same discipline as the
  byte-identity and content-fingerprint rules.
- Suite 264/264 (5 new capability-law tests; the loud-failure fixture pins the message
  by name); 13 Playwright checks across both studies offline, zero console errors;
  save-clears re-verified through the reworked mounts. Update Log 260812.2.

## 2026-08-12 — Notepad: the surface is extracted, and Metronome v1.3.0 is brought up to canonical (Daniel's dispatch)

- **The root cause, fixed once**: `engine/notepad.mjs` shared only the MODEL, so every
  behavioural fix landed twice and the second was always late — Metronome still had the
  save-doesn't-clear duplicate bug fixed in Triadetudes at v0.8.1, and no Clear control.
  **`engine/notepad-surface.mjs`** now owns the behaviour — save-clears semantics, the
  Clear confirm (Save-and-clear primary), import/export/clipboard, autosave debouncing,
  the storage-denied path, and saved-row rendering via renderTo — while hosts keep their
  layout entirely: the surface mounts into elements the host provides and reaches the
  DOM only through their ownerDocument, so the whole layer runs headless against a stub.
- **Triadetudes' corrected v0.8.1 behaviour is canonical, verbatim.** Both hosts now
  consume it; neither re-implements a line of it. The pad question is settled the
  dispatched way for both: **persistent uncommitted scratch** — autosaved on a debounce,
  survives a reload (verified with a real browser reload), clears on save.
- **THE TEST THAT STOPS THIS RECURRING**: `notepad-surface.test.mjs` runs
  save-then-inspect-leaves-the-pad-empty against BOTH host configurations through the
  one surface — plus the clear branches, persistence-across-reload, storage-denied and
  the migrate-once hook, all headless. Before the extraction that assertion needed two
  hand-built DOMs; that awkwardness was the item's predicted finding, and it is gone.
- **Metronome v1.3.0** is brought UP: save now clears the pad, the Clear control exists
  and confirms with Save-and-clear primary, rows render through the surface with derived
  labels, and the storage-denied path did not regress (loads clean, says so, still saves
  in memory and exports). Alignment note: Apply on a saved row now also returns the
  note text to the pad as uncommitted scratch — the canonical Restore semantics.
  Triadetudes keeps v0.8.1 behaviour bit-for-bit through the swap (migration, derived
  labels, Restore, legacy import, fold lines, rawCfg round-trip — all re-verified) and
  keeps its version, since nothing user-visible moved there.
- **Two build findings worth recording**: (1) the extraction surgery initially swallowed
  eight bystander functions (rawCfg, applyRaw, summaryText, toggleClick…) — caught by
  the harvest suite's syntax gate and Playwright's zero-errors gate, restored verbatim
  from HEAD; (2) a multi-line `import` in the new module silently defeated the
  line-based inline transform — the family transform stays deliberately dumb, so
  imports are now single-line, and the anti-drift pin covers the surface module in both
  carriers. Also removed: Metronome's dead per-host row CSS, which was colliding with
  the surface's `note md` class and boxing note text.
- Suite 259/259 (10 new surface tests); 21 Playwright checks across both studies from
  `file://` offline, zero console errors; both widths inspected. `rawCfg()` unchanged.
  Update Log 260812.1.

## 2026-08-11 — Triadetudes v0.8.1: the pad is the entry note, and Save clears it (Daniel's dispatch)

- **The model collision, resolved host-side as dispatched**: engine/notepad.mjs models
  the pad as the document's running free markdown; the Triadetudes surface treats it as
  THE ENTRY'S NOTE and was stamping it onto every save without clearing — both
  defensible, both at once is what duplicated. Triadetudes now simply doesn't populate
  the document's free-prose slot: **Save entry files the note and CLEARS the pad, no
  prompt, no toast** — the text moved to the row beside the pad, and the emptied pad IS
  the confirmation. The engine's model is untouched (Metronome may still keep a pad).
- **Clear is the destructive one, so it confirms**: a new Clear control on a non-empty
  pad asks — "that note is filed nowhere —" with **Save and clear** as the primary
  action (usually what was meant), Discard second, keep-writing to cancel. Clear on an
  empty pad needs no ceremony. **Saving with an empty pad still works** — capturing a
  configuration with no comment is a real use — with one small honest message, since
  nothing else visibly changes.
- **Export keeps the safety net**: anything still in the pad rides on top of the
  .atchart.md as the document's leading prose, so an unsaved note never evaporates —
  and the helper text now says it plainly: the top section is uncommitted scratch, the
  entries are committed.
- **The screenshot's three checks**: the `---` divider — established from the code
  that **Save injects nothing**; the only divider writer is the import merge joining
  two non-empty scratch pads (reasonable, kept, documented) — so the screenshot's rule
  came from an import or was typed. The label `NOTE — THE SESSION IN YOUR WORDS`
  (decision 8's removed model) → **`NOTE — WHAT JUST HAPPENED`**. The three nested
  titles reduced to two: the board header IS now the Log's title (`PRACTICE LOG —
  N SAVED`), the log column's own heading is gone, the note column keeps its one.
- Verified: 19 Playwright checks offline — save-clears with no duplication and no
  injected divider across consecutive saves, all three Clear branches, empty-pad
  capture, export carrying the scratch, titles — zero console errors, both widths.
  Suite 249/249 untouched; `rawCfg()` byte-identical. Update Log 260811.10.

## 2026-08-11 — Triadetudes v0.8.0: the Journal becomes the Notepad (Daniel's dispatch; decision 7's second proving host)

- **Migration first, before any UI, on real data shapes.** `engine/notepad.mjs` gains
  `fromTriadetudesV1`: every stored Practice Log entry maps field-for-field — the
  `rawCfg()` snapshot rides as the opaque payload **byte-identical** (asserted), the
  Intention/Accomplished prose survives under its old row markers (→ / ✓), the
  duration joins the note text (~N min), and **`en.summary` is DROPPED** — the stale
  cache 260811.3 flagged never crosses; labels now derive at render. This supersedes
  the "Stop storing en.summary" item. In the app the migration runs once, writes
  `triadetudes.v2.journal`, and leaves the v1 key untouched as a fallback copy.
  Restore rebuilds the same étude it did before — verified with a seeded log whose
  restored `rawCfg()` equals the stored snapshot exactly.
- **The adapter is the dispatched rename**: `{app:"triadetudes", version:1,
  snapshot: rawCfg, apply: applyRaw, summarize: summarizeCfg}` — with one real piece
  of work the seam exposed: `summaryText()` reads live state, so **`summarizeCfg(c)`
  is new — a pure function of the payload**, never of `st` (tested: mutating the live
  key does not move a row's label; a history row describes ITS OWN config). Nothing in
  `engine/notepad.mjs` needed to know either host — the seam held, which was the point
  of the second host.
- **The surface (decision 8)**: Practice Log LEFT, one plain textarea RIGHT — no
  preview, no toolbar, no mode. Intention/Accomplished are gone; the note is the
  session. A **drag handle** resizes the columns (pointer capture — element-scoped, no
  document listeners); **both columns fold** with the collapse the notebook never got
  at 260810.14 — `Log · 5 saved · last Aug 11 07:02` and `Note · <first line>` /
  `Note · empty`, live while folded. At 390 px the columns stack **note first** and the
  handle disappears. Rows render note markdown where it is READ (em renders; a typed
  raw tag stays literal).
- **The file is the handoff channel**: Export writes one `.atchart.md` — free notes,
  then one `###` section per entry, **each with its own fenced payload** (two entries
  a minute apart are two independent configs); the export byte-fixed-points through the
  format engine in-page. Import merges by id, never deletes; a foreign app's entry is
  named, inert, Restore-less, and re-exports untouched; **old exported logs import
  too** (legacy parse → the migration); a bare cfg JSON still loads as the current
  étude. A ```chart fence in a note refuses export by name.
- **The two screenshot bugs, investigated as dispatched**: the doubled helper
  paragraph does NOT reproduce (five widths, empty and populated — and this rebuild
  replaces that markup wholesale); the `→ Som e notes` row survived a full
  save→restore→export→import round trip byte-identical, so the pipeline is exonerated
  — a display/screenshot artifact or a typo in the stored text, which migration
  rightly preserves as typed. The grey box is noted in the markup as the CURRENT
  étude — Save's header — and left in place this pass.
- Suite 249/249 (the migration pin, the pure-of-st summarize tests, the in-slice
  NOTEPAD corpus; the anti-drift pin now covers both carriers). 26 Playwright checks
  offline from `file://`, zero console errors, both widths inspected. `rawCfg()`
  byte-identical, no new keys. Also: `engine/atchart.mjs`'s slot sentinels converted
  from raw NUL bytes to escape sequences — inlining had turned two study files binary;
  runtime identical, both carriers re-inlined and re-verified. Update Log 260811.9.

## 2026-08-11 — Metronome v1.2.0: the notepad surface becomes capture-only (decision 8)

- **Decision 8 reverses decision 1's preview half**: the notepad's job is capture, not
  authoring, and a split pane costs attention at exactly the moment an idea is most
  likely to evaporate. Metronome v1.1.0 (260811.7) shipped hours earlier with the
  decision-1 surface; this revision **removes — not hides — the live preview pane, the
  wide-viewport split, the Edit/Preview tabs, and the formatting toolbar**. What
  remains is ONE plain textarea plus Save note · Export (.atchart.md) · Copy · Import.
  Verified structurally: one textarea in the document, no preview/toolbar/tab element
  exists.
- **Nothing under the surface moved, by design and by test.** engine/notepad.mjs,
  engine/markdown.mjs and the atchart wiring are byte-identical to 260811.7 (the
  anti-drift pin still passes): markdown stays the storage format — plain prose IS
  valid markdown and the typist never needs a marker; `renderTo` now renders only
  where a note is READ (the saved-notes rows show *em* as emphasis and a typed
  `<b>` as literal text, re-verified); `applyEdit` stays inlined as the palette's
  insert-at-cursor seam — no longer wired to any button, and now the only structured
  way anything will enter a note (child 3).
- **Everything the dispatch re-asserts re-verified on the new surface**: the v1.0
  migration (seeded keys arrive, old keys kept), derived summary lines, export
  parsing + byte fixed-pointing in the format engine IN THE PAGE, import merging by
  id with foreign payloads named + inert + Apply-less, the storage-denied path still
  working and saying so — all from `file://` with the network disabled, zero console
  errors, 15 checks, both widths. Suite 246/246 untouched. Update Log 260811.8.

## 2026-08-11 — Notepad child 2: the shared component, hosted in Metronome v1.1.0 (Daniel's dispatch)

- **Migration before UI, as dispatched.** `engine/notepad.mjs` opens with
  `fromMetronomeV1(pad, log)` — the shipped v1.0 localStorage shapes are the
  characterization pin, mapped field-for-field with a no-loss test (ids kept for merge
  identity, the metro config becoming the opaque payload data) BEFORE any surface work.
  In the app, migration runs once, writes the new `metronome.v2.notepad` key, and
  leaves the v1.0 keys untouched as a fallback copy — verified live with seeded v1.0
  data.
- **The model is pure and the seam is host-shaped**: Document = pad + entries
  `{id, savedAt, heading, text, payload}`; payload `{app, v, data}` with data OPAQUE.
  Pure add/edit/delete/reorder (input documents proven unmutated). The host adapter is
  exactly the dispatched shape — `{app, version, snapshot, apply, summarize}` — and
  Metronome's is its old `cfgSnapshot/applyCfg/cfgLine` renamed. **summarize() derives
  at render, never stored** (the 260811.3 bug class, fixed by construction: the fence
  envelope carries app, v, id, savedAt, data and provably no summary field).
- **Serialization goes THROUGH engine/atchart.mjs** — `toAtchart`/`fromAtchart` build
  and read the format engine's own document (the CHART_SLOT export added rather than
  copying a literal); no rival writer exists here. Round-trip asserted ON BYTES over
  the corpus: unknown app id + payload v:99 carried whole; awkward prose with a
  "## Notes" lookalike inside a fence (the split is fence-aware); **an entry whose text
  contains fenced blocks of its own** — the payload envelope is END-ANCHORED so a
  user's ```js and non-envelope ```json fences stay prose byte-intact, and an UNCLOSED
  fence in a note cannot swallow the payload (the markdown engine's stays-literal rule,
  applied at the file layer). Two findings the corpus forced: (1) a ```chart fence
  typed in a note would make the written file violate the format's one-chart law — so
  toAtchart REFUSES it by name (content stays in the model; export surfaces the
  message) rather than emitting a file the format itself cannot parse; (2) fence
  pairing must treat only a bare ``` as a closer, per the markdown engine.
- **Metronome v1.1.0 ships on the component with no user-visible regression**: same
  cards, same Save-note flow, Apply/Delete intact — plus the decision-1 surface
  (source textarea, live preview built by the markdown engine's DOM-only renderer,
  toolbar riding `applyEdit` with selection and scroll surviving, Edit/Preview tabs at
  390 px), and the handoff paths: Export downloads one `.atchart.md`, Copy puts the
  same file on the clipboard, Import merges entries by id (never deletes). A foreign
  app's entry renders named and inert — "future-app · v1 (another app's settings —
  carried untouched)" — with no Apply button, and re-exports byte-identical.
- **The §5/§6/§7 constraints verified live, offline**: everything from `file://` with
  the network disabled, zero console errors; export text re-parses byte-identically in
  the format engine IN THE PAGE; the storage-denied path (localStorage throwing) still
  loads, still saves in-memory, SAYS SO steering to Export, and still exports. No
  derived musical data stored anywhere; no upload, no share, no server.
- Suite 246/246 (11 new notepad tests incl. the verbatim anti-drift pin on Metronome's
  four inlined modules: chord, atchart, markdown, notepad). 24 Playwright checks.
  Decision 7 honored: nothing in engine/notepad.mjs knows Metronome — Triadetudes'
  adapter is a rename away. Update Log 260811.7.

## 2026-08-11 — The .atchart.md v1.1 rules land in the engine (Daniel's dispatch)

- **§2.7 first, and independently — the load-bearing half.** The frontmatter layer now
  keeps every line as a raw segment in original order, and the serializer REPLAYS the
  raw text for anything the caller has not changed: unknown top-level keys, comments,
  odd spacing all round-trip **byte-identically** instead of being re-normalized (the
  old serializer re-quoted and re-ordered — exactly the unspecified behaviour that
  forced the amendment). Landed even though nothing writes an `apps:` map yet.
- **§2.6 — the apps accessor.** `readApp(doc, id)` materializes one entry on demand
  (fresh object each call); `writeApp(doc, id, cfg)` returns a NEW document with only
  that app's entry replaced by a canonical flow serialization. **Purity is proven by
  test, not asserted in prose**: the input document's JSON is compared before/after
  both calls, and mutating readApp's returned object touches nothing. Entries are
  opaque — carried, round-tripped, never interpreted, never validated. **No schema, no
  validator, on purpose**: an unknown app id and an entry with `v: 99` both replay
  verbatim through a write to a different app.
- **The version literal.** `atchart: 1.1` parses and writes; `1` stays readable and is
  never rewritten on round trip; `writeApp` on a v1 doc is the one thing that bumps
  1 → 1.1 (an existing 1.1 stays put). Higher-major refusal unchanged.
- **§4 corpus extended**, including the test that matters most: a v1 file with no
  `apps:` round-trips **byte-identically and does not acquire a bump** — which required
  one real design move: parse-time defaults (key, meter) are no longer appended to the
  serialization of files that never wrote them.
- **Doctrine folded in** (from the grep-assertions note, both deliverables): the
  comment beside markdown.test.mjs's grep now states it is DELIBERATELY comment-blind
  (a comment-stripper fails permissive and would silently weaken a §7 guarantee), and
  engine/README.md carries the generalised rule — grep assertions are comment-blind by
  design; state the contract in the test, not module prose — naming the palette and
  decomposition-table greps as the other instances of the shape.
- Unblocks the notepad's shared component without letting it grow a format
  implementation inside itself. Suite 235/235 (8 new v1.1 tests; every existing v1
  fixture untouched and green). Update Log 260811.6.

## 2026-08-11 — Notepad child 1: the markdown engine (Daniel's dispatch)

- **`engine/markdown.mjs`** — the notepad arc's one piece of genuinely new engineering,
  written in-house because its two guarantees cannot be imported. (1) **No HTML-string
  sinks anywhere in the module** — the renderer builds the tree with createElement /
  createTextNode / textContent only, and the test suite greps the module source for all
  four banned sinks (the guarantee is so literal that the module's own comments may not
  name them). (2) **No HTML passthrough** — a typed `<script>` is text and renders as
  the visible characters, a documented and tested divergence from CommonMark, said so
  in the module header. Charter §7 made structural instead of defensive.
- **The subset and nothing more**: ATX headings · paragraphs · em/strong · bullet and
  ordered lists (one nesting level) · blockquotes · code spans · fenced blocks with
  info strings · --- rules · [text](url) · hard line breaks. Fences are OPAQUE nodes —
  info string and body byte-identical through parse, rendered as preformatted text,
  never interpreted: the hook the payload convention and the `chart` block hang on,
  with engine/atchart.mjs staying the only reader of a chart fence.
- **Links sanitize by scheme allow-list at render** (http, https, mailto, #fragment);
  `javascript:` and `data:` (and vbscript:, file:, case/space variants) have explicit
  refusal tests and render as the literal source text — inert AND nothing lost.
  **Unknown syntax degrades to text, never throws**: unclosed fence (stays literal —
  typing a fence in live preview never swallows the rest of the note), ragged table,
  stray brackets, 40-deep quotes, and a nasty-string corpus all pass with zero throws.
  **Round-trip is not claimed** — renderer, not formatter; the source stays canonical.
- **`applyEdit(src, sel, op)` is the toolbar's seam** (and the palette's, via
  `{type:"insert"}`): a pure string+selection transform. Wrapping ops toggle rather
  than nest; line ops apply across every selected line and toggle off only when all
  carry the marker; ordered renumbers 1..n and converts bullets. **The caret contract
  is tested per op** — empty selection, multi-line selection, toggle-off — with exact
  selection assertions and no DOM anywhere in the tests.
- Self-contained per the dispatch: no host wiring, no .atchart.md, no UI. Inline-
  readiness verified two ways — the family transform loads in a DOM-free vm, and a
  scratch page with the module inlined runs from `file://` with the network disabled,
  zero console errors, safe-anchor/refusal/fence probes green. engine/README.md
  updated. Suite 227/227 (15 new tests). Update Log 260811.5.

## 2026-08-11 — Triadetudes: the clock row — Harmony becomes a strip (Daniel's dispatch; family pattern)

- **The page sorts by category.** Harmony leaves the config row and becomes a
  collapsible full-width strip immediately above Shape & Motion; **Metronome and
  Transport sit side by side** — the two cards that both carry a BPM and a time
  signature, now adjacent so the "who owns the clock" paragraph has adjacency doing
  part of its work. Band order, deliberate, reads as a pipeline: **clock row →
  Harmony (what chords) → Shape & Motion (what shapes) → timeline (where am I) →
  boards.** This is the family clock-row pattern (notes/specs/at-etudes-app-family.md);
  no per-app deviation introduced.
- **Harmony gains from the width**: Build up groups key · scale · mode · progression ·
  start on · extension across one row; Break down gives the changes field REAL width —
  a seven-chord progression fits with all its editor chips and the `+` beside it,
  nothing wrapping into a cramped third-of-a-row column. The strip keeps the collapse
  control and the established summary line (`C major · Build up · Cycling 4ths ·
  from I`), still updating while folded (five panels total — Harmony's control moved
  with it).
- **Checked at 390 px first**: the clock row stacks Metronome then Transport (same
  heights as before, collapse available), Harmony stacks beneath — no taller than the
  old card column. At 1280 the two clock cards split the row fully; nothing looks
  empty.
- Layout only: DOM position + CSS reuse (the strip primitive, third instance). No
  state moved; `rawCfg()` round-trips byte-identical; no `v:` bump; one-commit revert.
  Suite 212/212; 16 interactive Playwright checks (band order, both harmony modes,
  chip editor affordances, folded summaries following); zero console/page errors;
  inspected at both widths. Update Log 260811.4.

## 2026-08-11 — Triadetudes: the Practice Log saves rawCfg() — the fact, one fix, one flag (Daniel's dispatch)

- **The fact, established before touching anything**: all four Log paths use the
  confirmed-correct serialiser. Save stores `rawCfg()` (`currentEntry().cfg`); Restore
  is `applyRaw(en.cfg)`; Export embeds the stored cfg verbatim in each entry's fenced
  JSON; Import's `looksLikeCfg` gate checks the rawCfg shape. **No entry saved since
  v0.7.3 lost the figure or mode; restore was always exact; exported .md files on disk
  are complete.** The item's worst case is disconfirmed.
- **One disagreement found, exactly as the dispatch predicted**: the **Copy
  configuration** button copied `cfgObj()` — the display JSON — which the app's own
  import gate refuses ("not a Triadetudes config"). Copy → import could never round-trip.
  Fixed: copy emits `rawCfg()`, the importable étude; the "Full configuration (JSON)"
  disclosure still shows the readable display form.
- **The corroborating tell was real but display-frozen**: `en.summary` is
  `summaryText()` at save time, so entries saved v0.7.3–260811.2 with a tones figure
  carry a stored row text whose arp clause misdescribes their own complete cfg. Detect,
  don't rewrite: the history row now derives a flag from the entry's own cfg — "⚠ saved
  before summaries named figures — this étude carries (-1,+2)[1]… (tones); Restore
  rebuilds it exactly." Pre-v0.7.3 entries (no motion keys) restore figureless via
  applyRaw's named defaults and are NOT flagged — flagging them would be a false alarm.
- **The round-trip that matters, asserted with the values that went missing from the
  display**: a tones figure + non-default mode through save→restore (byte-identical
  rawCfg, figure on the boards) and through export→import (cfg deep-equal through
  logToMarkdown→parseLogExport→merge, headless and in the DOM). A default-config test
  proves nothing here and was not the test.
- **Housekeeping folded in**: `render-dependencies.md` moved from `notes/specs/` to
  **`docs/`** (Daniel's call — it describes code; in docs/ it appears in diffs), gaining
  the per-path serialiser table above and the probe lesson (length-based fingerprints
  false-alarmed six times; content-based separated real gaps from honest no-ops — start
  content-based). Canonical verification doctrine lives in CLAUDE.md, which is
  governance-owned — the lesson is recorded beside the audit table it belongs to.
- Verified per doctrine: suite 212/212 (new export→import figure round-trip); 13
  Playwright checks incl. both round-trips, the copy/import agreement, the flag firing
  on the stale row and staying silent on the pre-grammar row; flag inspected at
  1280/390 px. `rawCfg()` unchanged, no `v:` bump. Update Log 260811.3.

## 2026-08-11 — Triadetudes: the render-dependency audit — the fixes (Daniel's dispatch)

- The three gaps the table found, closed — all one family (the config **display**
  predates a value it should show; `rawCfg()` storage was correct throughout):
  1. **`changeBpm` → `renderCfg()`** (was: sliders + collapsed lines only). A BPM drag
     now updates the cfg JSON and the notebook summary line as it moves.
  2. **`cfgObj().motion` gains `figure` (= `motionSource()`) and `mode`** — the "Full
     configuration (JSON)" had been silent about a tones figure since v0.7.3.
  3. **`summaryText()`'s arp clause shows `motionSource()`** — under a tones figure the
     notebook summary read a stale shape pattern; it now reads the figure itself
     (shape mode still shows the slot letters through the same clause).
- No behaviour beyond the missing refreshes: engine suite 211/211 untouched; `rawCfg()`
  round-trips byte-identical with no new keys and no `v:` bump (display config ≠
  storage, asserted); 9 Playwright checks confirm each gap closed, folded and unfolded;
  the changed surface (the notebook summary line) inspected at 1280/390 px. Zero
  console/page errors; zero document-level key listeners, still. Update Log 260811.2.

## 2026-08-11 — Triadetudes: the render-dependency audit — the table (Daniel's dispatch)

- **The deliverable is the table**: `notes/specs/render-dependencies.md` — one row per
  control across all five panels (Metronome, Harmony, Transport, Shape & Motion,
  timeline, plus notebook restore), one column per view (fretboard · score · keyboard ·
  timeline · collapsed summary line · describe() readout · cfg/rawCfg). Every cell
  verified live: each control changed **with all panels folded**, every dependent view
  fingerprinted before/after (content-based — innerHTML and per-chip classNames, after
  length-based fingerprints produced false alarms). The table records the render
  chains a ✓ rides on, and every deliberate non-dependency with its reason — a
  documented "no, this correctly does not refresh that" being as load-bearing as a fix.
  (The table lives in `notes/` per repo policy — the vault layer is untracked — so this
  entry is its record in git.)
- **Result: the collapsed summary lines shipped correct.** All of 260810.14's lines
  follow their controls while folded — BPM, meter, split, key, scale, mode, progression,
  set, figure, placement, playback, position — because they ride `renderCfg()`/
  `renderActive()`, which every mutating handler already reaches. The known instances
  from the dispatch (splitSel/changeMeter above the neck; changeBpm's collapsed line)
  are confirmed fixed.
- **Three gaps found, one family — the config DISPLAY predates a value it should show**
  (the storage, `rawCfg()`, was correct throughout): (1) `changeBpm` skips
  `renderCfg()`, so the cfg JSON + notebook summary sit stale after a BPM drag;
  (2) `cfgObj().motion` carries only the shape pattern — no figure, no mode — silent
  about a tones figure since v0.7.3; (3) `summaryText()`'s "arp" clause shows the stale
  shape pattern under a tones figure. Fixes follow as their own commit, per the
  dispatch.
- Deliberate non-dependencies worth naming: audio-only values (subdivision, voice,
  accents, vol, count-in, mute) touch no board; bar split re-renders score + timeline
  but not the fretboard/keyboard (marks encode order and role, not beats); progression
  edits leave the fretboard fingerprint identical when the current chord survives (the
  board draws `SEQ[st.cur]`, refreshed but honestly unchanged); a set change can leave
  score/keyboard identical (same pitches, different strings); refusal branches leave
  the figure state untouched by convention. Update Log 260811.1.

## 2026-08-10 — Triadetudes: expand and collapse on every panel (Daniel's dispatch)

- **Every card and strip folds** — Metronome, Harmony, Transport, Shape & Motion, and
  the timeline — via a chevron in the same top-right position on each. **Collapsed
  shows the header plus a one-line summary of current settings** (the item's law: a
  collapsed panel showing only its title is worse than no panel), and the line derives
  live from state — change BPM while the Metronome is folded and its line follows;
  step the étude and the folded timeline's "4 of 8" follows. Same discipline as
  describe(): the summary is the product.
    - Metronome — `72 BPM · 4/4 · beats · beep · on`
    - Harmony — `C major · Build up · Cycling 4ths · from I` (Break down: `· N changes`)
    - Transport — `72 BPM · 4/4 · 2+2 · metronome on`
    - Shape & Motion — `E-B-G · Pivot first · M-L-H · Grip · Arpeggiated`
    - Timeline — `Timeline · C · 1 of 8 · 2+2`
- **Session-only, on purpose**: state lives in a DOM class, is not persisted, and is
  not in `rawCfg()` — a shared étude opens the way the author's étude sounds, not with
  the recipient's panels folded. Round-trip asserted byte-identical, with no collapse
  key anywhere in the config.
- **390 px first, where collapse earns its keep**: folding all five panels drops the
  fretboard from ~1750 px down the page to ~420 px — the neck arrives almost at the
  top. At 1280 the collapsed grid stays clean (three summary cards in a row, two slim
  strip lines) with no reflow breakage.
- Verified per doctrine: engine suite 211/211 untouched; 16 interactive Playwright
  checks (fold/unfold all panels, live summaries, round-trip, grid integrity), zero
  console/page errors; inspected at 390 and 1280 px. Zero document-level key
  listeners, still. Update Log 260810.14.

## 2026-08-10 — Triadetudes: the chord timeline strip (Daniel's dispatch; spec §10)

- **Bars, not chords — the floating pills are gone.** The position row becomes the
  timeline: a strip in the same primitive as Shape & Motion, immediately above the
  fretboard, divided by real **bar lines** derived from time signature × bar split.
  At 4/4 `2+2` a bar holds two chords; each chord slot's width grows with its beats
  (5/4 `2+3`: the 3-beat slot is visibly wider). The Transport card's most abstract
  setting is now something you see — and the divisions **redraw live** when bar split
  or meter changes (`splitSel`/`changeMeter` now re-render the timeline; previously
  nothing above the neck answered to them).
- **The transport moved, not multiplied**: `⏮ ▶ ⏹ ⏭` left the fretboard header for
  the right end of the strip — they step through changes and the changes are here.
  The fretboard header keeps its identity line and carries no buttons; the score and
  keyboard minis are untouched. Transport card = the clock; timeline = position.
- **Both harmony modes**, chords of the progression in each (Break down: the typed
  changes, never the derived slash triads). Sounding chord AND its bar highlight, in
  time, verified under a running transport. Unparsed input hides the strip — no empty
  chrome above the neck.
- **Overflow: horizontal scroll, not a second row** (judged on screen; a second row
  pushes the neck down). Eight bars fit at 1280 px; a 16-bar progression scrolls with
  the sounding bar kept in view at both ends — the strip scrolls, never the page
  (rect-based arithmetic; `offsetLeft` answers to the wrong parent and was fixed).
- Verified per doctrine: engine suite 211/211 untouched; 27 interactive Playwright
  checks across both modes, meters and splits, zero console/page errors; inspected at
  1280/390 px — at 390 the strip stays one row tall and the fretboard stays in reach.
  Zero document-level key listeners, still. Update Log 260810.13.

## 2026-08-10 — Triadetudes: the chip row above the neck renders in both harmony modes (Daniel's dispatch)

- **The strip exposed it; the fix names it.** The chord chip row above the fretboard was
  treated as a Build-up artifact and vanished in Break down. It is not a Build-up
  feature — it is the **position indicator for the board** (which chord is sounding,
  where you are in the cycle), and that job is identical in both modes. v0.6.7's "one
  strip, two homes" moving element is superseded by **two elements with two roles over
  one dataset**: the read-only position row stays above the neck in both modes
  (`#chips` in `#chipsHome`), and the editor chips (`#bdChips` in the Harmony card's
  dock) exist only in Break down — the same split the app already makes between
  Transport BPM and Metronome BPM.
- **Labels are always the chords of the progression**, so the row means one thing
  everywhere: Build up → the triads (unchanged); Break down → the typed changes
  (`Dm7 G7 Cmaj7 D7#9 Dm6`), never the derived slash triads — the neck header already
  answers *what am I playing over it* ("F over D = Dm7 · 1st inv. …"); the row answers
  *which change am I on*.
- **Every editor affordance untouched**: tap opens the chip editor, `+` appends, `▾`
  marks multi-candidate chords, long-press deletes, drag reorders — all verified live,
  including the editor popover's re-anchoring after re-render (now against `#bdChips`).
  Editing the changes field updates the position row live; the row's chips still jump
  the position; the sounding chord highlights in both rows in time.
- **Quiet degradation**: an all-unparsed changes field hides the position row entirely
  (no empty chrome above the neck) while the editor chips keep showing the unreadable
  tokens with their ⚠ — that is their job, not the row's. An empty field falls back to
  the named default progression (existing behavior) and the row shows it.
- Verified per doctrine: engine suite 211/211 untouched; 20 interactive Playwright
  checks from `file://` offline across both modes, zero console/page errors; rendered
  and inspected at 1280/390 px with an eight-chord Break down progression — the row
  wraps to two lines on the phone and the fretboard stays in reach. Zero
  document-level key listeners, still. Update Log 260810.12.

## 2026-08-10 — Triadetudes: Shape & Motion becomes a strip above the neck (Daniel's dispatch; closes spec §7.4)

- **Layout only, reversible in one commit.** The Shape & Motion card leaves the config
  grid and becomes a full-width horizontal strip immediately above the fretboard region —
  the slot and shape the chord chip row already uses (a second instance of an existing
  element, not a new primitive). Order: config grid → strip → chord chips → fretboard;
  the chips stay against the neck, where their sounding-chord highlight works as the
  neck's position indicator. **No split** — the card stays one unit; §7.4's question is
  closed the way that makes the split unnecessary.
- **Inside the strip**, the controls read left → right as *what shape · what figure ·
  how it sounds*: string set + the "?" pivots disclosure · motion mode + figure picker +
  the figure field at real width (holds `(-1,+2)[1] - (+2,-1)[3] - (-s,+s)[5]` without
  truncation, asserted) · Placement + Playback + show-roots. The readout, the sketch
  line and the placement prose take full-width lines beneath the controls — they are
  prose, not controls.
- **390 px checked first**, per the item's stated risk: the strip reflows to stacked;
  full-page height 2887 px vs 2879 before (a wash), and Shape & Motion lands adjacent
  to the neck on the phone too — mobile is no worse, arguably better. Desktop height
  2045 vs 2008. Before/after screenshots at both widths are in the scrum note for the
  keep-or-revert call.
- **Nothing but DOM position and CSS moved.** No state change, `rawCfg()` untouched, no
  `v:` bump — round-trip and the pre-grammar/linear→free restore corpus re-asserted in
  the browser; engine suite 211/211 untouched; 12 interactive Playwright checks confirm
  every strip control still works after the move (mode switch, picker, placement, live
  neck sketch). Zero console/page errors; zero document-level key listeners, still.
  No neighbouring board touched. Update Log 260810.11.

## 2026-08-10 — Triadetudes v0.7.5–v0.7.8: the figure system completes, one pass (Daniel's dispatch, four interlocking items)

- **v0.7.6 — a target is a chord tone.** Target legality decides by PITCH CLASS against
  the sounding chord: bare `1`/`3`/`5` name the chord's own root/third/fifth
  (quality-aware, as before); any other spelling resolves to a pc and is legal only if
  the chord contains it — `[b3]` on a minor chord is now legal by derivation, provably
  the same path as `[3]`, and `[2]` on any triad is refused. **The refusal teaches**:
  "[2] is not a chord tone of Em — write (2)[3] and it becomes an approach to the
  third." — surfaced at input time by a trial-resolve so no chord ever silently plays
  nothing; the figure state is untouched on refusal. The non-voicing placement branch is
  **deleted**, not bypassed — every legal target is in the voicing, so no figure can
  escape the isolation zone. The sketch classifier and the grammar's rule are ONE
  predicate: `MOTION.classify`, called by clicking and typing alike.
- **v0.7.5 — the sketch emits the invariant.** The emitter's precedence reorders per
  spec §4.1: **scale-adjacency first**, semitone fallback, absolute degree last. A
  diatonic neighbour now emits `-s` (the invariant that follows a key or scale change —
  v0.6.6 at figure level, asserted: a figure sketched in C major re-resolved in C minor
  plays B♭, not B); a chromatic click still emits `-1`/`-2`; the harmonic-minor
  augmented second still emits `-s` (regression-pinned). The form is **tap-switchable**
  on the neck mark where both readings exist (`approachForms` names when), and the
  readout re-narrates — "the scale tone below" ↔ "a whole step below".
- **v0.7.7 — the figure gets a picker.** A named-preset `<select>` per mode plus
  Custom, following progSel: five tones presets (all bare chord-tone targets, asserted
  at load with parse checks — a preset typo cannot ship), four shape presets with
  **"Pivot first" derived from the current pivot**, never a stored literal (it follows
  when the pivot moves, verified). **Choosing a preset writes its grammar string into
  the visible field** — the picker is the on-ramp to the language. Switching mode
  selects that mode's first preset, so text can never reach the other parser — the
  mode-switch parse error is gone by construction. **The selection DERIVES from the
  figure source** after every writer — typing, the picker, restore, and every neck
  click — all four verified; typing a preset's own text derives that preset. `rawCfg()`
  stores the source, never a preset name; every existing entry restores identically.
- **v0.7.8 — sketch on the neck, and the staff goes.** The sketch panel, the echo
  staff, `renderStaff()` and the emit button are **removed** — one board fewer.
  Clicking a fretboard or keyboard note appends to the figure, draws in the Spec §2.6
  marks **through the étude's own rendering path** (the emitted part IS the rendered
  figure; only waiting approaches draw at their clicked position, same hollow 0.6
  mark), and **fills the field live** — clicking is typing, the readout narrates
  continuously, and the sketch line **names the chord the classification ran against**
  ("1 approach waiting, classified against C — click a chord tone of C (C, E, G)…").
  Tap cycles the mark's reading (target → approach → the other form → target;
  promotion only for chord tones — the same predicate); double-tap removes. The
  16-event ceiling refuses by name at the click. Playback still writes nothing to the
  buffer (asserted under a running transport); classifier, emitter and the
  parse(emit(buffer)) round-trip law pass unchanged.
- Verified per doctrine: engine suite 211/211 (motion contract updated to the two new
  laws + regression pins; new picker-derivation tests; every other pin untouched); 43
  interactive Playwright checks from `file://` offline plus real-click sanity, zero
  console/page errors; rendered and inspected at 1280/390 px at slow and fast tempo.
  Zero document-level key listeners, still; no bindings on digits or Space. `rawCfg()`
  round-trips with no `v:` bump. Update Log 260810.10.

## 2026-08-10 — Triadetudes v0.7.4: the echo staff becomes the way into the grammar (Daniel's dispatch)

- **The orphan gets the job the grammar created.** The echo staff — the app's only
  notation in v0.3, a click log ever since the score arrived in v0.4 — is now the figure
  sketchpad: click a figure on the fretboard or keyboard, press **use as note sequence**,
  and the app derives the grammar string and loads it into the field, where the readout
  narrates it back. The panel is renamed to advertise the job ("Sketch a figure — click
  notes, then load them as a note sequence") and stays collapsed by default.
- **Which clicked notes are targets? Derived, never asked** (golden rule 1): a clicked
  pitch class in the current chord's own triad is a **target** carrying its triad degree;
  anything else is an **approach** attaching to the next target — classified at click
  time against the then-current chord, whose root rides along in the buffer entry so a
  later hand-promotion names its degree against the same root. The override exists:
  tapping a note in the staff switches it target ↔ approach (a promoted non-chord tone
  takes its chord-root-relative degree by the same flat-spelling table the emitter uses).
  The buffer renders roles in §2.6's channels — targets solid with labels, approaches
  hollow at 0.6 radius, degree color diatonic, violet chromatic, no label — with a
  caption teaching the tap.
- **Emission is lossy and says so, once**: `MOTION.emitFromClicks` (shipped with the
  grammar, now consumed) writes signed-distance approaches when the click sits within
  two semitones or one scale step of its target, absolute degree tokens otherwise; the
  emitted string enters the SAME pipeline as typed input, the field switches to tones
  mode **out loud** ("loaded as a note sequence — the field is now in tones mode; octave
  and placement dropped — a figure is a design, not a fingering"). The round-trip law is
  a test: `parse(emit(buffer))` ≡ the buffer's degrees and approach relationships —
  never its pitches (the same sketch an octave up emits identically, asserted).
- **Every refusal is named**: a trailing approach with no target ("click a chord tone
  last" — the field untouched), the empty sketch, a sketch over the 16-event ceiling
  (refused at emit, before the field), and buffer overflow past 14 notes now *says*
  "sketch full — oldest note dropped" instead of silently shifting.
- **Deliberately not done, verified**: playback writes nothing to the buffer — asserted
  under a running transport; no correctness-checking, no MIDI. Zero document-level key
  listeners, still. The buffer is never stored (charter §7: the clicks are the user's
  data; everything derived passes the suite; `rawCfg()` untouched).
- Verified per doctrine: engine suite 206/206 (7 new sketch tests: classification rule,
  promoted-target rule, round-trip corpus incl. the trailing-approach error and the
  ceiling, emitted-figure resolution); 24 interactive Playwright checks from `file://`
  offline (real fretboard + keyboard clicks, tap-override both directions, all named
  refusals, playback isolation), zero console/page errors; the phase-2/3 legacy DOM
  matrix (42 hashes, 14 configs) STILL byte-identical; rendered and inspected at
  1280/390 px. Update Log 260810.9.

## 2026-08-10 — Triadetudes v0.7.3: the motion grammar and enclosures (v0.7 arc phase 3, Daniel's dispatch)

- **The grammar is engine code first** — `engine/motion.mjs` (family module, hand-inlined
  with a verbatim-checked namespace): `parse` / `serialize` / `describe` / `resolve` plus
  the sketchpad's `emitFromClicks`, with the fixed-point property (`serialize∘parse`
  idempotent) asserted at module load over a probe corpus, and every spec §8 assertion a
  running test — approaches exactly their written distance, scale approaches adjacent in
  the étude's scale, absolute degrees landing on the key's pitch class in the octave
  nearest the target, nothing hand-placed, the 16-event ceiling refusing by name.
- **The grammar as specified**: `(-1,+2)[1] - (+2,-1)[3] - (-s,+s)[5]` in tones mode,
  `(-1,+2)H - M - (-s)L` in shape mode; a leading sign is distance, an unsigned token is
  an absolute key degree; `s` is the étude's selected scale (chord-scales stay a v0.8+
  question, not improvised). **Motion follows: the shape · the tones** is a named mode
  control; the typed text re-parses under a mode switch, never silently converted; the
  legacy digit dialect still parses and normalises.
- **describe() is the deliverable**: the live sentence under the field names the idiom by
  derivation — enclosed / approached from / a run from — and the spec's own example
  renders verbatim ("The root, enclosed — a half step below, then a whole step above.").
  Parse failures are the sentence refusing to finish plus a caret at the offending
  character in a monospace line — no red box, no color. Rhythm generalises: n parses from
  the figure ("9 over 2 beats → …"), divides evenly, names awkward tuplets plainly, and
  refuses by name above the ceiling.
- **Approach markers per Spec v1.3 §2.6, now law**: 0.6 of the host radius, hollow, the
  color as stroke — degree color when diatonic, violet #7847A8 when chromatic — no new
  ring, no interval label; the slur to the target in annotation gray 1.2, drawn UNDER the
  dots; keyboard hosts the same treatment at its own radii; the score draws cue-size
  approach heads under the same color rules. The sounding-note pulse treats approaches as
  steps (they ring); the bass pedal and harmony strums still do not.
- **Line re-checked as the item demanded**: approaches put more notes per string, so the
  v0.7.0 rule holds and hardens — entering Line moves the figure to tones mode (stated),
  shape mode disables with its reason, and tones figures fully resolve against Line
  placements (the C figure's [5] lands at B-string 8). Legacy paths are provably
  untouched: the phase-2 byte-level DOM matrix (42 hashes, 14 configs) is STILL identical
  with the grammar in the file, and a null figure short-circuits to the pre-grammar order.
- **Forward-compat constraints honored** (Daniel, mid-build): `echoAdd()` widened to
  `{midi, string, fret}` at all three call sites (string/fret absent for keyboard clicks,
  nothing consuming them yet); zero document-level key listeners added — the count across
  all four published studies remains zero; no global digit/Space bindings.
- Verified per doctrine: engine suite 199/199 (20 grammar tests incl. the fixed-point
  corpus and emit precedence; 5 in-app figure-pipeline tests; every prior pin untouched);
  23 interactive Playwright checks from `file://` offline, zero console/page errors;
  figure rendered and inspected at 1280/390 px at slow and fast tempo. `rawCfg()` gains
  `motionMode`/`motionSrc` additively; pre-grammar entries restore figureless and
  identical. Update Log 260810.8.

## 2026-08-10 — Triadetudes v0.7.2: the note-event refactor completes (v0.7 arc phase 2, Daniel's dispatch)

- **One list per chord, every consumer reading it.** The producer is
  **`engine/note-events.mjs`** (new family module, hand-inlined with a verbatim
  anti-drift pin): `{midi, string, fret, role, slot, onset, dur}` — grown from
  v0.6.5's `arpOnsets`, which lives on as the alias. `role` makes an approach tone
  expressible (phase 3's consumer); `slot` is the relative-state invariant carried
  from the voicing note's birth (`string`/`fret` the derived coordinate — asserted);
  `onset`/`dur` are the single source of the subdivision arithmetic the audio path
  and the score used to compute independently.
- **All four renderers consume the list; none re-derives a note.** Audio (`strum`),
  the sounding-note pulse, the fretboard's order badges, the score (noteheads, beams
  and the bass-clef pedal), and the keyboard's active markers all read `onsetsFor()`'s
  one composition — `orderedMidis` retired, its bass register rule extracted verbatim
  into `bassMidiFor()`. The score's slot layout stays even-division by design; the
  onset-proportional layout arrives with the grammar's uneven figures.
- **Behaviour-preserving, proven twice as the item demanded, pin-first**: (1) the
  event lists a renderer consumes were frozen from the pre-refactor composition
  across six placement/playback configs × three chords and now live as a golden test
  the producer must reproduce number for number; (2) a byte-level DOM diff of all
  three visual renderers — 42 hashes across 14 config permutations spanning every
  placement, every playback, four meters and break-down mode — came back identical
  before vs after. Nothing a user can see moved.
- Verified per doctrine: engine suite 174/174 (golden event lists, full-shape and
  slot-honesty assertions, note-events anti-drift pin; every prior pin untouched);
  zero console/page errors across the capture matrix and the interactive pass;
  `rawCfg()` untouched — events are derived musical data and are never stored
  (charter §7); rendered and inspected at 1280/390 px at fast and slow tempo — and
  looking identical is, this time, the success criterion. Update Log 260810.7.

## 2026-08-10 — Triadetudes v0.7.1: the two costs, and Free gets a logic (v0.7 arc phase 1, Daniel's dispatch)

- **Free's opening chord is no longer decided by array emission order.** Per Daniel's
  call in the item: Free keeps the seed anchor and drops only the pivot term, so the
  étude begins in the isolation zone and is then *seen to leave it*. In Daniel's
  configuration Free's first chord is identical to Grip's, for the stated reason (the
  anchor), reached through the named tie rule.
- **Tie rules are named per mode, and the pin was the arbiter.** Free ties resolve to
  the lower neck position (smaller mean fret). Grip's ties — which turn out to include
  the *default étude's own opening chord* — are pinned to the historical resolution:
  earliest inversion (root position first), then the lower octave, which is the
  candidate generation order, now stated and asserted rather than accidental. The
  first cut applied the lower-position rule to both modes and the golden master
  moved — per the dispatch the pin is the authority, so the rule was scoped to Free
  and Grip's rule was named as what it always was. The default config's genuine tie
  ([5,5,3] vs [0,1,0], both anchor 1.0) is now a running assertion in both modes.
- **One cost became two named quantities** (spec §6.1.4): `voiceLeadCost` in PITCH
  (midi, voices matched by sorted order) and `placementCost` in FRETS (pivot window,
  seed anchor). Behaviour-preserving today — the arithmetic-identity test proves
  pitch-led equals fret-led while the set is fixed, and every characterization pin
  passed untouched — and it is the precondition for six strings, where one pitch has
  three fingerings.
- **The ladder is named and bounded.** Free walks the neck (roadmap §1.1's Ladder,
  previously arriving by accident); within three frets of the neck's end it wraps —
  re-seeking in the lowest position against the previous voicing transposed down an
  octave, the box jumping visibly to the nut. The item's verified two-cycle walk
  passes verbatim: 5 6 7 9 10 10 12 → 1, then 1 2 4 5 5 7 8 9, one wrap, nothing past
  the drawn board. Grip provably never wraps.
- **The readout says what each mode is doing and what it costs**, derived per render:
  Grip "30 semitones of movement across the cycle (Free would take 24)"; Free "24
  against 30 for Grip — wraps to the nut at bar 8"; Line gets its sentence too.
  Movement totals are derived musical data, never stored; `rawCfg()` unchanged, no
  new keys, round-trip no-op, restore corpus (box→grip, linear→free, line) re-proved.
- Verified per doctrine: engine suite 170/170 (new costs suite: arithmetic identity,
  seed rule, both tie rules firing on the real default-config tie, the verbatim
  ladder walk, movement totals 30/24, grip-never-wraps); 15 Playwright checks from
  `file://` offline, zero console/page errors; rendered and inspected at 1280/390 px
  at fast and slow tempo. Update Log 260810.6.

## 2026-08-10 — Triadetudes v0.7.0: a voicing becomes a note list, and Line goes live (backlog item, Daniel's dispatch)

- **The first slice of the note-event refactor**: a voicing is no longer three frets
  positionally bound to the string set but a list of `{string, fret, midi}` — still
  exactly three chord tones, ascending in pitch, midi carried rather than recomputed.
  All nine call sites converted (cost function, box extent, `arpOnsets`, fretboard,
  score, keyboard, and the characterization pin's accessors); nothing indexes a note by
  string position anymore. Roles, onsets and durations stayed where they were — this is
  the refactor's first slice, not a second representation beside it.
- **Line is selectable.** `lineVoicing()` implements spec §6.1.2 verbatim: window tones
  taken in the window, remaining tones minimising total fret span, at most three notes
  per string, ties → tighter span → nearer the pivot centre → the lower string.
  Stateless per chord — a line has no grip continuity. **The item's eight-chord table
  passes as the assertion corpus, both columns**: Grip pinned unmoved through the
  representation change, and the Line column reaches Daniel's stated placement — the C
  chord's fifth at B-string 8 beside the third at fret 5, two notes on one string, with
  the isolation box tightening from 3–8 to 5–8 exactly as the item predicted.
- **One nuance in the item's prose, pinned precisely rather than papered over**: "in
  every differing row the pitches are unchanged" holds exactly for the mid-progression
  moves (C, Em — same sounding pitches, new location); the *last* C differs in octave
  because Grip had drifted to E4-G4-C5 by positional continuity while the stateless
  Line returns to C4-E4-G4 — identical to the first C, per the table's own rows. Pitch
  classes are identical in every row; the test states the property exactly.
- **The H-M-L question resolved by a named rule, said out loud**: under Line the shape
  field is disabled and the hint states that Line plays its notes in placement order,
  low to high (a slot stops being a bijection when two notes share a string); tones-mode
  patterns arrive with the motion grammar. Block under Line still sounds all three and
  the hint says *sounded*, not gripped. The pulse rings the shared-string notes
  individually; `line` round-trips through `rawCfg()`; stored `linear` still resolves
  to `free`, provably never `line`.
- **Caught by the doctrine, worth recording**: the in-page v0.6.5 self-test still called
  the old `arpOnsets` signature and threw at page load — killing every statement after
  it — while the headless suite stayed green (the engine slice cuts above the self-test
  block). The zero-console-errors Playwright gate caught what the unit suite could not;
  fixed, all green.
- Verified per doctrine: engine suite 164/164 (new line corpus file; every prior pin
  through the representation change — golden masters byte-identical in value, accessors
  updated; the onsets equivalence oracle re-proved against the note list); 19 Playwright
  checks from `file://` offline, zero console/page errors; Daniel's configuration
  rendered and inspected at 1280/390 px. Update Log 260810.3.

## 2026-08-10 — Triadetudes v0.6.14: grip, line and free (backlog item, Daniel's dispatch)

- **Placement's states renamed to what they mean**, correcting v0.6.13's axis (the PO's
  wireframe misread, per the item — the build was faithful to the item it had): **Grip**
  (one note per string, playable as a chord, anchored to the pivots — was `box`),
  **Free** (the grip chosen by smoothest voice-leading, anchor released — was `linear`),
  and **Line** (free placement along the set, up to three notes per string — roadmap
  §1.4's grip-vs-line axis), which is **present but disabled** with its one-line reason
  ("needs the note-event refactor (v0.7)") — a named missing state, not a silent
  absence, per the v0.6.8 doctrine. v0.7a gains a load-bearing consumer.
- **The storage trap, asserted from the real restore path**: stored `box` → `grip`,
  stored `linear` → **`free`** — never `line`, which is new and has no history; unknown
  and absent values land on `grip`. All six branches pinned in Playwright plus in-page
  asserts; the restore corpus grew by the v0.6.13 era; additive, no `v:` bump,
  round-trip no-op with the new values.
- **The box stops being a mode**: the "?" disclosure now gives one sentence per
  placement and says the dashed box simply draws where the figure ended up living — a
  consequence of the placement, not a setting. Button titles carry the same sentences.
- Verified per doctrine: engine suite 158/158 (panel suite re-voiced to grip/free; all
  pins green — Grip reproduces the pinned `box` cost weights exactly); 18 Playwright
  checks from `file://` offline, zero console errors, incl. disabled-Line inertness;
  panel inspected at 1280/390 px. The motion-grammar §6.1 correction was already made
  by the PO session in the same pass. Update Log 260810.2.

## 2026-08-10 — Triadetudes v0.6.13: the panel says what it means (backlog item, Daniel's dispatch)

- **The ⚠ answered empirically before building** (Daniel's ask): across all 5,760
  voicings in the full config space, no single figure exceeds 9 semitones of pitch span
  or 4 frets of grip — today's engine cannot produce the Linear picture per-chord. What
  does widen is the union box across a progression (to 8 frets in 4 of 720 configs,
  worst: C harm scaleUp on 3-4-5) because the pivot cost is soft. The item's reading
  confirmed: effectively Box, nothing guaranteeing it, no separate bug to file.
- **The set selector names pitches** — `E-B-G · B-G-D · G-D-A · D-A-E`, derived from
  `OPEN` by `setLabel()` (no typed table; string numbers remain as tooltips), read
  high → low exactly as the numbers were.
- **The pattern speaks slots**: `H-M-L` (H = the set's highest-pitched string, one
  convention) in the field, the hint, `cfgObj()`'s `motion.pattern`, and the summary
  string; order badges unchanged (they were always order positions). Digits still parse
  and normalise on sync — old muscle memory and pasted configs unpunished. A pleasant
  consequence of slot display: the field text no longer changes on a set change at all.
- **Placement `Box · Linear`** — two named options, not a checkbox. Box (default)
  weights the isolation zone in `chooseVoicings` exactly as today — the golden masters
  pin it byte-identical; Linear releases the pivot constraint to pure voice-leading
  (the ratified roadmap-§4 constraint, exposed; asserted to actually differ with
  high-seated pivots). **Overflow widens the drawn box** — asserted on the worst
  surveyed case, `st.placement` untouched; never a silent fallback.
- **Playback `Arpeggiated · Block · Both`** retires "empty = block chord": emptiness
  means emptiness, playback is named. Old entries derive it from the retired encoding
  (`arpPattern:null` → Block) and restore identically — asserted key-by-key across a
  four-era corpus, plus the new-shape round-trip no-op. `Both` strums the harmony under
  the line's downbeat: composed in `onsetsFor()` over an untouched `arpOnsets` (the
  equivalence pin stands), strum events flagged so the v0.6.5 pulse skips them (harmony
  context, not steps — the bass-pedal doctrine extended), and mute-chords still mutes.
- **Two robustness holes found by the tests and fixed**: a foreign/imported config
  whose pattern names strings outside its set made `applyRaw` throw (v0.6.6's slot
  comparison; reachable since v0.6.9's import) — now stale-data-not-a-crash; and one
  whose pivot string sits outside its set produced a garbage default pattern — now
  re-seats through `defaultPivots()` first.
- The pivots/box/badges prose moves into a "?" disclosure (the item's recommendation) —
  the concept keeps its home, the denser panel keeps its calm.
- `rawCfg()`: pattern storage unchanged (absolute strings beside `set`, slots derive on
  load); `placement`/`playback` join as additive keys with derivation defaults, the
  same ratified mechanism as v0.6's `harmonyMode`. No `v:` bump.
- Verified per doctrine: engine suite 158/158 (new panel suite: derived labels, slot
  dialects, placement-differs, box-widening, displayPattern; all pins green); 28
  Playwright checks from `file://` offline, zero console errors; panel inspected at
  1280/390 px. Update Log 260810.1.

## 2026-08-09 — Triadetudes v0.6.12: BPM and click sound join the Transport (Daniel's review additions to the 7/4 item)

- **BPM slider** between the transport buttons and the Time sig/Bar split row — a mirror
  of the Metronome card's, per the item's one-state-two-views discipline: bounds cloned
  at init (no drift), both sliders drive one `changeBpm()`, `syncBpmUI()` resyncs both
  on every move and restore. **No tap tempo in the mirror**, per Daniel. Mid-run tempo
  bending unchanged (the core's grid-bend rule, already pinned).
- **A "metronome" checkbox** leads the checkbox row (`metronome · count-in · mute
  chords`) — Daniel's second-round call, replacing the first-pass Sound button: a
  selection box reads naturally beside count-in. Same one-state discipline: checkbox
  and the Metronome card's Sound button drive the same `st.clickOn` through
  `syncClickUI()`, restores sync both. Play-along setup (metronome off · mute chords)
  now lives entirely in the Transport. Also per review: the Bar split label breaks
  after the name, "(beats per chord)" entirely below it, selects still sharing their
  baseline.
- Range sliders on light cards take the neutral ink accent (Spec v1.2 rule 8 — the
  default browser blue sat too close to degree-3's family); the dark Metronome card
  keeps its light accent.
- Verified: both mirrors tested in both directions plus restore; suite 153/153; zero
  console errors; card inspected at 1280/390 px. Update Log 260809.10.

## 2026-08-09 — Triadetudes v0.6.11 + Metronome v1.0.1: 7/4, and a time signature in the Transport (backlog item, Daniel's dispatch)

- **7/4 is a family change, shipped as one**: the meter joins the shared metronome block
  in BOTH carriers (Triadetudes and the Metronome study), `SPLITS[7]` lands in the
  established style (`[7] · 4+3 · 3+4 · 2+2+3 · 3+2+2 · 2+3+2`), and
  `engine/metronome.mjs` + its verbatim anti-drift pin moved together — the Metronome
  study re-verified in the same pass (v1.0.1: loads clean, runs in 7/4, seven lamp
  dots). `subdivisionName()` asserted across every 7/4 split × arpeggio lengths 1–16
  (the 2.33-beat case names itself "whole-note triplet (3 over 7 beats)" by
  `writtenValue`'s existing ≥ rule); seven lamp dots confirmed at 390 px.
- **The Transport gains a Time sig selector, left of Bar split** — a mirror, not a
  second control: options cloned from the shared block at init (one list, no drift),
  both selectors drive one `changeMeter()`, and `syncMeterUI()` resyncs both on every
  change and restore. Sync tested in both directions, including a change made with the
  Transport card scrolled out of view.
- **The v0.6.6-disease bug the placement exposes, fixed by named rule**: `pattern()`'s
  `|| [st.meter]` silent swallow is REMOVED (a source-form test pins its absence);
  every meter change routes through `splitFor()` — keep the split only if the identical
  grouping exists in the new meter, else the new meter's whole-bar default, visible in
  the selector. Not total, honestly so: groupings sum to their meter, so a real meter
  change lands on the whole bar and says so on screen.
- **Mid-playback meter changes defer to the next bar line** — the card's own
  Play-joins-at-the-next-bar doctrine, now in the clock itself: `setMeter()` queues
  while running, the pump applies the change exactly on a bar boundary with beat
  indices continuous (étude join points survive) and bar/beat numbering rebased; the
  lamp follows the CLOCK's meter, redrawing at the bar line where the change lands, so
  lamp and clock can never disagree (asserted live: state 7 / clock 4 / queue full
  right after the change; clock 7 / queue empty / seven dots one bar later). Setting
  the meter back before the bar line cancels the queue. The selector is never disabled.
- **Deliberate omission for Daniel's call, raised not resolved**: no `[1,6]`/`[6,1]`
  in `SPLITS[7]`, though 5/4 carries `[1,4]`/`[4,1]` — a one-beat chord against a
  six-beat chord is not a grouping anyone practises, but the asymmetry should be a
  decision: add them to 7, or drop 5/4's pair.
- **Review fix, same day (Daniel):** the wrapped "Bar split" label pushed its select
  below the Time sig's — the row now bottom-aligns (`.row2.alignEnd`), selects sharing
  a baseline at both widths (0 px delta, asserted and inspected).
- Verified per doctrine: engine suite 153/153 (five new metronome-core deferral tests;
  split-rule walk over every meter transition; the existing split-sum invariant covers
  7 automatically; 3/4–6/4 golden masters byte-identical); 24 Playwright checks across
  both studies from `file://` offline, zero console errors; `rawCfg()` shape unchanged
  and legacy meter/split restores identity-checked for all four old meters; the two-up
  Transport row and the seven-dot lamp inspected at 1280/390 px. Update Log 260809.9.

## 2026-08-09 — Triadetudes v0.6.10: all twelve keys (backlog item, Daniel's dispatch)

- **The key selector reaches every pitch class.** Db/C#, Gb/F# and B join the nine —
  print-era residue removed; break-down romans, the chip wheel and `resolveRoman()` all
  supported twelve already, and the selector was the only gate.
- **The spelling is a derivation, not a table** (the item's rule, golden rule 1): of the
  enharmonic spellings of a tonic, the one whose scale carries the fewest accidentals
  wins, ties toward flats. That yields **Db major but C# harmonic minor, Gb major but
  F# minor, Ab minor over G# minor** — and a load-time assertion proves **no offered
  scale needs a double accidental, across all 12 tonics × 3 scale types** (melodic
  minor confirmed: F#/C# clear the raised-sixth pressure). `FLAT_KEYS` now derives from
  the same arithmetic (flat naming for keys whose major scale is flatward), reproducing
  the old set exactly for the old keys — the two lists can no longer drift. `KEYS` is
  the major-scale snapshot; the selector re-derives per scale.
- **One true tie found in the whole 12×3 space and pinned**: pc 1 melodic minor — Db
  (with Fb) and C# (with B#) both spell clean at six accidentals, so the ratified
  flats-tie-break yields **Db melodic minor**. If C# melodic minor is preferred, the
  tie-break becomes "flats in major, sharps in minor" — flagged for Daniel, one line
  either way.
- **Restores are pitch-class-true**: saved keys normalize through `pcOf()` to the
  canonical spelling for the entry's scale. All nine legacy keys × three scales restore
  as themselves (asserted, all 27); a foreign `C#`+major normalizes to Db at the same
  pitch class. No format change, no `v:` bump.
- Verified per doctrine: engine suite 143/143 — the KEYS-looping invariants (voicings,
  sevenths, pivot sweep) now cover twelve keys automatically, the fixed-key golden
  masters pin the nine byte-identical, and the roman path is asserted **on screen**, not
  just in the engine (`ii7 V7 Imaj7` in Gb renders Abm7 · Db7 · Gbmaj7). 55 Playwright
  checks from `file://` offline, zero console errors, readout/chips/score/fretboard
  regex-swept for stray double accidentals in B, Db/C# and Gb/F# across all three
  scales; inspected at 1280/390 px. Update Log 260809.7.
- **Report-back (the item's open question):** the selector's label does change under
  the cursor on a scale change (Db major → C# harmonic minor) — rendered and judged:
  it reads as instructive, because the entire page respells in the same instant (chips,
  readout, staff), the selection stays at the same list position, and the sounding key
  is audibly unchanged. Recommend keeping the single mutating label over a `Db / C#`
  dual label; screenshots captured for Daniel's own call.

## 2026-08-09 — Triadetudes v0.6.9: the notebook round-trips (backlog item, Daniel's dispatch)

- **Import lands, and the export learns to deserve it** (roadmap §2's Import line, S as
  rated). The fenced JSON block in each exported entry now carries the **full entry**
  (id, savedAt, minutes, title, summary, notes, cfg) instead of only the config — same
  visual document, lossless round-trip. New **Import (.md/.json)** button beside Export:
  an exported log **merges** back in (dedup by id, append unknowns, sort by date —
  import never deletes, re-import is a no-op), and a bare `.json` config applies as the
  current étude with restore semantics (nothing saved until the user saves) — the
  "étude import" half of Daniel's ask, one branch.
- **Pre-v0.6.9 exports import degraded but intact**, by pinned policy rather than
  improvisation: configs arrive whole (the point of migration), ids are content-hashed
  from the entry text (so re-importing an old file is idempotent too), dates
  reconstructed from the entry's human line plus the export header's year — V8 parses
  the year-less form into 2001, so the header-year injection is load-bearing — falling
  back to import time, prose intention/accomplished recovered. The import message says
  "from an older export (dates approximate)".
- **Pure and seeded for the notepad arc**: `logToMarkdown` / `parseLogExport` /
  `mergeLog` are DOM-free functions above the engine-slice cut, harvested by the
  characterization loader, written against the fenced-JSON-under-headings convention
  the notepad decisions ratified and `.atchart.md` §2.5 preserves — marked for
  absorption into `engine/notepad.mjs` (the `arpOnsets` precedent). Builder's check
  from the item ran: the notepad module has not landed, so the seed lives in-study.
- Bad files are data (charter §7 boundary clause): broken JSON, foreign JSON, truncated
  fences and headerless files all produce a named message beside the button — mixed
  files import the intact entries and count the broken ones. `rawCfg()` untouched, no
  `v:` bump.
- Verified per doctrine: engine suite 137/137 (new headless notebook suite: lossless
  round-trip field-identical, degraded policy pinned exactly incl. the 2026 date
  reconstruction, garbage/mixed files, merge idempotence; all prior pins green); 18
  Playwright checks from `file://` offline driving the **real file input** — export,
  wipe, import, history byte-identical; old-format import restores a break-down étude
  exactly; bare-config apply; two failure modes named — zero console errors; notebook
  inspected at 1280/390 px. Update Log 260809.6.

## 2026-08-09 — Triadetudes v0.6.8: the readout says only true things (backlog item, Daniel's dispatch)

- **No partial read is false anymore.** The break-down readout reorders to
  **`F+ over D = DmMaj7 · 2nd inv. · …`** — "F+" true, "F+ over D" true, the whole line
  true; the bass sits between the triad and the equality it makes hold. Chips take
  **slash notation**: big `F+/D`, small `= DmMaj7` — and `F+/D` is the app's own input
  syntax, so the chip reads back in the language the user types. The small line is
  suppressed when it would only repeat the big one (`F/G` chips no longer echo
  themselves). The deliberate register difference stands for Daniel's inspection: the
  readout says "over" (prose has room), the chip says "/" (it doesn't).
- **The root's red comes off the source symbol** in both readout branches (the build-up
  arrow variant included) — a test asserts the readout emits no inline color at all.
  And the concrete bug on the element Daniel was looking at is fixed: **current and
  unreadable chips no longer share a costume** — current is ink weight with a solid
  heavier border, error keeps red dashed (the honest use of an alarm color); a computed-
  style check pins that they differ by border style, not color alone.
- **The symmetry is now visible**: `classifyTriad` returns three readings for an
  augmented subset, and the engine now registers each — `DmMaj7` grows its ▾ offering
  **F+ / A+ / C#+** (b3 first, consistent with the rootless-seventh stack), one guitar
  shape with three names, moved in major thirds. Two engine changes in
  `engine/upper-structure.mjs` (register every off-root aug reading; aug roots keep
  their degree spelling — C#+ no longer respelled Db+ by the stacked-third double-
  accidental check, since a symmetric triad's members take the chord's own degree
  names). Module re-inlined, anti-drift pin re-verified.
- **Recorded, not fixed here, per the item's scope**: the wider `--red` leak into
  interface furniture (Play button, danger/delete, build-up selection states) — and one
  more sighting for that list: the score's small triad reading under each break-down
  symbol is also red. Re-deciding the accent color is its own item with Spec
  consequences.
- Verified per doctrine: engine suite 131/131 (new aug-rotation test; characterization +
  anti-drift pins green; degree colors on the boards spot-asserted unmoved); 28
  Playwright checks from `file://` offline, zero console errors — the DmMaj7 strings
  pinned verbatim, a nine-symbol corpus asserting no `triad = symbol` substring without
  the bass between, no inline color in the readout, cur/err computed-style separation,
  the ▾ rotation list; rendered and inspected at 1280/390 px in both modes.
  Update Log 260809.5.

## 2026-08-09 — Triadetudes v0.6.7: the chip editor comes to the changes (backlog item, Daniel's dispatch)

- **Placement fix, per the item: nothing new built.** In break-down mode the chip row and
  its `+` now dock inside the Harmony card, directly under the changes field — the input
  lives beside the field that writes the same data. In build-up mode the row stays at its
  stage position above the fretboard (a read-only where-am-I display). **One element, one
  render path**: `renderChips()` moves the single `#chips` node between two new anchor
  containers (`#chipsDock` in the card, `#chipsHome` at the stage) chosen by mode; a
  count assertion in the checks pins exactly one row through mode round-trips and
  notebook restores. Element IDs unchanged (new IDs added, none renamed, per v0.6.6's
  constraint).
- **Popup geometry**: the editor now clamps to the viewport vertically as well —
  flipping above its anchor chip when there is no room below — and scrolls itself into
  view. Pre-move finding, recorded as the item asked: the popup was NOT already broken
  at 390 px (horizontal clamp held on first and last chips), so the vertical flip is
  new capability for the docked position, not an inherited-bug fix.
- Both entry paths verified in the new home: `+` appends (seeded from the last symbol,
  `G7` on empty — reachable even with an empty progression) and opens the editor on the
  new chip; the text field round-trip is pinned — a ▾ choice on `G9` survives a text
  edit that leaves that token untouched.
- One bug of this build's own making, caught by the doctrine before it shipped: a
  variable collision in the editor's new positioning code (`h` shadowed the heading
  helper) broke the page script entirely; the zero-console-errors gate caught it on the
  first verification run.
- Verified per doctrine: engine suite 130/130, characterization + all anti-drift pins
  unmoved; 23 Playwright checks from `file://` offline, zero console errors — mount per
  mode, single-row assertion across two mode round-trips, editor fully within viewport
  on first and last chips at 1280 px and 390 px, restore-driven mounts both ways;
  rendered and inspected at both widths in both modes. Update Log 260809.4.

## 2026-08-09 — Triadetudes v0.6.6: the design survives a context change (backlog item, Daniel's dispatch)

- **The reset is gone, by representation rather than patching.** A string-set click used
  to run three resets (pivots re-defaulted, arpeggio pattern wiped, position zeroed), and
  key/scale changes re-defaulted the pivots too. Root cause per the item: the design was
  stored absolute (string/fret numbers) when its meaning is relative (slot of the set,
  scale degree). New shared module **`engine/string-sets.mjs`** encodes the law: patterns
  translate through slot lists (`3-4-2-2` on 2-3-4 = mid-low-high-high = `4-5-3-3` on
  3-4-5 — the item's worked case, pinned by name in module load-asserts, engine tests,
  and the in-page self-tests), pivots re-seat by scale degree with the octave nearest the
  prior fret so the box slides rather than jumps. All derived by named rule and asserted;
  translation is silent — the field just redisplays, because nothing went wrong.
- The three handlers now call `changeSet`/`changeKey`/`changeScale` (translate + re-seat)
  and reset nothing. **Build call, per the item's invitation: `st.cur=0` dropped on all
  three** — the progression's shape is unchanged by a context change, so the position
  survives too. Serialization untouched: `rawCfg()` still stores absolute strings beside
  the set, no `v:` bump, and a pre-item notebook entry restores byte-identically (tested).
- **The two-card regroup**: Design and Context & Motion dissolve into **Harmony** (key ·
  scale · build-up/break-down · progression · start-on · bass) and **Shape & Motion**
  (string set + pivots hint · arpeggio pattern + subdivision readout · root notes + badge
  hint). DOM-only: every element ID unchanged, and the notebook restore path drives the
  new layout untouched. At 1280 px the four cards (with Metronome and Transport) now fill
  one row evenly — tighter than the five-card wrap it replaces; inspected at 390 px too.
- One cosmetic fix exposed by the new freedom: a translated box seated high could run its
  dashed border off the SVG edge (pre-existing v0.5 rendering; voicings may legally sit at
  NFRETS+2). The border now clamps to the drawn board.
- Verified per doctrine: engine suite 130/130 — `engine/tests/string-sets.test.mjs` covers
  the worked case by name, slot round-trips across all four sets and pattern shapes incl.
  the 16-note ceiling, the pivot sweep across all keys × scales × sets asserting degree
  preserved *and* octave nearest, plus headless no-reset behaviour through the study's own
  transition functions and a cycle-all-sets-return-home identity. Characterization +
  anti-drift pins unmoved, new verbatim pin on the string-sets inline. 48 Playwright
  checks from `file://` offline with zero console errors, including the click-through of
  the reported bug (custom pattern + custom pivots, all four sets cycled: figure and box
  translated, `arpCustom` true, position held). Screenshots inspected at both widths.
  Update Log 260809.3.
- **Report-backs from the item:** (1) watched before/after, the nearest-octave rule reads
  as a true translation — the box slides diagonally because the *same pivot pitches* live
  higher on the lower string; the grip visibly travels rather than teleporting. (2) The
  sibling check: **Tetrad Voice-Leading carries no equivalent reset today** — its set
  change swaps precomputed passes and preserves position, with no user-authored pattern
  or pivots to destroy; it becomes a string-sets.mjs consumer the moment its roadmap adds
  them. **Modes-from-Pentatonic-Boxes has no string-set concept at all.** No fix items
  needed; finding on record here.

## 2026-08-09 — Triadetudes v0.6.5: the sounding-note pulse (backlog item, Daniel's dispatch)

- **The missing half of the order badges: which note is sounding right now.** One moving
  element, per Daniel's design decision in the item: a neutral ring (charcoal on light,
  white on black keys), concentric with the sounding dot, expanding from the dot's own
  radius and fading in ~180 ms. Dot fill, size, label, order badge, isolation box: all
  untouched. Fretboard and keyboard pulse from **one** subscriber and one event; ring
  geometry is a ratio of the host dot (fret r 14, keys r 6–7.5), so one tuning serves both.
- **The pulse is the transport's, not the audio's**: onset derivation was lifted out of
  `strum()` into a pure `arpOnsets()` — the note-event seed, carrying v0.7 §1.4's field
  names (`{midi,string,fret,role,offset,dur}`, minus `slot`) so the note-event refactor
  absorbs it rather than migrating it. Both the audio path and the pulse consume that one
  list, which is why play-along (chords muted) still shows where in the figure you are.
  **The bass never pulses** — settled by Daniel: it's a pedal, filtered by `role`, and on
  the keyboard the bass marker visibly holds still while its neighbours pulse.
- Block chords spawn their three rings 28 ms apart, overlapping into **one gesture**
  (rendered both ways per the item; the overlap reads correctly — choice recorded here).
  Arpeggio mode keeps one ring alive at a time. `prefers-reduced-motion: reduce` degrades
  to a fixed-radius fade. Pulses live in their own SVG layers (the keyboard grew layer
  structure for this) so chord changes never kill a mid-flight ring; nothing was added to
  `rawCfg()` — the cue exists only while the transport runs.
- Verified per doctrine: engine suite 119/119, including the new headless onset tests
  (invariants across every meter split × arp on/off × both harmony modes) and the
  **equivalence pin** — `arpOnsets` reproduces `strum()`'s previous inline scheduling
  number-for-number, so the audio is provably unmoved. 14 Playwright checks from `file://`
  offline (ring on a derived (string,fret); both views on the same midi; no bass pulse
  with a bass sounding; play-along pulse; break-down pulse; reduced-motion fade;
  stop-clears-all), zero console errors; screenshots inspected at 1280/390 px at 60 and
  160 bpm plus pulse-timed close-ups of both boards. `hugo` + `check_site.py` clean.
  One deviation from the item's acceptance wording, surfaced for review: the literal
  "last onset + duration within the chord's span" assertion contradicts the shipped legato
  behaviour the same item pins as unchanged (note tails ring past the span by design), so
  the structural assertions bound the **onsets** to the span and durations to positive —
  the tails stay faithful to the audio. Update Log 260809.2.

## 2026-08-09 — Triadetudes v0.6.0: the harmony panel — break-down mode + chip editor (backlog item, Daniel's dispatch)

- **Break-down mode is the new front door** (roadmap §3.1): one **Harmony** card with two
  modes. *Build up* is the previous behavior relabeled, and the "Hear the triads over a
  bass" menu now lives inside it — extension-selection and progression-selection are one
  musical decision. *Break down* takes the changes as you'd face them on a gig —
  `Dm7 G7 Cmaj7`, `ii7 V7 Imaj7`, `Fmaj7#11`, `G7alt`, `F/G` — and derives per chord the
  upper-structure triad on the selected string set plus the chord root as the bass, on the
  lower staff and in the audio.
- **Nothing is looked up; everything is derived** (golden rule 1 / charter §7): the new
  shared module `engine/upper-structure.mjs` derives candidates from `parseChord()` output
  by four named rules (chord-tone triads · tension triad on the b7 · tritone-sub triad ·
  triad identity) with a named per-family ranking; roadmap §3.1's decomposition table is
  enforced as the assertion corpus in `engine/tests/upper-structure.test.mjs`. Roman
  numerals resolve against the étude's key via the new `resolveRoman()` in
  `engine/chord.mjs`, tested across all twelve keys and all three scales. Both modules are
  hand-inlined into the study (the metronome precedent) with a verbatim anti-drift pin.
- **Chip editor** (§3.2): chips are now writable — tap to edit (root wheel + quality
  menu), "+" to append, drag to reorder, long-press to delete, "×2" to repeat. Chips show
  both identities (big `B°`, small `= G7`); where one symbol holds several honest triads
  the chip grows a ▾ (`G9` → B°, F, or Dm; per Daniel's call the menu offers *every*
  derived candidate) and the choice is remembered per chord in the config. `°7` rotates
  its stacked-m3 reading on each repeat. Unparseable tokens are data, not a crash: the
  chip carries the parser's message and the rest of the progression still renders.
- Everything round-trips through `rawCfg()`/`applyRaw()` — including per-chord ▾ choices —
  so the practice notebook restores break-down études exactly; pre-v0.6 entries restore
  as build-up études unchanged.
- Verified per doctrine: engine suite 115/115 (characterization golden-masters ran against
  the edited study — build-up's musical output is pinned unmoved); 40 Playwright checks
  from `file://` with network disabled (mode switch, mixed roman/alt/slash/garbage input,
  ▾ choice + round-trip, old-config restore, ×2/append/delete/drag, °7 rotation, score
  symbols, bass audio), zero console errors; screenshots inspected at 1280 px and 390 px;
  `hugo` + `tools/check_site.py` clean. Update Log 260809.1.

## 2026-08-09 — Triadetudes v0.5.5: mini transports on every board (Daniel's request, Cowork)

- Each of the three stage boards — fretboard, score, keyboard — now carries a small
  ⏮ ▶ ⏹ ⏭ cluster top-right: step back/forward (with strum), play the étude, stop.
  Same semantics as the Transport card (⏹ also quick-stops a standalone metronome);
  no more scrolling to the cards mid-practice. First installment of the roadmap's
  §3.3 practice-posture work.
- Verified per doctrine: 8 Playwright checks from `file://` (minis on all three boards,
  step/play/stop wired across different boards' clusters), zero console errors;
  suite 85/85.

## 2026-08-08 — NEW APP: Metronome v1.0 — the first At-Etudes appliance (Daniel's direction, Cowork)

- **`/studies/metronome/`** — the shared metronome component, standing alone as its own
  published page: the dark appliance block (family look), three click voices, tap tempo,
  accents, subdivisions to 16ths, beat lamp. Settings persist locally; single
  self-contained file, offline from a double-click. Wrapper page + landing card added.
- **The notepad, with the pattern built in**: a free-text pad (autosaved) plus saved
  notes, where **every saved note is stamped with the metronome's settings at that
  moment** — an idea remembers the tempo it arrived at. *Apply* on any note restores
  the metronome to that moment; *Export (.md)* writes pad + notes with each note's
  settings as a fenced JSON data block. That text-plus-machine-readable-payload shape is
  deliberate: it is the seed of the idea-development notepad Daniel wants to grow and
  spread to the other apps (backlog: *The notepad pattern*).
- The **anti-drift CI test now covers both carriers** (triadetudes + metronome): every
  app inlining the component must match `engine/metronome.mjs` verbatim or deploy blocks.
- Verified per doctrine: 14 Playwright checks from `file://`, network disabled, zero
  console errors — ticking, tap tempo, note save/apply/export with settings payload,
  full persistence across reload. One real bug caught and fixed in verification: the
  in-page self-test ran before config load and clobbered stored settings on every visit.
  Engine suite 85/85.

## 2026-08-08 — Triadetudes v0.5.4: the metronome block stands alone (Daniel's design, Cowork)

- **First card, top-left, inverted** — the family convention, stated in the block itself:
  every At-Etudes app carries this metronome, first block, this look. Ink ground,
  light-on-dark controls, inverted primary Start button; the beat lamp now lights
  white-on-charcoal (downbeat full white + scale bump) instead of fighting a white card.
  It reads as an appliance among the étude's paper-white controls, which is the point.
- **Three click voices** — one small Voice select, no UI sprawl: **beep** (square, the
  original), **wood** (short triangle "tock"), **tick** (high-passed noise, hi-hat-ish).
  All synthesized inline, zero assets, per-voice accent character; changing voice
  auditions it. Voice rides in the config; pre-v0.5.4 entries default to beep.
- Verified per doctrine: 13 Playwright checks from `file://` (card order, computed dark
  background, all three voices scheduling, lamp palette, join/stop/play-along semantics
  intact, config round-trip), zero console errors; engine suite 85/85, anti-drift and
  characterization pins intact.

## 2026-08-08 — Triadetudes v0.5.3: the metronome becomes a standalone shared component (Daniel's direction, Cowork)

- **Inverted the clock ownership** per Daniel's design: the metronome is now its own
  machine — own card above the Transport, own Start button, BPM + **tap tempo**, time
  signature, accents, subdivision (beats/8ths/**triplets/16ths**), sound toggle, volume,
  and a visual **beat lamp**. The étude transport is a *subscriber*: **Play joins a
  running metronome at the next bar boundary** (grid-locked — verified to <5ms), so the
  click you already hear is the count-in. If the metronome isn't running, Play starts it
  (optional count-in bar). Stopping the étude leaves a self-started metronome running;
  the metronome's Stop stops everything — it owns the clock.
- **The component is shared-by-design:** canonical source is `engine/metronome.mjs`
  (pure timing core, injected time, 9 CI tests — grid math, tempo-bend continuity, tap
  averaging, bar-join indices). The study carries a hand-inlined copy until Phase B's
  build step; an **anti-drift CI test asserts the copy matches the module verbatim**.
  Every future app instantiates this same metronome; the map-side studies can adopt it
  at their next touch.
- Verified per doctrine: 20 Playwright checks from `file://`, network disabled, zero
  console errors — standalone ticking, bar-boundary join, stop-semantics both ways,
  tap tempo, triplet subdivision, config round-trip incl. legacy entries. Engine suite
  **85/85**; music core untouched, characterization pin intact.

## 2026-08-08 — Triadetudes v0.5.2: mute-chords keeps the animation (Daniel's request, Cowork)

- The v0.5.1 channel split left the cursor advance inside the chord player's branch, so
  muting the chords also froze the display. Corrected: **the cursor advance belongs to the
  transport, not the audio** — the chips, fretboard and score now track the count whether
  or not the chords sound. "Mute chords" is thereby a true **play-along mode**: the changes
  animate in time, the player supplies the triads (with or without the click).
- Verified per doctrine (Playwright, `file://`, network disabled, 17 behavioral checks
  incl. muted-playback advancing the cursor with zero notes scheduled; zero console
  errors); engine suite 76/76, characterization pin intact.

## 2026-08-08 — Triadetudes v0.5.1: the metronome becomes its own channel (Daniel's request, Cowork)

- **Click on/off** — the ask: chords can now play without the click. Previously the click
  was welded into the playback scheduler; `schedule()` now offers each beat to two
  independent consumers — the metronome channel and the chord player — on one shared clock.
- **Full metronome:** volume slider · accents toggle (bar>chord>beat, or flat) · beat/8th
  subdivision · **count-in** (one clicked bar before the étude enters; always audible —
  that is its job — even with the click otherwise off). "Metronome only" is now "mute
  chords": with it, the channel pairs give all four play modes.
- All metronome state rides in `rawCfg()`/`applyRaw()` — notebook restore rebuilds it;
  entries saved before v0.5.1 restore with defaults (verified).
- Page version strings corrected to **v0.5.1** per the same-day arbitration (the shipped
  study is the roadmap's v0.5 line; v1.0 remains the site-integration milestone).
- Verified per doctrine: Playwright/Chromium from `file://` with network disabled — zero
  requests, zero console errors; changed behavior exercised (click-off scheduling, count-in
  bar isolation, 8th subdivision rate, config round-trip incl. legacy entries); screenshots
  at 1280 and 390 px; engine suite 76/76 (music core untouched — characterization pin intact).

## 2026-08-08 — Ratifications: web contracts, .atchart.md v1, version arbitration (Cowork)

- **Charter gains a "Web application contracts" section** (`docs/charter-and-conventions.md`):
  the single-file promise (§5, adopted earlier today), the **copyright posture** (§6 — no
  server-side chart library, sharing, accounts, or community collection, ever; ratified
  knowingly), the **authored/user-input boundary** for golden rule 1 (§7 — user charts are
  data, not code; everything derived from them passes the assertion suite; nothing derived
  is stored), and the **chart interchange format as law** (§8). CLAUDE.md Part II carries
  the boundary clause verbatim. These were the two blockers gating Phase B — now clear.
- **`.atchart.md` v1 ratified** — `docs/atchart-format.md` status flips from draft to law.
- **Version arbitration:** the Triadetudes study shipped in `efcc44f` labeled "v1.0" is
  the roadmap's **v0.5**; the roadmap's numbering line wins (v1.0 remains the site
  integration / hub extraction milestone). The commit message stands as history.

## 2026-08-08 — Engine test infrastructure: `engine/`, CI-enforced (Cowork)

- **New tracked directory `engine/`** — the shared JS music engine, site-side counterpart
  of `generators/`: the chord-symbol parser (`chord.mjs`), the `.atchart.md` v1
  parser/serializer (`atchart.mjs`, spec drafted at `docs/atchart-format.md`, pending
  ratification), and a test suite (76 tests) on Node's built-in runner — zero
  dependencies, per the no-frameworks guardrail.
- **`pages.yaml` gains an "Engine tests" step before the Hugo build** — the first CI
  enforcement of the assertion doctrine on the site side. Includes a characterization
  suite that loads `static/studies/triadetudes/study.html` verbatim and pins its engine
  (self-tests promoted from console.error, golden-master voicings, whole-config-space
  invariants, parser cross-checks). The study file itself is untouched; a future
  extraction must reproduce these values or CI blocks the deploy.
- Why now: Phase A of the family plan (`notes/specs/at-etudes-app-family.md` §5) — the
  parser serves both Triadetudes v0.6 break-down mode and Substitute Teacher ST-0, and
  the pin protects the Phase B hub extraction.

## 2026-08-08 — NEW STUDY: Triadetudes v1.0 (Daniel's direction, built in Cowork)

- **`/studies/triadetudes/`** — the triad étude designer, the site's first **site-side
  application**: its music engine (scales with correct spelling across major/harmonic/
  melodic minor, triad voicing enumeration, pivot-constrained minimal-movement voice
  leading, five progression engines + custom, upper-structure reinterpretation over a
  chosen bass) is computed live in JavaScript with in-page self-tests, not
  vault-generated. **This supersedes the vault-payload requirement for this page and
  must be recorded as a charter amendment in the vault's Site Prompt / Update Log**
  (flagged; see `notes/specs/etudor-prd... → triadetudes-prd.md` §2 and the single-file
  offline requirement in `notes/specs/triadetudes-roadmap.md` §5).
- Features at v1.0: key/scale/string-set/pivot selection with isolation box · cycling
  4ths/6ths/3rds, scalar, chromatic, custom progressions · typed arpeggio patterns with
  derived subdivisions (and correct tuplet notation — quarter/half-note tuplets
  bracketed, never beamed) · meter + bar-split transport with 3-level accents · full
  étude rendered end-to-end on a grand staff with click-to-jump · playable synced
  keyboard + echo staff · root/3rd-below/5th-below bass options with function
  relabeling · practice notebook (intention/accomplished, localStorage history,
  restore-exact-étude, markdown export). Colors per Design Spec v1.1.
- Development lineage preserved in `notes/prototypes/` (etudor v0.1–0.2, triadetudes
  v0.3–0.5); spec + roadmaps in `notes/specs/`.
- Verified per the charter (web edition): in-page assertions green; Playwright/Chromium
  from `file://` **with network disabled — zero requests, zero console errors**; core
  flows exercised (scale/extension/arp/meter changes, transport stepping, notebook
  save+restore round-trip); desktop + 390 px screenshots reviewed across v0.3–v0.5.
- Landing page: Triadetudes card added to the Studies grid. Wrapper page
  `content/studies/triadetudes.md` (standard `layout: study` iframe + "Open
  standalone").

## 2026-08-08 — Modes study: the listening release (Daniel's direction, built in Cowork)

- `studies/modes-from-pentatonic-boxes/study.html` gains four features, per P1 of
  `notes/specs/modes-pentatonic-roadmap.md` (UI layer only — the vault payload is
  untouched, and the page remains a self-contained single file):
  - **Drone** — a sustained tonal-center pad (root + octave + fifth, low register).
    Two grains, one drone at a time: the control-row button drones the caption's
    global hearing, and **each box's panel has its own drone button** droning *that
    box's* hearing — flip the box major ↔ minor and its drone follows (A → F♯ for
    box 5 of A major, verified). Turning a drone on anywhere moves it there;
    "sound: off" silences it.
  - **Tempo control** — box playback was hardwired at 210 ms/note; now an eighth-note
    BPM slider (60–200, default 140 ≈ the old feel).
  - **Play all** — plays the five boxes in order down the neck, auto-scrolling, with
    the sounding box's title highlighted; click again to stop.
  - **Clickable legend** — the footer's degree-color legend now pins a family across
    every box (the hover highlight, made sticky and touch-friendly).
- Verified headless (Chromium, `file://`): zero console errors; drone follows key
  change (A→C) and hearing flip (C major → A minor); legend pin highlights 12 / dims
  75 dots and releases clean; tour starts, highlights, stops; sound-off tears down
  drone and tour. Desktop screenshot reviewed.
- **For the vault's Update Log**: the site copy of this study now leads the vault
  edition (260806.13) — these four features should be folded back into the vault
  master or the divergence noted there.

## 2026-08-06 — Landing copy rewritten learner-first (Daniel's direction)

- Daniel found the hero copy off-putting — it led with the engineering story
  ("generated, not drawn", derivation/assertions) rather than what a visiting musician
  gets. Rewritten around the learner: what the studies teach, how they respond (pick a
  key, flip hearings, tap to hear), and what the colors do for the reader. Tagline is
  now "Interactive jazz études — see it, flip it, hear it." Site meta description
  updated to match. The generated-and-verified story remains told on the blog
  (welcome post), where it fits.
- Verified: landing at 1280/390 px, zero console errors, links clean (fixed missing
  paragraph spacing in the hero on inspection).

## 2026-08-06 — Brand: @etudes wordmark adopted site-wide (Daniel's direction)

- Daniel supplied the logo: a red **@** followed by **etudes** with each letter in a
  degree color — the mark spells the degree sequence **R·2·3·4·5·6·7** in Spec v1.1
  colors (a musical-function use of the palette). Recreated as a vector wordmark at
  `assets/logo.svg` (house fonts: Georgia @, Helvetica letters; exact Spec hexes).
- Now used as: **navbar logo** (title text off — the wordmark carries the name),
  **landing hero** (replacing the text headline), **favicon** (the red @ alone,
  replacing the ink Æ), and a new **OG image** `assets/og.png` (1200×630 @2x, rendered
  from the SVG in Chromium) wired site-wide via a config cascade — closes the missing
  OG-image item from the initial build.
- **For the vault Spec:** the brand mark's use of the degree palette (degree-sequence
  wordmark) should be recorded as a ratified convention in doc 4 / Site Prompt v1.1.
- Verified: landing, study wrapper, blog in Chromium at 1280/390 px, zero console
  errors, link checker clean, og:image meta confirmed on all page types.

## 2026-08-06 — Study pages: iframe wrappers replace nav injection (Daniel's direction)

- **Vault files are now published byte-identical** (verified with `cmp` against
  `02 Publications/`): each lives at `/studies/<slug>/study.html`, and the permanent
  `/studies/<slug>/` URL is now a Hugo wrapper page (`layout: study`) — real Hextra
  navbar (search included) + slim title bar with an **"Open standalone ↗"** link + a
  full-viewport iframe loading the raw file. Downloading via the standalone link yields
  exactly the vault edition.
- `tools/ingest_study.py` retired (same-day; injection approach superseded before any
  vault re-ingest needed it). **Ingest is now a plain file copy** to
  `static/studies/<slug>/study.html` — no transformation of generated pages, ever.
- New `/studies/` section index (docs-style list of all studies); navbar "Studies" menu
  now points there instead of the landing anchor.
- Layout note: `layouts/study.html` includes Hextra's sidebar partial (collapsed) —
  without it the theme's mobile hamburger JS throws on a missing container (caught as
  console errors in verification, fixed).
- Verified: wrappers + raw files + landing + studies index in Chromium at 1280/390 px,
  zero console errors, controls exercised *inside* the iframes, link checker clean.

## 2026-08-06 — Study pages: site nav bar injected at ingest (Daniel's direction)

- Both study pages now carry the site navigation bar (Æ mark + At-Etudes → home,
  Studies, Blog) at the top. Injection is done by the new **`tools/ingest_study.py`** —
  a deterministic, idempotent transform run at every ingest (marker comments delimit the
  block; a fresh vault edition is dropped in place and the script re-run). The generated
  pages are never hand-edited; the injected bar is inline-styled, neutral-chrome only,
  and links with absolute URLs so downloaded pages stay self-contained and still point
  home. Ingest workflow note added to the CLAUDE.md amendment.
- Verified: both studies in Chromium at 1280/390 px, zero console errors, controls
  exercised, link checker clean; double-run of the injector confirmed idempotent.

## 2026-08-06 — Redesign: site rebuilt on Hugo + Hextra (Daniel's direction)

- **Stack change, approved by Daniel in-session** (supersedes the charter's plain-static
  clause; amendment noted at the top of `CLAUDE.md`, vault-side Site Prompt v1.1 pending):
  the site is now a **Hugo** site using the **Hextra** theme (hugo module, v0.12.3),
  built and deployed by **GitHub Actions** (`.github/workflows/pages.yaml`; Pages build
  type switched from branch to workflow).
- **Look neutralized to house style** per Daniel's choice: light mode only, dark-mode
  toggle off, Hextra's blue accent overridden to near-neutral ink via HSL variables in
  `assets/css/custom.css` — degree colors stay reserved for musical function (legend on
  the landing page, as before).
- **URLs preserved**: studies unchanged at `/studies/<slug>/` (now served from
  `static/studies/`, files untouched); `/blog/` unchanged; the welcome post's canonical
  URL is now `/blog/welcome/` with a redirect alias at the old `/blog/welcome.html`.
  Retired (unpublished, no inbound links): `/assets/site.css`.
- **Retired tooling**: `tools/build_blog.py` (blog is Hugo content in `content/blog/`);
  old hand-built `index.html`, `blog/*.html`, `assets/site.css` removed — git history is
  the archive. `tools/check_site.py` now checks the built `public/`.
- **Verified** (doctrine): all five key pages in Chromium at 1280 px and 390 px, zero
  console errors, screenshots inspected (caught and fixed: footer said "Hextra Project",
  hero headline gradient washed out), study controls exercised and responding, link
  checker clean on the built output.

## 2026-08-06 — Live: DNS resolved, HTTPS enforced, site public at https://atetudes.com

- Daniel set the GoDaddy records (4 apex A → GitHub Pages IPs, `www` CNAME →
  `danieladamek.github.io`); both hostnames resolve to all four IPs.
- Original certificate request had stalled (domain was attached before DNS existed);
  re-saved the custom domain to trigger a fresh request — Let's Encrypt cert issued
  (expires 2026-11-05), **Enforce HTTPS enabled** via API.
- **Live spot-check over real DNS/TLS**: `/`, both studies, `/blog/`, `/blog/welcome.html`,
  `/assets/site.css` all HTTP 200 on https; study pages byte-identical to ingested
  editions; `http://` → 301 → `https://atetudes.com/`; `https://www.` → 301 → apex.
  (One transient 503 on the stylesheet during edge propagation; clean on retry.)

## 2026-08-06 — Published: repo + GitHub Pages live (initial deploy)

- With Daniel's go-ahead: created public repo **github.com/danieladamek/atetudes.com** and
  pushed `main` (root commit `fa5731a`, the initial build below).
- Enabled GitHub Pages from `main` branch root; custom domain **atetudes.com** picked up
  from `CNAME`; build completed.
- **Deploy spot-check** (verification step 5, via the Pages edge IP with Host header, since
  DNS is not yet configured): `/`, both `/studies/…/` pages, `/blog/`, `/blog/welcome.html`,
  `/assets/site.css` all serve HTTP 200; study pages byte-identical sizes to the ingested
  editions; landing title correct.
- **HTTPS enforcement pending**: cert cannot issue until Daniel sets the DNS records
  (apex A → 185.199.108.153/109/110/111, `www` CNAME → `danieladamek.github.io`). Flip
  "Enforce HTTPS" (or ask a session to) once DNS propagates.

## 2026-08-06 — Initial build (v1)

- **Scaffold**: repo initialized (`main`), `CNAME` (atetudes.com), `.nojekyll`, Site Charter
  v1.0 committed as `CLAUDE.md`, this SITELOG. Palette checked against vault Spec **v1.1** —
  matches the charter's degree color code exactly.
- **Landing page** `index.html`: intro to the system, degree-color legend (musical-function
  use of the palette), cards for both studies and the blog. Chrome in the neutral family
  (`assets/site.css`: ink #212126 / gray #73737A / ground #ECECEE / white cards).
- **Ingested studies** (self-contained single files, unmodified from the vault's
  `02 Publications/`):
  - `studies/modes-from-pentatonic-boxes/` ← `Modes_From_Pentatonics_Interactive.html`
    ("Modes from Pentatonic Boxes — Interactive Guitar Fretboard Map"), vault edition of
    2026-08-06 — current through Update Log **260806.13** (fretboard realism pass; box
    numbering convention settled in 260806.12).
  - `studies/tetrad-voice-leading/` ← `Voicing_Cycles_Interactive.html`
    ("Tetrad Voice Leading — Cycling Through a Scale"), vault edition of 2026-08-06 —
    Update Log **260807.1** (cycles interactive v3: five engines, three scales, 12 keys,
    2,160 asserted passes).
- **Blog scaffold**: `tools/build_blog.py` (stdlib-only Markdown→HTML), built `blog/index.html`,
  and welcome post `blog/src/2026-08-06-welcome.md` → `blog/welcome.html`.
- **Tooling**: `tools/check_site.py` (link integrity, HTML parse, CNAME/.nojekyll presence).
- **For the vault's Update Log**: both ingests above should be flagged there (site now
  serves these editions publicly at `/studies/modes-from-pentatonic-boxes/` and
  `/studies/tetrad-voice-leading/`).
- **Not yet done**: OG image (assets/ has favicon only); GitHub remote + Pages
  configuration and DNS await Daniel.
