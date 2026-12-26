/* riff-comp.test.mjs — step 4: the changes lane and Comp. Spec: docs/riffraft-door.md §5 (step 4).
 * Run: node --test "engine/tests/*.test.mjs". Assertions are on the riff's written file as well as on the values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidiLoop, notesOf } from "../midi-loop.mjs";
import { readRiff, writeRiff } from "../riff.mjs";
import { serializeAtchart } from "../atchart.mjs";
import { parseChord } from "../chord.mjs";
import { addTrack, mixOf, startFrac } from "../riff-edit.mjs";
import {
  barsOf, setBarChords, compTones, compCandidates, compVoicings, bassOf, chordTimes, compRiff, chartBlockOf,
  COMP_REGISTER, COMP_NAME, COMP_BASS_NAME,
} from "../riff-comp.mjs";

const L = (...a) => a.join("\n") + "\n";
const R = parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 4", "key: Bb", "---", "Bb3 v90 bar1 beat1 dur1/4"));

test("the lane: one bar at a time, every symbol read by the family's parser, the chart block never holds an empty bar", () => {
  let r = setBarChords(R, 1, "Bb").riff;
  assert.deepEqual(barsOf(r), [["Bb"]]);
  r = setBarChords(r, 3, "Cm7 F7").riff;
  assert.deepEqual(barsOf(r), [["Bb"], ["Bb"], ["Cm7", "F7"]], "a bar typed past the end holds the last chord up to it");
  r = setBarChords(r, 2, "Gm7").riff;
  assert.match(writeRiff(r), /```chart\n\| Bb \| Gm7 \| Cm7 F7 \|\n```/);
  const bad = setBarChords(r, 2, "Gm7 H7");
  assert.equal(bad.riff, r);
  assert.match(bad.error, /"H7" isn't a chord symbol/);
  r = setBarChords(r, 2, "").riff;
  assert.deepEqual(barsOf(r), [["Bb"], ["Bb"], ["Cm7", "F7"]], "a bar cleared in the middle holds the chord before it");
  r = setBarChords(r, 3, "").riff;
  assert.deepEqual(barsOf(r), [["Bb"], ["Bb"]], "the last bar can be taken away");
  assert.equal(JSON.stringify(R.changes), "[]", "the riff handed in is never touched");
  /* the file reads back the same lane */
  assert.deepEqual(barsOf(readRiff(writeRiff(r)).riff), barsOf(r));
  assert.equal(chartBlockOf(r), "```chart\n| Bb | Bb |\n```\n");
});

test("comp tones: at most four — the fifth leaves first, then the root", () => {
  assert.deepEqual(compTones(parseChord("Cmaj7")), [0, 4, 7, 11]);
  assert.deepEqual(compTones(parseChord("C9")), [0, 4, 10, 14]);
  assert.deepEqual(compTones(parseChord("C13")), [4, 10, 14, 21]);
  assert.deepEqual(compTones(parseChord("C")), [0, 4, 7]);
});

test("every voicing of every chord is a close stack in the register, ascending, of chord tones only", () => {
  const roots = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const kinds = ["", "m", "7", "maj7", "m7", "m7b5", "dim7", "6", "m6", "9", "13", "7b9", "7#9", "sus4", "7sus4"];
  let n = 0;
  for (const r of roots) for (const k of kinds) {
    const c = parseChord(r + k);
    const cands = compCandidates(c);
    assert.ok(cands.length >= 1, `${c.symbol} has a voicing`);
    for (const v of cands) {
      assert.ok(v[0] >= COMP_REGISTER[0] && v[0] <= COMP_REGISTER[1], `${c.symbol} sits in the register`);
      assert.ok(v.every((m, i) => i === 0 || (m > v[i - 1] && m - v[i - 1] < 12)), `${c.symbol}: a close stack ${v}`);
      assert.ok(v.every((m) => c.pcs.includes(m % 12)), `${c.symbol}: chord tones only ${v}`);
      n++;
    }
  }
  assert.ok(n > 500, `asserted on ${n} voicings`);
});

