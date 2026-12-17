/* etude-prose.test.mjs — the étude as one paragraph: every fact it states is checked against the notes, recomputed here. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prose, heldThrough } from "../etude-prose.mjs";
import { etudeTimeline } from "../etude-timeline.mjs";

const CORPUS = JSON.parse(readFileSync(new URL("../../hub/tests/fixtures/etude-corpus.json", import.meta.url), "utf8"));
const BASE = CORPUS.find((e) => e.name === "an arpeggio").saved;
const clean = (p) => { assert.ok(!/undefined|NaN|Infinity|null|\[object|  /.test(p), p); assert.match(p, /^This étude .*\.$/); };
const own = (t) => t.bars.map((b) => b.events.filter((e) => e.string && e.role !== "bass" && e.role !== "pad"));

test("the default étude, word for word", () => {
  assert.equal(prose(BASE), "This étude moves around a cycle of fourths in B♭ major. The chords are B♭maj7, E♭maj7, Am7♭5, Dm7, Gm7, Cm7, F7 and B♭maj7, " +
    "so it ends where it began. Each one is a seventh chord (root, 3rd, 5th and 7th) played one note at a time, from low to high, one note to a string, " +
    "on strings 4 to 1, between frets 3 and 7. Two tones hold through every change: the root and 3rd of each chord become the 5th and 7th of the next. " +
    "Listen for them while the others move. The root of each chord is fretted underneath on strings 6 and 5. It is set at 120 beats a minute in 4/4, four beats to a chord.");
});

test("every corpus étude, and a sweep of keys, scales, cycles, objects and strings, reads clean and states the frets it sounds", () => {
  const all = CORPUS.map((e) => e.saved);
  for (const key of ["C", "F#", "Ab"]) for (const scale of ["major", "harm", "mel"]) for (const cycle of ["scale", "thirds", "fourths", "fifths", "sixths"])
    for (const tones of [[1, 3, 5], [1, 3, 5, 7], [1, 3, 5, 7, 9], null]) for (const strings of [[4, 3, 2, 1], [6, 4, 3], [2]]) for (const notesPer of [1, 3])
      all.push({ ...BASE, key, scale, cycle, tones, strings, notesPer });
  let frets = 0;
  for (const saved of all) {
    const p = prose(saved); clean(p);
    const m = p.match(/(?:between frets (\d+) and (\d+)|at fret (\d+))/), f = own(etudeTimeline(saved)).flat().map((e) => e.fret);
    if (!f.length) { assert.ok(!m && /Nothing sounds/.test(p), p); continue; }
    assert.deepEqual([+(m[1] ?? m[3]), +(m[2] ?? m[3])], [Math.min(...f), Math.max(...f)], p); frets++;
  }
  assert.ok(frets > 1000, `not vacuous: ${frets}`);
});

test("tones said to hold are held at every change, on the sounding pitch classes", () => {
  let said = 0;
  for (const cycle of ["scale", "thirds", "fourths", "fifths", "sixths"]) {
    const bars = etudeTimeline({ ...BASE, cycle }).bars, held = heldThrough(bars);
    if (!held) continue;
    for (const [from, to] of held) for (let i = 1; i < bars.length; i++) {
      const at = (b, r) => b.events.find((e) => e.role === r && e.string).midi % 12;
      assert.equal(at(bars[i - 1], from), at(bars[i], to), `${cycle} bar ${i}: ${from}→${to}`); said++;
    }
  }
  assert.ok(said >= 28, `not vacuous: ${said}`);
});

test("what differs from bar to bar is not stated as if it held", () => {
  const custom = CORPUS.find((e) => e.name === "a custom progression").saved;
  assert.ok(!/hold through every change/.test(prose(custom)) && /changes of your own/.test(prose(custom)));
});

test("the tone underneath is named by its pitch: a chord's own tone, or one note throughout", () => {
  const by = (n) => prose(CORPUS.find((e) => e.name === n).saved);
  assert.match(by("a scale"), /The same B♭ is fretted underneath throughout, on string 6\./);
  assert.match(by("a reference tone (3rd in the bass)"), /The 3rd of each chord is fretted underneath on strings 6 and 5\./);
  assert.match(prose({ ...BASE, tones: null, centreSrc: "follows" }), /underneath/);
});
