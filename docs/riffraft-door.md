---
type: spec
project: AtEtudes
created: 2026-12-17
updated: 2026-12-17 (step 1 built)
status: approved direction (Daniel, 2026-12-17, "Go as planned")
description: RiffRaft rebuilt from scratch as an At-Etudes family door. What it is, what carries over from the old obsidian-riffraft, the file, the build order and the open questions.
---

# RiffRaft Too, the family door

**Named, Daniel 2026-12-17:** the new build is **RiffRaft Too**, planned at `/tools/riffraft-too/`; prepared 2026-12-26 at `/studies/riffraft-too/` instead (study.html, like every app the Focus journal opens), still listed on Tools, the address to be confirmed by Daniel at publish. The original
RiffRaft stays at `/tools/riffraft/`, pinned and unchanged, with a short history on the Tools page.

**Ruled, Daniel 2026-12-17.** RiffRaft becomes another tool in the At-Etudes family: a complete new build
inside the AtEtudes repo, not bound by the old `obsidian-riffraft` code. The old repo is frozen as it is.
The plan was approved as proposed: a hub door, one offline file at `/tools/riffraft-too/`, riffs saved as
`.atchart.md`, web first.

## 1. What it is

Catch a musical idea fast and keep it as a file you own. Play or record up to four tracks over a loop,
edit in a piano roll, see each note's degree against the key, put chord changes under it, and save. The
file opens in every family app.

North star, kept from the old product: **fast · familiar · lossless capture**. DAW-familiar interaction
(roll gestures, shortcuts, MIDI, step input) wins on interaction; the Design Spec wins on look and marks.

## 2. How it's built

- **A door** (`hub/doors/riffraft-too.door.mjs`), built by `hub/tools/build.mjs` into one self-contained
  file, offline from a double-click (charter §5). The lock suite and file:// check apply.
- **Reused from the hub:** shell and card grammar (shell bundle), transport card, metronome card,
  keys board or keyboard strip, staff board, mixer, audio, notepad palette, progression/chord timeline,
  readout. Where a module can't serve capture without change, the reconciliation is decided in the item,
  never a silent fork.
- **New modules:** `roll-board` (the piano roll: add, move, resize, delete, select, lasso, copy and paste,
  undo), `capture-card` (record, count-in, overdub, quantize, rec speed), `midi-in` (Web MIDI, asked for
  only when the user asks), `tracks-card` (four tracks, name and order, ink instrument icon),
  `step-input`, `riff-file` (open, save, import and export MIDI).
- **Engine additions** go in `engine/` with tests: the `midi-loop` note-line parser and writer, and a
  Standard MIDI File reader and writer. Degrees, chords, romans and Comp come from the engine as today.
- **Played or typed notes are user data** (charter §7). Everything derived passes the assertion suite.

## 3. The file

A riff is an `.atchart.md`:

- the **chart block** holds the changes (the old `changes:` lane);
- frontmatter carries key, meter and tempo as the format already defines them, plus
  `apps: { riffraft: {v: 1, bars, tracks…} }` for RiffRaft's own configuration (§2.6);
- the **notes** go in a fenced ` ```midi-loop ` block in the body (§2.5), using format v1's note lines
  (`<pitch> v<vel> bar<n> beat<f> dur<frac>`), one `track:` section per track, every track named. The fence
  carries no header of its own: tempo, meter and key live once, in the frontmatter.

The midi-loop v1 format (obsidian-riffraft `docs/MIDI-LOOP-FORMAT.md`, approved 2026-10-11) is read and
written by `engine/midi-loop.mjs`, and its §4 gaps are closed by construction: durations are exact fractions
(5/16 survives), a pitch keeps its spelling (Bb3 stays Bb3), a fifth track is refused in plain words, there is
one parser for every surface, and `//` comment lines survive in place. A triplet beat stays a fraction (4/3).

Old `midi-loop` blocks and `.md` riff files **import** losslessly. Every other family app round-trips the
file untouched (§2.6–2.7).

## 4. Parity before it publishes

