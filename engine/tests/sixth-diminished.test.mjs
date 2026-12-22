/* sixth-diminished.test.mjs — the Barry Harris move (2026-12-22). The expected notes are written out here, not read from the module. */
import test from "node:test";
import assert from "node:assert/strict";
import { sixthsFor, sixthWalk, scaleOf, walkFrom, WALK_SETS } from "../sixth-diminished.mjs";
import { parseChord } from "../chord.mjs";
import { collection } from "../collection.mjs";
import { OPEN_MIDI, STRINGS } from "../field.mjs";
import { NAMED_TUNINGS } from "../tunings.mjs";
import { spanOf, REACH } from "../grips.mjs";

const names = (c) => sixthsFor(c).map((s) => s.as).join(" ");
const frets = (r) => r.chords.map((c) => c.notes.map((n) => n.fret).join("-"));
const grip = (o) => Object.entries(o).map(([s, f]) => ({ string: +s, fret: f, midi: OPEN_MIDI[s] + f })).sort((a, b) => a.midi - b.midi);

test("the sixth chord a chord is played as", () => {
  const want = { Cmaj7: "C6", C: "C6", C6: "C6", Cmaj9: "C6", Cm: "Cm6", Cm6: "Cm6", CmMaj7: "Cm6", Dm7: "F6", Dm9: "F6", Bm7b5: "Dm6",
    G7: "Dm6 Abm6", G9: "Dm6 Abm6", G13: "Dm6 Abm6", G7b9: "Abm6", "G7#9": "Abm6", "G7#5": "Abm6", "G7#11": "Dm6 Abm6",
    F7: "Cm6 F#m6", Ebm7: "Gb6", Abm7b5: "Bm6", Cdim7: "", Csus4: "", G7sus4: "", Caug: "" };
  for (const [c, w] of Object.entries(want)) assert.equal(names(c), w, c);
});

test("every chord it names parses, with no awkward root", () => {
  let n = 0;
  for (const r of ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "Bb", "B"])
    for (const q of ["", "m", "7", "maj7", "m7", "m7b5", "7b9"]) for (const six of sixthsFor(r + q)) for (const set of WALK_SETS) for (const x of sixthWalk(six, set)) {
      const pcs = parseChord(x.symbol).pcs.map((p) => p % 12).sort((a, b) => a - b).join();
      assert.equal([...new Set(x.notes.map((k) => k.midi % 12))].sort((a, b) => a - b).join(), pcs, `${r}${q}: ${x.symbol}`);
      assert.doesNotMatch(x.symbol, /^(Cb|Fb|E#|B#|[A-G](bb|##))/); n++;
    }
  assert.ok(n === 3402, `${n} placed chords read back`);
});

test("a ii–V–I in C climbs in one line, each walk carrying on from the last", () => {
  let from = grip({ 4: 0, 3: 2, 2: 1, 1: 1 }); const got = [];
  for (const [c, k] of [["Dm7", 0], ["G7", 0], ["G7", 1], ["Cmaj7", 0]]) { const r = walkFrom(sixthsFor(c)[k], from, { n: 2, dir: 1 }); got.push(...frets(r)); from = r.chords.at(-1).notes; }
  assert.deepEqual(got, ["0-2-1-1", "2-3-2-3", "3-4-3-5", "5-6-5-6", "6-8-6-7", "8-9-8-9", "7-9-8-8", "9-10-9-10"]);
});

test("every voice moves one step of the scale, up, down, and round the end of the neck", () => {
  const six = sixthsFor("Dm7")[0], scale = collection({ key: "F", id: "sixth-dim-major" }).notes.map((x) => x.pc);
  let steps = 0;
  for (const dir of [1, -1]) for (const f of [0, 4, 11]) {
    const r = walkFrom(six, grip({ 4: f, 3: f + 2, 2: f + 1, 1: f + 1 }), { n: 8, dir });
    assert.equal(r.chords.length, 8);
    r.chords.forEach((c, i) => {
      assert.equal(c.symbol, i % 2 ? "Gdim7" : "F6"); assert.ok(spanOf(c.notes) <= REACH);
      if (i) { const way = new Set(c.notes.map((x, v) => { const a = r.chords[i - 1].notes[v].midi, lo = Math.min(a, x.midi), hi = Math.max(a, x.midi);
        assert.ok(hi - lo >= 1 && hi - lo <= 2); for (let m = lo + 1; m < hi; m++) assert.ok(!scale.includes(m % 12)); steps++; return Math.sign(x.midi - a); }));
        assert.equal(way.size, 1, "the voices move together"); }
    });
  }
  assert.equal(steps, 6 * 7 * 4);
});

test("the start moves along the neck and says where it ends", () => {
  const six = sixthsFor("Cmaj7")[0], from = grip({ 4: 5, 3: 5, 2: 5, 1: 5 });
  const lows = []; for (let s = -4; s <= 4; s++) lows.push(walkFrom(six, from, { n: 1, shift: s }));
  assert.deepEqual([...new Set(lows.map((r) => frets(r)[0]))], ["2-2-1-3", "5-5-5-5", "7-9-8-8", "10-12-10-12", "14-14-13-15"]);
  assert.ok(lows[0].low && !lows[0].high && lows.at(-1).high);
});

test("a chord that is not on four neighbouring strings takes the set it shares most with", () => {
  const six = sixthsFor("G7")[0];
  assert.deepEqual(walkFrom(six, grip({ 5: 5, 4: 5, 3: 4, 2: 6 })).strings, [5, 4, 3, 2]);
  assert.deepEqual(walkFrom(six, grip({ 6: 3, 4: 3, 3: 4, 2: 3 })).strings, [4, 3, 2, 1]);   // three shared either way: the higher set
  assert.deepEqual(walkFrom(six, grip({ 6: 3, 5: 2, 4: 0, 3: 0 })).strings, [6, 5, 4, 3]);
});

test("in every named tuning the walk stays in reach, or says there is none", () => {
  let placed = 0, none = 0;
  for (const t of NAMED_TUNINGS) {
    const opens = Object.fromEntries(STRINGS.map((s) => [s, OPEN_MIDI[s] + (t.offsets[s] || 0)]));
    for (const c of ["Dm7", "G7", "Cmaj7", "Eb7", "F#m"]) for (const six of sixthsFor(c)) {
      const r = walkFrom(six, [4, 3, 2, 1].map((s) => ({ string: s, fret: 3, midi: opens[s] + 3 })), { opens });
      if (!r) { none++; continue; }
      placed++; for (const x of r.chords) { assert.ok(spanOf(x.notes) <= REACH); for (const n of x.notes) assert.equal(n.midi, opens[n.string] + n.fret); }
    }
  }
  assert.ok(placed > 20, `${placed} placed, ${none} with none`);
});

test("the scale is the sixth chord and its diminished, eight notes", () => {
  assert.deepEqual(scaleOf(sixthsFor("Cmaj7")[0]), [0, 2, 4, 5, 7, 8, 9, 11]);
  assert.deepEqual(scaleOf(sixthsFor("G7")[0]), [2, 4, 5, 7, 9, 10, 11, 1]);
});
