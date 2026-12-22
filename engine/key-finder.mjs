/* key-finder.mjs — EVERY KEY THAT HOLDS A CHORD, and the mode its root makes there (Substitute Teacher, 261218).
 *
 * Plan: docs/substitute-teacher.md §1 step 3 and §7 rule 2. A chord in Substitute Teacher carries its own key, chosen
 * from this list; nothing here is a table of keys or modes.
 *
 * THE RULE. A key holds a chord when the key's pitch classes include every pitch class of the chord. The keys asked are
 * every tonic of every scale the family knows:
 *   the SEVEN-NOTE scales — chord.mjs's SCALE_STEPS (major, harmonic minor, melodic minor), spelled by scaleNotes, the
 *     degree numbered 0..6, the mode named by field.mjs's MODES (vocabulary, not derived fact), the numeral spelled by
 *     numeral.mjs's grammarRoman from the chord's own tones;
 *   the SYMMETRIC collections Daniel added 261218 — whole tone, and diminished both ways (collection.mjs's "whole-tone",
 *     "octatonic-wh", "octatonic-hw"). They have no single home note, so (ruling 261218) a chord there is named by its
 *     DEGREE IN THE COLLECTION, never a roman. Readings that are the same pitch-class set (transpositions, and whole–half
 *     on D♭ = half–whole on C) are one key; the reading kept is the one that starts on the chord's root when there is one (a C7 lives in "C half–whole"), else the
 *     lowest-numbered tonic of KEYS.
 *
 * THE MODE IS NAMED ON THE CHORD'S OWN ROOT as the user spelled it (C°7 in C♯ harmonic minor is "C Altered ♭♭7", not
 * "B♯ …"); the key's own spelling of that degree is kept beside it as `rootSpelled`.
 *
 * WHAT A KEY ENTRY CARRIES, for the neck: `modeIvs` — the key's tones as semitones above the CHORD ROOT, in step order
 * from the root (the mode, shown) — and `keyIvs` — the same tones above the TONIC (the key reading, once Daniel's switch
 * is tapped). readAgainst() turns a pitch class into the label and the §2.1 family it wears against either reading.
 *
 * Pure: no DOM, no audio, no state. Load-time assertions at the foot (golden rule 1).
 */
import { parseChord, scaleNotes, SCALE_STEPS, pcOf, spellRole } from "./chord.mjs";
import { MODES, field } from "./field.mjs";
import { compositeOver } from "./reference.mjs";
import { collection, COLLECTIONS, KEYS as COLLECTION_KEYS } from "./collection.mjs";
import { grammarRoman } from "./numeral.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;

/** the scales asked, in the order the list shows them */
export const SEVEN = ["major", "harm", "mel"];
export const SYMMETRIC = ["whole-tone", "octatonic-hw", "octatonic-wh"];
export const SCALE_NAMES = { major: "major", harm: "harmonic minor", mel: "melodic minor",
  "whole-tone": "whole tone", "octatonic-hw": "half–whole diminished", "octatonic-wh": "whole–half diminished" };
for (const s of SEVEN) if (!SCALE_STEPS[s]) throw new Error(`key-finder: chord.mjs has no scale "${s}"`);
for (const s of SYMMETRIC) if (!COLLECTIONS[s]) throw new Error(`key-finder: collection.mjs has no collection "${s}"`);

/** the tonics asked of a seven-note scale: the twelve, spelled the way the family spells keys of that kind */
const TONICS = {
  major: ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"],
  minor: ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"],
};
const tonicsOf = (scale) => (scale === "major" ? TONICS.major : TONICS.minor);

/** the major scale's offsets from its own steps: the ladder every label is read on */
const MAJ = scaleNotes("C", "major").map((n) => n.pc);
const FAM = ["R", "2", "3", "4", "5", "6", "7"];

/**
 * readAgainst(refPc, pc, ladder?) → { iv, step, alt, label, fam }
 * A pitch class read against a reference. With a `ladder` (seven offsets from the reference — a mode) the step IS the
 * ladder's index; without one (or off the ladder) the step is the major ladder's, a lone semitone reading as the flat of
 * the degree above. The label is R for the unaltered first step, else the accidental and the step number (♭3, ♯4); the
 * family is the step's (Spec §2.1: flats and sharps share their family's colour).
 */