RiffRaft Too publishes once it does what the original does: four tracks, record
with count-in and metronome, Web MIDI, computer-keyboard play, step input, quantize, velocity, rec speed,
chord insert, the roll's gestures and undo, loop, save and open, MIDI import and export, the changes lane
with Comp, chart import and copy-as-chart, the palette, degree colour. The old web test's riffs
(`obsidian-riffraft/tests/web-edition.test.cjs`) are the parity fixtures: each old riff imports and
plays the same notes.

## 5. Build order (each its own branch from the current At-Etudes line, rendered at 1280 and 390)

1. **Skeleton door:** shell, header, transport, metronome, keys, an empty roll; open and save a riff
   file; engine `midi-loop` parser and writer with tests.
2. **Capture:** roll editing, record and overdub, count-in, Web MIDI, computer keys, quantize, undo.
3. **Tracks and step input:** four tracks, instrument icons, mixer, step input, MIDI import and export.
4. **Family interop:** degree colour, changes lane and Comp, palette, chart import and export, readout.
5. **Publish:** parity check against the old fixtures, then the door's build goes to `/tools/riffraft-too/`
   (a new permanent URL in the ledger, locked like a study) with its card on the Tools page. The original's pin
   at `/tools/riffraft/` is never touched.

## 6. Later, not now

- **Obsidian plugin:** a thin new repo that wraps the built door (the store needs its own repo).
- **RiffRaft.app:** retire, or wrap the same file. Decide when the web door ships.
- **Étude block, motif export, riff to figure:** family items, easier once RiffRaft is a door.

## 6b. Step 1, as built (2026-12-17)

- `engine/midi-loop.mjs` (the block) and `engine/riff.mjs` (riff ↔ family file, the readout sentence), with
  `engine/tests/midi-loop.test.mjs`: every riff of the old web test reads; canonical ones come back
  byte-identical; each saves as an `.atchart.md`, the family parser reads it, and the notes come back the same.
