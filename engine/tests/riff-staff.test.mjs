/* riff-staff.test.mjs — a riff written on the staff (RiffRaft Too v0.7.0, Daniel 2026-12-27). Asserted on what the card
 * draws: the pieces writeStaff returns, bar by bar and staff by staff. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidiLoop } from "../midi-loop.mjs";
import { writeStaff, cutSpan, stavesOf, VALUES, TICKS } from "../riff-staff.mjs";

const L = (...a) => a.join("\n") + "\n";
const riffOf = (head, ...notes) => parseMidiLoop(L(...head, "---", ...notes));
const say = (pieces) => pieces.map((p) => (p.rest ? "r" : p.notes.map((n) => n.pitch).join("+")) + `@${p.at}/${p.len}${p.tie ? "~" : ""}`).join(" ");

test("the staves: keys and synth a grand staff, a bass one bass clef an octave up, drums none", () => {
  assert.deepEqual(stavesOf("piano").map((s) => s.clef), ["treble", "bass"]);
  assert.deepEqual(stavesOf("synth").map((s) => s.clef), ["treble", "bass"]);
  assert.deepEqual(stavesOf("bass"), [{ clef: "bass", octave: 1 }]);
  assert.deepEqual(stavesOf("drums"), []);
  const drums = riffOf(["sig: 4/4", "bars: 1", "inst: drums"], "C2 v90 bar1 beat1 dur1/4");
  assert.equal(writeStaff(drums, 0), null);
});

test("rests fill the gaps, middle C splits the hands, notes that start together are one chord", () => {
  const r = riffOf(["sig: 4/4", "bars: 1", "key: C"], "E4 v90 bar1 beat2 dur1/4", "G4 v90 bar1 beat2 dur1/4", "C3 v90 bar1 beat1 dur1/2", "B3 v90 bar1 beat4 dur1/4");
  const w = writeStaff(r, 0);
  assert.equal(say(w.bars[0][0]), "r@0/24 E4+G4@24/24 r@48/48");
  assert.equal(say(w.bars[0][1]), "C3@0/48 r@48/24 B3@72/24");
});

test("a note held over a beat or a bar is cut into allowed values and tied", () => {
  const r = riffOf(["sig: 4/4", "bars: 2", "key: F"], "C5 v90 bar1 beat2 dur1/2", "D5 v90 bar1 beat4.5 dur1/4");
  const w = writeStaff(r, 0);
  assert.equal(say(w.bars[0][0]), "r@0/24 C5@24/24~ C5@48/24 r@72/12 D5@84/12~");
  assert.equal(say(w.bars[1][0]), "D5@0/12 r@12/12 r@24/24 r@48/48");
});

test("a note held past the next start on its staff is written up to it", () => {
  const r = riffOf(["sig: 4/4", "bars: 1"], "C5 v90 bar1 beat1 dur1", "E5 v90 bar1 beat3 dur1/4");
  assert.equal(say(writeStaff(r, 0).bars[0][0]), "C5@0/48 E5@48/24 r@72/24");
});

test("16ths in a beat are beamed with two beams; a dotted 8th keeps its dot; a lone 8th is not beamed", () => {
  const r = riffOf(["sig: 4/4", "bars: 1", "key: C"],
    "C5 v90 bar1 beat1 dur1/16", "D5 v90 bar1 beat1.25 dur1/16", "E5 v90 bar1 beat1.5 dur1/8",
    "F5 v90 bar1 beat2 dur3/16", "G5 v90 bar1 beat2.75 dur1/16", "A5 v90 bar1 beat4 dur1/8");
  const ps = writeStaff(r, 0).bars[0][0];
  const [c, dd, e, f, g] = ps;
  assert.equal(c.beams, 2); assert.equal(e.beams, 1);
  assert.ok(c.beam && c.beam === dd.beam && dd.beam === e.beam, "the first beat's three notes share a beam");
  assert.equal(f.dots, 1); assert.equal(f.len, 18); assert.equal(f.beam, g.beam);
  const a = ps.find((p) => p.notes.some((n) => n.pitch === "A5"));
  assert.equal(a.beam, null, "a lone 8th takes a flag");
});

test("6/8 is beamed in dotted quarters and a dotted quarter sits on either half", () => {
  const r = riffOf(["sig: 6/8", "bars: 1"], ...[1, 2, 3, 4, 5, 6].map((b) => `C5 v90 bar1 beat${b} dur1/8`));
  const ps = writeStaff(r, 0).bars[0][0];
  assert.equal(new Set(ps.slice(0, 3).map((p) => p.beam)).size, 1);
  assert.notEqual(ps[2].beam, ps[3].beam);
  assert.equal(cutSpan(36, 36, 12, 72).map((p) => p.len).join(), "36");
});

test("the key gives each note its degree; outside notes are marked with their altered degree; no key is ink", () => {
  const r = riffOf(["sig: 4/4", "bars: 1", "key: Cm"], "Eb4 v90 bar1 beat1 dur1/4", "B4 v90 bar1 beat2 dur1/4", "Db5 v90 bar1 beat3 dur1/4", "E4 v90 bar1 beat4 dur1/4");
  const ns = writeStaff(r, 0).bars[0][0].flatMap((p) => p.notes);
  assert.deepEqual(ns.map((n) => [n.pitch, n.fam, n.out, n.label]),
    [["Eb4", "3", false, "3"], ["B4", "7", false, "7"], ["Db5", "2", true, "♭2"], ["E4", "3", true, "3"]]);
  const bare = writeStaff(riffOf(["sig: 4/4", "bars: 1"], "E4 v90 bar1 beat1 dur1/4"), 0).bars[0][0][0].notes[0];
  assert.equal(bare.fam, null); assert.equal(bare.label, "");
});

test("a bass is written an octave above where it sounds", () => {
  const r = riffOf(["sig: 4/4", "bars: 1", "inst: bass"], "E2 v90 bar1 beat1 dur1");
  const n = writeStaff(r, 0).bars[0][0][0].notes[0];
  assert.equal(n.oct, 3); assert.equal(n.pitch, "E2");
});

test("every bar of every staff sums to the bar in random riffs, in allowed values", () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const allowed = new Set(VALUES.map((v) => v[0]));
  let bars = 0;
  for (const sig of ["4/4", "3/4", "6/8", "5/4", "7/8"]) for (let k = 0; k < 20; k++) {
    const notes = Array.from({ length: 12 }, () => {
      const [n, d] = sig.split("/").map(Number);
      const beat = 1 + Math.floor(rnd() * n * 4) / 4, len = [1 / 32, 1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2, 1][Math.floor(rnd() * 8)];
      return `${["C", "D", "E", "F", "G", "A", "B"][Math.floor(rnd() * 7)]}${3 + Math.floor(rnd() * 3)} v90 bar${1 + Math.floor(rnd() * 2)} beat${beat > n ? n : beat} dur${len}`;
    });
    const r = riffOf([`sig: ${sig}`, "bars: 2", "key: G"], ...notes);
    const w = writeStaff(r, 0);
    for (const row of w.bars) for (const ps of row) {
      assert.equal(ps.reduce((s, p) => s + p.len, 0), w.bar);
      for (const p of ps) assert.ok(allowed.has(p.len));
      bars++;
    }
  }
  assert.ok(bars >= 400, `${bars} bars checked`);
  assert.equal(TICKS, 96);
});