export function readAgainst(refPc, pc, ladder = null) {
  const iv = mod12(pc - refPc);
  let step = ladder && ladder.length === 7 ? ladder.indexOf(iv) : -1;
  if (step < 0) { step = MAJ.indexOf(iv); if (step < 0) step = MAJ.indexOf(iv + 1); }
  let alt = iv - MAJ[step];
  if (alt > 6) alt -= 12;
  if (alt < -6) alt += 12;
  if (step < 0 || Math.abs(alt) > 2) throw new Error(`readAgainst: ${iv} semitones has no step on this ladder`);
  const acc = alt < 0 ? "♭".repeat(-alt) : "♯".repeat(alt);
  const label = step === 0 && alt === 0 ? "R" : acc + (step + 1);
  return { iv, step, alt, label, fam: FAM[step] };
}

/** the chord's tones with roles, for grammarRoman: R, then ONE third, fifth and seventh read off the intervals. With both a
 *  3 and a ♭3 the ♭3 is the ♯9; beside a perfect 5 a ♭5 is the ♯11 and a ♯5 the ♭13, whatever order the notes come in. A chord
 *  with no third takes the key's own (`keyThird`), so A with no C or C♯ is vi in C major, not VI, and its ♯5 is a ♭13. */
function rolesOf(ch, keyThird = null) {
  // a major sixth is the seventh only of a diminished seventh chord (its 𝄫7); over any other triad it is the 6, not a 7
  const ivs = ch.intervals.map(mod12), first = (...xs) => xs.find((x) => ivs.includes(x));
  const own = first(4, 3), third = own ?? keyThird, fifth = first(7, 6) ?? (own == null ? undefined : first(8)), seventh = first(10, 11);
  const dimSeventh = seventh === undefined && third === 3 && fifth === 6 && ivs.includes(9);
  return [["R", 0], ["3", third], ["5", fifth], ["7", dimSeventh ? 9 : seventh]].filter(([, iv]) => iv != null)
    .map(([role, iv]) => ({ role, pc: mod12(ch.root.pc + iv) }));
}

/**
 * keysHolding(chord, { scales }) → [entry]
 * chord: a symbol or a parseChord result. entry:
 *   { kind: "seven" | "symmetric", tonic, scale, keyName, degree, roman | null, degreeName | null, mode,
 *     pcs (step order from the tonic), modeIvs (from the chord root), keyIvs (from the tonic), rootSpelled }
 * Seven-note keys first (major, harmonic minor, melodic minor; tonics in fifths order of KEYS), then the symmetric ones.
 */
export function keysHolding(chord, { scales = [...SEVEN, ...SYMMETRIC] } = {}) {
  const ch = typeof chord === "string" ? parseChord(chord) : chord;
  const want = [...new Set(ch.pcs.map(mod12))];
  const out = [];
  for (const scale of scales.filter((s) => SEVEN.includes(s))) {
    for (const tonic of tonicsOf(scale)) {
      const notes = scaleNotes(tonic, scale), pcs = notes.map((n) => n.pc);
      if (!want.every((p) => pcs.includes(p))) continue;
      const degree = pcs.indexOf(ch.root.pc);
      const modeIvs = pcs.map((_, i) => mod12(pcs[(degree + i) % 7] - ch.root.pc));
      out.push({ kind: "seven", tonic, scale, keyName: `${tonic} ${SCALE_NAMES[scale]}`, degree,
        roman: grammarRoman({ degree, rootPc: ch.root.pc, tones: rolesOf(ch, modeIvs[2]) }), degreeName: null,
        mode: `${ch.root.name} ${MODES[scale][degree]}`, pcs, modeIvs, keyIvs: pcs.map((p) => mod12(p - pcs[0])),
        rootSpelled: notes[degree].name });
    }
  }
  const seen = new Map();   // one entry per pitch-class set, across both diminished readings: they are one key
  for (const id of scales.filter((s) => SYMMETRIC.includes(s))) {
    for (const tonic of COLLECTION_KEYS) {
      const coll = collection({ key: tonic, id }), pcs = coll.notes.map((n) => n.pc);
      if (!want.every((p) => pcs.includes(p))) continue;
      const set = [...pcs].sort((a, b) => a - b).join(",");
      const onRoot = pcOf(tonic) === ch.root.pc;
      if (seen.has(set) && (!onRoot || seen.get(set).onRoot)) continue;
      const degree = pcs.indexOf(ch.root.pc), N = pcs.length;
      seen.set(set, { kind: "symmetric", tonic, scale: id, keyName: `${tonic} ${SCALE_NAMES[id]}`, degree,
        roman: null, degreeName: coll.notes[degree].degName, mode: `${ch.root.name} ${SCALE_NAMES[id]}`, pcs,
        modeIvs: pcs.map((_, i) => mod12(pcs[(degree + i) % N] - ch.root.pc)), keyIvs: pcs.map((p) => mod12(p - pcs[0])),
        rootSpelled: coll.notes[degree].name, onRoot });
    }
  }
  out.push(...[...seen.values()].map(({ onRoot, ...e }) => e));
  return out;
}

