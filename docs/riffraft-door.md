---
type: spec
project: AtEtudes
created: 2026-12-17
updated: 2026-12-17 (step 1 built)
status: approved direction (Daniel, 2026-12-17, "Go as planned")
description: RiffRaft rebuilt from scratch as an At-Etudes family door. What it is, what carries over from the old obsidian-riffraft, the file, the build order and the open questions.
---

# RiffRaft Too, the family door

**Named, Daniel 2026-12-17:** the new build is **RiffRaft Too**, published at `/tools/riffraft-too/`. The original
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
  The family metronome comes with the door. The `RIFF` message (`hub/bus.mjs`) carries the whole riff.
- Not yet: the metronome does not follow the riff's tempo and meter, nothing plays, the roll does not edit.
  Those are step 2.

## 7. Needs Daniel's approval when we get there

- Adopting `midi-loop` format v1 into At-Etudes `docs/` (a docs change is law).
- The `riffraft` app entry and the body fence in the atchart format, if the format text needs a line.
