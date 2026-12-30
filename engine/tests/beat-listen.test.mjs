import test from "node:test";
import assert from "node:assert/strict";
import { hitsIn, drumsHeard, likenessOf } from "../beat-listen.mjs";

const RATE = 22050;
let seed = 3;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824 - 1;
/* stand-ins for the three sounds: a low thump, a broad burst with a body, and a high hiss */
const boom = (t) => Math.sin(2 * Math.PI * (55 * t + 6 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 22);
const hissOf = (ring) => { let a = 0, b = 0; return (t) => { const n = rnd(), hi = n - 1.6 * a + 0.7 * b; b = a; a = n; return hi * 0.4 * Math.exp(-t * ring); }; };
const clap = () => { let a = 0; return (t) => { const n = rnd(); a = 0.55 * a + 0.45 * n; return (a * 1.3 + 0.35 * Math.sin(2 * Math.PI * 190 * t)) * Math.exp(-t * 24); }; };
function beat(list, seconds = 4) {
  const x = Float32Array.from({ length: seconds * RATE }, () => rnd() * 0.001);
  for (const [t, make, amp = 0.6, len = 0.35] of list) { const o = Math.round(t * RATE); for (let i = 0; i < len * RATE && o + i < x.length; i++) x[o + i] += amp * make(i / RATE); }
  return x;
}

test("every hit is found once, where it starts", () => {
  const at = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const hits = hitsIn(beat(at.map((t, i) => [t, i % 4 === 0 ? boom : i % 4 === 2 ? clap() : hissOf(60)])));
  assert.equal(hits.length, at.length);
  hits.forEach((h, i) => { assert.ok(Math.abs(h.start - at[i]) < 0.02, `hit ${i} at ${h.start}, struck at ${at[i]}`); assert.ok(h.end > h.start && h.amp > 0 && h.amp <= 1); assert.equal(h.like.length, 42); });
});

test("a thump is a kick, a hiss a closed hat, and a hiss that rings on an open one", () => {
  const got = drumsHeard(hitsIn(beat([[0.3, boom], [0.8, hissOf(70)], [1.3, hissOf(7), 0.6, 0.6], [2.2, boom]]))).map((h) => h.midi);
  assert.deepEqual(got, [36, 42, 46, 36]);
});

test("a hit named by hand carries the hits that sound like it, and no others", () => {
  const hits = hitsIn(beat([[0.3, boom], [0.8, hissOf(70)], [1.3, boom], [1.8, hissOf(70)], [2.3, boom]]));
  const kick = drumsHeard(hits);
  assert.deepEqual(kick.map((h) => h.midi), [36, 42, 36, 42, 36]);
  hits[0].byHand = 45;                                   // the low one is a tom
  assert.deepEqual(drumsHeard(hits).map((h) => h.midi), [45, 42, 45, 42, 45]);
  hits[4].byHand = 36;                                   // but not the last: one named by hand is only what it was named
  const now = drumsHeard(hits).map((h) => h.midi);
  assert.equal(now[0], 45); assert.equal(now[4], 36); assert.deepEqual([now[1], now[3]], [42, 42]);
});

test("silence has no hits, and a hit's likeness does not turn on its loudness", () => {
  assert.equal(hitsIn(new Float32Array(RATE)).length, 0);
  const x = beat([[0.3, boom]], 1), a = likenessOf(x, 0.3), b = likenessOf(x.map((v) => v / 8), 0.3);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.02, `band ${i}: ${v} and ${b[i]}`));
});