/**
 * scalesHolding(pcs, { scales }) → [{ kind, tonic, scale, keyName, pcs }]
 * THE SCALES THAT HOLD A SPAN (Daniel 2026-12-20: "the scales inside of which that set of chords sits"): every key —
 * seven-note first, then each symmetric set once — whose notes include every pitch class given. Fewer tones (a shell
 * leaves out the 5) open more scales; a minor ii–V–i usually opens none.
 */
export function scalesHolding(pcs, { scales = [...SEVEN, ...SYMMETRIC] } = {}) {
  const want = [...new Set(pcs.map(mod12))], out = [], seen = new Set();
  for (const scale of scales.filter((s) => SEVEN.includes(s)))
    for (const tonic of tonicsOf(scale)) {
      const kp = scaleNotes(tonic, scale).map((n) => n.pc);
      if (want.every((p) => kp.includes(p))) out.push({ kind: "seven", tonic, scale, keyName: `${tonic} ${SCALE_NAMES[scale]}`, pcs: kp });
    }
  for (const id of scales.filter((s) => SYMMETRIC.includes(s)))
    for (const tonic of COLLECTION_KEYS) {
      const kp = collection({ key: tonic, id }).notes.map((n) => n.pc), set = [...kp].sort((a, b) => a - b).join(",");
      if (seen.has(set) || !want.every((p) => kp.includes(p))) continue;
      seen.add(set); out.push({ kind: "symmetric", tonic, scale: id, keyName: `${tonic} ${SCALE_NAMES[id]}`, pcs: kp });
    }
  return out;
}

/** the label and family a pitch class wears in a key entry: against the chord root (the mode) or the tonic (the key) */
export function readIn(entry, pc, against = "chord") {
  if (against === "key") return readAgainst(entry.pcs[0], pc, entry.kind === "seven" ? entry.keyIvs : null);
  return readAgainst(entry.pcs[entry.degree], pc, entry.kind === "seven" ? entry.modeIvs : null);
}

/** a symbol over its bass: a bass other than the root is written as a slash, on the letter of its role above the root */
function slashed(name, rootName, bassPc) {
  const rootPc = pcOf(rootName);
  if (bassPc == null || mod12(bassPc) === rootPc) return name;
  // the letter is the one the name itself gives the tone: a 6 is A in C (B𝄫 only in C°7), a ♭13 is A♭ and a ♯5 G♯
  const iv = mod12(bassPc - rootPc), says = (x) => name.includes(x);
  const role = iv === 3 && says("#9") ? 9 : [3, 4].includes(iv) ? 3 : iv === 6 && says("#11") ? 11 : iv === 8 && !says("#5") && !says("aug") ? 13
    : [6, 7, 8].includes(iv) ? 5 : iv === 9 && !says("dim7") ? 13 : [9, 10, 11].includes(iv) ? 7 : [1, 2].includes(iv) ? 9 : 11;
  return `${name}/${spellRole(rootName, role, bassPc)}`;
}

/**
 * nameStack(rootName, pcs, bassPc?) → symbol | null
 * A stack of tones over a chord root, NAMED BY READ-BACK: reference.mjs's compositeOver assembles a suffix from degree
 * rules and keeps it only if parseChord reproduces the exact pitch-class set (chord.mjs stays the one vocabulary owner).
 * A bass other than the root is written as a slash, spelled on the letter of its role above the root. null = honestly
 * unnamed — the stack is still drawn, it just has no symbol.
 */
export function nameStack(rootName, pcs, bassPc = null) {
  const rootPc = pcOf(rootName);
  if (!pcs.map(mod12).includes(rootPc)) throw new Error(`nameStack: the stack has no ${rootName} in it`);
  const { name } = compositeOver(field({ key: rootName, scale: "major" }), 0, pcs);
  if (!name) return null;
  return slashed(name, rootName, bassPc);
}

/** the suffix that says every tone of a stack, slot by slot, for the stacks compositeOver has no name for: the third (or its
 *  suspension), the seventh with the natural extensions stacked on it, the fifth, then each other tone as the add or the
 *  alteration it is, and the slots left out (no3, no5) */
