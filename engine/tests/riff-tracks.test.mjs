/* riff-tracks.test.mjs — step 3: tracks, the mixer, step input, and the riff as a Standard MIDI File.
 * Spec: docs/riffraft-door.md §5 (step 3). Run: node --test "engine/tests/*.test.mjs"
 *
 * Assertions are on the written artifacts — the riff's file text (writeRiff) and the MIDI file's bytes (writeSmf) —
 * as well as on the values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMidiLoop, notesOf, frac } from "../midi-loop.mjs";
import { readRiff, writeRiff, describeRiff } from "../riff.mjs";
import {
  addTrack, removeTrack, moveTrack, setTrackInst, setMix, mixOf, heardLevels, trackName, stepNotes, stepBack,
  startFrac, eventsOf, GRIDS,
} from "../riff-edit.mjs";
import { writeSmf, readSmf, parseSmf, isSmf, PPQ, GM_PROGRAM } from "../smf.mjs";

const L = (...a) => a.join("\n") + "\n";
const ONE = parseMidiLoop(L("tempo: 96", "sig: 4/4", "bars: 2", "key: Bb", "inst: piano", "---",
  "Bb3  v100  bar1 beat1  dur1/4", "D4   v90  bar1 beat2  dur1/8", "F4   v80  bar2 beat1.5  dur3/8"));
const FROZEN = JSON.stringify(ONE);
const plain = (r) => r.tracks.map((t) => notesOf(t).map((n) => [n.midi, n.vel, JSON.stringify(startFrac(n, r.sig)), JSON.stringify(n.dur)]));

test("tracks: add up to four, each a new instrument; a fifth is refused in words", () => {
  let r = ONE;
  const got = [];
  for (let i = 0; i < 3; i++) { const res = addTrack(r); r = res.riff; got.push(r.tracks[res.track].inst); }
  assert.deepEqual(got, ["synth", "bass", "drums"]);
  assert.equal(r.tracks.length, 4);
  const five = addTrack(r);
  assert.equal(five.riff, r);
  assert.match(five.refused, /at most 4 tracks/);
  assert.equal(JSON.stringify(ONE), FROZEN, "the riff handed in is never touched");
  /* written: every track named in the fence, in order */
  assert.match(writeRiff(r), /track: piano\n.*\n.*\n.*\ntrack: synth\ntrack: bass\ntrack: drums\n```/);
});

test("tracks: remove (never the last), move, change instrument — notes travel with their track", () => {
  let r = addTrack(addTrack(ONE).riff).riff;          // piano (3 notes), synth, bass
  r = moveTrack(r, 0, +1).riff;
  assert.deepEqual(r.tracks.map((t) => t.inst), ["synth", "piano", "bass"]);
  assert.equal(notesOf(r.tracks[1]).length, 3);
  assert.equal(moveTrack(r, 0, -1).riff, r, "the top track cannot move up");
  r = setTrackInst(r, 1, "bass").riff;
  assert.equal(r.tracks[1].inst, "bass");
  assert.deepEqual(notesOf(r.tracks[1]).map((n) => n.pitch), ["Bb3", "D4", "F4"]);
  r = removeTrack(r, 0).riff;
  r = removeTrack(r, 1).riff;
  assert.equal(r.tracks.length, 1);
  assert.match(removeTrack(r, 0).refused, /at least one track/);
  assert.equal(setTrackInst(r, 0, "kazoo").riff, r, "only the four instruments");
});

test("the mixer: names, level and pan held to range, mute and solo decide what is heard", () => {
  let r = addTrack(addTrack(ONE).riff).riff;
  r = setMix(r, 0, { name: "  Comp\nhands  ", level: 140, pan: -90 }).riff;
  assert.deepEqual(mixOf(r.tracks[0]), { name: "Comp hands", level: 100, pan: -50, mute: false, solo: false });
  assert.equal(trackName(r.tracks[0]), "Comp hands");
  assert.equal(trackName(r.tracks[1]), "synth");
  assert.deepEqual(heardLevels(r), [1, 0.8, 0.8]);
  r = setMix(r, 1, { mute: true }).riff;
  assert.deepEqual(heardLevels(r), [1, 0, 0.8]);
  r = setMix(r, 2, { solo: true }).riff;
  assert.deepEqual(heardLevels(r), [0, 0, 0.8], "with a solo, only the soloed track sounds");
  r = setMix(r, 0, { solo: true }).riff;
  assert.deepEqual(heardLevels(r), [1, 0, 0.8]);
  /* a mix set back to the defaults leaves nothing on the track */
  const back = setMix(setMix(ONE, 0, { level: 30 }).riff, 0, { level: 80 }).riff;
  assert.equal("mix" in back.tracks[0], false);
  assert.equal(setMix(ONE, 0, { name: "piano" }).riff.tracks[0].mix, undefined, "naming a track its instrument is no name");
});

test("the file keeps the mix: written only when it says something, read back exactly, byte for byte on a second save", () => {
  assert.doesNotMatch(writeRiff(ONE), /tracks:/, "a plain riff's file does not change");
  let r = addTrack(ONE).riff;
  r = setMix(r, 1, { name: "Pad", level: 55, pan: 20, mute: true }).riff;
  const text = writeRiff(r);
  assert.match(text, /riffraft: \{v: 1, bars: 2, tracks: \[\{\}, \{name: Pad, level: 55, pan: 20, mute: true\}\]\}/);
  const back = readRiff(text).riff;
  assert.deepEqual(back.tracks.map(mixOf), r.tracks.map(mixOf));
  assert.equal(writeRiff(back, readRiff(text).doc), text);
  assert.match(describeRiff(back), /piano, Pad/);
});

test("step input: notes land at the cursor, the cursor moves a step and comes round at the loop's end", () => {
  const len = GRIDS["1/4"];
  let r = ONE, at = frac(0);
  const empty = { ...ONE, tracks: [{ inst: "piano", named: false, items: [] }] };
  r = empty;
  let res = stepNotes(r, 0, [60, 64, 67], at, len);                // a chord: three notes, one step
  r = res.riff; at = res.at;
  assert.deepEqual(at, frac(1, 4));
  assert.equal(res.picked.length, 3);
  for (let i = 0; i < 7; i++) { res = stepNotes(r, 0, [72], at, len); r = res.riff; at = res.at; }
  assert.deepEqual(at, frac(0), "eight quarter steps fill two bars of 4/4 and the cursor comes round");
  assert.equal(notesOf(r.tracks[0]).length, 10);
  assert.match(writeRiff(r), /C4 {3}v96  bar1 beat1  dur1\/4\nE4 {3}v96  bar1 beat1  dur1\/4\nG4 {3}v96  bar1 beat1  dur1\/4\nC5 {3}v96  bar1 beat2  dur1\/4/);
  assert.deepEqual(stepBack(r, frac(0), len), frac(7, 4), "back from the top goes to the last step");
  assert.deepEqual(stepBack(r, frac(1, 2), len), frac(1, 4));
});

test("MIDI file out: a format-1 file at 480 a quarter — tempo, meter, key, a named track per riff track, the drums on 10", () => {
  let r = addTrack(addTrack(ONE, "drums").riff, "bass").riff;
  r = { ...r, tracks: r.tracks.map((t, i) => (i === 1 ? { ...t, items: parseMidiLoop(L("---", "C2 v110 bar1 beat1 dur1/16", "D2 v90 bar1 beat2 dur1/16")).tracks[0].items } : t)) };
  r = setMix(r, 2, { name: "Walk", level: 50, pan: -50 }).riff;
  const bytes = writeSmf(r);
  assert.ok(isSmf(bytes));
  assert.deepEqual([...bytes.slice(8, 14)], [0, 1, 0, 4, PPQ >> 8, PPQ & 255], "format 1, four tracks (conductor + 3), 480 ppq");
  const smf = parseSmf(bytes);
  const meta = (t, type) => smf.tracks[t].events.find((e) => e.type === "meta" && e.meta === type);
  assert.deepEqual(meta(0, 0x51).data, [0x09, 0x89, 0x68], "96 bpm = 625,000 µs a quarter");
  assert.deepEqual(meta(0, 0x58).data, [4, 2, 24, 8]);
  assert.deepEqual(meta(0, 0x59).data, [0xfe, 0], "Bb major: two flats");
  assert.equal(smf.tracks[3].name, "Walk");
  const prog = (t) => smf.tracks[t].events.filter((e) => e.type === "program");
  assert.deepEqual(prog(1).map((e) => [e.ch, e.program]), [[0, GM_PROGRAM.piano]]);
  assert.deepEqual(prog(2), [], "the drums take no program");
  assert.ok(smf.tracks[2].events.filter((e) => e.type === "on").every((e) => e.ch === 9), "the drums sound on channel 10");
  const cc = smf.tracks[3].events.filter((e) => e.type === "cc").map((e) => [e.cc, e.value]);
  assert.deepEqual(cc, [[7, 64], [10, 1]]);
  const ons = smf.tracks[1].events.filter((e) => e.type === "on").map((e) => [e.tick, e.midi, e.vel]);
  assert.deepEqual(ons, [[0, 58, 100], [480, 62, 90], [2160, 65, 80]], "bar 2 beat 1.5 is tick 4·480 + 240");
});

test("MIDI file round trip: every note, its time, length, velocity and track come back; so do tempo, meter, key and mix", () => {
  let r = addTrack(ONE, "bass").riff;
  r = setMix(r, 1, { name: "Bass line", level: 60, pan: 10 }).riff;
  const res = readSmf(writeSmf(r));
  assert.equal(res.error, null);
  const b = res.riff;
  assert.deepEqual([b.tempo, b.sig, b.bars, b.key], [96, { n: 4, d: 4 }, 2, "Bb"]);
  assert.deepEqual(b.tracks.map((t) => t.inst), ["piano"], "an empty track sounds nothing and does not come in");
  assert.deepEqual(plain(b), plain({ ...r, tracks: [r.tracks[0]] }));
  assert.deepEqual(notesOf(b.tracks[0]).map((n) => n.pitch), ["Bb3", "D4", "F4"], "spelled in the file's key");
  assert.match(res.said, /^3 notes on 1 track, 2 bars of 4\/4 at 96 in Bb\.$/);
  /* with notes on both tracks, the mix comes back too (level and pan within MIDI's 127 steps) */
  const two = { ...r, tracks: [r.tracks[0], { ...r.tracks[1], items: [...ONE.tracks[0].items] }] };
  const back = readSmf(writeSmf(two)).riff;
  assert.deepEqual(plain(back), plain(two));
  assert.deepEqual(back.tracks.map((t) => t.inst), ["piano", "bass"]);
  assert.deepEqual(mixOf(back.tracks[1]), { name: "Bass line", level: 60, pan: 10, mute: false, solo: false });
  /* the loop's length comes back from where the tracks end, not only from the last note */
  const long = parseMidiLoop(L("tempo: 120", "sig: 4/4", "bars: 4", "---", "C4 v80 bar1 beat1 dur1/4"));
  assert.equal(readSmf(writeSmf(long)).riff.bars, 4);
  /* 6/8 counts the eighth: the tempo and the times survive */
  const six = parseMidiLoop(L("tempo: 180", "sig: 6/8", "bars: 1", "---", "C4 v80 bar1 beat4 dur3/8"));
  const s6 = readSmf(writeSmf(six)).riff;
  assert.deepEqual([s6.tempo, s6.sig], [180, { n: 6, d: 8 }]);
  assert.deepEqual(plain(s6), plain(six));
  assert.deepEqual(eventsOf(s6).map((e) => e.start), [3 / 8]);
});

test("MIDI file in: a format-0 file from elsewhere — channels become tracks, more than four parts are left out and said", () => {
  /* built here, byte by byte, as another program would write it: format 0, 96 ppq, no tempo (120 by default), six channels */
  const ev = [];
  for (let c = 0; c < 6; c++) {
    if (c === 2) ev.push(0, 0xc0 | c, 33);                       // channel 3 asks for a fingered bass
    for (let k = 0; k <= c; k++) ev.push(0, 0x90 | c, 60 + c, 100, 48, 0x80 | c, 60 + c, 0);   // channel c: c+1 eighths
  }
  ev.push(0, 0x99, 36, 120, 24, 0x89, 36, 0);                    // channel 10: a kick
  ev.push(0, 0xff, 0x2f, 0);
  const trk = [0x4d, 0x54, 0x72, 0x6b, 0, 0, (ev.length >> 8) & 255, ev.length & 255, ...ev];
  const bytes = Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, ...trk]);
  const res = readSmf(bytes);
  assert.equal(res.error, null);
  assert.equal(res.riff.tempo, 120);
  assert.deepEqual(res.riff.tracks.map((t) => [t.inst, notesOf(t).length]), [["bass", 3], ["piano", 4], ["piano", 5], ["piano", 6]],
    "the four parts with the most notes, in the file's order; channel 3's program makes it the bass");
  assert.match(res.said, /3 more parts left out/);
  assert.deepEqual(notesOf(res.riff.tracks[0]).map((n) => JSON.stringify(n.dur)), Array(3).fill(JSON.stringify(frac(1, 8))));
  assert.match(readSmf(Uint8Array.from([1, 2, 3])).error, /can't be read/);
});
