/* From a sound to a riff: the section, the line on its grid, the chords and the riff, each against what went in. */
import test from "node:test";
import assert from "node:assert/strict";
import { newSound, attacksIn, restsIn, guessTempo, guessSection, peaksOf, tempoOf, lineOf, guessGrid, guessChords, riffFrom, sungOn, velOf } from "../riff-listen.mjs";
import { stretchTime } from "../stretch.mjs";
import { parseChord } from "../chord.mjs";
import { notesOf, fracValue } from "../midi-loop.mjs";
import { startFrac } from "../riff-edit.mjs";
import { readRiff, writeRiff } from "../riff.mjs";
import { barsOf } from "../riff-comp.mjs";

const RATE = 22050, SIG = { n: 4, d: 4 };
/** plucks: a decaying tone at each time */
const plucks = (times, total, hz = 220) => {
  const x = new Float32Array(Math.round(total * RATE));
  for (const t0 of times) for (let i = Math.round(t0 * RATE), k = 0; i < x.length && k < RATE * 0.35; i++, k++) x[i] += 0.5 * Math.exp((-k / RATE) * 14) * Math.sin((2 * Math.PI * hz * k) / RATE);
  return x;
};
const beats = (bpm, n, from = 0) => Array.from({ length: n }, (_, i) => from + (i * 60) / bpm);

test("the strikes are found where they are", () => {
  const at = beats(100, 8, 0.4), got = attacksIn(newSound(plucks(at, 6), RATE));
  assert.equal(got.length, 8, String(got));
  got.forEach((t, i) => assert.ok(Math.abs(t - at[i]) < 0.03, `${t} against ${at[i]}`));
});
test("the first section starts on the first strike and is four bars at the tempo played", () => {
  for (const bpm of [80, 100, 120, 150]) {
    const x = plucks(beats(bpm, 24, 0.5), 0.5 + (24 * 60) / bpm);
    const g = guessTempo(newSound(x, RATE)), s = guessSection(x, RATE, SIG);
    assert.ok([0.5, 1, 2].some((k) => Math.abs(g / (bpm * k) - 1) < 0.02), `${bpm}: ${g}`);
    assert.ok(Math.abs(s.from - 0.5) < 0.03);
    assert.ok(Math.abs(tempoOf(s.to - s.from, s.bars, SIG) - g) < 0.01);
  }
});
test("a clip too short or too quiet to have a tempo still gets a section inside it", () => {
  for (const x of [new Float32Array(RATE * 3), plucks([0.1], 0.6)]) { const s = guessSection(x, RATE, SIG); assert.ok(s.from >= 0 && s.to <= s.total + 1e-9 && s.to > s.from && s.bars >= 1); }
});
test("a rest is marked where the playing stops; the silent ends are not rests", () => {
  const x = plucks([...beats(240, 6, 0.5), ...beats(240, 6, 3)], 5), r = restsIn(x, RATE);
  const long = r.filter((q) => q.to - q.from > 0.5);
  assert.equal(long.length, 1); assert.ok(Math.abs(long[0].to - 3) < 0.03 && long[0].from > 1.75);
  assert.ok(r.every((q) => q.from > 0.4 && q.to < 4.9));
});
test("the picture's heights are the sound's own", () => {
  const x = new Float32Array(1000); x[500] = -0.75;
  const p = peaksOf(x, 1000, 0, 1, 10); assert.equal(p[5], 0.75); assert.equal(Math.max(...p.filter((_, i) => i !== 5)), 0);
});

