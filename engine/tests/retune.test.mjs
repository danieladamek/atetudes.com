/* retune.test.mjs — a placed chord under a new tuning (Substitute Teacher v1.28, Daniel 2026-12-22): the music stays, the
 * frets follow. Every named tuning, its shifts a step either way, and every quality the app places, in every kind of grip:
 * the same tones sound, on the neck, one to a string, inside the reach and four fingers. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { retuneChord, refret, nearestGrip } from "../retune.mjs";
import { NAMED_TUNINGS, totalOffsets, canStepAll, steppedAll } from "../tunings.mjs";
import { opensOf, OPEN_MIDI } from "../field.mjs";
import { chordShape, placementsOf, spanOf, fingersOf, REACH, NFRETS, SWING_SETS, SHELL_SETS } from "../grips.mjs";

const STANDARD = opensOf({}), mod12 = (x) => ((x % 12) + 12) % 12;
const midis = (ns, opens) => ns.map((n) => opens[n.string] + n.fret).sort((a, b) => a - b);
const pcs = (ns, opens) => [...new Set(midis(ns, opens).map(mod12))].sort((a, b) => a - b).join();
const low = (ns) => [...ns].sort((a, b) => b.string - a.string);
const bare = (ns) => ns.map((n) => ({ string: n.string, fret: n.fret }));

test("every chord in every named tuning (and a half step either way) sounds the same tones, where a hand can hold them", () => {
  const tunings = NAMED_TUNINGS.flatMap((t) => [t.offsets, ...[-1, 1].filter((x) => canStepAll(t.offsets, x).ok).map((x) => steppedAll(t.offsets, x))]);
  const seen = { same: 0, kept: 0, moved: 0, none: 0 };
  for (const root of ["C", "Eb", "F", "G", "A", "B"]) for (const q of ["", "m", "7", "maj7", "m7", "m7b5", "dim7", "6"]) {
    const sym = root + q, first = (f) => { try { return f()[0]; } catch { return null; } };
    const grips = [chordShape(sym), first(() => placementsOf(sym, { sets: [q.length ? [4, 3, 2, 1] : [3, 2, 1]] })), first(() => placementsOf(sym, { sets: SWING_SETS, kind: "swing" })),
      first(() => placementsOf(sym, { sets: SHELL_SETS, kind: "shell" }))].filter(Boolean).map((g) => bare(g.notes));
    for (const notes of grips) for (const t of tunings) {
      const to = opensOf(t), r = retuneChord({ notes }, STANDARD, to);
      if (!r) { seen.none += 1; continue; }
      seen[r.how] += 1;
      assert.equal(pcs(r.notes, to), pcs(notes, STANDARD), `${sym} ${JSON.stringify(t)}: another chord`);
      if (r.how !== "moved") assert.deepEqual(midis(r.notes, to), midis(notes, STANDARD), `${sym}: a kept chord keeps its pitches`);
      assert.equal(new Set(r.notes.map((n) => n.string)).size, r.notes.length);
      assert.ok(r.notes.every((n) => n.fret >= 0 && n.fret <= NFRETS), `${sym}: off the neck`);
      assert.ok(spanOf(r.notes) <= Math.max(REACH, spanOf(notes)) && fingersOf(low(r.notes)) <= 4, `${sym} ${JSON.stringify(t)}: no hand holds ${JSON.stringify(r.notes)}`);
    }
  }
  assert.ok(seen.same > 100 && seen.kept > 500 && seen.moved > 500, `the walk must meet every case: ${JSON.stringify(seen)}`);
  assert.equal(seen.none, 0, "every one of these has a grip somewhere");
});

test("what slide players know falls out of the rule: one finger across open G, open D and open E", () => {
  const at = (sym, t) => { const to = opensOf(NAMED_TUNINGS.find((n) => n.name === t).offsets); return low(retuneChord({ notes: bare(chordShape(sym).notes) }, STANDARD, to).notes).map((n) => n.fret).join(" "); };
  assert.equal(at("F", "open G"), "10 10 10 10 10 10");
  assert.equal(at("G", "open D"), "5 5 5 5 5 5");
  assert.equal(at("E", "open E"), "0 0 0 0 0 0");
});

test("notes tapped in follow their strings; off the neck is null, never a clamp", () => {
  const dropD = opensOf({ 6: -2 });
  const r = retuneChord({ notes: [{ string: 4, fret: 1 }, { string: 3, fret: 2 }, { string: 2, fret: 1 }], added: [{ string: 6, fret: 1 }] }, STANDARD, dropD);
  assert.equal(r.how, "kept");
  assert.deepEqual(r.added, [{ string: 6, fret: 3 }]);
  assert.equal(refret({ string: 6, fret: 14 }, STANDARD, dropD), null);
  assert.equal(refret({ string: 5, fret: 1 }, STANDARD, opensOf({ 5: 2 })), null);
  assert.deepEqual(totalOffsets(null), { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
});

test("a chord with more tones than a hand can cover has no grip, and says so with null", () => {
  const seven = [0, 1, 2, 3, 4, 5].map((k) => ({ string: 6 - k, fret: 0, midi: 40 + k * 13 }));   // six notes a minor ninth apart: a six-note cluster
  assert.equal(nearestGrip(seven, OPEN_MIDI), null);
});
