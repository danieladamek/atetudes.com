/* RIFFRAFT TOO — the family's RiffRaft, built new (named by Daniel, 261217: "Let's call it 'RiffRaft Too' and keep the
 * Original in place"). Catch a musical idea fast and keep it as a file you own (Daniel, 261217: "riffraft becomes another tool in
 * the At-Etudes family. Complete new build inside At-Etudes"). Spec: docs/riffraft-door.md.
 *
 * STEP 1, THE SKELETON (§5): the family's metronome, the riff's file and the roll that draws it. The riff is an
 * .atchart.md (changes in the chart block, notes in a midi-loop fence), read and written by engine/riff.mjs; an old
 * RiffRaft midi-loop block imports whole. Capture, tracks, playback and family interop are steps 2–4; the door
 * publishes at /tools/riffraft-too/ after the parity check (step 5). The original RiffRaft stays
 * at /tools/riffraft/, pinned and unchanged.
 *
 * STEP 2, CAPTURE (Daniel 261225, "Now let's get on RiffRaft Too"): the riff plays on the metronome's clock through the
 * family's voices, records from the computer's keys or a MIDI keyboard (count-in, add or replace, quantize), and is
 * edited in the roll (draw, move, stretch, delete, nudge, quantize, undo). The door wears After Hours with the light
 * switch, the notes take their color from the riff's key, the space bar plays, and the screen stays on while it plays.
 *
 * THE RECORDER LAYOUT (Daniel 261226, picked on a card after "It's not very ergonomic, nor is it very pleasing to look
 * at"): one bar runs the take (Play, Record, the beat, tempo, time, bars, count-in, quantize, the click, undo), sticky at
 * the top and docked at the bottom of a phone; the roll fills the width beside its tracks, with a keyboard and the
 * chords; the family notepad below it files notes and takes, and its Focus button sends the riff to the journal. Open
 * and Save sit in the header; the file's text is a shut card at the foot.
 *
 *   hide: metronome-card   the metronome is folded into the Play bar (Daniel's pick on the Recorder card, 261226). Its
 *                          clock still runs, mounted hidden: the bar's tempo, time, click and beat lamp are views of it.
 *
 * THE MOCKUP MADE EXACT (Daniel 261226, on v0.4.0: "this works pretty well but doesn't look exactly like the proto
 * images"): the Play bar is one line grouped by dividers, with the keyboard line under it; the tracks have a slim card of
 * their own beside the roll (riff-tracks), the picked track's mix under its list; the roll's header holds the KEY (a riff
 * recorded from scratch is offered the key its notes fit, so its notes take their colors) and the edits; the notepad sits
 * as "Notes on this riff" beside "Takes", each take a row with a picture of its roll (riff-takes). Open and Save stay in
 * the header; Save MIDI, Copy chart and Copy block are in the file card at the foot. The quantize menu is Snap and its
 * button Quantize notes, with 32nds added (Daniel 261226, "yes please").
 *
 * The lock:
 *   surface: "riffraft"   the riff card (file and readout), the play card (playback and recording) and the roll —
 *                         this door's own modules.
 *   notepad: true          the family notepad (and its practice log): notes on the riff, takes kept with them.
 *   The metronome card needs no lock (requires {}): every family door carries it; this door hides it (above).
 */
export default {
  id: "riffraft-too",
  lock: { surface: "riffraft", notepad: true },
  shared: { carries: ["bpm", "meter"] },   // a note from another app brings its tempo and meter; a riff takes nothing else from one
  hide: ["metronome-card"],
  rows: [
    { template: "1fr", cards: ["riff-transport"] },
    { template: "250px minmax(0,1fr)", cards: ["riff-tracks", "riff-roll"] },
    { template: "1fr", cards: ["riff-staff"] },
  ],
  present: {
    title: "RiffRaft Too",
    /* v0.5.0 (2026-12-26): the edition prepared for the site: the blurb drops the build-step note, and an empty lane's hint
     * fits inside the first bar on a phone.
     * v0.6.0 (2026-12-26): the Recorder mockup made exact (above); the riff's key in the roll's header; Snap with 32nds
     * v0.6.1 (2026-12-27): a note outside the key is hollow and striped in the color of the degree it alters (Daniel's
     *   pick of the outside-notes mockup); a minor key reads as harmonic minor
     * v0.7.0 (2026-12-27): the Staff card, the picked track on the family's staff (Daniel: "the staff representation
     *   consistent with the rest of the apps"), with triplets, and the velocity lane under the roll
     * v0.7.1 (2026-12-27): a note outside the key is striped on the staff as on the roll (Daniel's pick on a card)
     * v0.8.0 (2026-12-29): Open audio: a sound file, or a recording, marked, listened to and turned into a riff
     *   (riff-audio.mjs; Daniel, of its mockup: "Looks pretty good. Let's build it so I can use it")
     * v0.9.0 (2026-12-29): in Open audio, ends that follow the hand, a drag to mark a section, Undo and Redo on every step,
     *   a beatbox as a drum track, chords named only where one is played, a take saved; Undo on a phone (Daniel: "no undo
     *   and needs to include beatboxing and chord ID"; "I cant select or drag anything here") */
    blurb: "catch it, ride it, own it · v0.9.0",
    footer: "RiffRaft Too, an At-Etudes tool, built from hub/doors/riffraft-too.door.mjs. Everything stays on your computer.",
  },
};
