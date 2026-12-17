/* midi-loop.test.mjs — the midi-loop block, v1, and the riff as a family file.
 * Spec: docs/riffraft-door.md §3. Run: node --test "engine/tests/*.test.mjs"
 *
 * The fixtures marked OLD are the frozen obsidian-riffraft web test's own riffs (tests/web-edition.test.cjs at
 * f21f875), copied as text: the door's parity promise (docs/riffraft-door.md §4) starts with reading every one.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidiLoop, writeMidiLoop, notesOf, midiOf, nameOf, parseLength, fracText, findMidiLoopFence } from "../midi-loop.mjs";
import { readRiff, writeRiff, riffToMidiLoopBlock, describeRiff, emptyRiff } from "../riff.mjs";
import { parseAtchart, serializeAtchart, readApp } from "../atchart.mjs";

const L = (...a) => a.join("\n") + "\n";

// ---------------- OLD fixtures ----------------
const ONE_TRACK = L("tempo: 96", "sig: 4/4", "bars: 2", "inst: bass", "---",
  "C2   v100  bar1 beat1  dur1/4", "G2   v90  bar1 beat3  dur1/8", "A#2  v110  bar2 beat1.5  dur3/8");
const FOUR_TRACK = L("tempo: 120", "sig: 4/4", "bars: 2", "---",
  "track: piano", "C4   v100  bar1 beat1  dur1/2", "E4   v100  bar1 beat1  dur1/2", "G4   v100  bar1 beat1  dur1/2",
  "track: synth", "C5   v80  bar2 beat1  dur1",
  "track: bass", "C2   v100  bar1 beat1  dur1/4", "G2   v100  bar1 beat3  dur1/4",
  "track: drums", "C2   v110  bar1 beat1  dur1/16", "D2   v100  bar1 beat2  dur1/16", "F#2  v90  bar1 beat2.5  dur1/16");
const EMPTY = L("tempo: 120", "sig: 4/4", "bars: 2", "inst: piano", "---");
const UNKNOWN = L("title: Night bus", "tempo: 96", "changes: | Dm7 | G7 |", "sig: 4/4", "bars: 2", "inst: bass", "foo: bar", "---",
  "C2   v100  bar1 beat1  dur1/4");
const UNKNOWN_MULTI = L("tempo: 120", "sig: 4/4", "bars: 2", "changes: | Cmaj7 | Am7 |", "x-key: kept verbatim  (spacing too)", "---",
  "track: piano", "C4   v100  bar1 beat1  dur1/2", "track: bass", "C2   v100  bar1 beat1  dur1/4");
const LANE = L("tempo: 96", "sig: 4/4", "bars: 2", "inst: piano", "key: C", "changes: | Dm7 G7 | Cmaj7 |", "---",
  "D4   v100  bar1 beat1  dur1/2", "C4   v100  bar2 beat1  dur1");
const KEYED = L("tempo: 96", "sig: 4/4", "bars: 3", "inst: piano", "key: Bb", "---",
  ...[["A#3", "bar1 beat1"], ["C4", "bar1 beat2"], ["C#4", "bar1 beat3"], ["D4", "bar1 beat4"], ["D#4", "bar2 beat1"],
      ["E4", "bar2 beat2"], ["F4", "bar2 beat3"], ["G4", "bar2 beat4"], ["A4", "bar3 beat1"], ["B4", "bar3 beat3"]]
    .map(([n, at]) => `${n.padEnd(4)} v100  ${at}  dur1/4`));
const CANONICAL = { ONE_TRACK, FOUR_TRACK, EMPTY, UNKNOWN, UNKNOWN_MULTI, LANE, KEYED };
const ODD = [
  L("bars: 4", "// a comment", "tempo:140", "# heading", "sig: 3/4", "", "---", "D4 v64 bar1 beat1 dur1/4"),
  L("```midi-loop", "tempo: 100", "sig: 6/8", "bars: 1", "inst: drums", "---", "C2 v100 bar1 beat1 dur1/8", "```"),
  L("tempo: 120", "sig: 4/4", "bars: 2", "inst: synth", "---", "track: bass", "C2 v100 bar1 beat1 dur1/4"),
];

// ---------------- the block ----------------

for (const [name, src] of Object.entries(CANONICAL)) {
  test(`OLD ${name}: a canonical riff comes back byte-identical`, () => {
    const r = parseMidiLoop(src);
    assert.equal(r.error, null);
    assert.equal(writeMidiLoop(r), src);
  });
}

ODD.forEach((src, i) => test(`OLD odd riff ${i}: read → write → read is stable, and write is a fixed point`, () => {
  const inner = findMidiLoopFence(src) ?? src;
  const w1 = writeMidiLoop(parseMidiLoop(inner));
  const w2 = writeMidiLoop(parseMidiLoop(w1));
  assert.equal(w2, w1);
  assert.deepEqual(parseMidiLoop(w1).tracks, parseMidiLoop(inner).tracks);
}));

test("the counts are the riff's, read from the text", () => {
  const r = parseMidiLoop(FOUR_TRACK);
  assert.deepEqual(r.tracks.map((t) => [t.inst, notesOf(t).length]), [["piano", 3], ["synth", 1], ["bass", 2], ["drums", 3]]);
  assert.deepEqual([r.tempo, r.sig, r.bars], [120, { n: 4, d: 4 }, 2]);
  assert.equal(parseMidiLoop(KEYED).key, "Bb");
  assert.deepEqual(parseMidiLoop(LANE).changes, ["| Dm7 G7 | Cmaj7 |"]);
});

test("old gap 1 closed: an unusual duration survives a save exactly", () => {
  const src = L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "C4   v100  bar1 beat1  dur5/16", "D4   v100  bar1 beat2  dur7/24");
  assert.equal(writeMidiLoop(parseMidiLoop(src)), src);
  assert.deepEqual(parseLength("0.25"), { n: 1, d: 4 });
  assert.equal(fracText(parseLength("6/16")), "3/8");
});

test("old gap 2 closed: a flat keeps its spelling", () => {
  const src = L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "Bb3  v100  bar1 beat1  dur1/4");
  assert.equal(writeMidiLoop(parseMidiLoop(src)), src);
  assert.equal(midiOf("Bb3"), midiOf("A#3"));
  assert.equal(midiOf("C4"), 60);
  assert.equal(nameOf(70), "A#4");
});

test("old gap 3 closed: a fifth track is refused, in plain words, and nothing loads", () => {
  const src = FOUR_TRACK + L("track: piano", "C6   v100  bar1 beat1  dur1/4");
  const r = parseMidiLoop(src);
  assert.match(r.error, /at most 4 tracks/);
  assert.equal(readRiff(src).riff, null);
  assert.match(readRiff(src).error, /fifth/);
});

test("old gap 5 closed: comment lines in the note section survive, in place", () => {
  const src = L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "// verse idea", "C4   v100  bar1 beat1  dur1/4", "// end");
  assert.equal(writeMidiLoop(parseMidiLoop(src)), src);
});

test("a triplet beat stays exact", () => {
  const src = L("tempo: 120", "sig: 4/4", "bars: 1", "inst: piano", "---", "C4   v100  bar1 beat4/3  dur1/12");
  assert.equal(writeMidiLoop(parseMidiLoop(src)), src);
});

// ---------------- the family file ----------------

for (const [name, src] of Object.entries(CANONICAL)) {
  test(`OLD ${name}: imports, saves as an .atchart.md, and the notes come back the same`, () => {
    const a = readRiff(src);
    assert.equal(a.error, null);
    const file = writeRiff(a.riff);
    const doc = parseAtchart(file);                                // a family parser reads it
    assert.deepEqual(readApp(doc, "riffraft"), { v: 1, bars: a.riff.bars });
    assert.equal(serializeAtchart(doc), file, "the format's own round trip holds");
    const b = readRiff(file);
    assert.equal(b.from, "atchart");
    assert.deepEqual(b.riff.tracks.map((t) => [t.inst, notesOf(t)]), a.riff.tracks.map((t) => [t.inst, notesOf(t)]));
    assert.deepEqual([b.riff.tempo, b.riff.sig, b.riff.bars, b.riff.key], [a.riff.tempo, a.riff.sig, a.riff.bars, a.riff.key]);
    assert.equal(b.riff.changes.join(" ").replace(/\s+/g, " "), a.riff.changes.join(" ").replace(/\s+/g, " "));
    assert.equal(writeRiff(b.riff, b.doc), file, "saving the opened file again is a fixed point");
  });
}

test("a riff without a key says none, even though the format defaults key to C", () => {
  const b = readRiff(writeRiff(readRiff(ONE_TRACK).riff));
  assert.equal(b.riff.key, null);
  assert.doesNotMatch(writeRiff(b.riff, b.doc), /^key:/m);
});

test("a family file keeps what RiffRaft doesn't own: title, prose, another app's entry, the practice log", () => {
  const src = L("---", "atchart: 1.1", 'title: "Night bus"', "key: F", "meter: 4/4", "tempo: 100", "apps:",
    "  metronome: {v: 1, bpm: 100}", "---", "", "# Night bus", "", "A sketch.", "", "```chart", "| F7 | Bb7 |", "```", "",
    "## Practice log", "", "- 2026-12-17 · first take");
  const a = readRiff(src);
  assert.equal(a.error, null);
  assert.deepEqual(a.riff.changes, ["| F7 | Bb7 |"]);
  assert.equal(a.riff.bars, 2, "no RiffRaft entry: the loop is the chart's length");
  const out = writeRiff(a.riff, a.doc);
  for (const kept of ['title: "Night bus"', "metronome: {v: 1, bpm: 100}", "# Night bus", "A sketch.", "- 2026-12-17 · first take"])
    assert.ok(out.includes(kept), `kept: ${kept}`);
  assert.match(out, /riffraft: \{v: 1, bars: 2\}/);
  assert.match(out, /```midi-loop\ntrack: piano\n```/);
});

test("the old block goes back out whole, for a note or the frozen RiffRaft", () => {
  const a = readRiff(LANE);
  assert.equal(riffToMidiLoopBlock(a.riff), "```midi-loop\n" + LANE + "```\n");
});

test("the riff, said once in words, from the riff", () => {
  assert.equal(describeRiff(readRiff(KEYED).riff), "3 bars of 4/4 in Bb at 96 · piano · 10 notes");
  assert.equal(describeRiff(readRiff(LANE).riff), "2 bars of 4/4 in C at 96 · piano · 2 notes · changes: Dm7 G7 Cmaj7");
  assert.equal(describeRiff(emptyRiff()), "2 bars of 4/4 at 120 · piano · 0 notes");
});

test("text that holds no riff is refused in plain words", () => {
  assert.match(readRiff("just some prose").error, /holds no riff/);
  assert.match(readRiff("---\natchart: 1\n---\nno chart").error, /isn't a readable chart/);
});
