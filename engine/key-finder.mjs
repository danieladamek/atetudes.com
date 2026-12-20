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

/** the chord's tones with roles, for grammarRoman: R, then the third, fifth and seventh read off the intervals */
function rolesOf(ch) {
  // a major sixth is the seventh only of a diminished seventh chord (its 𝄫7); over any other triad it is the 6, not a 7
  const ivs = ch.intervals.map(mod12), dimSeventh = ivs.includes(3) && ivs.includes(6) && !ivs.includes(10) && !ivs.includes(11);
  const role = (iv) => (iv === 0 ? "R" : [3, 4].includes(iv) ? "3" : [6, 7, 8].includes(iv) ? "5" : [10, 11].includes(iv) || (iv === 9 && dimSeventh) ? "7" : null);
  return ch.intervals.map((x) => ({ role: role(mod12(x)), pc: mod12(ch.root.pc + x) })).filter((t) => t.role);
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
        roman: grammarRoman({ degree, rootPc: ch.root.pc, tones: rolesOf(ch) }), degreeName: null,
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
  if (bassPc == null || mod12(bassPc) === rootPc) return name;
  const iv = mod12(bassPc - rootPc), role = [3, 4].includes(iv) ? 3 : [6, 7, 8].includes(iv) ? 5 : [9, 10, 11].includes(iv) ? 7
    : [1, 2].includes(iv) ? 9 : 11;
  return `${name}/${spellRole(rootName, role, bassPc)}`;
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