- `hub/doors/riffraft-too.door.mjs` with two new modules: `riff-file-card` (Open, Save, Copy block, Apply, the file
  as text, the readout) and `riff-roll` (the notes drawn on a time-by-pitch grid, ink on the Spec's grays).
  The family metronome comes with the door. The `RIFF` message carries the whole riff (moved to `hub/riff-bus.mjs`
  in step 2, so the family's shared bus stays byte for byte what the published apps were built from).
- Not yet: the metronome does not follow the riff's tempo and meter, nothing plays, the roll does not edit.
  Those are step 2.

## 6c. Step 2, as built (2026-12-25)

- `engine/riff-edit.mjs` with `engine/tests/riff-edit.test.mjs` (13 tests): every change to a riff is a pure function
  that returns a new riff (add, add many, move, stretch, delete, quantize, clear a track, the loop's tempo, signature
  and bars). Time is exact: positions and lengths are fractions of a whole note, quantized to quarters, 8ths, 16ths or
  their triplets, or to a 96th of a whole note when quantize is off. Every note stays inside the loop and MIDI's range.
  A played note is spelled in the riff's key when it states one (the family's chromatic speller), else with sharps.
- `engine/riff-voices.mjs`: piano plays the family's tone voice, synth the sustain, bass the bass; the drums are
  described by the General MIDI drum map's families (kick, snare, hats, toms, cymbals). A velocity scales the level.
- `hub/riff-bus.mjs`: the riff said whole, with its undo history beside it (one gesture or one take is one undo), and
  the two working choices more than one card reads (the track notes go into, the quantize grid). Not saved in the file.
- `hub/voice-out.mjs`: the door's speaker. It realises the family's voices as the audio card does; it is its own file so
  the published apps' bytes do not change. When those apps are next rebuilt, the audio card can use it instead of its
  own copy.
- `hub/modules/riff-transport.mjs` (the Play card): Play loops the riff on the metronome's clock, notes scheduled ahead
  by each beat's lead. The riff's tempo and meter and the metronome's are one fact. Record writes what is played on the
  computer's keys (A to ; from C, Z and X for the octave) or a MIDI keyboard into the chosen track, with a count-in
  bar, add or replace, and quantize; each note lands as it is let go. Undo and Redo (also Ctrl or ⌘ Z), the loop's bars.
  The space bar plays and stops. The screen stays on while it plays (the metronome card holds it while its clock runs).
- `hub/modules/riff-roll.mjs` edits: click to draw (drag to lengthen), click to pick (Shift adds), drag to move, drag the
  right edge to stretch, arrows to nudge, Delete, Quantize, Escape. The track buttons choose where notes go; the other
  tracks' notes are drawn as thin bars. A playhead follows the loop.
- After Hours by default with the light switch. Key colors: with a key in the riff, a note's color is its degree in
  that key (a note the key lacks wears the color of the degree it alters, its pitch name carries the accidental); the
  5's black box wears the white ring on the stage. Recording shows in weight and ink, never a degree color.
- Checked: engine and hub tests 1,003 pass (0 fail); the door gate 17,406 assertions in After Hours and 17,438 in light,
  0 failed; 28 browser checks of playing, recording (keys and a stand-in MIDI keyboard), count-in and editing.
- Step 3 (below) added the tracks, the mixer, step input and MIDI files.
- To look at in step 4: whether a roll note the key lacks should carry the §2.6 starburst mark as the boards do.

## 6d. The Recorder layout (2026-12-26)

Daniel on step 2: not ergonomic, not pleasing, wants a notepad and the focus journal. He picked the **Recorder** layout over
a notebook layout.

- **One transport bar** (`riff-transport`, a card, sticky at the top): Play, Record, the beat lamp, tempo, time, bars; then
  count-in, quantize, take (adds or replaces), click, Undo, Redo; then the readout, the octave and Connect MIDI. The
  metronome card is mounted **hidden** (`hide`): its clock is the bar's clock, and tempo and click are views of it. On a
  phone the bar docks at the bottom with Play, Record and Tempo only; the page keeps room under its last card for it.
- **The roll** (`riff-roll`): the track buttons and Quantize/Delete beside a wide roll with a keyboard gutter and a lane of
  bar numbers and the riff's chord changes.
- **The family notepad** below: a saved note carries the riff (the file card says it on the bus as `riff`, beside bpm and
  meter), and Restore brings the riff back.
- **Open and Save** sit in the header; the riff's file text is behind a collapsed card at the foot.
- **Focus journal** (`riff-focus`, a focus-seam host): the button is there. Before it works on the site the journal needs
  RiffRaft Too in its guest list (a shared file, so Multetudes is published again with it), a printed roll for PDF and Word,
  and the journal's frame address checked from `/tools/`.
- The door gate learned the doors that hide the metronome: what drives the clock is named per door, the first visible
  panel may head with h2 or `.bh`, and a row of one card has no row-mates.

## 6e. Step 3, as built (2026-12-26)

- `engine/riff-edit.mjs` gains the tracks (add up to four, remove but never the last, move up or down, change the
  instrument; notes go with their track), each track's mix (`name`, `level` 0–100, `pan` −50…50, `mute`, `solo`;
  `heardLevels` applies mute and solo), and step input (`stepNotes`, `stepBack`).
- `engine/riff.mjs` keeps the mix in RiffRaft's app entry as `tracks: [{…}, …]`, one entry per track, each key only when
  it differs from the default, and only when some track's mix says something (a plain riff's file is unchanged).
- `engine/smf.mjs`: a riff as a Standard MIDI File. Writes format 1 at 480 a quarter: tempo, meter, key and the loop's end
  in the first track; then a named track per riff track on its own channel (the drums on channel 10), with its General
  MIDI program and its mix as volume and pan. Reads format 0 and 1: notes snapped to the fine grid, at most four parts
  (the four with the most notes, the rest said), the loop as long as the notes or the tracks run, up to 64 bars.
- `engine/tests/riff-tracks.test.mjs` (8 tests), on the file text and the MIDI bytes.
- The roll's side column is the track list: pick, name, instrument, M, S, level and pan per track; + Track, ↑ ↓, Remove.
  Step input: play a note or a chord and it lands at the dashed cursor, one quantize step long; → rests, Backspace takes
  back the step before the cursor, a click on the bar numbers moves the cursor. A drum hit is ink, named by its sound.
