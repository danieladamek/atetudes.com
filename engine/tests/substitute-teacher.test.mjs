/* substitute-teacher.test.mjs — the Substitute Teacher engine pieces (261218): key-finder, grips, chart-link.
 *
 * Each fact is re-derived here a SECOND way and compared, never read back from the module it tests:
 *   keys      every tonic × every scale built by summing the steps by hand, held-ness checked by set inclusion
 *   grips     the reach, the one-note-per-string and the anchor checked on every offered grip; the voice-led move compared
 *             with a brute-force minimum over the same generator's candidates
 *   shapes    the familiar open and barre forms, written here as players write them (this file is the oracle), plus the
 *             rule's own promises (root in the bass, every tone, a strummable run, four fingers) over 12 roots × 5 qualities
 *   links     the plan's chart, sentence by sentence
 * Doctrine 2: the suite counts its own assertions and fails if the count does not reach the floor — a gate that did not
 * run cannot pass. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseChord, SCALE_STEPS } from "../chord.mjs";
import { OPEN_MIDI } from "../field.mjs";
import { COLLECTIONS } from "../collection.mjs";
import { tetradCandidates } from "../tetrad-voicings.mjs";
import { keysHolding, readIn, nameStack, SEVEN, SYMMETRIC } from "../key-finder.mjs";
import { gripsThrough, voiceLead, chordShape, shapeText, buildOn, spanOf, REACH, setsFor } from "../grips.mjs";
import { linkBetween, substitutionsFor, rootMotion, chordsOfKey, borrowedChords } from "../chart-link.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); }; const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const ROOTS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const QUALS = ["", "m", "dim", "aug", "7", "maj7", "m7", "m7b5", "dim7", "sus4"];
const setFrom = (t, steps) => steps.slice(0, -1).reduce((a, s) => [...a, mod12(a[a.length - 1] + s)], [t]);

test("keys: the list is exactly the keys whose notes hold the chord, by a second derivation", () => {
  for (const r of ROOTS) for (const q of QUALS) {
    const ch = parseChord(r + q), want = [...new Set(ch.pcs.map(mod12))];
    // seven-note: twelve tonics × three scales, steps summed here
    const expect7 = [];
    for (const scale of SEVEN) for (let t = 0; t < 12; t++) if (want.every((p) => setFrom(t, SCALE_STEPS[scale]).includes(p))) expect7.push(scale + t);
    const got7 = keysHolding(ch, { scales: SEVEN }).map((k) => k.scale + k.pcs[0]);
    eq([...got7].sort(), [...expect7].sort(), `${ch.symbol}: the seven-note keys`);
    // symmetric: distinct pitch-class sets of whole tone and diminished that hold it
    const sets = new Set();
    for (const id of SYMMETRIC) for (let t = 0; t < 12; t++) { const s = setFrom(t, COLLECTIONS[id].steps); if (want.every((p) => s.includes(p))) sets.add([...s].sort((a, b) => a - b).join()); }
    const gotS = keysHolding(ch, { scales: SYMMETRIC });
    eq(gotS.length, sets.size, `${ch.symbol}: one symmetric key per distinct set`);
    for (const k of keysHolding(ch)) {
      ok(want.every((p) => k.pcs.includes(p)), `${ch.symbol} in ${k.keyName}: held`);
      eq(k.pcs[k.degree], ch.root.pc, `${ch.symbol} in ${k.keyName}: the degree is the root's`);
      eq(k.modeIvs[0], 0, `${ch.symbol} in ${k.keyName}: the mode starts on the root`);
      if (k.kind === "symmetric") { eq(k.roman, null, "no roman in a symmetric key (ruling 261218)"); ok(typeof k.degreeName === "string", "a degree name instead"); }
      else ok(/^(b|#)?[IViv]+/.test(k.roman), `${ch.symbol} in ${k.keyName}: a numeral`);
      if (k.kind === "symmetric" && gotS.length && k.tonic === ch.root.name) ok(true, "root-anchored reading kept");
    }
  }
});

test("keys: the plan's worked readings", () => {
  const bb = keysHolding("Bb", { scales: SEVEN });
  eq(bb.map((k) => `${k.keyName}|${k.roman}|${k.mode}`), [
    "Eb major|V|Bb Mixolydian", "F major|IV|Bb Lydian", "Bb major|I|Bb Ionian", "D harmonic minor|VI|Bb Lydian ♯2",
    "Eb harmonic minor|V|Bb Phrygian dominant", "Eb melodic minor|V|Bb Mixolydian ♭6", "F melodic minor|IV|Bb Lydian dominant"], "B♭'s seven keys");
  const inF = bb[1];
  eq(["E", "A", "C"].map((x) => readIn(inF, parseChord(x).root.pc).label), ["♯4", "7", "2"], "the surround read against B♭: the Lydian");
  eq(["E", "A", "C"].map((x) => readIn(inF, parseChord(x).root.pc, "key").label), ["7", "3", "5"], "the same notes read against F");
  eq(keysHolding("Bbmaj7", { scales: SEVEN }).map((k) => k.keyName), ["F major", "Bb major", "D harmonic minor"], "adding A narrows it to three");
  eq(keysHolding("C7", { scales: SYMMETRIC }).map((k) => `${k.keyName}|${k.degreeName}`), ["C half–whole diminished|R"], "C7: C half–whole, on R");
});

test("naming by read-back: the symbol reproduces the stack", () => {
  const P = (s) => parseChord(s).pcs;
  for (const r of ROOTS) for (const q of ["", "m", "maj7", "m7", "7", "6", "maj9", "m9", "9", "add9", "sus4", "dim7"]) {
    const sym = nameStack(r, P(r + q));
    ok(sym !== null, `${r}${q} has a name`);
    eq([...new Set(parseChord(sym).pcs.map(mod12))].sort((a, b) => a - b), [...new Set(P(r + q).map(mod12))].sort((a, b) => a - b), `${r}${q} → ${sym}: the same tones`);
  }
  eq(nameStack("Bb", P("Bbmaj7").concat(P("C")[0])), "Bbmaj9", "B♭maj7 + C is B♭maj9");
});

test("grips: every offered grip sounds the tapped note, one note per string, inside the reach", () => {
  let offered = 0, stretched = 0;
  for (const r of ROOTS) for (const q of ["", "m", "maj7", "m7", "7"]) {
    const ch = parseChord(r + q), want = [...new Set(ch.pcs.map(mod12))];
    for (const s of [6, 5, 4, 3, 2, 1]) for (let f = 1; f <= 12; f++) {
      if (!want.includes(mod12(OPEN_MIDI[s] + f))) continue;
      const g = gripsThrough(ch, { string: s, fret: f }), gs = gripsThrough(ch, { string: s, fret: f }, { stretch: true });
      for (const x of g) {
        offered++;
        ok(x.notes.some((v) => v.string === s && v.fret === f), "the tapped note is in the grip");
        eq(new Set(x.notes.map((v) => v.string)).size, x.notes.length, "one note per string");
        ok(spanOf(x.notes) <= REACH && !x.stretch, "inside the reach");
        eq([...new Set(x.notes.map((v) => mod12(v.midi)))].sort((a, b) => a - b), [...want].sort((a, b) => a - b), "every tone, nothing else");
        ok(setsFor(want.length).some((st) => st.join() === x.set.join()), "on an offered set");
      }
      ok(gs.length >= g.length, "a stretch only adds");
      for (const x of gs.filter((y) => y.stretch)) { stretched++; eq(spanOf(x.notes), REACH + 1, "a stretch is one fret more, and marked"); }
    }
  }
  ok(offered > 1000 && stretched > 0, `the corpus offered ${offered} grips and ${stretched} stretches`);
});

test("voice leading: the move is the brute-force minimum over the same candidates", () => {
  const from = gripsThrough("Bbmaj7", { string: 4, fret: 8 }).find((x) => x.set.join() === "4,3,2,1").notes;
  for (const sym of ["Fmaj7", "Gm7", "Am7", "C7", "Dm7", "Em7b5", "Bbm7", "Eb7", "Dbmaj7"]) {
    const set = [4, 3, 2, 1], mv = voiceLead(from, sym);
    const cands = tetradCandidates(sym, { set: set.map((s) => OPEN_MIDI[s]), strings: set, nfrets: 15, families: ["close", "drop2", "drop3"] })
      .filter((c) => spanOf(c.notes) <= REACH);
    const min = Math.min(...cands.map((c) => c.notes.reduce((a, v, i) => a + Math.abs(v.midi - from[i].midi), 0)));
    eq(mv.cost, min, `${sym}: the smallest total travel`);
    eq(mv.moving, mv.notes.filter((v, i) => v.midi !== from[i].midi).length, `${sym}: the moving count is the moved voices`);
  }
  assert.throws(() => voiceLead(from, "Gm"), /same count/, "a triad cannot follow a tetrad voice for voice");
  n++;
});

test("shapes: the familiar forms are the rule's output", () => {
  const ORACLE = { C: "x32010", A: "x02220", G: "320003", E: "022100", D: "xx0232", Am: "x02210", Em: "022000", Dm: "xx0231",
    C7: "x32310", G7: "320001", D7: "xx0212", E7: "020100", A7: "x02020", B7: "x21202", Am7: "x02010", Em7: "020000",
    Cmaj7: "x32000", F: "133211", Bb: "x13331", B: "x24442", Bm: "x24432", "F#m": "244222", Fm: "133111", Ab: "466544" };
  for (const [sym, txt] of Object.entries(ORACLE)) eq(shapeText(chordShape(sym)), txt, `${sym} is ${txt}`);
  eq(shapeText(buildOn(chordShape("C"), "Cadd9")), "x32030", "C → Cadd9 moves one finger");
  eq(shapeText(buildOn(chordShape("D"), "Dsus4")), "xx0233", "D → Dsus4 moves one finger");
  eq(shapeText(buildOn(chordShape("G"), "G6")), "320000", "G → G6 moves one finger");
});

test("shapes: the rule's promises hold across the library", () => {
  for (const r of ROOTS) for (const q of ["", "m", "7", "m7", "maj7"]) {
    const ch = parseChord(r + q), s = chordShape(ch);
    ok(s, `${ch.symbol} has a shape`);
    const sounded = s.notes, first = s.frets.findIndex((f) => f != null);
    ok(s.frets.slice(first).every((f) => f != null), `${ch.symbol}: strummable`);
    eq(mod12(sounded[0].midi), ch.root.pc, `${ch.symbol}: the root in the bass`);
    const fifth = mod12(ch.root.pc + 7), need = ch.pcs.map(mod12).filter((p) => !(ch.pcs.length > 3 && p === fifth));
    ok(need.every((p) => sounded.some((v) => mod12(v.midi) === p)), `${ch.symbol}: every tone (a seventh chord may rest its fifth)`);
    ok(sounded.every((v) => ch.pcs.map(mod12).includes(mod12(v.midi))), `${ch.symbol}: nothing outside the chord`);
    ok(s.fingers <= 4, `${ch.symbol}: four fingers`);
    ok(spanOf(sounded) <= REACH, `${ch.symbol}: inside four frets`);
  }
});

test("links and substitutions: the plan's chart, sentence by sentence", () => {
  const K = (sym, t, sc = "major") => keysHolding(sym).find((k) => k.tonic === t && k.scale === sc);
  const at = (sym, t) => ({ chord: sym, key: K(sym, t) });
  eq(linkBetween(at("Fmaj7", "F"), at("Dm7", "F")).text, "Imaj7 → vi7 in F major", "I → vi");
  eq(linkBetween(at("Gm7", "F"), at("C7", "F")).text, "ii7 → V7 in F major", "ii → V");
  eq(linkBetween(at("Fmaj7", "F"), { chord: "Bbm7", key: K("Bbm7", "Ab") }).text, "borrowed from F minor", "iv7 borrowed");
  eq(linkBetween({ chord: "Bbm7", key: K("Bbm7", "Ab") }, { chord: "Eb7", key: K("Eb7", "Ab") }).kind, "diatonic", "B♭m7 → E♭7 inside the borrowed key");
  eq(linkBetween(at("Bbmaj7", "F"), at("Ebmaj7", "Bb")).text, "pivot: IVmaj7 in F major = Imaj7 in Bb major", "the pivot");
  eq(linkBetween(at("Fmaj7", "F"), { chord: "D7", key: K("D7", "G") }).text, "V7/ii in F major", "a secondary dominant");
  eq(linkBetween(at("Cmaj7", "C"), at("Gbmaj7", "Gb")).kind, "new key", "no pivot: a new key");
  eq(rootMotion("Dm7", "G7").up, "4", "ii → V: the root rises a fourth");
  const subs = substitutionsFor("C7", { next: "Fmaj7", key: K("C7", "F") });
  eq(subs.map((s) => s.family), ["Tritone substitution", "Its ii, in front", "Back-cycling (fourths behind)", "Diminished", "Backdoor", "Parallel (modal interchange)"], "C7's families, in order");
  eq(subs.map((s) => s.chords.join(" ")), ["Gb7", "Gm7 C7", "D7 G7 C7", "Edim7", "Bbm7 Eb7", "Cm7"], "and their chords");
  for (const s of subs) for (const c of s.chords) ok(parseChord(c), `${c} parses`);
});

test("the next chord: a key's own chords and its minor's loans, by a second derivation", () => {
  for (let t = 0; t < 12; t++) for (const scale of SEVEN) {
    const set = setFrom(t, SCALE_STEPS[scale]);
    const entry = keysHolding(parseChord(["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"][t]), { scales: [scale] }).find((k) => k.pcs[0] === t);
    if (!entry) continue;
    for (const k of [3, 4]) {
      const cs = chordsOfKey(entry, k);
      // the stacks summed here: degree d holds set[d], set[d+2], set[d+4] (and set[d+6])
      for (const c of cs) {
        const want = [0, 2, 4, 6].slice(0, k).map((j) => set[(c.degree + j) % 7]).sort((a, b) => a - b);
        eq([...new Set(parseChord(c.symbol).pcs.map(mod12))].sort((a, b) => a - b), want, `${entry.keyName}: degree ${c.degree + 1}, ${k} tones, is ${c.symbol}`);
        ok(c.key && c.key.tonic === entry.tonic && c.key.scale === entry.scale && c.key.degree === c.degree, `${c.symbol}'s key is ${entry.keyName}, on its degree`);
      }
      ok(cs.length >= 6, `${entry.keyName}: at least six of seven stacks of ${k} are named (found ${cs.length})`);
    }
    if (scale === "major") {
      const nat = setFrom(t, [2, 1, 2, 2, 1, 2, 2]), harm = setFrom(t, SCALE_STEPS.harm), mel = setFrom(t, SCALE_STEPS.mel);
      for (const b of borrowedChords(entry, 4)) {
        const pcs = parseChord(b.symbol).pcs.map(mod12);
        ok(!pcs.every((p) => set.includes(p)), `${b.symbol} is not already in ${entry.keyName}`);
        const src = b.from.includes("harmonic") ? harm : b.from.includes("melodic") ? mel : nat;
        ok(pcs.every((p) => src.includes(p)), `${b.symbol} is in ${b.from}`);
        ok(pcs.every((p) => b.key.pcs.includes(p)), `${b.symbol}'s key ${b.key.keyName} holds it`);
      }
    }
  }
});

test("the gate ran: the assertion count reached its floor", () => {
  ok(n > 5000, `only ${n} assertions ran — the suite did not do its work`);
  console.log(`substitute-teacher: ${n} assertions`);
});
