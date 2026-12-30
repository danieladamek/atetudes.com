import test from "node:test";
import assert from "node:assert/strict";
import { barChords, chordShare, soundingFrames, pitchPicture } from "../chord-listen.mjs";
import { frameTime } from "../pitch-net.mjs";
import { parseChord } from "../chord.mjs";

/* what the note finder would hear: [[midi, from, to]] in seconds, each with its first overtones faintly over it */
function heard(notes, seconds) {
  let frames = 0;
  while (frameTime(frames) < seconds) frames++;
  const note = new Float32Array(frames * 88), onset = new Float32Array(frames * 88);
  const put = (a, t, k, v) => { if (k < 88) a[t * 88 + k] = Math.max(a[t * 88 + k], v); };
  for (const [m, from, to] of notes) for (let t = 0; t < frames; t++) {
    const at = frameTime(t);
    if (at < from || at >= to) continue;
    for (const [h, v] of [[0, 0.65], [12, 0.18], [19, 0.12]]) { put(note, t, m - 21 + h, v); if (at < from + 0.05) put(onset, t, m - 21 + h, v); }
  }
  return soundingFrames({ note, onset, frames });
}
const QUALITIES = ["", "m", "7", "maj7", "m7", "m7b5", "dim", "aug", "dim7"];

test("each chord played plainly, on every root, is the one named", () => {
  let said = 0;
  for (const q of QUALITIES) for (let r = 0; r < 12; r++) {
    const tones = parseChord("C" + q).intervals.map((iv) => 48 + r + iv), g = barChords(heard(tones.map((m) => [m, 0, 1.9]), 2), 0, 2);
    assert.equal(g.played, true); assert.equal(g.chords.length, 1);
    const got = parseChord(g.chords[0]);
    assert.equal(got.root.pc, r, `${q} on ${r} read as ${g.chords[0]}`);
    assert.deepEqual(got.intervals, parseChord("C" + q).intervals, `${q} on ${r} read as ${g.chords[0]}`);
    said++;
  }
  assert.equal(said, 108);
});

test("the same notes one at a time are a line: no chord", () => {
  for (const q of QUALITIES) {
    const tones = parseChord("C" + q).intervals.map((iv) => 60 + iv), step = 2 / tones.length;
    const net = heard(tones.map((m, i) => [m, i * step, (i + 1) * step - 0.03]), 2);
    assert.equal(chordShare(net, 0, 2), 0); assert.deepEqual(barChords(net, 0, 2), { played: false, chords: [], guesses: [] });
  }
});

test("two notes at once, an octave with its overtones, and silence are no chord either", () => {
  for (const notes of [[[48, 0, 2], [55, 0, 2]], [[40, 0, 2], [52, 0, 2], [64, 0, 2]], []]) assert.equal(barChords(heard(notes, 2), 0, 2).played, false);
  assert.ok(pitchPicture(heard([], 2), 0, 2).every((v) => v === 0));
});

test("a bar whose halves hold different chords is given both; one that is held is given one", () => {
  const dm7 = [50, 57, 60, 65], g7 = [43, 53, 59, 62];
  const two = heard([...dm7.map((m) => [m, 0, 0.98]), ...g7.map((m) => [m, 1, 1.98])], 2);
  assert.deepEqual(barChords(two, 0, 2, { key: "C" }).chords, ["Dm7", "G7"]);
  assert.deepEqual(barChords(heard(dm7.flatMap((m) => [[m, 0, 0.98], [m, 1, 1.98]]), 2), 0, 2, { key: "C" }).chords, ["Dm7"]);
});

test("a chord is spelled for the key, and five guesses come best first with no two alike", () => {
  const g = barChords(heard([51, 55, 58, 62].map((m) => [m, 0, 2]), 2), 0, 2, { key: "Bb" });
  assert.equal(g.chords[0], "Ebmaj7"); assert.equal(g.guesses[0], "Ebmaj7"); assert.equal(new Set(g.guesses).size, 5);
});