test("the voicings lead with the least movement: a ii–V–I and a turnaround move by step, guide tones kept", () => {
  const prog = ["Dm7", "G7", "Cmaj7", "A7", "Dm7", "G7", "Cmaj7"].map(parseChord);
  const v = compVoicings(prog);
  for (let k = 1; k < v.length; k++)
    assert.ok(v[k].every((m, i) => Math.abs(m - v[k - 1][i]) <= 2), `${prog[k - 1].symbol} → ${prog[k].symbol} moves by step: ${v[k - 1]} → ${v[k]}`);
  /* each 3rd and 7th is present */
  v.forEach((x, k) => {
    const c = prog[k];
    for (const iv of c.intervals.filter((i) => [3, 4, 10, 11].includes(i)))
      assert.ok(x.some((m) => (m - c.root.pc - iv + 120) % 12 === 0), `${c.symbol} keeps its ${iv}`);
  });
});

test("Comp writes chords and bass into their own named tracks, each chord its share of the bar; again replaces them", () => {
  let r = setBarChords(setBarChords(R, 1, "Bb").riff, 2, "Cm7 F7").riff;
  const res = compRiff(r);
  assert.equal(res.error, null);
  assert.match(res.said, /Comp wrote chords and bass for 3 chords/);
  r = res.riff;
  assert.deepEqual(r.tracks.map((t) => [t.inst, mixOf(t).name]), [["piano", ""], ["piano", COMP_NAME], ["bass", COMP_BASS_NAME]]);
  const comp = notesOf(r.tracks[1]), bass = notesOf(r.tracks[2]);
  assert.deepEqual(bass.map((n) => [n.pitch, n.bar, JSON.stringify(n.beat), JSON.stringify(n.dur)]),
    [["Bb2", 1, '{"n":1,"d":1}', '{"n":1,"d":1}'], ["C2", 2, '{"n":1,"d":1}', '{"n":1,"d":2}'], ["F2", 2, '{"n":3,"d":1}', '{"n":1,"d":2}']]);
  assert.equal(comp.length, 3 + 4 + 4, "Bb, Cm7, F7 voiced");
  assert.deepEqual(notesOf(r.tracks[0]).map((n) => n.pitch), ["Bb3"], "the player's own track is untouched");
  assert.match(writeRiff(r), /tracks: \[\{\}, \{name: Comp\}, \{name: "Comp bass"\}\]/);
  /* Comp again, after a chord changes: the same two tracks, rewritten */
  r = setBarChords(r, 1, "Gm7").riff;
  const again = compRiff(r).riff;
  assert.equal(again.tracks.length, 3);
  assert.deepEqual(notesOf(again.tracks[2]).map((n) => n.pitch), ["G2", "C2", "F2"]);
  /* comp notes read back exactly from the file */
  const back = readRiff(writeRiff(again)).riff;
  assert.deepEqual(notesOf(back.tracks[1]).map((n) => [n.midi, JSON.stringify(startFrac(n, back.sig))]),
    notesOf(again.tracks[1]).map((n) => [n.midi, JSON.stringify(startFrac(n, again.sig))]));
});

test("Comp says plainly when it cannot: no chords, no free track; a slash chord's bass is its slash note", () => {
  assert.match(compRiff(R).error, /no chords to comp/);
  let full = setBarChords(R, 1, "Bb").riff;
  for (let i = 0; i < 3; i++) full = addTrack(full).riff;
  assert.match(compRiff(full).error, /Comp needs a free track/);
  let three = setBarChords(R, 1, "Bb").riff;
  three = addTrack(addTrack(three).riff).riff;
  assert.match(compRiff(three).said, /^Comp wrote chords for 1 chord \(no track was free for the bass\)\.$/);
  assert.equal(bassOf(parseChord("C/E")) % 12, 4);
  assert.deepEqual(chordTimes(setBarChords(R, 1, "C/E").riff).map((t) => t.chord.symbol), ["C/E"]);
});