- `hub/voice-out.mjs` has a strip per track (level and pan); playback goes through it. Open takes a `.mid`; Save MIDI writes one.
- Then, before step 4 (Daniel, 261226, after the step-3 pictures confused him): the drums get their own strip under the
  keyboard, one row a sound (`DRUM_ROWS` in `engine/riff-voices.mjs`), drawn into by a click and played from the keys
  when the drum track is picked (`DRUM_KEYS`: A kick, S snare, D hat, F open hat, G tom, H cymbal, W stick); the tracks
  not being edited are faded; Back and Rest show only during step input; on a phone only the picked track opens its mix.
  The phone's Play bar is fixed to the bottom of the screen and the page keeps room under its last card for it.
- Not yet: velocity editing; choosing the step length on a phone (the quantize choice is hidden there).

## 6f. Step 4, as built (2026-12-26)

- `engine/riff-comp.mjs` (with `engine/tests/riff-comp.test.mjs`, 8 tests). The lane, bar by bar: `setBarChords` reads
  every symbol with the family's chord parser and refuses one it cannot read, by name. The chart block keeps no empty
  bar, so a bar typed past the end holds the last chord up to it, and a bar cleared in the middle holds the chord before.
  **Comp** derives a backing from the changes: at most four voices (the fifth leaves first, then the root), close
  position in F3..F4, chosen by dynamic programming for the least total movement, asserted (ascending, chord tones only,
  3rd and 7th kept); the bass plays each root (or slash bass) in C2..B2; each chord sounds for its share of its bar. The
  notes are spelled by their chord (`spellIn`, via chord.mjs `spellRole`). They go into two tracks named Comp and Comp
  bass; Comp again rewrites them; one undo takes it all back.
- The roll: click the lane to type a bar's chords (Enter keeps, Tab moves to the next bar, Escape leaves); Comp from chords.
  An empty lane says how to fill it. Copy chart puts the chords on the clipboard as a chart block. A family chart opened
  (from Substitute Teacher or Multetudes) brings its chords as the lane and its bars as the loop (up to 64), and keeps its
  own chart block, repeats and all, until its chords are changed here.
- **MIDI out** (Daniel: "if it doesn't cost too much"): about 40 lines. After Connect MIDI finds an output, a "Send to"
  menu appears in the Play bar's foot; chosen, the riff is sent as it plays, each track on its own channel (`channelsOf`,
  the MIDI file's rule: drums on 10), muted tracks not sent, timed by the browser's timestamps, all-notes-off at Stop.
  Notes played on the keys or a controller go out too. Nothing runs while it is off.

## 6h. The Recorder mockup made exact, v0.6.0 (2026-12-26)

Daniel on v0.4.0: "this works pretty well but doesn't look exactly like the proto images". Brought in line with
/mnt/project-files/riffraft/redesign/recorder-desktop.png:
- The Play bar is one line in four groups split by thin dividers (Play, Record, beat · tempo, time, bars · count-in, Snap,
  take, click · undo, redo); count-in and click are boxes; the line under it reads "MIDI: … · keys A–; = C4".
- **Snap and Quantize notes** (Daniel, "yes please"): the menu is where a note lands as it is played, drawn or dragged;
  the roll's button moves notes already there. 32nds joined the grids (`GRIDS["1/32"]`, on the fine grid).
- `hub/modules/riff-tracks.mjs`: a Tracks card beside the roll (row 2 is `250px 1fr`): icon, name, note count per track,
  "+ track", the picked track's mix under the list, Comp from chords. Markup only; the roll paints it.
- The roll's header: the **Key** menu (none + the 24 keys, `KEY_CHOICES`), and when the riff states no key and has pitched
  notes, a button offering `suggestKey` (Krumhansl–Kessler profiles over how long each pitch class sounds, notes and chord
  tones; asserted on a B♭ major scale and an A minor line). `setKey` states the key and respells every pitched note (MIDI
  untouched); one undo. Then Step input, Quantize notes, Delete.