const n = (midi, start, end, amp = 0.8) => ({ midi, start, end, amp });
test("one note at a time: the loudest at a place, each ending where the next begins", () => {
  const got = lineOf([n(60, 0.01, 0.9), n(48, 0, 1.5, 0.5), n(62, 0.52, 1), n(64, 1.03, 1.98)], { seconds: 2, bars: 1, sig: SIG, grid: "1/8" });
  assert.deepEqual(got.map((x) => [x.midi, fracValue(x.start), fracValue(x.dur)]), [[60, 0, 0.25], [62, 0.25, 0.25], [64, 0.5, 0.5]]);
  assert.deepEqual(got[0].of, [0, 1]); assert.equal(got[0].top, 0); assert.equal(got[0].vel, velOf(0.8));
});
test("chords too: every note, and a pitch struck again ends its own last one", () => {
  const got = lineOf([n(60, 0, 1.2), n(64, 0, 1), n(60, 1, 2)], { seconds: 2, bars: 1, sig: SIG, grid: "1/8", single: false });
  assert.deepEqual(got.map((x) => [x.midi, fracValue(x.start), fracValue(x.dur)]), [[60, 0, 0.5], [64, 0, 0.5], [60, 0.5, 0.5]]);
});
test("nothing written lies outside the section, on any grid or signature", () => {
  const wild = Array.from({ length: 80 }, (_, i) => n(40 + ((i * 7) % 40), ((i * 37) % 100) / 20 - 0.5, ((i * 37) % 100) / 20 + ((i * 13) % 30) / 10, (i % 10) / 10));
  let seen = 0;
  for (const sig of [SIG, { n: 3, d: 4 }, { n: 6, d: 8 }]) for (const grid of ["1/4", "1/8", "1/8T", "1/16", "1/16T"]) for (const single of [true, false]) {
    const line = lineOf(wild, { seconds: 4, bars: 2, sig, grid, single }), L = (2 * sig.n) / sig.d;
    for (const o of line) { seen++; const s = fracValue(o.start), e = s + fracValue(o.dur); assert.ok(s >= 0 && e <= L + 1e-9 && e > s); }
    const r = riffFrom(line, { bars: 2, sig, bpm: tempoOf(4, 2, sig) });
    assert.equal(notesOf(r.tracks[0]).length, line.length);
  }
  assert.ok(seen > 500, String(seen));
});
test("the grid a line was played on is found: eighths, triplets, sixteenths", () => {
  const on = (step, k) => k.map((i) => n(60, i * step + 0.006, i * step + 0.1));
  const S = { seconds: 2, bars: 1, sig: SIG };
  assert.equal(guessGrid(on(0.25, [0, 1, 3, 4, 6, 7]), S), "1/8");
  assert.equal(guessGrid(on(0.5 / 3, [0, 2, 3, 5, 6, 8, 9, 11]), S), "1/8T");
  assert.equal(guessGrid(on(0.125, [0, 1, 3, 5, 7, 8, 11, 13]), S), "1/16");
});
test("each chord played plainly, in every key, is among the guesses, and is the first when its root is lowest", () => {
  let k = 0;
  for (const root of ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]) for (const q of ["", "m", "7", "maj7", "m7", "m7b5"]) {
    const c = parseChord(root + q), notes = c.intervals.map((iv) => n(48 + c.root.pc + iv, 0, 2));
    const got = guessChords(notes, 0, 2, { key: null }).map((s) => parseChord(s));
    assert.deepEqual([got[0].root.pc, got[0].intervals], [c.root.pc, c.intervals], `${root}${q} heard as ${got[0].symbol}`); k++;
  }
  assert.equal(k, 72);
});
test("guesses are spelled for the key", () => {
  const eb = parseChord("Ebmaj7"), notes = eb.intervals.map((iv) => n(51 + iv, 0, 2));
  assert.equal(guessChords(notes, 0, 2, { key: "Bb" })[0], "Ebmaj7");
  assert.equal(guessChords(notes, 0, 2, { key: "Cm" })[0], "Ebmaj7");
});
test("the riff holds the line, the bars, the tempo, the chords and a key, and its file reads back the same", () => {
  const scale = [60, 62, 64, 65, 67, 69, 71, 72], line = lineOf(scale.map((m, i) => n(m, i * 0.25, i * 0.25 + 0.2)), { seconds: 4, bars: 2, sig: SIG, grid: "1/8" });
  const r = riffFrom(line, { bars: 2, sig: SIG, bpm: 120.3, chords: ["Dm7 G7", "Cmaj7"] });
  assert.equal(r.key, "C"); assert.equal(r.tempo, 120); assert.equal(r.bars, 2);
  assert.deepEqual(barsOf(r), [["Dm7", "G7"], ["Cmaj7"]]);
  const back = readRiff(writeRiff(r)).riff;
  assert.deepEqual(notesOf(back.tracks[0]).map((x) => [x.midi, x.vel, fracValue(startFrac(x, SIG))]), line.map((x) => [x.midi, x.vel, fracValue(x.start)]));
  assert.throws(() => riffFrom(line, { bars: 2, sig: SIG, bpm: 120, chords: ["Zz"] }));
});
test("a sung note's wavering is one note; one sung again stays two", () => {
  assert.deepEqual(sungOn([n(60, 0, 0.4), n(60, 0.4, 0.8), n(60, 0.95, 1.2), n(62, 1.2, 1.5)]).map((x) => [x.midi, x.start, x.end]), [[60, 0, 0.8], [60, 0.95, 1.2], [62, 1.2, 1.5]]);
});
test("slowed, a clip is longer by the speed, its pitch and its strikes' places kept, both channels cut alike", () => {
  const at = beats(120, 6, 0.3), x = plucks(at, 3.5), y = x.map((v) => v * 0.5);
  for (const speed of [0.5, 0.75]) {
    const [l, r] = stretchTime([x, y], speed, RATE);
    assert.equal(l.length, Math.round(x.length / speed));
    for (let i = 0; i < l.length; i += 997) assert.ok(Math.abs(r[i] - l[i] * 0.5) < 1e-6);
    const got = attacksIn(newSound(l, RATE));
    at.forEach((t) => assert.ok(got.some((g) => Math.abs(g - t / speed) < 0.05), `${speed}: a strike at ${t}`));
  }
  assert.deepEqual([...stretchTime([x], 1, RATE)[0].slice(0, 9000)], [...x.slice(0, 9000)]);
  assert.throws(() => stretchTime([x], 0.1, RATE));
});