function spellOut(rel) {
  const has = (iv) => rel.includes(iv), said = new Set([0]), say = (...ivs) => ivs.forEach((iv) => said.add(iv));
  const minor = has(3) && !has(4), third = has(4) || has(3), flat7 = has(10), maj7 = has(11), dim = minor && has(6) && !has(7);
  const sus = third ? "" : has(5) && !maj7 ? "sus4" : has(2) && !flat7 && !maj7 ? "sus2" : "";
  let q;
  say(minor ? 3 : 4);
  if (dim && flat7) { q = "m7b5"; say(10, 6); }
  else if (dim && maj7) { q = "mMaj7b5"; say(11, 6); }
  else if (dim) { q = has(9) ? "dim7" : "dim"; say(6, 9); }
  else if (minor && maj7) { q = "mMaj7"; say(11); }
  else if (flat7 || maj7) {
    const top = has(2) && has(9) ? "13" : has(2) && has(5) && third ? "11" : has(2) ? "9" : "7";
    q = (minor ? "m" : maj7 ? "maj" : "") + top + sus;
    say(flat7 ? 10 : 11); if (top !== "7") say(2); if (top === "13") say(9); if (top === "11") say(5); if (sus) say(5);
  } else if (sus) { q = sus; say(sus === "sus4" ? 5 : 2); }
  else if (has(9)) { q = minor ? "m6" : "6"; say(9); }
  else q = minor ? "m" : "";
  const fifth = has(7) || said.has(6) || has(6) || (has(8) && !minor && third);
  if (has(7)) say(7);
  else if (has(6) && !said.has(6)) { q += "b5"; say(6); }
  else if (has(8) && !minor && third && !said.has(6)) { q = q ? q + "#5" : "aug"; say(8); }
  const rest = [[1, "b9"], [2, "add9"], [3, "#9"], [5, "add11"], [6, "#11"], [8, "b13"], [9, "add13"]];
  if (!q) rest.sort(([, a], [, b]) => b.startsWith("add") - a.startsWith("add"));   // Cadd9b9: an accidental never follows the root's letter
  for (const [iv, x] of rest)
    if (has(iv) && !said.has(iv)) q += x;
  const out = (third || sus ? "" : "no3") + (fifth ? "" : "no5");
  // a triad with nothing but an alteration: C(b9), since Cb9 is a ninth chord on C♭. With a slot left out, that leads: Cno5b9
  return !/^[b#]/.test(q) ? q + out : out ? out + q : q.replace(/^([b#]\d+)/, "($1)");
}

/**
 * nameNotes(rootName, pcs, bassPc?) → { symbol, unsaid } | null
 * THE NAME OF ANY STACK of two tones or more (Daniel 2026-12-22: "the chord names stayed the same despite my changing the
 * chords"): nameStack's where it has one, else spelled out tone by tone and, like it, kept only when parseChord reads back
 * exactly these notes. No chord symbol holds both sevenths, so of the two the ♭7 is named and the 7 is returned in
 * `unsaid` for the page to say. null: a lone root, which is a chord still being placed.
 */
export function nameNotes(rootName, pcs, bassPc = null) {
  const root = pcOf(rootName), plain = nameStack(rootName, pcs, bassPc);
  const rel = [...new Set(pcs.map((p) => mod12(p - root)))].sort((a, b) => a - b), has = (iv) => rel.includes(iv);
  // no third and no 5: nothing to be augmented, so the tone above is the ♭13 the neck calls it (A9♭13, not A9♯5)
  if (plain && !(has(8) && ![3, 4, 6, 7].some(has))) return { symbol: plain, unsaid: [] };
  if (rel.length < 2) return null;
  if (rel.includes(10) && rel.includes(11)) {
    const less = pcs.filter((p) => mod12(p - root) !== 11), bass = bassPc != null && mod12(bassPc - root) === 11 ? null : bassPc;
    return { symbol: nameNotes(rootName, less, bass).symbol, unsaid: [mod12(root + 11)] };
  }
  const symbol = rootName + spellOut(rel), got = parseChord(symbol).pcs.map((p) => mod12(p - root)).sort((a, b) => a - b);
  if (got.join() !== rel.join()) throw new Error(`nameNotes: ${symbol} reads back as ${got}, not ${rel}`);
  return { symbol: slashed(symbol, rootName, bassPc), unsaid: [] };
}

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const fail = (m) => { throw new Error("key-finder: " + m); };
  // the plan's worked case: a B♭ triad lives in seven seven-note keys, and F major reads it as Lydian
  const bb = keysHolding("Bb", { scales: SEVEN });
  if (bb.length !== 7) fail(`a B♭ triad should live in 7 seven-note keys, found ${bb.length}`);
  const inF = bb.find((k) => k.tonic === "F" && k.scale === "major");
  if (!inF || inF.roman !== "IV" || inF.mode !== "Bb Lydian") fail("B♭ in F major is IV, B♭ Lydian");
  if (readIn(inF, pcOf("E")).label !== "♯4") fail("E against B♭ in F major is the ♯4");
  if (readIn(inF, pcOf("E"), "key").label !== "7") fail("E against F is the 7");
  // adding a tone narrows the list: B♭maj7 is in three
  if (keysHolding("Bbmaj7", { scales: SEVEN }).length !== 3) fail("B♭maj7 lives in three seven-note keys");
  // the symmetric ones: C7 in C half–whole (degree R); C+ in one whole-tone key; Cdim7 in both diminished readings
  const c7 = keysHolding("C7", { scales: SYMMETRIC });
  if (c7.length !== 1 || c7[0].scale !== "octatonic-hw" || c7[0].tonic !== "C" || c7[0].degreeName !== "R") fail("C7 is in C half–whole, on R");
  if (keysHolding("Caug", { scales: ["whole-tone"] }).length !== 1) fail("an augmented triad is in one whole-tone set");
  const dim = keysHolding("Cdim7", { scales: SYMMETRIC });
  if (dim.length !== 2) fail(`C°7 is in two diminished sets, found ${dim.length}`);
  // read-back naming: B♭ + A = B♭maj7; + C = B♭maj9; over its third = B♭/D
  const P = (xs) => xs.map(pcOf);
  if (nameStack("Bb", P(["Bb", "D", "F", "A"])) !== "Bbmaj7") fail("B♭ D F A reads back as B♭maj7");
  if (nameStack("Bb", P(["Bb", "D", "F", "A", "C"])) !== "Bbmaj9") fail("B♭ D F A C reads back as B♭maj9");
  if (nameStack("Bb", P(["Bb", "D", "F"]), pcOf("D")) !== "Bb/D") fail("B♭ over D is B♭/D");
  // Daniel's two chords (2026-12-22): C with 3 7 9 13 and no 5, A with 2 5 ♭7 ♭13 and no 3
  if (nameNotes("C", P(["C", "E", "A", "D", "B"])).symbol !== "Cmaj13no5") fail("C E B D A is Cmaj13 without its 5");
  if (nameNotes("A", P(["A", "B", "E", "F", "G"]), pcOf("G")).symbol !== "A9b13no3/G") fail("A B E F G over G is A9♭13 without its 3");
  const vi = keysHolding({ root: { name: "A", pc: 9 }, pcs: P(["G", "B", "E", "F", "A"]), intervals: [10, 2, 7, 8, 0] }).find((x) => x.keyName === "C major");
  if (!vi || vi.roman !== "vi7") fail("a chord on A with no 3 is vi7 in C major");
  // the scales that hold a span (the mockup Daniel approved): I–vi–ii–V in C → C major alone; Dm7 G7 full → C major and
  // C melodic minor; as shells (no 5ths) → also C harmonic minor; the minor ii–V–i in C → none
  const sh = (syms) => scalesHolding(syms.flatMap((x) => (Array.isArray(x) ? x.map(pcOf) : parseChord(x).pcs))).map((k) => k.keyName).join(", ");
  if (sh(["Cmaj7", "Am7", "Dm7", "G7"]) !== "C major") fail(`I–vi–ii–V in C sits in C major alone, found ${sh(["Cmaj7", "Am7", "Dm7", "G7"])}`);
  if (sh(["Dm7", "G7"]) !== "C major, C melodic minor") fail(`Dm7 G7 sits in C major and C melodic minor, found ${sh(["Dm7", "G7"])}`);
  if (sh([["D", "F", "C"], ["G", "B", "F"]]) !== "C major, C harmonic minor, C melodic minor") fail(`the shell ii–V sits in three, found ${sh([["D", "F", "C"], ["G", "B", "F"]])}`);
  if (sh(["Dm7b5", "G7", "Cm7"]) !== "") fail(`no one scale holds the minor ii–V–i, found ${sh(["Dm7b5", "G7", "Cm7"])}`);
  // every entry, every chord tone is in the key
  for (const sym of ["Bb", "Bbmaj7", "C7", "Dm7b5", "Ebm", "F#", "Cdim7", "Caug"])
    for (const k of keysHolding(sym))
      if (!parseChord(sym).pcs.every((p) => k.pcs.includes(mod12(p)))) fail(`${sym} in ${k.keyName}: a tone left the key`);
}