- `hub/modules/riff-takes.mjs`: the family notepad seated as "Notes on this riff" (Save take, Focus journal) beside
  "Takes" (each entry: a picture of its roll, "Take N · when", "2 bars in B♭ at 96 · 9 notes", Open = the notepad's own
  Restore). It stores nothing; its styles are inline because the notepad's markup is the notepad's to style. The take
  rows read the log through `notesOf` (hub/notes-record.mjs), never storage.
- `hub/riff-colors.mjs` holds `keyFamilyOf` and `keyLabel`, shared by the roll and the takes (a module imported by two
  modules loses its own style tokens, so the shared reader lives outside both).
- Not as the mockup: the Focus journal button stays beside Save take (Daniel 261217: one place in every app), not also in
  the header; Save MIDI, Copy chart and Copy block sit in the file card at the foot.

## 6g. Step 5, publishing, as prepared (2026-12-26)

- The build is published byte-identical at `site/studies/riffraft-too/study.html` (locked in tools/site_locks.txt), with a
  wrapper page, a tile on the home page's Tools shelf, a card on /studies/ (tools/study_cards.py) and a tile on /tools/
  above the original. The address moved from the plan's `/tools/riffraft-too/` because the Focus journal opens every app as
  `/studies/<app>/study.html`, and its button opens `../multetudes/study.html`: from /tools/ that page is not there, and
  changing the shared button would change every published app.
- The journal: RiffRaft Too is in hub/focus-guests.mjs GUESTS (Multetudes v1.5.0 and the Slog's journal box carry it). On
  paper a riff prints as its roll, once for each track that holds notes, with that track picked (hub/paper-figures.mjs);
  hub/tests/journal_paper.py part "riff" goes the visitor's way: the app's Focus button, then Word and PDF.
- Family register (engine/tests/_family.mjs): kind app, metronome and transport through Play, no neck, no staff; host
  entries for its notepad and metronome; a palette carrier with no chart line, named with its reason.
- User guide /guides/riffraft-too/ (tools/guides/riffraft-too.json), its journal picture included.

## 6i. Notes outside the key, v0.6.1 (2026-12-27)

Daniel asked how to show notes outside the key, proposed an outline in the color of the nearest diatonic neighbor, and
picked option 3 of the mockup: hollow, outlined in the color of the degree the note alters (its letter, Spec §2.6, the
same tie-break the colors already used), with faint stripes of that color inside, so an outside G♭ never reads as the
key's G (black, white-ringed on the stage). A dashed outline still means picked. Minor keys read as harmonic minor (his
ruling: plain minor would only restate the relative major). Read in hub/riff-colors.mjs keyReadOf, drawn in riff-roll;
held by hub/tests/riff-colors.test.mjs (every spelling in every key against pitch-class math). The takes' thumbnails
keep filled bars. Spec §2.6 gives dots a starburst for chromaticity; a roll bar has no starburst, so the stripes are the
roll's form of it: Spec v1.9 says so in §2.6 (Daniel approved 2026-12-27).

## 6j. The staff, v0.7.0 (2026-12-27)

Daniel: "make sure that riffraft too incorporates the staff representation consistent with the rest of the apps". A
Staff card under the roll writes the picked track in the family's staff grammar (Multetudes' score, Substitute Teacher's
staff): a grand staff for piano and synth split at middle C (Spec §7 rule 5), one bass clef written an octave up for a
bass, degree-colored heads with the degree inside, for a note outside the key the roll's stripes (Daniel picked them over the starburst on a card, 2026-12-27; the
starburst shipped first, live briefly), no key signature, four
bars a row (two on a phone), the chords over their bars, the playhead. The written values come from engine/riff-staff.mjs
writeStaff (96 ticks a whole, starts and lengths to the nearest 32nd, one voice a staff, rests, ties over beats and bars,
beams a beat, compound meters beamed in dotted quarters), every bar asserted to sum to the bar; engine/tests/riff-staff
holds the rules. Spacing: the staves share one time line, each stretch as wide as 0.8 + sqrt(its length in quarters).
Triplets (Daniel: "Why triplets at 32s rather than triplet notation?"): a quarter beat where a staff's note starts or ends
on a triplet tick is written in triplet values (16 / 12 dotted / 8 / 4 ticks, drawn as quarter / dotted 8th / 8th / 16th)
under a bracketed 3; a note through the whole beat stays plain. Not yet: quarter-note triplets across two beats (tied
triplets instead), a second voice on one staff, drums.

