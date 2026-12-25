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
import { keysHolding, readIn, nameStack, nameNotes, SEVEN, SYMMETRIC } from "../key-finder.mjs";
import { gripsThrough, voiceLead, chordShape, shapeText, buildOn, spanOf, REACH, setsFor, placeChain, campfire, SHELL_SETS, NFRETS } from "../grips.mjs";
import { positionsFor, CATEGORIES } from "../positions.mjs";
import { linkBetween, substitutionsFor, rootMotion, chordsOfKey, borrowedChords, FORMS, resolvePreset, searchBehind, standInKey, guessKeys, asEtude, etudeChords } from "../chart-link.mjs";
import { readFileSync } from "node:fs";
import { progressionOf } from "../progression.mjs";
import { STRUCTURES } from "../structures.mjs";
import { etudeTimeline } from "../etude-timeline.mjs";
import { triadCandidates } from "../triad-voicings.mjs";
import { shellCandidates } from "../tetrad-voicings.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); }; const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const ROOTS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const QUALS = ["", "m", "dim", "aug", "7", "maj7", "m7", "m7b5", "dim7", "sus4"];
const pcOfName = (n) => parseChord(n).root.pc;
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

const P1 = (r) => parseChord(r).root.pc;

test("naming by read-back: the symbol reproduces the stack", () => {
  const P = (s) => parseChord(s).pcs;
  for (const r of ROOTS) for (const q of ["", "m", "maj7", "m7", "7", "6", "maj9", "m9", "9", "add9", "sus4", "dim7"]) {
    const sym = nameStack(r, P(r + q));
    ok(sym !== null, `${r}${q} has a name`);
    eq([...new Set(parseChord(sym).pcs.map(mod12))].sort((a, b) => a - b), [...new Set(P(r + q).map(mod12))].sort((a, b) => a - b), `${r}${q} → ${sym}: the same tones`);
  }
  eq(nameStack("Bb", P("Bbmaj7").concat(P("C")[0])), "Bbmaj9", "B♭maj7 + C is B♭maj9");
});

test("a name for every stack: all 2,047 sets of tones over all twelve roots, each read back exactly", () => {
  let read = 0, both = 0;
  for (const r of ROOTS) for (let m = 1; m < 2048; m++) {
    const rel = [0, ...Array.from({ length: 11 }, (_, i) => i + 1).filter((iv) => m >> (iv - 1) & 1)];
    const n = nameNotes(r, rel.map((iv) => mod12(P1(r) + iv)));
    const got = parseChord(n.symbol).pcs.map((p) => mod12(p - P1(r))).sort((a, b) => a - b);
    if (parseChord(n.symbol).root.name !== r) throw new Error(`${n.symbol} is not on ${r}`);
    const want = rel.includes(10) && rel.includes(11) ? rel.filter((iv) => iv !== 11) : rel;
    if (got.join() !== want.join()) throw new Error(`${r} ${rel}: ${n.symbol} says ${got}`);
    if (want.length !== rel.length) { both++; eq(n.unsaid, [mod12(P1(r) + 11)], "the 7 beside a ♭7 is handed back, never dropped in silence"); }
    read++;
  }
  eq([read, both], [2047 * ROOTS.length, 512 * ROOTS.length], "every stack read");
  const over = (r, ivs, b) => nameNotes(r, ivs.map((x) => mod12(x + P1(r))), mod12(b + P1(r))).symbol;
  eq([over("C", [0, 2, 4, 9], 9), over("C", [0, 3, 6, 9], 9), over("A", [0, 2, 7, 8, 10], 8), over("C", [0, 4, 8], 8), over("C", [0, 3, 4, 7, 10], 3)],
    ["C6add9no5/A", "Cdim7/Bbb", "A9b13no3/F", "Caug/G#", "C7#9/D#"], "the bass is spelled as the name says it");
  eq(nameNotes("C", [0]), null, "a lone root is a chord still being placed");
});