test("a comp note is spelled by its chord, whatever the riff's key: Bb's root is Bb, Bdim7's 7th is Ab, F7b9's b9 is Gb", () => {
  const keyless = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 4", "---"));
  let r = keyless;
  ["Bb", "Bdim7", "F7b9", "C/E"].forEach((c, i) => { r = setBarChords(r, i + 1, c).riff; });
  r = compRiff(r).riff;
  const byBar = (t) => [1, 2, 3, 4].map((b) => notesOf(r.tracks[t]).filter((n) => n.bar === b).map((n) => n.pitch.replace(/-?\d+$/, "")).sort().join(" "));
  assert.deepEqual(byBar(1), ["Bb D F", "Ab B D F", "A Eb F Gb", "C E G"]);
  assert.deepEqual(byBar(2), ["Bb", "B", "F", "E"], "the bass: roots, and the slash bass");
  /* every written spelling is the pitch it sounds (the MIDI number and the name agree) */
  const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  for (const t of r.tracks) for (const n of notesOf(t)) {
    const m = /^([A-G])(#{0,2}|b{0,2})(-?\d)$/.exec(n.pitch);
    const acc = (m[2].match(/#/g) || []).length - (m[2].match(/b/g) || []).length;
    assert.equal(12 * (+m[3] + 1) + LET[m[1]] + acc, n.midi, `${n.pitch} is ${n.midi}`);
  }
});

test("a chart opened from another app keeps its own chart (as the family writer writes it) until its chords change here", () => {
  const chart = "---\natchart: 1\ntitle: Blues in F\nkey: F\nmeter: 4/4\ntempo: 120\n---\n\n```chart\n@A | F7 | Bb7 | F7 | F7 |\n|: Bb7 | Bb7 | F7 | D7 :|\n| Gm7 | C7 | F7 D7 | Gm7 C7 |\n```\n";
  const { riff, doc } = readRiff(chart);
  assert.equal(riff.bars, 12);
  const block = (t) => t.split("```chart")[1].split("```")[0];
  const kept = writeRiff(compRiff(riff).riff, doc);
  assert.equal(block(kept), block(serializeAtchart(doc)), "the chart block is the family writer's own, repeats and all");
  assert.match(block(kept), /\|:/, "the repeat survives");
  const changed = writeRiff(setBarChords(riff, 12, "C7").riff, doc);
  assert.match(block(changed), /\| Gm7 \| C7 \| F7 D7 \| C7 \|/);
});

/* THE KEY A RIFF'S NOTES SUGGEST (261226: "a clear way for a riff recorded from scratch to get its key"): asserted on the
 * written file — the key line, and every note respelled in it — as well as on the values */
test("suggestKey reads the key from the notes (and the chords), and setKey states it and respells every pitched note", async () => {
  const { suggestKey, KEY_CHOICES } = await import("../riff-comp.mjs");
  const { setKey } = await import("../riff-edit.mjs");
  const scratch = parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 2", "---",
    "A#3 v96 bar1 beat1 dur1/4", "D4 v96 bar1 beat2 dur1/4", "F4 v96 bar1 beat3 dur1/4", "A4 v96 bar1 beat4 dur1/4",
    "D#4 v96 bar2 beat1 dur1/2", "E4 v96 bar2 beat3 dur1/4", "C#4 v96 bar2 beat4 dur1/4"));
  assert.equal(scratch.key ?? null, null);
  assert.equal(suggestKey(scratch).key, "Bb");
  assert.equal(suggestKey(parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 1", "---"))), null, "nothing pitched: no key offered");
  const minor = parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 1", "---", "A3 v96 bar1 beat1 dur1/4", "C4 v96 bar1 beat2 dur1/4",
    "E4 v96 bar1 beat3 dur1/4", "A4 v96 bar1 beat4 dur1/4"));
  assert.equal(suggestKey(minor).key, "Am");
  assert.equal(KEY_CHOICES.length, 24);
  const keyed = setKey(scratch, "Bb").riff;
  assert.equal(keyed.key, "Bb");
  assert.deepEqual(notesOf(keyed.tracks[0]).map((n) => n.pitch), ["Bb3", "D4", "F4", "A4", "Eb4", "E4", "Db4"]);
  assert.deepEqual(notesOf(keyed.tracks[0]).map((n) => n.midi), notesOf(scratch.tracks[0]).map((n) => n.midi), "the pitches never move");
  const text = writeRiff(keyed);
  assert.match(text, /^key: Bb$/m);
  assert.match(text, /Eb4\s+v96\s+bar2 beat1/);
  assert.equal(setKey(keyed, null).riff.key, null);
  assert.doesNotMatch(writeRiff(setKey(keyed, null).riff), /^key:/m, "no key: the file states none");
  assert.ok(setKey(scratch, "H#").refused, "a key the riff cannot state is refused");
  assert.equal(scratch.key ?? null, null, "the riff handed in is never touched");
});

test("Snap has 32nds, on the fine grid (Daniel 261226)", async () => {
  const { GRIDS, GRID_NAMES, snap } = await import("../riff-edit.mjs");
  assert.ok(GRID_NAMES.includes("1/32"));
  assert.deepEqual(GRIDS["1/32"], { n: 1, d: 32 });
  assert.deepEqual(snap(0.1, GRIDS["1/32"]), { n: 3, d: 32 });
});