## 6k. Velocity, v0.7.0 (2026-12-27)

Daniel: "Does RiffRaft too carry velocity info?" then "Yes. But more importantly needs to capture that when using a midi
keypad". Capture was already there: every note-on's velocity, on any channel (pads on channel 10 included), is kept in
live recording and step input, saved as `vN`, played back and sent to MIDI out. Checked with a scripted Web MIDI device:
keys at 30/70/120 and pads at 110/45/20 (step input) and 127/64/10 (recording, note-on 0 as note-off) all land in the file.
New: the vel lane at the roll's foot (ink stalks, 127 = the band's height) and engine setVelocity; a drag sets the pressed
note, or every picked note of the track when it is picked, one undo step a drag.

## 6l. Open audio, v0.8.0 (2026-12-29)

Daniel asked for a riff converter (a short clip in, end points with help from bars and phrase ends, chords and melody
found, played in sync with the notation), then approved the mockup: "Looks pretty good. Let's build it so I can use it
and we can modify it from there." hub/modules/riff-audio.mjs is a page over the page in three steps: Bring in, Mark,
Check. The notes come from engine/pitch-net.mjs, a port of Spotify's Basic Pitch (Apache 2.0, docs/licenses/) held to the
original's own output by a test; no machine-learning library, about 280 KB in all. engine/riff-listen.mjs holds the
strikes, rests, first section, grid, chord guesses and the riff; engine/stretch.mjs the slow-down. The file stays one
page that works offline, and nothing is sent or stored (charter §5, §6). What is heard is the user's own sound read by
the machine and checked by the user (§7).

Measured on 40 GuitarSet recordings (Basic Pitch was trained on that set, so expect less elsewhere): the tempo guess is
right on 30 and right up to a doubling on 38. Chords: see §6m. Not in yet: a clip kept
beside the riff after it opens, adding a clip as another track, streaming services (Spotify's terms forbid it).

## 6m. Open audio after its first use, v0.9.0 (2026-12-29)

Daniel on the live page: "no undo and needs to include beatboxing and chord ID"; "it found chords even when they weren't
present in the clip and when they were they were wrong"; "I cant select or drag anything here".

- **Dragging.** With snap on Bars, the end moved a whole bar at a time and the start carried the end with it, so on a clip
  hardly longer than its section neither moved. Now the end that is held follows the pointer and the other stays; a drag
  across the sound marks a section; Notes (the first choice) draws an end to a struck note or a rest only when it is close.
  The first section starts on the first strike a tenth as loud as the clip gets, so a noise in the room no longer opens it.
- **Undo and Redo** are at the top of the page and hold every step's changes. On a phone, RiffRaft Too's own Undo and Redo
  had been hidden with the rest of the Play bar; they are icons there now.
- **Chords** (engine/chord-listen.mjs) read the note finder's own layers, not the notes that passed. One is named only where
  three pitch classes sound at once. In five guitarists' and guitars' recordings, each also as a phone across a room would
  hear it: of 1,762 bars of single-note playing, 98 in 100 were given a chord before and 3 in 100 are now (none of the 880
  by players kept out of the fitting). Of 1,086 chords by players and guitars kept out of the fitting, the first guess is
  right 93 times in 100, up from 73. The hardest set is real comping against its lead sheet (38 chords): 76, up from 68.
- **Beatbox** (engine/beat-listen.mjs): 98 of 100 hits in patterns named right, from sounds kept out of the fitting. One hit
  corrected by hand carries the ones that sound like it.
- **hub/tests/open_audio.py** works all of it by hand in CI.

## 7. Needs Daniel's approval when we get there

- Adopting `midi-loop` format v1 into At-Etudes `docs/` (a docs change is law).
- The `riffraft` app entry and the body fence in the atchart format, if the format text needs a line.