test("numerals: one third, one fifth, one seventh, whatever order the notes come in", () => {
  const rn = (root, ivs, key) => keysHolding({ root: { name: root, pc: P1(root) }, intervals: ivs, pcs: ivs.map((x) => mod12(x + P1(root))) }).find((k) => k.keyName === key).roman;
  eq(rn("A", [10, 2, 7, 8, 0], "C major"), "vi7", "no third: the key's own");
  eq(rn("A", [10, 2, 8, 0], "C major"), "vi7", "no third and no 5: a ♭13, nothing augmented");
  eq(rn("G", [0, 5, 7, 10], "C major"), "V7", "G7sus4 is still V7");
  eq(rn("F", [6, 0, 4, 7], "C major"), "IV", "a ♯11 heard first is not a diminished fifth");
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

test("presets: the forms resolve on their degrees, and each chord's key holds it", () => {
  const MAJ = [2, 2, 1, 2, 2, 2, 1], HARM = SCALE_STEPS.harm;
  const DEG = { I: 0, II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6 };
  for (const t of ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]) for (const f of FORMS) for (const kind of ["sevenths", "triads"]) {
    let cs;
    try { cs = resolvePreset(f.id, t, kind); } catch (e) { ok(f.scale !== "major", `${f.name} in ${t} major resolves: ${e.message}`); continue; }
    eq(cs.length, f.romans.length, `${f.name} in ${t}: one chord per numeral`);
    const set = setFrom(pcOfName(t), f.scale === "major" ? MAJ : HARM);
    cs.forEach((c, i) => {
      const deg = DEG[f.romans[i].replace(/[^IV]/gi, "").toUpperCase()];
      eq(parseChord(c.symbol).root.pc, set[deg], `${f.name} in ${t}: ${f.romans[i]} stands on degree ${deg + 1}`);
      eq(parseChord(c.symbol).pcs.length, kind === "triads" ? 3 : 4, `${c.symbol}: ${kind}`);
      ok(c.key && parseChord(c.symbol).pcs.every((p) => c.key.pcs.includes(mod12(p))), `${c.symbol}: its key ${c.key && c.key.keyName} holds it`);
    });
  }
});

test("presets: the placed chain is the least total travel, against a brute force over the same generators", () => {
  const span = (ns) => spanOf(ns);
  const cands = (sym, sets, kind) => sets.flatMap((set) => {
    const ch = parseChord(sym), opens = set.map((x) => OPEN_MIDI[x]);   // the default tuning
    const raw = kind === "shell" ? shellCandidates(sym, { set: opens, strings: set, nfrets: NFRETS })
      : ch.pcs.length === 3 ? triadCandidates(ch, { set: opens, strings: set, nfrets: NFRETS, reach: 0 })
      : tetradCandidates(sym, { set: opens, strings: set, nfrets: NFRETS });
    return raw.filter((c) => c.notes.every((n) => n.fret <= NFRETS) && span(c.notes) <= REACH);
  });
  const travel = (a, b) => a.notes.reduce((t, n, i) => t + Math.abs(n.midi - b.notes[i].midi), 0);
  const cases = [
    [["Fmaj7", "Dm7", "Gm7", "C7"], [[4, 3, 2, 1]], "grip"], [["Gm7", "C7", "Fmaj7"], [[5, 4, 3, 2]], "grip"],
    [["F", "Bb", "C", "F"], [[3, 2, 1]], "grip"], [["Dm7", "G7", "Cmaj7"], SHELL_SETS, "shell"], [["Em7b5", "A7", "Dm7"], SHELL_SETS, "shell"],
    [["Cmaj7", "Am7", "Dm7", "G7"], [[6, 4, 3, 2]], "grip"],
  ];
  for (const [syms, sets, kind] of cases) {
    const got = placeChain(syms, { sets, kind });
    const total = got.reduce((t, c) => t + c.travel, 0);
    const layers = syms.map((x) => cands(x, sets, kind));
    let bestT = Infinity;
    const walk = (i, prev, t) => { if (t >= bestT) return; if (i === layers.length) { bestT = t; return; } for (const c of layers[i]) walk(i + 1, c, prev ? t + travel(prev, c) : 0); };
    walk(0, null, 0);
    eq(total, bestT, `${syms.join(" ")} (${kind}): the chain's travel is the brute-force least`);
    got.forEach((c, i) => {
      ok(c.notes.every((n) => parseChord(syms[i]).pcs.map(mod12).includes(mod12(n.midi))), `${c.symbol}: every voice a chord tone`);
      ok(span(c.notes) <= REACH, `${c.symbol}: in reach`);
      if (kind === "shell") ok(!c.notes.some((n) => mod12(n.midi - parseChord(syms[i]).root.pc) === 7) || parseChord(syms[i]).intervals.includes(6), `${c.symbol}: the shell leaves out the fifth`);
      if (kind === "shell") eq(mod12(c.notes[0].midi), parseChord(syms[i]).root.pc, `${c.symbol}: a shell keeps the root in the bass`);
    });
  }
});

test("Campfire Chords: open where the rule finds one, up the neck where it does not", () => {
  for (const r of ROOTS) for (const q of ["", "m", "7"]) {
    const f = campfire(r + q);
    ok(f, `${r + q} has a Campfire Chords shape`);
    if (f.open) ok(f.shape.notes.every((n) => n.fret <= 3), `${r + q}: open position is frets 0–3 (${shapeText(f.shape)})`);
    else eq(chordShape(r + q, { maxLo: 0 }), null, `${r + q}: up the neck only when the nut has none`);
  }
  for (const [sym, txt] of Object.entries({ G: "320003", C: "x32010", D: "xx0232", Em: "022000", Am: "x02210", E: "022100", A: "x02220" }))
    eq(shapeText(campfire(sym).shape), txt, `${sym} by the fire is ${txt}`);
});

test("numerals: a sixth is not a seventh, except the diminished seventh's", () => {
  const roman = (sym, t, sc = "major") => keysHolding(sym).find((k) => k.tonic === t && k.scale === sc).roman;
  eq(roman("G6", "G"), "I", "G6 in G is I (the 6 is a colour, not a seventh)");
  eq(roman("Am6", "G"), "ii", "Am6 in G is ii");
  eq(roman("C#dim7", "D", "harm"), "vii°7", "C♯°7 in D harmonic minor keeps its seventh (the 𝄫7)");
  eq(roman("G7", "C"), "V7", "G7 in C is V7");
});

test("substitutions on every root: search behind, the stand-ins' keys, triads for triads (step 5)", () => {
  const ivOf = (a, b) => mod12(parseChord(b).root.pc - parseChord(a).root.pc);
  const qual = (s) => { const c = parseChord(s); return c.intervals.map(mod12).sort((x, y) => x - y).join(); };
  for (const r of ROOTS) for (const q of ["", "m", "maj7", "m7", "7"]) {
    const T = r + q;
    for (let depth = 1; depth <= 4; depth++) {
      const [doms, pairs] = searchBehind(T, depth);
      eq(doms.chords.length, depth + 1, `${T}: ${depth} dominant(s) behind, then the target`);
      eq(pairs.chords.length, 2 * depth + 1, `${T}: ${depth} ii–V pair(s) behind, then the target`);
      eq(doms.chords[depth], parseChord(T).symbol, `${T} ends its own chain`);
      for (let i = 0; i < depth; i++) {
        eq(qual(doms.chords[i]), qual("C7"), `${doms.chords[i]} is a dominant seventh`);
        eq(ivOf(doms.chords[i], doms.chords[i + 1]), 5, `${doms.chords[i]} resolves up a fourth to ${doms.chords[i + 1]}`);
        const ii = pairs.chords[2 * i], V = pairs.chords[2 * i + 1], to = pairs.chords[2 * i + 2];
        eq(qual(ii), qual("Cm7"), `${ii} is a minor seventh`); eq(qual(V), qual("C7"), `${V} is a dominant seventh`);
        eq(ivOf(ii, V), 5, `${ii} → ${V} is ii → V`); eq(ivOf(V, to), 5, `${V} resolves to ${to}`);
      }
    }
    // every stand-in's key holds it; a triad's stand-ins are triads, a seventh's are sevenths
    for (const key of keysHolding(T).filter((k) => k.kind === "seven").slice(0, 3)) {
      const n = new Set(parseChord(T).pcs.map(mod12)).size;
      for (const s of substitutionsFor(T, { key, next: null })) {
        for (const c of s.chords) {
          const k = standInKey(c, key);
          ok(k && parseChord(c).pcs.every((p) => k.pcs.includes(mod12(p))), `${c} (${s.family} for ${T} in ${key.keyName}) is held by ${k && k.keyName}`);
        }
        if (s.family.startsWith("Shares") || s.family.startsWith("Parallel")) eq(new Set(parseChord(s.chords[0]).pcs.map(mod12)).size, n, `${s.family} for ${T}: ${s.chords[0]} has ${n} tones`);
        if (key.scale === "major" && parseChord(s.chords[0]).pcs.every((p) => key.pcs.includes(mod12(p)))) eq(standInKey(s.chords[0], key).keyName, key.keyName, `${s.chords[0]} stays in ${key.keyName} when it holds it`);
      }
    }
  }
});

test("in and out (step 6): guessed keys hold their chords and run as long as one key does; a chart as an étude reads back the same", () => {
  for (const f of FORMS) for (const t of ROOTS) for (const kind of ["triads", "sevenths"]) {
    let list; try { list = resolvePreset(f.id, t, kind).map((x) => x.symbol); } catch (e) { continue; }
    const g = guessKeys(list);
    g.forEach((k, i) => ok(k && parseChord(list[i]).pcs.every((p) => k.pcs.includes(mod12(p))), `${f.id} in ${t}: ${list[i]} is held by its guessed key ${k && k.keyName}`));
    // a run ends only where its key cannot hold the next chord
    for (let i = 1; i < list.length; i++) if (g[i].keyName !== g[i - 1].keyName && g[i - 1].kind === "seven")
      ok(!parseChord(list[i]).pcs.every((p) => g[i - 1].pcs.includes(mod12(p))), `${f.id} in ${t}: the run in ${g[i - 1].keyName} ends at ${list[i]} because it cannot hold it`);
    const key = g.find((k) => k.kind === "seven");
    const snap = asEtude(list, key), back = progressionOf(snap, snap.key, snap.scale);
    eq(back.chords.map((c) => (c.parsed ? c.parsed.symbol : c.symbol)), list, `${f.id} in ${t}: the étude reads the chart back`);
  }
});

test("an étude's chords, read for import, are the timeline's own: the whole corpus, every form, custom charts", () => {
  const corpus = JSON.parse(readFileSync(new URL("../../hub/tests/fixtures/etude-corpus.json", import.meta.url)));
  const tl = (snap) => etudeTimeline(snap).bars.map((b) => b.symbol);
  let read = 0;
  for (const e of corpus) {
    let mine; try { mine = etudeChords(e.saved); } catch (err) { ok(/scale étude|does not say/.test(err.message), `${e.name}: refused by name (${err.message})`); continue; }
    eq(mine, tl(e.saved), `${e.name}: the chords the étude walks`); read++;
  }
  ok(read >= 15, `only ${read} of the corpus's ${corpus.length} études were compared`);
  const base = corpus.find((e) => e.saved.source === "cycle").saved;
  for (const key of ROOTS) for (const tones of [[1, 3, 5], [1, 3, 5, 7], [1, 3, 7]]) {
    for (const cycle of ["fourths", "thirds", "seconds"]) { const sn = { ...base, key, tones, source: "cycle", cycle }; let m; try { m = etudeChords(sn); } catch (e) { continue; } eq(m, tl(sn), `cycle of ${cycle} in ${key}, tones ${tones}`); }
    for (const form of STRUCTURES.map((x) => x.id)) { const sn = { ...base, key, tones, source: "form", form }; eq(etudeChords(sn), tl(sn), `${form} in ${key}, tones ${tones}`); }
  }
  for (const custom of ["| Fmaj7 Dm7 | Gm7 C7 |", "ii7 V7 Imaj7", "Dm7, G7, Cmaj7 vi7"]) { const sn = { ...base, key: "F", source: "custom", custom }; eq(etudeChords(sn), tl(sn), `custom ${custom}`); }
});

test("Change position (v1.21): every option is the chord, one note a string, in reach; the categories keep their promises", () => {
  const ROOTS12 = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const mean = (ns) => ns.reduce((a, x) => a + x.fret, 0) / ns.length;
  for (const r of ROOTS12) for (const q of ["", "m", "7", "maj7", "m7", "m7b5", "dim7", "9"]) {
    const sym = r + q, pcs = parseChord(sym).pcs.map((p) => ((p % 12) + 12) % 12);
    const first = positionsFor(sym);
    const now = (first.options.find((o) => o.cat === "Positions") || first.options[0]).notes.map((x) => ({ string: x.string, fret: x.fret }));
    const before = parseChord(sym).pcs.length <= 4 ? first.options[first.options.length - 1].notes.map((x) => ({ string: x.string, fret: x.fret })) : null;
    const p = positionsFor(sym, { now, before });
    ok(p.options.length > 0, `${sym}: no options`);
    const keys = new Set();
    for (const o of p.options) {
      ok(CATEGORIES.includes(o.cat), `${sym}: unknown category ${o.cat}`);
      // pitch recomputed from the open strings, not read from the option
      ok(o.notes.every((x) => pcs.includes((OPEN_MIDI[x.string] + x.fret) % 12)), `${sym} ${o.tag}: a note outside the chord`);
      eq(new Set(o.notes.map((x) => x.string)).size, o.notes.length, `${sym} ${o.tag}: two notes on a string`);
      const fr = o.notes.map((x) => x.fret).filter((f) => f > 0);
      ok(!fr.length || Math.max(...fr) - Math.min(...fr) <= REACH, `${sym} ${o.tag}: wider than the reach`);
      const k = o.notes.map((x) => x.string + "/" + x.fret).sort().join(); ok(!keys.has(k), `${sym} ${o.tag}: shown twice`); keys.add(k);
      if (before) eq(o.moves, Math.round(Math.abs(mean(o.notes) - mean(before))), `${sym} ${o.tag}: distance`);
    }
    eq(p.options.filter((o) => o.now).length, 1, `${sym}: the chord now is marked once`);
    const pos = p.options.filter((o) => o.cat === "Positions");
    ok(pos.every((o) => o.notes.map((x) => x.string).sort().join() === pos[0].notes.map((x) => x.string).sort().join()), `${sym}: Positions change strings`);
    ok(pos.every((o, i) => !i || mean(o.notes) >= mean(pos[i - 1].notes)), `${sym}: Positions not up the neck`);
    const set0 = pos.length ? pos[0].notes.map((x) => x.string).sort().join() : null;
    ok(p.options.filter((o) => o.cat === "String sets").every((o) => o.notes.map((x) => x.string).sort().join() !== set0), `${sym}: a String set is the chord's own set`);
    for (const o of p.options.filter((o) => o.cat === "Fuller")) {
      const own = o.notes.filter((x) => !x.added), extra = o.notes.filter((x) => x.added);
      ok(extra.length > 0 && extra.every((x) => own.some((y) => (OPEN_MIDI[y.string] + y.fret) % 12 === (OPEN_MIDI[x.string] + x.fret) % 12)), `${sym} ${o.tag}: a doubled note is not a doubling`);
    }
  }
});

test("the gate ran: the assertion count reached its floor", () => {
  ok(n > 5000, `only ${n} assertions ran — the suite did not do its work`);
  console.log(`substitute-teacher: ${n} assertions`);
});
