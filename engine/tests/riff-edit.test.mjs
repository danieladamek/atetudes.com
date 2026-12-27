/* riff-edit.test.mjs — changing a riff: add, move, stretch, delete, quantize, a take, the loop's shape.
 * Spec: docs/riffraft-door.md §5 (step 2). Run: node --test "engine/tests/*.test.mjs"
 *
 * Every assertion is on the riff's WRITTEN block (writeMidiLoop), the bytes Save puts in the file, as well as on the
 * values: a note that moves in the model but is written wrong has not moved.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidiLoop, writeMidiLoop, notesOf, frac, fracValue } from "../midi-loop.mjs";
import {
  snap, GRIDS, FINE, gridOf, placeNote, addNote, addNotes, removeNotes, moveNotes, resizeNotes, quantizeNotes,
  clearTrack, setShape, eventsOf, eventsBetween, startFrac, barBeatOf, loopLength, wholeSeconds, spellerFor,
  pickedNotes, fcmp, KEY_SEMITONES,
} from "../riff-edit.mjs";

const L = (...a) => a.join("\n") + "\n";
const body = (r) => writeMidiLoop(r).split("---\n")[1];
const BASE = parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 2", "inst: piano", "---",
  "C4   v100  bar1 beat1  dur1/4", "E4   v90  bar1 beat3  dur1/8", "G4   v80  bar2 beat1.5  dur3/8"));
const FROZEN = JSON.stringify(BASE);

test("time is exact: snap lands on the grid, bar and beat come back as written", () => {
  assert.deepEqual(snap(0.3, GRIDS["1/8"]), frac(1, 4));        // 0.3 of a whole → the nearest eighth is 2/8
  assert.deepEqual(snap(1 / 12 + 0.001, GRIDS["1/8T"]), frac(1, 12));
  assert.deepEqual(snap(0.0104, FINE), frac(1, 96));
  assert.deepEqual(barBeatOf(frac(5, 4), BASE.sig), { bar: 2, beat: frac(2) });
  assert.deepEqual(barBeatOf(frac(1, 12), BASE.sig), { bar: 1, beat: frac(4, 3) });
  for (const n of notesOf(BASE.tracks[0])) assert.deepEqual(barBeatOf(startFrac(n, BASE.sig), BASE.sig), { bar: n.bar, beat: n.beat });
  assert.deepEqual(loopLength(BASE), frac(2));
  assert.equal(wholeSeconds(BASE), 2.5);                           // 96 bpm, quarter beat: 4 × 0.625 s
  assert.equal(gridOf("nonsense"), FINE);
});

test("adding a note: placed exactly, sorted into the track, written in the block's own spacing; the old riff untouched", () => {
  const { riff, picked } = addNote(BASE, 0, { midi: 62, start: frac(1, 8), dur: frac(1, 8), vel: 70 });
  assert.equal(JSON.stringify(BASE), FROZEN);
  assert.deepEqual(picked, [{ track: 0, index: 1 }]);
  assert.equal(body(riff), L("C4   v100  bar1 beat1  dur1/4", "D4   v70  bar1 beat1.5  dur1/8",
    "E4   v90  bar1 beat3  dur1/8", "G4   v80  bar2 beat1.5  dur3/8"));
});

test("a note never leaves the loop: clipped at the end, refused before 0 or at the end", () => {
  const r = addNote(BASE, 0, { midi: 60, start: frac(15, 8), dur: frac(1, 2) }).riff;
  assert.match(body(r), /C4   v96  bar2 beat4\.5  dur1\/8/);
  assert.equal(addNote(BASE, 0, { midi: 60, start: frac(2), dur: frac(1, 4) }).picked.length, 0);
  assert.equal(addNote(BASE, 0, { midi: 60, start: frac(-1, 4), dur: frac(1, 4) }).picked.length, 0);
  assert.equal(addNote(BASE, 0, { midi: 128, start: frac(0), dur: frac(1, 4) }).picked.length, 0);
  assert.equal(placeNote(BASE, { midi: 60, start: frac(0), dur: frac(0) }), null);
});

test("moving notes: together, held at the loop's edges, respelled only when the pitch moves", () => {
  const { riff, picked } = moveNotes(BASE, [{ track: 0, index: 0 }, { track: 0, index: 1 }], frac(1, 4), 2);
  assert.deepEqual(picked, [{ track: 0, index: 0 }, { track: 0, index: 1 }]);
  assert.equal(body(riff), L("D4   v100  bar1 beat2  dur1/4", "F#4  v90  bar1 beat4  dur1/8", "G4   v80  bar2 beat1.5  dur3/8"));
  /* the group may not pass the end: G4 ends at 1 1/2, so a whole-note push stops at 2 */
  const held = moveNotes(BASE, [{ track: 0, index: 2 }], frac(1), 0).riff;
  assert.match(body(held), /G4   v80  bar2 beat3\.5  dur3\/8/);
  const early = moveNotes(BASE, [{ track: 0, index: 1 }], frac(-3), 0).riff;
  assert.match(body(early), /E4   v90  bar1 beat1  dur1\/8/);
  /* a time-only move keeps a written spelling */
  const flat = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "Bb3  v100  bar1 beat1  dur1/4"));
  assert.match(body(moveNotes(flat, [{ track: 0, index: 0 }], frac(1, 4), 0).riff), /^Bb3 /);
  assert.match(body(moveNotes(flat, [{ track: 0, index: 0 }], frac(0), 1).riff), /^B3 /);
});

