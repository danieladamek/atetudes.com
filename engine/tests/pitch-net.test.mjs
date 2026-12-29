/* The note finder held to the ORIGINAL's own output (Basic Pitch 0.4, its published model run by its own code) on one sound: a
 * line sung by a formula (harmonics, a scoop into each note, vibrato). GOLD was printed by the original, not by this port. */
import test from "node:test";
import assert from "node:assert/strict";
import { hearFrames, notesHeard, NET_RATE } from "../pitch-net.mjs";
import { sungOn, lineOf } from "../riff-listen.mjs";

const SUNG = [[55, 0.2, 0.7], [59, 0.8, 1.2], [62, 1.3, 1.8], [66, 1.9, 2.6]];
function sung(rate) {
  const x = new Float32Array(rate * 3);
  for (const [m, a, b] of SUNG) {
    let ph = 0;
    for (let i = Math.round(a * rate); i < Math.round(b * rate); i++) {
      const t = i / rate, q = t - a, c = 0.35 * Math.sin(2 * Math.PI * 5.5 * q) * Math.min(1, q * 4) - 1.5 * Math.exp(-q * 40);
      ph += (2 * Math.PI * 440 * 2 ** ((m - 69 + c) / 12)) / rate;
      const e = Math.min(1, q / 0.03, (b - t) / 0.03);
      for (let h = 1; h <= 8; h++) x[i] += (0.18 * e * Math.sin(h * ph)) / h ** 1.2;
    }
  }
  return x;
}
const GOLD = {
  notes: [[55, 0.2206, 0.4528, 0.8813], [55, 0.4528, 0.7546, 0.8271], [59, 0.8243, 1.0565, 0.8805], [59, 1.0565, 1.2423, 0.8018], [62, 1.3235, 1.8576, 0.8462], [66, 1.904, 2.6251, 0.8611]],
  note: [[40, 34, 0.9034], [80, 38, 0.8778], [130, 41, 0.8721], [200, 45, 0.9067], [20, 33, 0.1936], [180, 45, 0.8778]],
  onset: [[40, 34, 0.5366], [80, 38, 0.3239], [130, 41, 0.2763], [200, 45, 0.165], [20, 33, 0.107], [180, 45, 0.2881]],
};
const steps = [], run = hearFrames(sung(NET_RATE));
let r = run.next();
while (!r.done) { steps.push(r.value); r = run.next(); }
const heard = r.value;

test("the layers' output is the original's, to a thousandth", () => {
  assert.equal(heard.frames, 258);
  for (const k of ["note", "onset"]) for (const [t, key, v] of GOLD[k]) assert.ok(Math.abs(heard[k][t * 88 + key] - v) < 1e-3, `${k} ${t},${key}: ${heard[k][t * 88 + key]} against ${v}`);
});
test("the notes are the original's, start, end and loudness", () => {
  const got = notesHeard(heard);
  assert.equal(got.length, GOLD.notes.length);
  got.forEach((n, i) => { const g = GOLD.notes[i]; assert.equal(n.midi, g[0]); [n.start, n.end, n.amp].forEach((v, j) => assert.ok(Math.abs(v - g[j + 1]) < 1e-3)); });
});
test("it hands control back often, and its progress only grows to one", () => {
  assert.ok(steps.length > 100, `${steps.length} hand-backs`);
  steps.forEach((v, i) => assert.ok(v <= 1 && (!i || v >= steps[i - 1])));
  assert.ok(steps.at(-1) > 0.999);
});
test("a sung line, its vibrato joined up, is the four notes that were sung", () => {
  const line = sungOn(notesHeard(heard));
  assert.deepEqual(line.map((n) => n.midi), SUNG.map((s) => s[0]));
  line.forEach((n, i) => assert.ok(Math.abs(n.start - SUNG[i][1]) < 0.05));
  assert.equal(lineOf(line, { seconds: 3, bars: 1, sig: { n: 4, d: 4 }, grid: "1/16" }).length, 4);
});
