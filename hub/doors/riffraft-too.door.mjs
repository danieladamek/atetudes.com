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
 * The lock:
 *   surface: "riffraft"   the riff card (file and readout) and the roll — this door's own modules.
 *   The metronome card needs no lock (requires {}): every family door carries it, first.
 */
export default {
  id: "riffraft-too",
  lock: { surface: "riffraft" },
  present: {
    title: "RiffRaft Too",
    blurb: "catch it, ride it, own it · v0.1.0, step 1 of the new build",
    footer: "RiffRaft Too, an At-Etudes tool, built from hub/doors/riffraft-too.door.mjs. Everything stays on your computer.",
  },
};