test("the riff's key spells a played note; without a key, sharps", () => {
  const keyed = { ...BASE, key: "Bb" };
  assert.equal(spellerFor(keyed)(70), "Bb4");
  assert.equal(spellerFor(keyed)(63), "Eb4");
  assert.equal(spellerFor({ ...BASE, key: "Gm" })(70), "Bb4");
  assert.equal(spellerFor({ ...BASE, key: "E" })(68), "G#4");
  assert.equal(spellerFor(BASE)(70), "A#4");
  assert.match(body(addNote(keyed, 0, { midi: 63, start: frac(0), dur: frac(1, 16) }).riff), /^Eb4 /m);
});

test("stretching: a new length, at least the minimum, never past the loop", () => {
  const r = resizeNotes(BASE, [{ track: 0, index: 0 }], frac(1, 2)).riff;
  assert.match(body(r), /^C4   v100  bar1 beat1  dur1\/2$/m);
  assert.match(body(resizeNotes(BASE, [{ track: 0, index: 2 }], frac(4)).riff), /G4   v80  bar2 beat1\.5  dur7\/8/);
  assert.match(body(resizeNotes(BASE, [{ track: 0, index: 0 }], frac(0), GRIDS["1/16"]).riff), /C4   v100  bar1 beat1  dur1\/16/);
});

test("deleting: the picked notes go, a comment above one stays", () => {
  const withNote = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "// the hook", "C4 v100 bar1 beat1 dur1/4", "D4 v100 bar1 beat2 dur1/4"));
  const r = removeNotes(withNote, [{ track: 0, index: 0 }]).riff;
  assert.equal(body(r), L("// the hook", "D4   v100  bar1 beat2  dur1/4"));
  assert.equal(notesOf(removeNotes(BASE, [{ track: 0, index: 0 }, { track: 0, index: 2 }]).riff.tracks[0]).length, 1);
  assert.equal(removeNotes(BASE, [{ track: 5, index: 0 }]).riff.tracks[0].items.length, 3);
});

test("quantize: starts to the nearest point, lengths to at least a step, the whole riff when nothing is picked", () => {
  const loose = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---",
    "C4 v100 bar1 beat1.0625 dur5/96", "D4 v100 bar1 beat2.9375 dur11/96", "E4 v100 bar1 beat4.98 dur1/96"));
  const r = quantizeNotes(loose, null, GRIDS["1/8"]).riff;
  assert.equal(body(r), L("C4   v100  bar1 beat1  dur1/8", "D4   v100  bar1 beat3  dur1/8", "E4   v100  bar1 beat4.5  dur1/8"));
  const t = quantizeNotes(loose, [{ track: 0, index: 1 }], GRIDS["1/8T"]).riff;
  assert.match(body(t), /D4   v100  bar1 beat3  dur1\/12/);
  assert.match(body(t), /C4   v100  bar1 beat1\.0625  dur5\/96/);   // not picked: not moved
});

test("a take: many notes at once, each on its track; replacing clears a track and keeps its comments", () => {
  const four = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 2", "---", "track: piano", "// keep", "C4 v100 bar1 beat1 dur1/4", "track: bass", "C2 v100 bar1 beat1 dur1/4"));
  const take = addNotes(four, [{ track: 1, midi: 43, start: frac(1, 2), dur: frac(1, 4), vel: 90 }, { track: 0, midi: 64, start: frac(1), dur: frac(1, 2) }]);
  assert.equal(take.picked.length, 2);
  assert.equal(notesOf(take.riff.tracks[1])[1].pitch, "G2");
  const cleared = clearTrack(four, 0).riff;
  assert.deepEqual(cleared.tracks[0].items, [{ comment: "// keep" }]);
  assert.equal(notesOf(cleared.tracks[1]).length, 1);
});

test("the loop's shape: tempo, signature and bars; a shorter loop drops what starts past it and says how many", () => {
  const { riff, dropped } = setShape(BASE, { bars: 1 });
  assert.equal(dropped, 1);
  assert.equal(body(riff), L("C4   v100  bar1 beat1  dur1/4", "E4   v90  bar1 beat3  dur1/8"));
  const t = setShape(BASE, { tempo: 140 }).riff;
  assert.equal(t.tempo, 140);
  assert.equal(setShape(BASE, { tempo: 9999 }).riff.tempo, 96);
  /* 3/4: the same moments, new bars and beats (G4 at 1 1/8 whole is bar 2 beat 2.5 of 3/4) */
  const w = setShape(BASE, { sig: { n: 3, d: 4 }, bars: 3 }).riff;
  assert.match(body(w), /G4   v80  bar2 beat2\.5  dur3\/8/);
});

test("playing: every note as an event in whole notes, a window picks what starts inside it", () => {
  const ev = eventsOf(BASE);
  assert.deepEqual(ev.map((e) => [e.midi, e.start, e.dur]), [[60, 0, 0.25], [64, 0.5, 0.125], [67, 1.125, 0.375]]);
  assert.deepEqual(eventsBetween(ev, 0.5, 0.75).map((e) => e.midi), [64]);
  assert.deepEqual(eventsBetween(ev, 0, 0.5).map((e) => e.midi), [60]);
});

test("picks name notes; a stale pick names nothing", () => {
  assert.equal(pickedNotes(BASE, [{ track: 0, index: 2 }])[0].note.pitch, "G4");
  assert.equal(pickedNotes(BASE, [{ track: 0, index: 9 }]).length, 0);
});

test("the computer keyboard: one octave and a bit, no key doubled, white keys on the home row", () => {
  assert.equal(KEY_SEMITONES.KeyA, 0);
  assert.equal(KEY_SEMITONES.KeyK, 12);
  assert.deepEqual(["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ"].map((k) => KEY_SEMITONES[k]), [0, 2, 4, 5, 7, 9, 11]);
  assert.ok(fcmp(frac(1, 3), frac(1, 4)) > 0);
  assert.equal(fracValue(frac(2, 4)), 0.5);
});

test("setVelocity: the picked notes take the velocity, held to 1–127, and nothing else changes; the file keeps it", async () => {
  const { setVelocity, pickedNotes } = await import("../riff-edit.mjs");
  const { fracText } = await import("../midi-loop.mjs");
  const r0 = parseMidiLoop("sig: 4/4\nbars: 1\n---\nC4 v96 bar1 beat1 dur1/4\nE4 v96 bar1 beat2 dur1/4\n");
  const a = setVelocity(r0, [{ track: 0, index: 1 }], 33.4);
  const ns = pickedNotes(a.riff, [{ track: 0, index: 0 }, { track: 0, index: 1 }]).map((p) => p.note);
  assert.deepEqual(ns.map((n) => [n.pitch, n.vel, n.bar, fracText(n.dur)]), [["C4", 96, 1, "1/4"], ["E4", 33, 1, "1/4"]]);
  assert.deepEqual(a.picked, [{ track: 0, index: 1 }]);
  assert.equal(pickedNotes(setVelocity(r0, [{ track: 0, index: 0 }], 400).riff, [{ track: 0, index: 0 }])[0].note.vel, 127);
  assert.equal(pickedNotes(setVelocity(r0, [{ track: 0, index: 0 }], -5).riff, [{ track: 0, index: 0 }])[0].note.vel, 1);
  assert.match(writeMidiLoop(a.riff), /E4\s+v33\s/);
  assert.equal(pickedNotes(r0, [{ track: 0, index: 1 }])[0].note.vel, 96, "the riff given is untouched");
});
