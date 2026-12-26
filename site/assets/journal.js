/* journal.js — your journal, first on the Slog. WRITTEN BY tools/slog_journal.mjs from hub/journal-box.mjs: never edit this file. */
(() => {
"use strict";
/* ===== engine/chord.mjs ===== */
const __m_engine_chord_mjs = (() => {
/* chord.mjs — the shared chord-symbol parser.
 *
 * Pure function: chord symbol string → structured chord. No DOM, no state.
 * Built once for Triadetudes' break-down mode (roadmap §3.1) and the .atchart.md
 * format (Substitute Teacher PRD §3) — the single largest piece of shared code
 * in the family, per the family note.
 *
 * Doctrine: every quality is a NAMED RULE deriving an interval set from pitch-class
 * math; the module asserts structural sanity of every rule at load (root present,
 * ascending, unique). Nothing is hand-placed per chord.
 */

// ---------- pitch-class primitives (mirrors the shipped Triadetudes core) ----------

const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function accOf(name) {
  let a = 0;
  for (const ch of name.slice(1)) a += ch === "#" ? 1 : ch === "b" ? -1 : 0;
  return a;
}

function pcOf(name) {
  return (((LETTER_PC[name[0]] + accOf(name)) % 12) + 12) % 12;
}

const mod12 = (n) => ((n % 12) + 12) % 12;

// ---------- named quality rules ----------
// Base triads + seventh/sixth structures as interval sets from the root.
// deg maps chord-degree → interval so alterations are transforms, not new tables.

const DEG = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 14, 11: 17, 13: 21 };

const TRIADS = {
  maj: [DEG[1], DEG[3], DEG[5]],
  min: [DEG[1], DEG[3] - 1, DEG[5]],
  dim: [DEG[1], DEG[3] - 1, DEG[5] - 1],
  aug: [DEG[1], DEG[3], DEG[5] + 1],
  sus4: [DEG[1], DEG[4], DEG[5]],
  sus2: [DEG[1], DEG[2], DEG[5]],
};

// seventh-family rules: triad + the named seventh/sixth
const SEVENTHS = {
  maj7: { triad: "maj", add: DEG[7] },
  7: { triad: "maj", add: DEG[7] - 1 },
  m7: { triad: "min", add: DEG[7] - 1 },
  m7b5: { triad: "dim", add: DEG[7] - 1 },
  dim7: { triad: "dim", add: DEG[7] - 2 },
  mMaj7: { triad: "min", add: DEG[7] },
  6: { triad: "maj", add: DEG[6] },
  m6: { triad: "min", add: DEG[6] },
  "7sus4": { triad: "sus4", add: DEG[7] - 1 },
};

// extension degrees stack on top of a seventh structure
const EXT_DEGREES = { 9: DEG[9], 11: DEG[11], 13: DEG[13] };

// ---------- load-time structural assertions (golden rule 1, site form) ----------

function assertRule(name, ivs) {
  if (ivs[0] !== 0) throw new Error(`rule ${name}: no root`);
  for (let i = 1; i < ivs.length; i++)
    if (ivs[i] <= ivs[i - 1]) throw new Error(`rule ${name}: not ascending`);
  if (new Set(ivs.map(mod12)).size !== ivs.length)
    throw new Error(`rule ${name}: duplicate pitch class`);
}
for (const [n, ivs] of Object.entries(TRIADS)) assertRule(n, ivs);
for (const [n, r] of Object.entries(SEVENTHS))
  assertRule(n, [...TRIADS[r.triad], r.add]);

// ---------- tokenizer ----------

const ROOT_RE = /^([A-G])(#{1,2}|b{1,2})?/;

const QUALITY_TOKENS = [
  // order matters: longest / most specific first
  ["maj13", { seventh: "maj7", exts: [9, 13] }],
  ["maj11", { seventh: "maj7", exts: [9, 11] }],
  ["maj9", { seventh: "maj7", exts: [9] }],
  ["maj7", { seventh: "maj7" }],
  ["Δ7", { seventh: "maj7" }],
  ["Δ", { seventh: "maj7" }],
  ["mMaj7", { seventh: "mMaj7" }],
  ["mM7", { seventh: "mMaj7" }],
  ["minMaj7", { seventh: "mMaj7" }],
  ["m13", { seventh: "m7", exts: [9, 13] }],
  ["m11", { seventh: "m7", exts: [9, 11] }],
  ["m9", { seventh: "m7", exts: [9] }],
  ["m7b5", { seventh: "m7b5" }],
  ["ø7", { seventh: "m7b5" }],
  ["ø", { seventh: "m7b5" }],
  ["m7", { seventh: "m7" }],
  ["m6", { seventh: "m6" }],
  ["min7", { seventh: "m7" }],
  ["min", { triad: "min" }],
  ["m", { triad: "min" }],
  ["-7", { seventh: "m7" }],
  ["-", { triad: "min" }],
  ["dim7", { seventh: "dim7" }],
  ["°7", { seventh: "dim7" }],
  ["o7", { seventh: "dim7" }],
  ["dim", { triad: "dim" }],
  ["°", { triad: "dim" }],
  ["aug", { triad: "aug" }],
  ["+", { triad: "aug" }],
  ["13sus4", { seventh: "7sus4", exts: [9, 13] }],
  ["9sus4", { seventh: "7sus4", exts: [9] }],
  ["7sus4", { seventh: "7sus4" }],
  ["7sus", { seventh: "7sus4" }],
  ["sus4", { triad: "sus4" }],
  ["sus2", { triad: "sus2" }],
  ["sus", { triad: "sus4" }],
  ["13", { seventh: "7", exts: [9, 13] }],
  ["11", { seventh: "7", exts: [9, 11] }],
  ["9", { seventh: "7", exts: [9] }],
  ["7", { seventh: "7" }],
  ["6", { seventh: "6" }],
];

const ALTER_RE = /^(b5|#5|b9|#9|#11|b13|alt|add9|add11|add13|no3|no5)/;

// the named rule for "alt": b9 #9 #5 over a dominant — the tritone-sub hearing
const ALT_SET = ["b9", "#9", "#5"];

const ALTER_APPLY = {
  b5: (ivs) => replaceDeg(ivs, DEG[5], DEG[5] - 1),
  "#5": (ivs) => replaceDeg(ivs, DEG[5], DEG[5] + 1),
  b9: (ivs) => addIv(ivs, DEG[9] - 1),
  "#9": (ivs) => addIv(ivs, DEG[9] + 1),
  "#11": (ivs) => addIv(ivs, DEG[11] + 1),
  b13: (ivs) => addIv(ivs, DEG[13] - 1),
  add9: (ivs) => addIv(ivs, DEG[9]),
  add11: (ivs) => addIv(ivs, DEG[11]),
  add13: (ivs) => addIv(ivs, DEG[13]),
  no3: (ivs) => ivs.filter((iv) => mod12(iv) !== 4 && mod12(iv) !== 3),
  no5: (ivs) => ivs.filter((iv) => mod12(iv) !== 7),
};

function replaceDeg(ivs, from, to) {
  return ivs.map((iv) => (iv === from ? to : iv));
}
function addIv(ivs, iv) {
  return ivs.includes(iv) ? ivs : [...ivs, iv];
}

// ---------- the parser ----------

/**
 * parseChord("Dm7") →
 * { input, root:{name,pc}, bass:{name,pc}|null, triad:"min", seventh:"m7"|null,
 *   extensions:[9,...], alterations:["b9",...], intervals:[0,3,7,10], pcs:[2,5,9,0],
 *   symbol: canonical re-spelling }
 * Throws on unparseable input (callers present the message; bad user text is data,
 * not a crash — see ST PRD §8.2).
 */
function parseChord(input) {
  if (typeof input !== "string") throw new Error("chord symbol must be a string");
  const src = input.trim();
  if (!src) throw new Error("empty chord symbol");

  // slash bass: split on the LAST slash whose right side parses as a note
  let head = src,
    bassName = null;
  const slash = src.lastIndexOf("/");
  if (slash > 0) {
    const right = src.slice(slash + 1).trim();
    if (ROOT_RE.test(right) && right.replace(ROOT_RE, "") === "") {
      head = src.slice(0, slash).trim();
      bassName = right;
    }
  }

  const rm = head.match(ROOT_RE);
  if (!rm) throw new Error(`no root in "${input}"`);
  const rootName = rm[1] + (rm[2] || "");
  let rest = head.slice(rm[0].length);

  /* "+M7" — the tetrad payload's spelling of the augmented-major seventh
   * (harmonic and melodic minor's III). A SPELLING ALIAS, not a chord rule:
   * the structure [0,4,8,11] already lives in the maj7 rule + the #5 transform,
   * and this rewrite routes the spelling through both. No new interval data —
   * a second home for that fact is the defect this project keeps finding
   * (260819.6; the gap was pinned in tetrad-voicings.test.mjs from 260817.1). */
  if (rest.startsWith("+M7")) rest = "maj7#5" + rest.slice(3);

  // quality token (longest match wins by table order)
  let triad = "maj",
    seventh = null,
    exts = [];
  for (const [tok, spec] of QUALITY_TOKENS) {
    if (rest.startsWith(tok)) {
      // "m" must not swallow the m of "maj" (table order already guards; belt+braces)
      rest = rest.slice(tok.length);
      if (spec.seventh) {
        seventh = spec.seventh;
        triad = SEVENTHS[seventh].triad;
      } else triad = spec.triad;
      exts = [...(spec.exts || [])];
      break;
    }
  }

  // alterations, in written order; parens transparent
  const alterations = [];
  let guard = 0;
  while (rest.length) {
    if (++guard > 12) throw new Error(`unparseable tail "${rest}" in "${input}"`);
    if (rest[0] === "(" || rest[0] === ")" || rest[0] === " ") {
      rest = rest.slice(1);
      continue;
    }
    const am = rest.match(ALTER_RE);
    if (!am) throw new Error(`unrecognized "${rest}" in "${input}"`);
    alterations.push(am[1]);
    rest = rest.slice(am[1].length);
  }

  // "alt" expands to the named rule, and implies a plain dominant if none given
  let alts = alterations.flatMap((a) => (a === "alt" ? ALT_SET : [a]));
  if (alterations.includes("alt") && !seventh) {
    seventh = "7";
    triad = "maj";
  }

  // derive intervals: triad → seventh add → extensions → alteration transforms
  let intervals = [...TRIADS[triad]];
  if (seventh) intervals = [...TRIADS[SEVENTHS[seventh].triad], SEVENTHS[seventh].add];
  for (const e of exts) intervals = addIv(intervals, EXT_DEGREES[e]);
  for (const a of alts) {
    const fn = ALTER_APPLY[a];
    if (!fn) throw new Error(`no rule for alteration "${a}"`);
    intervals = fn(intervals);
  }
  intervals = [...intervals].sort((a, b) => a - b);

  // structural assertions on the derived result — never ship an unasserted chord
  if (intervals[0] !== 0 && !alterations.includes("no3"))
    if (!intervals.includes(0)) throw new Error(`derived chord lost its root: "${input}"`);
  const pcs = intervals.map((iv) => mod12(pcOf(rootName) + iv));
  if (new Set(pcs).size !== pcs.length)
    throw new Error(`derived duplicate pitch class in "${input}"`);

  return {
    input: src,
    root: { name: rootName, pc: pcOf(rootName) },
    bass: bassName ? { name: bassName, pc: pcOf(bassName) } : null,
    triad,
    seventh,
    extensions: exts,
    alterations,
    intervals,
    pcs,
    symbol: canonicalSymbol(rootName, triad, seventh, exts, alterations, bassName),
  };
}

// ---------- canonical re-spelling (the serializer's half of round-trip) ----------

function canonicalSymbol(root, triad, seventh, exts, alterations, bass) {
  let q;
  const top = exts.length ? Math.max(...exts) : null;
  if (seventh === "maj7") q = top ? `maj${top}` : "maj7";
  else if (seventh === "7") q = top ? String(top) : "7";
  else if (seventh === "m7") q = top ? `m${top}` : "m7";
  else if (seventh === "m7b5") q = "m7b5";
  else if (seventh === "dim7") q = "dim7";
  else if (seventh === "mMaj7") q = "mMaj7";
  else if (seventh === "6") q = "6";
  else if (seventh === "m6") q = "m6";
  else if (seventh === "7sus4") q = top ? `${top}sus4` : "7sus4";
  else
    q = { maj: "", min: "m", dim: "dim", aug: "aug", sus4: "sus4", sus2: "sus2" }[triad];
  const alt = alterations.filter((a) => a !== "alt").join("");
  const altTag = alterations.includes("alt") ? "alt" : alt;
  return root + q + altTag + (bass ? "/" + bass : "");
}

// ---------- roman-numeral tokens (parsed, not resolved — resolution needs a key) ----------

const ROMAN_RE = /^(b|#)?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(°|o|ø|\+)?(maj7|m7b5|7|maj9|9|6)?$/;
const ROMAN_DEG = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };

/** parseRoman("iim7") → {degree:1, lowered:false, caseQuality:"min", seventh:"m7"} or null */
function parseRoman(tok) {
  const m = tok.trim().match(ROMAN_RE);
  if (!m) return null;
  const numeral = m[2];
  const lower = numeral === numeral.toLowerCase();
  let caseQuality = lower ? "min" : "maj";
  if (m[3] === "°" || m[3] === "o") caseQuality = "dim";
  if (m[3] === "ø") caseQuality = "dim";
  if (m[3] === "+") caseQuality = "aug";
  return {
    degree: ROMAN_DEG[numeral.toLowerCase()],
    accidental: m[1] === "b" ? -1 : m[1] === "#" ? 1 : 0,
    caseQuality,
    halfDim: m[3] === "ø",
    seventh: m[4] || null,
  };
}

// ---------- roman-numeral RESOLUTION (needs a key — the consumer's half) ----------
// Triadetudes v0.6 break-down mode resolves "ii7 V7 Imaj7" against the étude's
// selected key and scale. Scale steps are named rules asserted at load, exactly
// like the quality rules above; the resolved symbol is re-parsed by parseChord,
// so every resolution passes the parser's own structural assertions.

const SCALE_LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

const SCALE_STEPS = {
  major: [2, 2, 1, 2, 2, 2, 1],
  harm: [2, 1, 2, 2, 1, 3, 1],
  mel: [2, 1, 2, 2, 2, 2, 1],
};
for (const [n, steps] of Object.entries(SCALE_STEPS)) {
  if (steps.length !== 7) throw new Error(`scale ${n}: needs 7 steps`);
  if (steps.reduce((a, b) => a + b, 0) !== 12)
    throw new Error(`scale ${n}: steps must sum to an octave`);
}

/** scaleNotes("Eb","major") → 7 spelled degrees [{name,pc},…] — one per letter */
function scaleNotes(tonic, scaleType = "major") {
  const steps = SCALE_STEPS[scaleType];
  if (!steps) throw new Error(`unknown scale type "${scaleType}"`);
  let idx = SCALE_LETTERS.indexOf(tonic[0]);
  if (idx < 0) throw new Error(`bad tonic "${tonic}"`);
  const notes = [{ name: tonic, pc: pcOf(tonic) }];
  for (let i = 0; i < 6; i++) {
    idx = (idx + 1) % 7;
    const L = SCALE_LETTERS[idx];
    const target = mod12(notes[notes.length - 1].pc + steps[i]);
    let alt = (target - LETTER_PC[L]) % 12;
    if (alt > 6) alt -= 12;
    if (alt < -6) alt += 12;
    notes.push({
      name: L + (alt === 1 ? "#" : alt === 2 ? "##" : alt === -1 ? "b" : alt === -2 ? "bb" : ""),
      pc: target,
    });
  }
  return notes;
}

// the numeral's case and figures name the quality — the user's numeral wins
// over the key's diatonic default ("iv" in major is a borrowed minor chord)
function romanQualitySuffix(r) {
  if (r.seventh === "maj7") return r.caseQuality === "min" ? "mMaj7" : "maj7";
  if (r.seventh === "maj9") return r.caseQuality === "min" ? "mMaj7" : "maj9";
  if (r.seventh === "7")
    return r.halfDim ? "m7b5"
      : r.caseQuality === "dim" ? "dim7"
      : r.caseQuality === "min" ? "m7"
      : r.caseQuality === "aug" ? "7#5"
      : "7";
  if (r.seventh === "9") return r.halfDim ? "m7b5" : r.caseQuality === "min" ? "m9" : "9";
  if (r.seventh === "6") return r.caseQuality === "min" ? "m6" : "6";
  if (r.halfDim) return "m7b5"; // ø with no figure still implies the seventh
  return { maj: "", min: "m", dim: "dim", aug: "aug" }[r.caseQuality];
}

/**
 * resolveRoman("ii7","C") → { symbol:"Dm7", parsed:<parseChord result> }.
 * Returns null when the token is not a roman numeral (callers then try
 * parseChord directly). The degree comes from the key's spelled scale; a
 * leading b/# bends the spelled note, not the pitch class table (bVII in
 * Eb major is Db, not C#).
 */
/**
 * THE CHROMATIC SPELLER — RULE C (260923, night 31; ruled, replacing the binary
 * this header posed on 260920 and 260921 — BOTH of its readings were wrong).
 *
 *   chromaticSpeller("F", "major") → (midi) => { name, oct }
 *
 * THE LAW. A chromatic pitch class is spelled as the alteration of whichever
 * DIATONIC NEIGHBOUR requires the FEWEST accidentals. Ties go to the NEARER
 * neighbour. Remaining ties go to the parent collection's direction — and the
 * parent collection is the RELATIVE MAJOR for `harm` and `mel` (the scale's own
 * degree index 2: scaleNotes(key, scaleType)[2] — C harm → E♭ → E♭ major) and
 * the tonic's own for `major`. Derived, never tabled; no fourth SCALE_STEPS
 * entry, which would put a fourth scale in the app's selector as a side effect.
 *
 * WHY THE OLD LAW WAS WRONG — read this before "restoring" it. The retired law
 * was "keep the letter, move the accidental". That is resolveRoman's law, and
 * it is correct THERE: a roman numeral names a DEGREE, and ♭II of D♭ is always
 * the letter above the tonic — it has a letter because it has a degree.
 * chromaticSpeller names a PITCH CLASS WITH NO DEGREE. CR-1, ratified: "a
 * chromatic note is never a member of the field." No membership, no degree,
 * no letter to keep. Importing resolveRoman's law into the speller was a
 * category error, and it cost double accidentals in every minor key: measured
 * 260923 over the app's 12 keys × 3 scales × 12 pitch classes (432 spellings),
 * the parallel-major reading spelled 55 doubles, the relative-major reading
 * 56, and rule C ONE (D♭ harmonic minor). resolveRoman itself is untouched.
 *
 * THIS IS NOT A RETURN TO THE RETIRED COPIES' BUG. Those drew a WRONG PITCH
 * (D♭ major's pc 2 as "Eb", a semitone off). Rule C preserves the pitch by
 * construction: every candidate is a neighbour plus or minus an exact semitone
 * count, and PITCH HONESTY is pinned over every key and scale.
 *
 * THE ±2 GUARD STAYS even though rule C makes it unreachable for the app's
 * twelve keys: a guard that never fires is cheap; removing it is how the next
 * wrong pitch ships.
 *
 * KNOWN LIMIT: C harmonic minor's pc 6 comes out G♭ where ♯4 would be commoner.
 * It is genuinely contextual — a raised fourth or a lowered fifth depends on the
 * harmony — and the speller has no harmony to consult. Said, not papered over.
 *
 * The written octave follows the LETTER (a Cb/Cbb sounds below its C; a B#/B##
 * above its B), which is why those two lines survive here verbatim.
 */
function chromaticSpeller(key, scaleType = "major") {
  const notes = scaleNotes(key, scaleType);
  const byPc = new Map(notes.map((n) => [n.pc, n.name]));
  // the parent collection: the relative major for harm and mel (degree index 2), the tonic's own for major
  const parentKey = scaleType === "major" ? key : notes[2].name;
  const parentFlat = scaleNotes(parentKey, "major").some((n) => n.name.includes("b"));
  const respell = (name, delta) => {
    const acc = accOf(name) + delta;
    if (Math.abs(acc) > 2)
      throw new Error(`spelling a chromatic note in ${key} ${scaleType} needs ${Math.abs(acc)} accidentals`);
    return name[0] + (acc > 0 ? "#".repeat(acc) : "b".repeat(-acc));
  };
  return (midi) => {
    const pc = mod12(midi);
    let name = byPc.get(pc);
    if (!name) {
      let dn = 1; while (!byPc.has(mod12(pc - dn))) dn++;   // the diatonic neighbour below, raised by dn
      let up = 1; while (!byPc.has(mod12(pc + up))) up++;   // the diatonic neighbour above, lowered by up
      const below = respell(byPc.get(mod12(pc - dn)), dn), above = respell(byPc.get(mod12(pc + up)), -up);
      const cost = (nm) => Math.abs(accOf(nm));
      if (cost(below) !== cost(above)) name = cost(below) < cost(above) ? below : above;   // fewest accidentals
      else if (dn !== up) name = dn < up ? below : above;                                     // then the nearer neighbour
      else name = parentFlat ? above : below;                                                 // then the parent's direction
    }
    let oct = Math.floor(midi / 12) - 1;
    if (name.startsWith("Cb")) oct += 1;
    if (name.startsWith("B#")) oct -= 1;
    return { name, oct };
  };
}

/** THE ALTERED DEGREE (Design Spec v1.4 §2.6, 260930): a non-diatonic note
 * wears the colour of the degree it ALTERS, and its interior is that degree
 * with its accidental — both read off the LETTER of the speller's answer.
 * Every chromatic pitch sits in a whole-tone gap and so neighbours TWO
 * degrees; rule C (night 31) already chose one, and the letter names it:
 * in C harmonic minor D♭ → D → the 2nd, G♭ → G → the 5th, B♭ → B → the 7th
 * (verified against the live speller, 260928). Derived, never tabled.
 * Returns { name, deg (0..6, the §2.1 family index), acc (the alteration
 * against the scale's OWN spelling of that degree), label ("b7", "#4", or
 * the plain degree when diatonic), chromatic }. */
/** THE CHORD SPELLS ITS OWN TONES (night 46, role A): the 7th of C7 is B♭ — the root's LETTER
 * stepped by the role (R 3 5 7 9 11 13 → 0 2 4 6 1 3 5 letters), the accidental read off the pitch
 * class against that letter's natural. Letters and pitch-class math, never a table; §2.6's "the
 * LETTER of its spelled name" for a chord-supplied tone is the chord's letter, not the key's. */
function spellRole(rootName, role, pc) {
  const STEPS = { R: 0, 3: 2, 5: 4, 7: 6, 9: 1, 11: 3, 13: 5 };
  const step = STEPS[String(role)];
  if (step === undefined) throw new Error(`spellRole: "${role}" is not a chord role`);
  const rootIdx = SCALE_LETTERS.indexOf(rootName[0]);
  if (rootIdx < 0) throw new Error(`spellRole: "${rootName}" has no letter`);
  const letter = SCALE_LETTERS[(rootIdx + step) % 7];
  const natural = [0, 2, 4, 5, 7, 9, 11][SCALE_LETTERS.indexOf(letter)];
  let acc = ((mod12(pc) - natural) % 12 + 12) % 12; if (acc > 6) acc -= 12;
  if (Math.abs(acc) > 2) throw new Error(`spellRole: the ${role} of ${rootName} would need ${Math.abs(acc)} accidentals`);
  return letter + (acc > 0 ? "#".repeat(acc) : "b".repeat(-acc));
}

function alteredDegree(key, scaleType = "major") {
  const spell = chromaticSpeller(key, scaleType);
  const notes = scaleNotes(key, scaleType);
  const major = scaleNotes(notes[0].name, "major");   // the accidental is read against the MAJOR degree — how a player names it (b7, #4, b2)
  const keyIdx = SCALE_LETTERS.indexOf(notes[0].name[0]);
  const scalePcs = new Set(notes.map((n) => n.pc));
  const DEG = ["R", "2", "3", "4", "5", "6", "7"];
  return (midi, spelled) => {   // `spelled` (night 46): a chord's own spelling of a member — the chord's letter outranks the key's speller
    const name = spelled || spell(midi).name;
    const deg = (SCALE_LETTERS.indexOf(name[0]) - keyIdx + 7) % 7;
    const acc = accOf(name) - accOf(major[deg].name);
    const chromatic = !scalePcs.has(mod12(midi));
    if (chromatic && accOf(name) === accOf(notes[deg].name))
      throw new Error(`alteredDegree: ${name} in ${key} ${scaleType} spells a scale degree yet is off the scale — the speller and the scale disagree`);
    // a diatonic interior is the family label the dots already wear; a chromatic one is the
    // altered degree with its accidental against major (E in C harmonic minor is "3": the major
    // third, a player's name for it; D♭ is "b2", G♭ "b5", B natural in F "#4")
    const label = chromatic ? (acc > 0 ? "#".repeat(acc) : "b".repeat(-acc)) + String(deg + 1) : DEG[deg];
    return { name, deg, acc, label, chromatic };
  };
}

function resolveRoman(tok, key, scaleType = "major") {
  const r = parseRoman(tok);
  if (!r) return null;
  const base = scaleNotes(key, scaleType)[r.degree];
  let name = base.name;
  if (r.accidental) {
    const acc = accOf(name) + r.accidental;
    if (Math.abs(acc) > 2)
      throw new Error(`"${tok}" in ${key}: spelling needs ${Math.abs(acc)} accidentals`);
    name = name[0] + (acc > 0 ? "#".repeat(acc) : "b".repeat(-acc));
  }
  const symbol = name + romanQualitySuffix(r);
  return { symbol, parsed: parseChord(symbol) };
}
return { LETTER_PC, accOf, pcOf, parseChord, parseRoman, SCALE_STEPS, scaleNotes, chromaticSpeller, spellRole, alteredDegree, resolveRoman };
})();
/* ===== engine/field.mjs ===== */
const __m_engine_field_mjs = (() => {
const { scaleNotes, SCALE_STEPS } = __m_engine_chord_mjs;
/* field.mjs — THE FIELD: a key, a scale, and a reference tone that re-roots it
 * (Multetudes child 1; multetudes-prd.md §2.1).
 *
 * The model this encodes, Daniel's: choose a key and the whole neck shows
 * every note of it; everything else is a NARROWING of that constant field. The
 * reference tone re-roots the collection — the same seven notes read against a
 * different centre, WHICH IS WHAT A MODE IS. The collection never changes;
 * only the reading does.
 *
 * THE TWO DEGREES, AND WHY BOTH EXIST. Every note the field offers carries
 *
 *   deg      its degree AGAINST THE REFERENCE — what colours and labels read.
 *            Under C Dorian (the B♭ collection re-rooted on C), C wears R.
 *   keyDeg   its index IN THE KEY'S SCALE — what chords and the bass read.
 *            The diatonic stack of thirds on a note is the same three or four
 *            pitches whatever the reference is; a chord builder that read
 *            `deg` would re-spell every chord when the user changed the mode.
 *
 * Conflating them is the bug this pair exists to prevent (the item's words),
 * and the pair is asserted apart at load and in engine/tests/field.test.mjs.
 *
 * WHAT IS DELEGATED: the seven spelled degrees come from engine/chord.mjs's
 * scaleNotes() — the letters climb one per degree, accidentals derived — and
 * are NOT re-derived here. The tuning is derived below from its named rule
 * and this is ITS ONE DECLARATION SITE (260920, night 26 item 1): until
 * tonight the tetrad sequence module stated the same six numbers as a literal
 * and the tests pinned the two equal — a pin that two copies agree keeps both
 * alive and turns a divergence into a test failure rather than an
 * impossibility. Now tetrad-sequence and every hub consumer import from here;
 * the test pins that exactly one declaration exists, so the class of defect
 * cannot return. (An alternate tuning will move through this one value.)
 *
 * Pure: no DOM, no audio, no app state. Load-time structural assertions.
 */

/** Standard tuning, DERIVED from the named rule rather than typed: string 6 is
 * E2 (midi 40), and each higher string sits a perfect fourth above the one
 * below it except string 2, which sits a major third above string 3 (G→B).
 *
 * THE DEFAULT, NOT THE TUNING (night 44, 261008 — alternate tunings, item 1).
 * The tuning is state on the field object: `fld.opens`, derived by opensOf()
 * from an optional `tuning` and asserted WELL-FORMED. This constant is what
 * an absent tuning means, and the reference the ±6 window is measured
 * against; nothing may read it as THE tuning (tuning.test.mjs greps for it). */
const OPEN_MIDI = (() => {
  const open = { 6: 40 };
  for (let s = 6; s > 1; s--) open[s - 1] = open[s] + (s === 3 ? 4 : 5);
  return open;
})();

const STRINGS = [6, 5, 4, 3, 2, 1];   // low → high, the six strings there are (§9: six, only)
const TUNING_RANGE = 6;                // ±6 semitones per string — Daniel's figure, three whole tones

/** WELL-FORMEDNESS, not identity (design note §6): six strings numbered 1..6
 * each present once; each open within ±6 semitones of its standard value;
 * strictly ascending in pitch 6 → 1 — no crossing, because slots are
 * pitch-ordered and a crossed tuning would change what every stored figure
 * means, silently (§4). DADGAD is legal; a swapped pair, a missing string
 * and a transposed digit are not — tuning.test.mjs proves all three. */
function assertOpens(opens) {
  if (!opens || typeof opens !== "object") throw new Error("field: a tuning is six open midis, one per string 1..6");
  const keys = Object.keys(opens).map(Number).sort((a, b) => a - b);
  if (keys.join() !== "1,2,3,4,5,6")
    throw new Error(`field: a tuning names six strings 1..6, each once — got ${keys.join(",") || "nothing"}`);
  for (const s of STRINGS) {
    if (!Number.isInteger(opens[s])) throw new Error(`field: string ${s}'s open midi is not an integer`);
    if (Math.abs(opens[s] - OPEN_MIDI[s]) > TUNING_RANGE)
      throw new Error(`field: string ${s} at midi ${opens[s]} is outside the ±${TUNING_RANGE} semitone window around standard (${OPEN_MIDI[s]})`);
  }
  for (let i = 1; i < STRINGS.length; i++)
    if (opens[STRINGS[i]] <= opens[STRINGS[i - 1]])
      throw new Error(`field: string ${STRINGS[i]} (midi ${opens[STRINGS[i]]}) does not ascend above string ${STRINGS[i - 1]} (midi ${opens[STRINGS[i - 1]]}) — a crossed tuning is refused`);
  return opens;
}

/** the opens a tuning names: `tuning` is a map from string number to a
 * semitone OFFSET from standard (§7's shape — `{6: -2}` reads "drop the
 * sixth"); absent strings are at standard; no tuning at all is standard. */
function opensOf(tuning) {
  const opens = {};
  for (const s of STRINGS) {
    const off = tuning && s in tuning ? tuning[s] : 0;
    if (!Number.isInteger(off)) throw new Error(`field: string ${s}'s tuning offset must be an integer number of semitones`);
    opens[s] = OPEN_MIDI[s] + off;
  }
  if (tuning) for (const k of Object.keys(tuning))
    if (!STRINGS.includes(Number(k))) throw new Error(`field: string ${k} is not a real string — a tuning names strings 1..6`);
  return assertOpens(opens);
}

/** The mode names, one per degree per scale — the brief §2.1's table, verbatim.
 * One name each where several are current; aliases are a decision, not a build
 * problem (the brief's words). Names are vocabulary, not derived musical fact —
 * what IS derived is everything the name is attached to. */
const MODES = {
  major: ["Ionian", "Dorian", "Phrygian", "Lydian", "Mixolydian", "Aeolian", "Locrian"],
  harm: ["Harmonic minor", "Locrian ♮6", "Ionian ♯5", "Dorian ♯4", "Phrygian dominant",
    "Lydian ♯2", "Altered ♭♭7"],
  mel: ["Melodic minor", "Dorian ♭2", "Lydian augmented", "Lydian dominant", "Mixolydian ♭6",
    "Locrian ♮2", "Altered"],
};

const mod7 = (n) => ((n % 7) + 7) % 7;
const mod12 = (n) => ((n % 12) + 12) % 12;

/** the degree a keyDeg wears against the reference — re-rooting as arithmetic */
const degAgainst = (keyDeg, ref) => mod7(keyDeg - ref);

/**
 * field({ key, scale, ref }) → the field value:
 *   notes     the seven spelled degrees, [{ name, pc }], indexed by keyDeg
 *   pcs       their pitch classes, same order
 *   ref       the reference degree (0..6; 0 = the key itself)
 *   refNote   the spelled note the field is read against
 *   modeName  what that reading is called (MODES[scale][ref])
 *   degOf(pc) the degree a pitch class wears against the reference, or -1
 */
function field({ key, scale = "major", ref = 0, tuning = null } = {}) {
  if (!SCALE_STEPS[scale])
    throw new Error(`field: unknown scale "${scale}" — chord.mjs knows ${Object.keys(SCALE_STEPS).join(", ")}`);
  if (!Number.isInteger(ref) || ref < 0 || ref > 6)
    throw new Error(`field: the reference is a degree 0..6, not ${ref}`);
  const notes = scaleNotes(key, scale);
  const pcs = notes.map((n) => n.pc);
  /* THE TUNING IS THE FIELD'S FACT (night 44): the opens are derived from the
   * optional offsets and asserted well-formed here, once; `tuning` is restated
   * total (every string's offset, zeros included) so a reader never guesses. */
  const opens = opensOf(tuning);
  const tuningTotal = {};
  for (const s of STRINGS) tuningTotal[s] = opens[s] - OPEN_MIDI[s];
  return {
    key, scale, ref, notes, pcs, opens, tuning: tuningTotal,
    refNote: notes[ref],
    modeName: MODES[scale][ref],
    degOf: (pc) => {
      const i = pcs.indexOf(mod12(pc));
      return i < 0 ? -1 : degAgainst(i, ref);
    },
  };
}

/** every note of the field on one string, ascending by fret:
 * [{ string, fret, midi, deg, keyDeg }] — BOTH degrees, always. */
function notesOn(string, fld, nfrets = 15) {
  if (!Number.isInteger(string) || string < 1 || string > 6)
    throw new Error(`notesOn: string ${string} is not a real string`);
  const out = [];
  for (let f = 0; f <= nfrets; f++) {
    const midi = fld.opens[string] + f;   // the FIELD's opens — the tuning is its fact
    const keyDeg = fld.pcs.indexOf(mod12(midi));
    if (keyDeg >= 0)
      out.push({ string, fret: f, midi, deg: degAgainst(keyDeg, fld.ref), keyDeg });
  }
  return out;
}

/* ---------------- load-time structural assertions (golden rule 1) ---------------- */

{
  /* IDENTITY BECAME WELL-FORMEDNESS (night 44, 261008 — design note §6, the
   * register's entry). The block that stood here asserted "string 6 is E2 and
   * the gaps are fourths except G→B" — an identity check wearing structural
   * clothes, true only of standard tuning. A tuning is now asserted WELL-FORMED
   * (assertOpens, above) wherever one is built. ONE identity check is kept, on
   * purpose and on the DEFAULT only: the constant is the reference the ±6
   * window is measured against, so its own named rule must hold or the window
   * is measured against a typo — the transposed-digit case the old block
   * caught (`{6: 40}` → `{6: 4}`) is caught HERE, not by well-formedness, which
   * would pass a shifted standard against itself. */
  if (OPEN_MIDI[6] !== 40) throw new Error("field: the default's rule — string 6 is E2 (midi 40)");
  for (let i = 1; i < STRINGS.length; i++)
    if (OPEN_MIDI[STRINGS[i]] - OPEN_MIDI[STRINGS[i - 1]] !== (STRINGS[i - 1] === 3 ? 4 : 5))
      throw new Error(`field: the default's rule — string ${STRINGS[i]} sits a fourth (a third over G) above string ${STRINGS[i - 1]}`);
  assertOpens(OPEN_MIDI);   // and the default is itself a well-formed tuning
  // the mode-name table is total and unambiguous per scale
  for (const [sc, names] of Object.entries(MODES)) {
    if (names.length !== 7 || new Set(names).size !== 7)
      throw new Error(`field: MODES.${sc} must carry seven distinct names`);
    if (!SCALE_STEPS[sc]) throw new Error(`field: MODES names a scale chord.mjs does not know: ${sc}`);
  }
  const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
  for (const key of ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])
    for (const scale of Object.keys(SCALE_STEPS)) {
      const f0 = field({ key, scale });
      // seven distinct pitch classes
      if (f0.pcs.length !== 7 || new Set(f0.pcs).size !== 7)
        throw new Error(`field: ${key} ${scale} is not seven distinct pitch classes`);
      // the spelling's letters ascend one per degree
      const l0 = LETTERS.indexOf(f0.notes[0].name[0]);
      for (let i = 0; i < 7; i++)
        if (f0.notes[i].name[0] !== LETTERS[mod7(l0 + i)])
          throw new Error(`field: ${key} ${scale} degree ${i + 1} is spelled ${f0.notes[i].name} — letters must ascend one per degree`);
      // re-rooting is a rotation and never changes the collection
      for (let ref = 0; ref < 7; ref++) {
        const fr = field({ key, scale, ref });
        if (fr.pcs.join() !== f0.pcs.join())
          throw new Error(`field: re-rooting ${key} ${scale} on degree ${ref + 1} changed the collection`);
        if (fr.degOf(fr.refNote.pc) !== 0)
          throw new Error(`field: the reference of ${key} ${scale} ref ${ref} does not read as its own root`);
        for (let kd = 0; kd < 7; kd++)
          if (degAgainst(kd, ref) !== mod7(kd - ref))
            throw new Error("field: re-rooting is not a rotation");
      }
    }
}
return { OPEN_MIDI, STRINGS, TUNING_RANGE, assertOpens, opensOf, MODES, degAgainst, field, notesOn };
})();
/* ===== engine/atchart.mjs ===== */
const __m_engine_atchart_mjs = (() => {
const { parseChord } = __m_engine_chord_mjs;
const { opensOf } = __m_engine_field_mjs;
/* atchart.mjs — parser + serializer for the .atchart.md format (v1 + v1.1).
 * Spec: docs/atchart-format.md (v1 ratified 2026-08-08; v1.1 ratified
 * 2026-08-10 — §2.6 app namespaces, §2.7 unknown frontmatter keys, §5 the
 * handoff channel; Update Log 260810.5). Pure, no DOM.
 *
 * Round-trip law (§4): parse→serialize→parse identical; serialize is a fixed
 * point; and — v1.1 — unknown frontmatter keys and apps: entries replay
 * VERBATIM, so a file can pass through several applications and come back
 * whole. A v1 file with no apps: round-trips byte-identically and never
 * acquires a version bump; `atchart: 1.1` becomes writable only when
 * something actually writes an apps: map (writeApp).
 *
 * §2.6 is deliberately schema-free: entries are opaque — carried,
 * round-tripped, never interpreted, never validated. A validator here would
 * be the bug: opacity is the mechanism that keeps unknown app ids and
 * higher-v entries intact across readers.
 */

// v1.2: the tuning key is well-formed by item 1's law (field.mjs), reached here, never restated

const ATCHART_VERSION = 1;
// the body-skeleton slot markers (§2.5 preservation): exported so consumers
// building documents THROUGH this engine (the notepad engine) can place the
// chart slot without copying the literal
const CHART_SLOT = "\x00CHART\x00";

const DEFAULTS = { key: "C", meter: "4/4" };
const FM_ORDER = ["atchart", "title", "composer", "key", "meter", "tempo", "form", "sections"];

// ---------- frontmatter ----------
// Deliberately tiny YAML subset: scalar lines + [a, b] lists + ONE nested
// block, apps: (§2.6). v1.1 §2.7: every line is kept as a raw segment in
// original order, and the serializer REPLAYS the raw text for anything the
// caller has not changed — unknown keys, comments, odd spacing and apps:
// entries all round-trip byte-identically instead of being re-normalized.

function parseScalar(val) {
  if (val.startsWith("[") && val.endsWith("]"))
    return val.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean);
  if ((val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'")))
    return val.slice(1, -1);
  return /^-?\d+(\.\d+)?$/.test(val) ? Number(val) : val;
}

function canonLine(k, v) {
  if (Array.isArray(v)) return `${k}: [${v.join(", ")}]`;
  if (v && typeof v === "object") {   // v1.2: the tuning map, flow form, LOW STRING FIRST — 6 → 1, as the strip reads and the format's examples write
    const ks = Object.keys(v).sort((a, b) => Number(b) - Number(a));
    return `${k}: {${ks.map((s) => `${s}: ${serializeFlow(v[s])}`).join(", ")}}`;
  }
  if (typeof v === "string" && /[:#\[\]]/.test(v)) return `${k}: "${v}"`;
  if (typeof v === "string" && v !== v.trim()) return `${k}: "${v}"`;
  return `${k}: ${v}`;
}

function parseFrontmatter(lines) {
  const meta = {};
  const fm = []; // ordered raw segments: {kind:"key"|"verbatim"|"apps", ...}
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line || line.startsWith("#")) { fm.push({ kind: "verbatim", raw }); i++; continue; }
    if (/^\s/.test(raw)) { // indentation outside an apps: block: not ours, keep it
      fm.push({ kind: "verbatim", raw }); i++; continue;
    }
    const ci = line.indexOf(":");
    if (ci < 1) throw new Error(`bad frontmatter line: "${raw}"`);
    const key = line.slice(0, ci).trim();
    const rest = line.slice(ci + 1).trim();
    if (key === "apps" && rest === "") {
      // §2.6: entries are RAW — carried, round-tripped, never interpreted
      const entries = [];
      i++;
      while (i < lines.length && /^\s+\S/.test(lines[i])) {
        const el = lines[i];
        const em = el.trim().match(/^([A-Za-z0-9_-]+):/);
        if (em) entries.push({ id: em[1], raw: el });
        else if (entries.length) entries[entries.length - 1].raw += "\n" + el;
        else entries.push({ id: null, raw: el });
        i++;
      }
      fm.push({ kind: "apps", entries });
      continue;
    }
    const value = key === "tuning" ? parseTuning(rest) : parseScalar(rest);   // v1.2: the one claimed map
    fm.push({ kind: "key", key, raw, value });
    meta[key] = value;
    i++;
  }
  return { meta, fm };
}

const valEq = (a, b) =>
  Array.isArray(a) && Array.isArray(b) ? a.join("\u0000") === b.join("\u0000")
    : a && b && typeof a === "object" && typeof b === "object" ? JSON.stringify(a) === JSON.stringify(b)   // v1.2: a tuning map
    : a === b;

/* ---------- v1.2: the `tuning` key (docs/atchart-format.md §2.1; ratified 261008, landed 261010) ----------
 * A map from string number (1–6, 1 = highest) to a semitone offset from standard, −6…+6; strings
 * absent from the map are at standard; the key absent altogether IS standard, so every v1 and
 * v1.1 file remains valid and unchanged and a file without the key is NEVER rewritten to carry
 * one. Well-formedness — real string numbers, the window, no crossing — is item 1's law in
 * field.mjs (opensOf → assertOpens), reached here so the refusal names the STRING; identity is not
 * checked (a tuning need not have a name). Top-level, not under apps: an instrument fact every
 * reader reads alike. Files written before v1.2 carry no tuning and describe their étude AS IF IN
 * STANDARD — tuning-blind, not tuning-standard; nothing may retro-interpret them. */
function parseTuning(rest) {
  let m;
  try { m = parseFlow(rest); } catch { throw new Error(`tuning: not a map of string number to semitone offset — ${rest}`); }
  if (!m || typeof m !== "object" || Array.isArray(m)) throw new Error(`tuning: not a map of string number to semitone offset — ${rest}`);
  for (const [k, v] of Object.entries(m))
    if (!Number.isInteger(v)) throw new Error(`tuning: string ${k}'s offset must be an integer number of semitones, not ${JSON.stringify(v)}`);
  try { opensOf(m); } catch (e) { throw new Error("tuning: " + String(e.message || e).replace(/^field: /, "")); }
  const out = {};
  for (const [k, v] of Object.entries(m)) out[Number(k)] = v;
  return out;
}

function serializeFrontmatter(meta, fm) {
  if (!fm) { // programmatically-built doc: canonical order, canonical lines
    const keys = [...FM_ORDER.filter((k) => k in meta),
      ...Object.keys(meta).filter((k) => !FM_ORDER.includes(k))]
      .filter((k) => !(k === "tuning" && meta[k] == null));   // v1.2: absent means standard
    return keys.map((k) => canonLine(k, meta[k])).join("\n");
  }
  const out = [];
  const seen = new Set();
  for (const seg of fm) {
    if (seg.kind === "verbatim") { out.push(seg.raw); continue; }
    if (seg.kind === "apps") {
      seen.add("apps");
      out.push("apps:");
      for (const e of seg.entries) out.push(e.raw);
      continue;
    }
    seen.add(seg.key);
    if (!(seg.key in meta)) continue;              // deleted by the caller
    if (valEq(meta[seg.key], seg.value)) out.push(seg.raw); // untouched: VERBATIM
    else out.push(canonLine(seg.key, meta[seg.key]));       // changed: canonical
  }
  for (const k of Object.keys(meta)) {
    if (seen.has(k) || k === "apps") continue;
    // defaults injected at parse are not the file's text — appending them
    // would break §4's byte-identity for files that never wrote them
    if (k in DEFAULTS && valEq(meta[k], DEFAULTS[k])) continue;
    if (k === "tuning" && meta[k] == null) continue;   // v1.2: absent means standard — never written as null, {} or zeros
    out.push(canonLine(k, meta[k]));
  }
  return out.join("\n");
}

// ---------- §2.6: the apps accessor ----------
// The format claims the key `apps` and NOTHING inside it. Entries are opaque
// at parse; readApp materializes ONE entry on demand for its own app;
// writeApp replaces ONE entry with a canonical serialization. Both return
// new documents / fresh objects and never mutate their input. There is no
// schema and no validator, on purpose — a helpful validator here would be
// the bug, because opacity is what lets one file pass through several apps
// (unknown ids, higher payload v) and come back whole.

function parseFlow(src) {
  let i = 0;
  const s = String(src);
  const fail = () => { throw new Error("flow"); };
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  function scalarEnd(stops) {
    let j = i;
    while (j < s.length && !stops.includes(s[j])) j++;
    return j;
  }
  function value() {
    ws();
    const c = s[i];
    if (c === "{") {
      i++; const o = {}; ws();
      if (s[i] === "}") { i++; return o; }
      for (;;) {
        ws();
        const m = s.slice(i).match(/^([A-Za-z0-9_.-]+)\s*:/) || fail();
        i += m[0].length;
        o[m[1]] = value();
        ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "}") { i++; return o; }
        fail();
      }
    }
    if (c === "[") {
      i++; const a = []; ws();
      if (s[i] === "]") { i++; return a; }
      for (;;) {
        a.push(value()); ws();
        if (s[i] === ",") { i++; continue; }
        if (s[i] === "]") { i++; return a; }
        fail();
      }
    }
    if (c === '"' || c === "'") {
      const q = c; let out = ""; i++;
      while (i < s.length && s[i] !== q) {
        if (s[i] === "\\" && i + 1 < s.length) { out += s[i + 1]; i += 2; }
        else { out += s[i]; i++; }
      }
      if (s[i] !== q) fail();
      i++; return out;
    }
    const j = scalarEnd([",", "}", "]"]);
    const tok = s.slice(i, j).trim();
    i = j;
    if (tok === "") fail();
    if (tok === "true") return true;
    if (tok === "false") return false;
    if (tok === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(tok)) return Number(tok);
    return tok; // bare word = string (the spec's own example: `scale: major`)
  }
  const v = value(); ws();
  if (i < s.length) fail();
  return v;
}

function serializeFlow(v) {
  if (v === null) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "string")
    return /^[A-Za-z0-9_.-]+$/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) &&
      !["true", "false", "null"].includes(v)
      ? v : JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(serializeFlow).join(", ") + "]";
  if (typeof v === "object")
    return "{" + Object.entries(v)
      .map(([k, x]) => `${k}: ${serializeFlow(x)}`).join(", ") + "}";
  return JSON.stringify(String(v));
}

/** readApp(doc, id) → the app's own entry as a fresh object, or null.
 * Never mutates doc; never validates the entry (no schema — see above). */
function readApp(doc, id) {
  const seg = (doc && doc._fm || []).find((x) => x.kind === "apps");
  if (!seg) return null;
  const e = seg.entries.find((x) => x.id === id);
  if (!e) return null;
  const m = e.raw.trim().match(/^[A-Za-z0-9_-]+:\s*([\s\S]*)$/);
  try { return parseFlow(m ? m[1] : ""); }
  catch { return null; } // an unreadable entry is absent to its app, never a throw
}

/** writeApp(doc, id, cfg) → a NEW document with only this app's entry
 * replaced (canonical flow serialization). Every other entry's raw text —
 * unknown app ids, higher payload v — replays verbatim. Writing an apps:
 * map is the one thing that turns `atchart: 1` into `atchart: 1.1`. */
function writeApp(doc, id, cfg) {
  if (!/^[A-Za-z0-9_-]+$/.test(String(id)))
    throw new Error(`writeApp: app id "${id}" is not a slug`);
  const nd = JSON.parse(JSON.stringify(doc));
  if (!nd._fm) {
    nd._fm = [];
    const keys = [...FM_ORDER.filter((k) => k in nd.meta),
      ...Object.keys(nd.meta).filter((k) => !FM_ORDER.includes(k))];
    for (const k of keys) {
      if (k in DEFAULTS && valEq(nd.meta[k], DEFAULTS[k])) continue;
      if (k === "tuning" && nd.meta[k] == null) continue;   // v1.2
      nd._fm.push({ kind: "key", key: k, raw: canonLine(k, nd.meta[k]), value: nd.meta[k] });
    }
  }
  let seg = nd._fm.find((x) => x.kind === "apps");
  if (!seg) { seg = { kind: "apps", entries: [] }; nd._fm.push(seg); }
  const line = `  ${id}: ${serializeFlow(cfg)}`;
  const at = seg.entries.findIndex((x) => x.id === id);
  if (at >= 0) seg.entries[at] = { id, raw: line };
  else seg.entries.push({ id, raw: line });
  if (Number(nd.meta.atchart) === 1) nd.meta.atchart = 1.1;
  return nd;
}

// ---------- the chart block ----------

function parseChartBlock(lines) {
  const sections = [];
  let cur = null;
  const openSection = (name) => {
    cur = { name, bars: [], melody: [] };
    sections.push(cur);
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let rest = line;
    const secM = rest.match(/^@(\S+)\s*/);
    if (secM) {
      openSection(secM[1]);
      rest = rest.slice(secM[0].length);
      if (!rest) continue;
    }
    if (/^melody:/.test(rest)) {
      if (!cur) openSection("A");
      cur.melody.push(rest.replace(/^melody:\s*/, ""));
      continue;
    }
    if (!cur) openSection("A");
    parseBarLine(rest, cur);
  }
  return sections;
}

function parseBarLine(text, section) {
  // tokenize on bar separators, tracking |: and :|
  let i = 0;
  let pendingRepeatStart = false;
  let bar = null;
  const flush = () => {
    if (bar && (bar.chords.length || bar.repeatStart || bar.repeatEnd)) section.bars.push(bar);
    bar = null;
  };
  // humans type "|Bbmaj7|G7#5|" — split on bar tokens directly, longest first,
  // so :|: never decomposes into :| + : or | + :
  const tokens = text
    .split(/(:\|:|\|:|:\|(?!:)|\|)/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => (/^(:\|:|\|:|:\||\|)$/.test(s) ? [s] : s.split(/\s+/)));
  for (const tok of tokens) {
    if (tok === "|:") {
      flush();
      pendingRepeatStart = true;
    } else if (tok === ":|") {
      /* 261014 (the RiffRaft palette build's find): a closing sign with no bar before it used to vanish — the chart
       * read clean and had lost what was typed (child 9, §4.4). Refused by name, as a bad chord symbol is. */
      if (!bar) throw new Error(`chart: ":|" with no chord before it closes a repeat with no bar in it — "${text.trim()}"`);
      bar.repeatEnd = true;
      flush();
    } else if (tok === "|") {
      flush();
    } else if (tok === ":|:") {
      if (!bar) throw new Error(`chart: ":|:" with no chord before it ends a repeat with no bar in it — "${text.trim()}"`);
      bar.repeatEnd = true;
      flush();
      pendingRepeatStart = true;
    } else {
      if (!bar) {
        bar = { chords: [], repeatStart: pendingRepeatStart, repeatEnd: false };
        pendingRepeatStart = false;
      }
      // chord symbols validate through the shared parser — bad text is an error
      // with a message naming the token, never a silently-wrong chart
      const parsed = parseChord(tok);
      bar.chords.push({ symbol: tok, parsed });
    }
    i++;
  }
  flush();
  /* …and an opening sign with nothing after it on its line starts a repeat that no bar carries (261014) */
  if (pendingRepeatStart) {
    const sign = /:\|:\s*$/.test(text) ? ":|:" : "|:";
    throw new Error(`chart: "${sign}" at the end of a line starts a repeat with no bar in it — "${text.trim()}"`);
  }
}

function serializeChartBlock(sections) {
  const lines = [];
  const multi = sections.length > 1 || sections[0]?.name !== "A";
  for (const sec of sections) {
    const parts = [];
    for (const bar of sec.bars) {
      parts.push(bar.repeatStart ? "|:" : "|");
      parts.push(bar.chords.map((c) => c.symbol).join(" "));
      if (bar.repeatEnd) {
        parts.push(":|");
      }
    }
    if (parts.length && parts[parts.length - 1] !== ":|") parts.push("|");
    const head = multi ? `@${sec.name}  ` : "";
    lines.push(head + parts.join(" "));
    for (const m of sec.melody) lines.push((multi ? "     " : "") + "melody: " + m);
  }
  return lines.join("\n");
}

// ---------- substitutions ----------

const SUB_RE = /^-\s+(\S+?)\.b(\d+)\s+(.+?)\s+(?:->|→)\s+(.+?)\s*(?:\[(.+?)\])?\s*$/;

function parseSubLine(line) {
  const m = line.match(SUB_RE);
  if (!m) return null;
  const parseSide = (s) => s.split(/\s+/).filter(Boolean).map((sym) => ({ symbol: sym, parsed: parseChord(sym) }));
  return {
    section: m[1],
    bar: Number(m[2]),
    original: parseSide(m[3]),
    replacement: parseSide(m[4]),
    name: m[5] || null,
  };
}

function serializeSub(sub) {
  const side = (cs) => cs.map((c) => c.symbol).join(" ");
  return `- ${sub.section}.b${sub.bar}  ${side(sub.original)}  ->  ${side(sub.replacement)}${sub.name ? `  [${sub.name}]` : ""}`;
}

// ---------- the whole document ----------

/**
 * parseAtchart(text) → { meta, sections, substitutions, practiceLog, body }
 * `body` is the document skeleton with placeholders, so serialization preserves
 * every line the format doesn't claim (spec §2.5).
 */
function parseAtchart(text) {
  if (typeof text !== "string") throw new Error("atchart source must be a string");
  const lines = text.split(/\r?\n/);

  // frontmatter
  if (lines[0] !== "---") throw new Error("missing frontmatter (--- on line 1)");
  const fmEnd = lines.indexOf("---", 1);
  if (fmEnd < 0) throw new Error("unterminated frontmatter");
  const { meta: fmMeta, fm } = parseFrontmatter(lines.slice(1, fmEnd));
  const meta = { ...DEFAULTS, ...fmMeta };
  if (meta.atchart === undefined) throw new Error("frontmatter must declare: atchart: 1");
  if (Math.floor(Number(meta.atchart)) > ATCHART_VERSION)
    throw new Error(`atchart version ${meta.atchart} is newer than this parser (v${ATCHART_VERSION})`);

  // walk the body: extract the chart block and the two claimed sections,
  // keep everything else verbatim
  const body = [];
  let chartLines = null;
  const sections = [];
  const substitutions = [];
  const practiceLog = [];
  let mode = "prose"; // prose | chart | subs | log
  let sawChart = false;

  for (let i = fmEnd + 1; i < lines.length; i++) {
    const line = lines[i];
    if (mode === "chart") {
      if (/^```\s*$/.test(line)) {
        sections.push(...parseChartBlock(chartLines));
        chartLines = null;
        mode = "prose";
      } else chartLines.push(line);
      continue;
    }
    if (/^```chart\s*$/.test(line)) {
      if (sawChart) throw new Error("multiple chart blocks are reserved for v2");
      sawChart = true;
      chartLines = [];
      mode = "chart";
      body.push(CHART_SLOT);
      continue;
    }
    if (/^##\s+Substitutions\s*$/i.test(line)) {
      mode = "subs";
      body.push("\x00SUBS\x00");
      continue;
    }
    if (/^##\s+Practice log\s*$/i.test(line)) {
      mode = "log";
      body.push("\x00LOG\x00");
      continue;
    }
    if (/^##?\s+/.test(line) && (mode === "subs" || mode === "log")) mode = "prose";

    if (mode === "subs") {
      const sub = line.trim() ? parseSubLine(line) : null;
      if (sub) substitutions.push(sub);
      else if (line.trim()) throw new Error(`bad substitution line: "${line}"`);
      continue;
    }
    if (mode === "log") {
      if (line.trim()) practiceLog.push(line.replace(/^-\s*/, ""));
      continue;
    }
    body.push(line);
  }
  if (mode === "chart") throw new Error("unterminated chart block");
  if (!sawChart) throw new Error("no ```chart block found");

  return { meta, sections, substitutions, practiceLog, body, _fm: fm };
}

function serializeAtchart(doc) {
  const out = [];
  out.push("---");
  out.push(serializeFrontmatter(doc.meta, doc._fm));
  out.push("---");
  for (const line of doc.body) {
    if (line === CHART_SLOT) {
      out.push("```chart");
      out.push(serializeChartBlock(doc.sections));
      out.push("```");
    } else if (line === "\x00SUBS\x00") {
      out.push("## Substitutions");
      out.push("");
      for (const s of doc.substitutions) out.push(serializeSub(s));
    } else if (line === "\x00LOG\x00") {
      out.push("## Practice log");
      out.push("");
      for (const l of doc.practiceLog) out.push("- " + l);
    } else out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\n+$/, "") + "\n";
}
return { ATCHART_VERSION, CHART_SLOT, readApp, writeApp, parseAtchart, serializeAtchart };
})();
/* ===== engine/etude-block.mjs ===== */
const __m_engine_etude_block_mjs = (() => {
const { readApp, writeApp } = __m_engine_atchart_mjs;
const { field, opensOf } = __m_engine_field_mjs;
/* etude-block.mjs — THE ÉTUDE BLOCK: a saved étude as plain key-value lines, and back (261022).
 *
 * The format is docs/etude-block-format.md v1 (approved by Daniel, 2026-10-22, all seven §9 decisions as recommended).
 * This module is its one writer and its one reader. Multetudes writes the block (Settings → Copy note block) and reads
 * it back (a block pasted into the notepad restores the bench); RiffRaft reads it to play the étude.
 *
 * THE KEYS ARE THE SNAPSHOT'S OWN (format §2): the writer iterates whatever etudeRecord(doc).snapshot() hands it, in its
 * order. There is no key list here — a setting added to the bench later reaches the block with no edit to this file.
 * The one key left out is named, with its reason (BLOCK_OMITS).
 *
 * THE VALUE GRAMMAR (format §3) is the family's flow grammar, engine/atchart.mjs's, reused — reached through the two
 * public functions that already speak it (readApp and writeApp, on a one-entry apps map: FLOW below), so the grammar
 * stays one function and atchart's export list, which six published pages carry, does not move. One addition the
 * format rules: TOP-LEVEL TEXT IS WRITTEN BARE WHENEVER READING IT BACK BARE GIVES THE SAME TEXT,
 * and quoted (JSON) only when it would not. The writer proves every line reads back to the value it wrote before it
 * returns, so a value the grammar cannot carry is refused at the write, never shipped.
 *
 * A BAD VALUE IS FLAGGED, NEVER GUESSED (format §6): the reader returns what it could read and names what it could not.
 * checkEtude adds the bench's own refusals (the field's key, scale and reference; opensOf's tuning) — the bench's
 * functions, called, not a second table of what is allowed.
 *
 * SETTINGS, NEVER NOTES (format §1, charter §7): nothing here derives or stores a note. The notes are etude-timeline.mjs's,
 * derived from these settings every time the étude plays.
 */


/** the fence's info string (format §9 decision 1) */
const ETUDE_FENCE = "etude";

/** the envelope lines that come first, in the practice log's own words (format §9 decision 4) */
const ENVELOPE = ["app", "v"];

/** the snapshot schema a block written today names on its `v:` line — the practice log's own payload version
 * (the notepad card's adapter, its `version:`); engine/tests/etude-block.test.mjs holds the two equal */
const ETUDE_V = 2;

/** what the block does not carry — the only list in this file, each with its reason (format §9 decision 5) */
const BLOCK_OMITS = {
  chart: "the notepad's own chart-block text, mirrored — the note the block is pasted into has its own",
};

const NUMBER = /^-?\d+(\.\d+)?$/;   // the flow grammar's number, exactly (parseFlow)
const KEY_LINE = /^([A-Za-z_][A-Za-z0-9_.-]*):(.*)$/;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** THE FLOW GRAMMAR, atchart's own: a value is read or written as a one-entry apps map's entry. readApp answers null
 * for flow it cannot read; read() is only asked for a list or a map, which never reads as null, so null means refused. */
const FLOW = {
  read: (s) => readApp({ _fm: [{ kind: "apps", entries: [{ id: "x", raw: `x: ${s}` }] }] }, "x"),
  write: (v) => writeApp({ _fm: [], meta: {} }, "x", v)._fm[0].entries[0].raw.replace(/^\s*x: /, ""),
};

/** one top-level value → { value } or { reason } (format §3) */
function readValue(raw) {
  const s = String(raw).trim();
  if (s === "") return { value: "" };
  if (s[0] === "[" || s[0] === "{") {
    const v = FLOW.read(s);
    return v !== null ? { value: v } : { reason: `not a readable ${s[0] === "[" ? "list" : "map"}: ${s}` };
  }
  if (s[0] === '"') {
    try { const v = JSON.parse(s); if (typeof v === "string") return { value: v }; } catch { /* named below */ }
    return { reason: `an unfinished quote: ${s}` };
  }
  if (s === "true") return { value: true };
  if (s === "false") return { value: false };
  if (s === "null") return { value: null };
  if (NUMBER.test(s)) return { value: Number(s) };
  return { value: s };
}

/** one top-level value → its text; refuses a value that would not read back as itself */
function writeValue(v) {
  let out;
  if (typeof v === "string") {
    const bare = readValue(v);
    out = v === v.trim() && !/[\r\n]/.test(v) && "value" in bare && bare.value === v ? v : JSON.stringify(v);
  } else out = FLOW.write(v);
  const back = readValue(out);
  if (!("value" in back) || !same(back.value, v))
    throw new Error(`etude block: the value ${JSON.stringify(v)} does not read back as itself — it cannot be written`);
  return out;
}

const line = (k, v) => { const t = writeValue(v); return t === "" ? `${k}:` : `${k}: ${t}`; };

/** a snapshot (and its envelope) → the block's body, one key per line: app, v, then the snapshot's keys in order */
function etudeBlockBody(snapshot, { app, v }) {
  if (!snapshot || typeof snapshot !== "object") throw new Error("etude block: no étude to write");
  for (const k of ENVELOPE)
    if (k in snapshot) throw new Error(`etude block: the étude carries "${k}", which the envelope's line already names`);
  const out = [line("app", app), line("v", v)];
  for (const [k, val] of Object.entries(snapshot)) {
    if (k in BLOCK_OMITS) continue;
    if (!KEY_LINE.test(`${k}:`)) throw new Error(`etude block: "${k}" cannot be a key line`);
    out.push(line(k, val));
  }
  return out.join("\n");
}

/** the fenced block, ready to paste into a note */
const etudeBlock = (snapshot, envelope) => "```" + ETUDE_FENCE + "\n" + etudeBlockBody(snapshot, envelope) + "\n```";

/** the body of the first etude fence in a note's text, or null — the notepad's chart-fence scan, for this fence */
function findEtudeBlock(text) {
  const lines = String(text || "").split("\n");
  const open = lines.findIndex((l) => l.trim() === "```" + ETUDE_FENCE);
  if (open < 0) return null;
  const close = lines.findIndex((l, i) => i > open && /^\s*```\s*$/.test(l));
  return close > open ? lines.slice(open + 1, close).join("\n") : null;
}

/** a block's body → { app, v, snapshot, flagged, lines }
 *   snapshot  every key that read, in the block's order (the envelope's lines are not in it)
 *   flagged   [{ n, key?, raw, reason }] — what did not read, by line number; never in the snapshot
 *   lines     every line, kept verbatim with its kind (pair · comment · blank · other) — format §5's preservation */
function readEtudeBlock(body) {
  const lines = [], flagged = [], seen = new Map(), read = new Map();
  String(body ?? "").replace(/\r\n?/g, "\n").split("\n").forEach((raw, i) => {
    const n = i + 1, t = raw.trim();
    if (t === "") { lines.push({ kind: "blank", raw }); return; }
    if (t[0] === "#") { lines.push({ kind: "comment", raw }); return; }
    const m = t.match(KEY_LINE);
    if (!m) { lines.push({ kind: "other", raw }); flagged.push({ n, raw, reason: "not a key: value line" }); return; }
    const key = m[1];
    lines.push({ kind: "pair", key, raw });
    if (seen.has(key)) {
      flagged.push({ n, key, raw, reason: `${key} is said twice (lines ${seen.get(key)} and ${n})` });
      read.delete(key); seen.set(key, n); return;   // neither is taken: picking one would be a guess
    }
    seen.set(key, n);
    const r = readValue(m[2]);
    if ("value" in r) read.set(key, r.value);
    else flagged.push({ n, key, raw, reason: r.reason });
  });
  const snapshot = {};
  for (const [k, v] of read) if (!ENVELOPE.includes(k)) snapshot[k] = v;
  const app = read.get("app"), v = read.get("v");
  if (app !== undefined && typeof app !== "string")
    flagged.push({ n: seen.get("app"), key: "app", raw: `app: ${app}`, reason: "app names the app that wrote the étude, as a word" });
  if (v !== undefined && !Number.isInteger(v))
    flagged.push({ n: seen.get("v"), key: "v", raw: `v: ${v}`, reason: "v is the snapshot's schema, a whole number" });
  return { app: typeof app === "string" ? app : null, v: Number.isInteger(v) ? v : null, snapshot, flagged, lines };
}

/** a body with its values set to a snapshot's, everything else kept in place (format §5): a pair whose value is
 * unchanged keeps its own text, a changed one is rewritten, a snapshot key the body lacks is added at the end, and
 * comments, blanks and unread lines are written back exactly as they were */
function rewriteEtudeBlock(body, snapshot, envelope) {
  const was = readEtudeBlock(body);
  const want = { ...(envelope || {}), ...snapshot };
  for (const k of Object.keys(BLOCK_OMITS)) delete want[k];
  const said = new Set();
  const out = was.lines.map((l) => {
    if (l.kind !== "pair" || !(l.key in want) || said.has(l.key)) return l.raw;
    said.add(l.key);
    const now = readValue(l.raw.slice(l.raw.indexOf(":") + 1));
    return "value" in now && same(now.value, want[l.key]) ? l.raw : line(l.key, want[l.key]);
  });
  for (const k of Object.keys(want)) if (!said.has(k)) out.push(line(k, want[k]));
  return out.join("\n");
}

/** the bench's own refusals of a read snapshot → [{ key, reason }] (format §6). Each check calls the function the bench
 * itself calls; a key no bench function refuses is not checked here — its owner hears it on restore. */
function checkEtude(snapshot) {
  const bad = [];
  const tryIt = (key, fn) => { try { fn(); } catch (e) { bad.push({ key, reason: String(e.message || e) }); } };
  const s = snapshot || {};
  if ("key" in s) tryIt("key", () => field({ key: s.key }));
  if ("scale" in s) tryIt("scale", () => field({ key: "C", scale: s.scale }));
  if ("ref" in s) tryIt("ref", () => field({ key: "C", ref: s.ref }));
  if ("tuning" in s && s.tuning !== null) tryIt("tuning", () => {
    if (typeof s.tuning !== "object" || Array.isArray(s.tuning)) throw new Error("a tuning is a map of string number to semitone offset");
    opensOf(s.tuning);
  });
  return bad;
}
return { ETUDE_FENCE, ENVELOPE, ETUDE_V, BLOCK_OMITS, readValue, writeValue, etudeBlockBody, etudeBlock, findEtudeBlock, readEtudeBlock, rewriteEtudeBlock, checkEtude };
})();
/* ===== engine/focus-journal.mjs ===== */
const __m_engine_focus_journal_mjs = (() => {
const { etudeBlockBody, readEtudeBlock, ETUDE_FENCE } = __m_engine_etude_block_mjs;
/* focus-journal.mjs — THE FOCUS JOURNAL: the page a player writes beside an étude, as a plain value (261217).
 *
 * { focus: 2, id, title, app, etude, prose, etudes: [{ id, title, etude }], sections: [{ id, title, text, element, of?, from? }] }
 *   etude    the étude block's body (engine/etude-block.mjs) — settings, never notes; one writer, one reader. "" in a journal
 *            begun with words alone, until an étude is made its own
 *   etudes   the other études it carries (v2 — Daniel, 261217: "multiple embedded instances"), each a block's body too
 *   of       the id in `etudes` a section belongs to; absent means the journal's own étude
 *   from     the notepad entry a section came from, or "pad" for the note that was being typed
 *   said     on an étude (and on the journal, for its own): the paragraph its app wrote, where this one cannot
 *   link     the fragment that opens that étude in its own app ("" for an app that reads none, null when it may not travel)
 *   words    the player's own description of that étude, once they have changed the one the app wrote
 *   prose    the paragraph etude-prose.mjs last wrote, so the page can tell the player's words from its own
 *   element  null for plain writing, or { type } — what is embedded there
 *
 * ELEMENTS ARE NAMED HERE, NEVER KNOWN. This file holds no list of types: whoever draws the journal keeps the registry
 * (hub/focus-elements.mjs). That is the room left for the journal-first workflow (Daniel, 261217: "elements can be built
 * and inserted from the journal"): a new kind of element is a new registry entry, and it plays the étude its section is
 * `of`. A type this build does not know is kept and
 * said, never dropped, so a journal from a later build survives a visit to an earlier one.
 *
 * TWO FILES, NO SERVER (charter §5, §6): the page (toPage — the app's own single file with the journal inside it) and the
 * note (toMarkdown — the words, what plays or opens each étude, and its settings as a block). Pure: no DOM, no storage. */

const FOCUS_V = 2;
/** the id of the element a saved page carries its journal in */
const PAGE_DATA_ID = "focusJournalData";
/** and of the one it carries the other apps in (261217): { app: that app's page } */
const PAGE_APPS_ID = "focusJournalApps";

const freshId = (j) => { let n = 1; while (j.sections.some((s) => s.id === `s${n}`)) n++; return `s${n}`; };

/** a new journal: the description first, then one section per chosen element, in the order given ({ type, title }) */
function newJournal({ id, title, snapshot, envelope, prose, elements = [], notes = [] }) {
  const j = { focus: FOCUS_V, id: String(id), title: String(title), app: envelope.app, etude: etudeBlockBody(snapshot, envelope), prose, etudes: [],
    sections: [{ id: "s1", title: String(title), text: prose, element: null },
      ...elements.map((e, i) => ({ id: `s${i + 2}`, title: e.title, text: "", element: e.element || { type: e.type } }))] };
  for (const n of notes) addNote(j, n);
  return j;
}

/** a journal begun with words alone (2026-12-23, the Slog's box): no étude of its own yet, so `etude` is "" until one is made */
const wordsJournal = ({ id, title, text = "" }) => ({ focus: FOCUS_V, id: String(id), title: String(title), app: null, etude: "", prose: "", etudes: [],
  sections: [{ id: "s1", title: String(title), text, element: null }] });

/** a short mark of a kept draft's exact text: equal marks mean the file last saved holds what is kept now */
const draftMark = (text) => { let h = 5381; for (const c of String(text)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

/** put a note in the journal → its section. { title, text, from, etude?: a block's body, name? } — with an étude, the étude
 * comes too, and `element` is the card that shows it */
function addNote(j, { title, text = "", from = null, etude = null, said = "", link, element = { type: "neck" }, after = null }) {
  let of;
  if (etude) {
    let n = 1; while (j.etudes.some((e) => e.id === `e${n}`)) n++;
    of = `e${n}`; j.etudes.push({ id: of, title, etude, ...(said ? { said } : {}), ...(link !== undefined ? { link } : {}) });
  }
  const s = insertSection(j, { title, element: etude ? element : null, after, of });
  s.text = text; if (from) s.from = from;
  return s;
}

/** the journal as a file keeps it: an étude no section is of any more is left behind */
function tidy(j) {
  return { ...j, etudes: j.etudes.filter((e) => j.sections.some((s) => s.of === e.id)) };
}

/** every étude in the journal → [{ id (null: the journal's own), title, etude, sections }] in reading order */
function etudesIn(j) {
  const own = { id: null, title: j.title, etude: j.etude };
  return [own, ...j.etudes].map((e) => ({ ...e, sections: j.sections.filter((s) => (s.of || null) === e.id) })).filter((e) => !e.id || e.sections.length);
}

/** a parsed value → { journal } or { reason }; unknown keys ride along untouched */
function readJournal(v) {
  const no = (reason) => ({ reason: `this journal cannot be read: ${reason}` });
  if (!v || typeof v !== "object" || Array.isArray(v)) return no("it is not a journal");
  if (!Number.isInteger(v.focus) || v.focus < 1) return no("it names no version");
  if (v.focus > FOCUS_V) return no(`it is version ${v.focus}, and this page reads up to ${FOCUS_V}`);
  if (typeof v.etude !== "string") return no("it holds no étude");
  const etudes = v.etudes === undefined ? [] : v.etudes;   // version 1 had the one étude
  if (!Array.isArray(etudes) || etudes.some((e) => !e || typeof e.id !== "string" || typeof e.etude !== "string")) return no("one of its études is damaged");
  if (!Array.isArray(v.sections) || !v.sections.length) return no("it has no sections");
  const seen = new Set();
  for (const s of v.sections) {
    if (!s || typeof s.id !== "string" || typeof s.text !== "string" || typeof s.title !== "string") return no("a section is damaged");
    if (seen.has(s.id)) return no(`two sections share the id ${s.id}`);
    if (s.element !== null && (typeof s.element !== "object" || typeof s.element.type !== "string")) return no(`section ${s.id} embeds something unnamed`);
    if (s.of !== undefined && !etudes.some((e) => e.id === s.of)) return no(`section ${s.id} belongs to an étude that is not here`);
    seen.add(s.id);
  }
  return { journal: JSON.parse(JSON.stringify({ title: "", prose: "", id: "", app: null, ...v, focus: FOCUS_V, etudes })) };
}

/** an étude's block body, by id (null: the journal's own), and the same read */
const bodyOf = (j, id = null) => (id === null ? j.etude : j.etudes.find((e) => e.id === id).etude);
const etudeOfJournal = (j, id = null) => readEtudeBlock(bodyOf(j, id));

/** insert a section after the one named (or at the end); `element` null is plain writing → the new section */
function insertSection(j, { title = "", element = null, after = null, of = undefined } = {}) {
  const s = { id: freshId(j), title, text: "", element, ...(of ? { of } : {}) }, i = j.sections.findIndex((x) => x.id === after);
  j.sections.splice(i < 0 ? j.sections.length : i + 1, 0, s);
  return s;
}
/** move a section by ±1; false at the ends */
function moveSection(j, id, dir) {
  const i = j.sections.findIndex((s) => s.id === id), k = i + dir;
  if (i < 0 || k < 0 || k >= j.sections.length) return false;
  j.sections.splice(k, 0, j.sections.splice(i, 1)[0]);
  return true;
}
/** take a section out → { section, at } for an undo, or null (the last one stays) */
function removeSection(j, id) {
  const at = j.sections.findIndex((s) => s.id === id);
  return at < 0 || j.sections.length < 2 ? null : { section: j.sections.splice(at, 1)[0], at };
}

/** the note: the words, and each étude's block once, under its first section. An embedded card has no Markdown form, so its
 * section keeps its title and its words; a section with neither words nor étude is left out */
/** journal → a Markdown note. `playOf(étude id)` gives what plays or opens that étude, ready written (a live player and its
 * link, or a link), or null for one that may not travel. The étude's settings follow: folded away (an Obsidian callout)
 * under a player or a link, in the open when they are all there is. */
function toMarkdown(j, playOf = () => null) {
  const title = j.title || "Journal", out = j.sections[0].title === title ? [] : [`# ${title}`], said = new Set();
  const fence = (body) => "```" + ETUDE_FENCE + "\n" + body + "\n```";
  if (j.etude && j.sections.every((s) => s.of)) out.push(fence(j.etude));   // its own étude has no section left: it still travels
  j.sections.forEach((s) => {
    const of = s.of || null, block = said.has(of) ? null : bodyOf(j, of);
    if (!block && !s.text.trim()) return;
    const e = block && of ? j.etudes.find((x) => x.id === of) : null, play = block ? playOf(of) : null, words = s.text.trim();
    out.push([`## ${s.title || "Untitled"}`, ...(e ? [(e.words ?? e.said ?? "").trim(), play, words] : [words, play])].filter(Boolean).join("\n\n"));
    if (block) { said.add(of); out.push(play ? ["> [!abstract]- Étude settings", ...fence(block).split("\n").map((l) => `> ${l}`)].join("\n") : fence(block)); }
  });
  return out.join("\n\n") + "\n";
}

const escHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/** the page: the app's own source with the journal in its head. `source` is the page as it loaded, with no journal in it */
function toPage(j, source, apps = {}) {
  const at = source.indexOf("</head>");
  if (at < 0) throw new Error("focus journal: the page's source has no head to carry the journal");
  const head = source.slice(0, at).replace(/<title>[^<]*<\/title>/, () => `<title>${escHtml(j.title || "Journal")}</title>`);
  // "<" never appears in the data, so nothing a player writes can end the element early
  const carry = (name, v) => `<script type="application/json" id="${name}">${JSON.stringify(v).replace(/</g, "\\u003c")}</` + "script>\n";
  return head + carry(PAGE_DATA_ID, tidy(j)) + (Object.keys(apps).length ? carry(PAGE_APPS_ID, apps) : "") + source.slice(at);
}

/** a file name from a title, safe on every system */
const fileName = (title, ext) => `${(String(title || "").replace(/♭/g, "b").replace(/♯/g, "#").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim() || "Journal").slice(0, 80)}.${ext}`;
return { FOCUS_V, PAGE_DATA_ID, PAGE_APPS_ID, newJournal, wordsJournal, draftMark, addNote, tidy, etudesIn, readJournal, bodyOf, etudeOfJournal, insertSection, moveSection, removeSection, toMarkdown, toPage, fileName };
})();
/* ===== engine/etude-link.mjs ===== */
const __m_engine_etude_link_mjs = (() => {
const { etudeBlockBody, readEtudeBlock } = __m_engine_etude_block_mjs;
/* etude-link.mjs — THE ÉTUDE LINK: an étude block carried in a URL fragment, and back (261120).
 *
 * Charter §8 (amended 2026-11-20): an étude block carried in a link IS the file, inline — the same reader, the same
 * refusals, nothing stored, nothing sent (a fragment never leaves the browser). So this module is a wrapper and nothing
 * more: the block's text is engine/etude-block.mjs's writer's output, and reading it back is that module's reader. It
 * holds NO key list and NO second grammar. Item: *Étude link — an étude block in a URL fragment, refusing custom
 * changes* (child 2 of the étude embed epic).
 *
 * THE ENCODING (Daniel, 2026-11-20): the block body itself, percent-encoded by encodeURIComponent, after `#etude=`.
 * No compression: the format is permanent once embedded, and a link a person can decode by hand is the block they
 * could have pasted. The reader is decodeURIComponent, which also reads any lighter percent-encoding of the same text.
 *   MEASURED, the 13 études of hub/tests/fixtures/etude-corpus.json (block bodies 470–508 characters):
 *     encodeURIComponent, the shipped form       729–809 characters including `#etude=`
 *     leaving : , @ $ ; / ? bare (not shipped)   639–713 — about 12% shorter, not worth a second encoder
 *   Workable: no browser limits a fragment near this length, and no server ever sees it.
 *
 * THE §6 LINE, DRAWN ONCE (charter §6, copyright posture; §8: "under §6 never user-typed changes"): linkable() is the
 * only place the rule lives. The writer asks it before writing and the reader asks it after reading; the player and
 * Multetudes call these functions and never restate it. It refuses an étude whose progression is user-typed
 * (`source: custom`), and an étude that still CARRIES typed changes in `custom` under another source — the block
 * writes every snapshot key, so the typed text would otherwise ride along in the link unseen.
 */

/** the fragment's one key: `#etude=<percent-encoded block body>` */
const LINK_KEY = "etude";

/** may this étude travel in a link? → true, or { reason } naming why not (charter §6, §8) */
function linkable(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return { reason: "no étude to link" };
  if (snapshot.source === "custom")
    return { reason: "its progression is typed by hand (source: custom), and typed changes never travel in a link (charter §6)" };
  if (typeof snapshot.custom === "string" && snapshot.custom.trim() !== "")
    return { reason: "it still holds typed changes (custom), and typed changes never travel in a link (charter §6) — clear them first" };
  return true;
}

/** a snapshot and its envelope ({ app, v }, as the block's writer takes them) → `#etude=…`; throws the refusal's
 * reason for an étude that may not travel */
function toFragment(snapshot, envelope) {
  const ok = linkable(snapshot);
  if (ok !== true) throw new Error(`étude link: refused — ${ok.reason}`);
  return `#${LINK_KEY}=` + encodeURIComponent(etudeBlockBody(snapshot, envelope));
}

/** a location hash (with or without its `#`) → the block reader's result { app, v, snapshot, flagged, lines },
 * or { reason }. Flagged values come back exactly as from a pasted block: the host skips and names them. */
function fromFragment(hash) {
  const m = String(hash ?? "").match(new RegExp(`^#?${LINK_KEY}=([\\s\\S]*)$`));
  if (!m) return { reason: `no étude in this link (it carries no #${LINK_KEY}=)` };
  let body;
  try { body = decodeURIComponent(m[1]); }
  catch { return { reason: "the link's étude is not readable: its percent-encoding is broken" }; }
  const r = readEtudeBlock(body);
  if (!r.lines.some((l) => l.kind === "pair")) return { reason: "the link's étude is empty: no key: value lines" };
  const ok = linkable(r.snapshot);
  if (ok !== true) return { reason: `this link's étude is refused — ${ok.reason}` };
  return r;
}
return { LINK_KEY, linkable, toFragment, fromFragment };
})();
/* ===== engine/markdown.mjs ===== */
const __m_engine_markdown_mjs = (() => {
/* markdown.mjs — the notepad's markdown engine (component v1).
 *
 * A CommonMark SUBSET that builds DOM nodes, written in-house because the two
 * guarantees below cannot be imported (notepad item, charter §7, web contract
 * §5 — every dependency must pass the inline test):
 *
 *   1. None of the four HTML-string sinks (the grep test in
 *      markdown.test.mjs names them) appears anywhere in this module. The
 *      renderer builds the tree with createElement / createTextNode /
 *      textContent only, so user input being data-not-code is STRUCTURAL,
 *      not a sanitizer's promise.
 *   2. NO HTML PASSTHROUGH. CommonMark permits raw inline and block HTML;
 *      this subset REFUSES it: a typed `<script>` is text and renders as the
 *      visible characters `<script>`. This is a documented, tested divergence
 *      from CommonMark — not an oversight to be "fixed" later.
 *
 * The subset (what a musician writing practice notes actually types):
 * ATX headings · paragraphs · *em* / **strong** · bullet + ordered lists (ONE
 * nesting level) · > blockquotes · `code spans` · fenced blocks with info
 * strings · --- rules · [text](url) · hard line breaks (two trailing spaces).
 * Deliberately out: tables, footnotes, task lists, wiki-links, autolinks,
 * setext headings, deeper nesting, syntax highlighting inside fences.
 *
 * Load-bearing choices:
 * - Fenced blocks are OPAQUE: the node carries {info, body} byte-identically
 *   and the renderer shows them as preformatted text, never interpreting
 *   them. This is the hook the payload convention and the `chart` block hang
 *   on — engine/atchart.mjs stays the only thing that reads a chart fence.
 * - An UNCLOSED fence is not a fence: the ``` line renders as the literal
 *   characters typed and parsing continues — good for live preview (typing a
 *   fence never swallows the rest of the note) and no content is ever lost.
 * - Links sanitize by scheme allow-list AT RENDER: http, https, mailto, and
 *   same-document # fragments. Anything else (javascript:, data:, vbscript:,
 *   file:) renders as the literal source text — inert AND nothing lost.
 * - Unknown/malformed syntax degrades to text, NEVER throws. There is no
 *   error path that loses content.
 * - ROUND-TRIP IS NOT CLAIMED. This is a renderer, not a formatter: the
 *   textarea source stays canonical, there is no serializer and no
 *   fixed-point law here (that law lives in engine/atchart.mjs).
 *
 * applyEdit(src, sel, op) is the toolbar's seam — a pure string+selection
 * transform (the palette inserts through the same seam via {type:"insert"}).
 * Wrapping ops toggle rather than nest; line ops apply across every line the
 * selection touches; the returned selection is the contract that the caret
 * survives every op.
 *
 * Pure module: no DOM globals at parse time; renderTo reaches the document
 * only through el.ownerDocument, so tests run against a stub.
 */

// ---------- parse ----------

const FENCE_OPEN = /^```(.*)$/;
const FENCE_CLOSE = /^```\s*$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const RULE = /^-{3,}\s*$/;
const BULLET = /^(\s*)([-*+])\s+(.*)$/;
const ORDERED = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const MAX_DEPTH = 8; // quotes-in-quotes beyond this degrade to text, never throw

function parseMarkdown(src) {
  const s = typeof src === "string" ? src : String(src ?? "");
  return { type: "doc", children: parseBlocks(s.split("\n"), 0) };
}

function matchListLine(line) {
  let m = line.match(BULLET);
  if (m) return { indent: m[1].length, ordered: false, num: null, text: m[3] };
  m = line.match(ORDERED);
  if (m) return { indent: m[1].length, ordered: true, num: +m[2], text: m[3] };
  return null;
}

function isBlockStart(line) {
  return HEADING.test(line) || RULE.test(line) || /^>/.test(line) ||
    FENCE_OPEN.test(line) || (matchListLine(line)?.indent === 0);
}

function parseBlocks(lines, depth) {
  if (depth > MAX_DEPTH)
    return [{ type: "para", children: [{ type: "text", text: lines.join("\n") }] }];
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }

    const f = line.match(FENCE_OPEN);
    if (f) {
      let close = -1;
      for (let j = i + 1; j < lines.length; j++)
        if (FENCE_CLOSE.test(lines[j])) { close = j; break; }
      if (close >= 0) {
        // opaque node; info string and body byte-identical through parse
        out.push({ type: "fence", info: f[1].trim(),
          body: lines.slice(i + 1, close).join("\n") });
        i = close + 1; continue;
      }
      // unclosed fence: the literal characters typed, parsing continues
      out.push({ type: "para", children: [{ type: "text", text: line }] });
      i++; continue;
    }

    const h = line.match(HEADING);
    if (h) {
      out.push({ type: "heading", level: h[1].length,
        children: parseInline(h[2].replace(/\s+#+\s*$/, "")) });
      i++; continue;
    }

    if (RULE.test(line)) { out.push({ type: "rule" }); i++; continue; }

    if (/^>/.test(line)) {
      const q = [];
      while (i < lines.length && /^>/.test(lines[i])) {
        q.push(lines[i].replace(/^> ?/, "")); i++;
      }
      out.push({ type: "quote", children: parseBlocks(q, depth + 1) });
      continue;
    }

    const li = matchListLine(line);
    if (li && li.indent === 0) {
      const [node, next] = parseList(lines, i);
      out.push(node); i = next; continue;
    }

    // paragraph: gather until a blank line or another block starts
    const para = [];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !isBlockStart(lines[i])) {
      para.push(lines[i]); i++;
    }
    if (!para.length) { // a block-start we cannot consume (defensive; unreachable)
      para.push(lines[i]); i++;
    }
    const children = [];
    para.forEach((ln, k) => {
      const hard = /\S {2,}$/.test(ln); // two+ trailing spaces = hard break
      children.push(...parseInline(ln.replace(/\s+$/, "")));
      if (k < para.length - 1)
        children.push(hard ? { type: "br" } : { type: "text", text: " " });
    });
    out.push({ type: "para", children });
  }
  return out;
}

function parseList(lines, i) {
  const first = matchListLine(lines[i]);
  const ordered = first.ordered;
  const items = [];
  while (i < lines.length) {
    const m = matchListLine(lines[i]);
    if (!m || m.indent !== 0 || m.ordered !== ordered) break;
    const item = { children: parseInline(m.text), sub: null };
    i++;
    // ONE nesting level: an immediately following indented run is the sub-list;
    // anything deeper is flattened into it (deeper nesting is out of the subset)
    const subItems = [];
    let subOrdered = null;
    while (i < lines.length) {
      const sm = matchListLine(lines[i]);
      if (!sm || sm.indent === 0) break;
      if (subOrdered === null) subOrdered = sm.ordered;
      subItems.push({ children: parseInline(sm.text), sub: null });
      i++;
    }
    if (subItems.length)
      item.sub = { type: "list", ordered: subOrdered, start: 1, items: subItems };
    items.push(item);
  }
  return [{ type: "list", ordered, start: first.num ?? 1, items }, i];
}

function parseInline(s, depth) {
  depth = depth || 0;
  const out = [];
  let buf = "", i = 0;
  const flush = () => { if (buf) { out.push({ type: "text", text: buf }); buf = ""; } };
  if (depth > MAX_DEPTH) return [{ type: "text", text: s }];
  while (i < s.length) {
    const c = s[i];
    if (c === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > i + 1) { flush(); out.push({ type: "code", text: s.slice(i + 1, end) }); i = end + 1; continue; }
      buf += c; i++; continue;
    }
    if (s.startsWith("**", i)) {
      const end = s.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: "strong", children: parseInline(s.slice(i + 2, end), depth + 1) });
        i = end + 2; continue;
      }
      buf += "*"; i++; continue; // lone markers are the literal characters typed
    }
    if (c === "*") {
      const end = s.indexOf("*", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "em", children: parseInline(s.slice(i + 1, end), depth + 1) });
        i = end + 1; continue;
      }
      buf += c; i++; continue;
    }
    if (c === "[") {
      const close = s.indexOf("]", i + 1);
      if (close > i && s[close + 1] === "(") {
        const rp = s.indexOf(")", close + 2);
        if (rp >= 0) {
          flush();
          out.push({ type: "link", href: s.slice(close + 2, rp),
            children: parseInline(s.slice(i + 1, close), depth + 1) });
          i = rp + 1; continue;
        }
      }
      buf += c; i++; continue; // stray [ is the literal character typed
    }
    buf += c; i++;
  }
  flush();
  return out;
}

// ---------- render: DOM nodes only, no HTML-string sinks ----------

const SAFE_SCHEME = /^(https?:|mailto:)/i;

/** null = refuse: the construct renders as literal source text (inert AND
 * nothing lost). Allow-list, not deny-list: http, https, mailto, #fragment. */
function safeHref(href) {
  const t = String(href ?? "").trim();
  if (t.startsWith("#")) return t;
  if (SAFE_SCHEME.test(t)) return t;
  return null;
}

function plainText(children) {
  let t = "";
  for (const n of children || []) {
    if (n.type === "text") t += n.text;
    else if (n.type === "code") t += "`" + n.text + "`";
    else if (n.type === "br") t += "\n";
    else t += plainText(n.children);
  }
  return t;
}

function renderTo(el, ast) {
  const doc = el.ownerDocument;
  while (el.firstChild) el.removeChild(el.firstChild);
  for (const b of (ast && ast.children) || []) el.appendChild(blockNode(doc, b));
  return el;
}

function blockNode(doc, b) {
  switch (b.type) {
    case "heading": {
      const h = doc.createElement("h" + Math.min(6, Math.max(1, b.level)));
      appendInline(doc, h, b.children); return h;
    }
    case "para": {
      const p = doc.createElement("p");
      appendInline(doc, p, b.children); return p;
    }
    case "rule": return doc.createElement("hr");
    case "quote": {
      const q = doc.createElement("blockquote");
      for (const c of b.children) q.appendChild(blockNode(doc, c));
      return q;
    }
    case "fence": {
      // opaque: preformatted text; the info string rides as data-info for
      // consumers (the chart block's reader lives elsewhere, by design)
      const pre = doc.createElement("pre");
      const code = doc.createElement("code");
      if (b.info) code.setAttribute("data-info", b.info);
      code.textContent = b.body;
      pre.appendChild(code); return pre;
    }
    case "list": {
      const l = doc.createElement(b.ordered ? "ol" : "ul");
      if (b.ordered && b.start !== 1) l.setAttribute("start", String(b.start));
      for (const it of b.items) {
        const li = doc.createElement("li");
        appendInline(doc, li, it.children);
        if (it.sub) li.appendChild(blockNode(doc, it.sub));
        l.appendChild(li);
      }
      return l;
    }
    default: { // unknown node type: its text content, never a throw
      const p = doc.createElement("p");
      p.textContent = plainText(b.children);
      return p;
    }
  }
}

function appendInline(doc, el, children) {
  for (const n of children || []) {
    switch (n.type) {
      case "text": el.appendChild(doc.createTextNode(n.text)); break;
      case "br": el.appendChild(doc.createElement("br")); break;
      case "code": {
        const c = doc.createElement("code");
        c.textContent = n.text; el.appendChild(c); break;
      }
      case "em": case "strong": {
        const e = doc.createElement(n.type);
        appendInline(doc, e, n.children); el.appendChild(e); break;
      }
      case "link": {
        const href = safeHref(n.href);
        if (href === null) {
          // refused scheme: the literal source text, visible and inert
          el.appendChild(doc.createTextNode(
            "[" + plainText(n.children) + "](" + n.href + ")"));
        } else {
          const a = doc.createElement("a");
          a.setAttribute("href", href);
          a.setAttribute("rel", "noopener noreferrer");
          appendInline(doc, a, n.children);
          el.appendChild(a);
        }
        break;
      }
      default: el.appendChild(doc.createTextNode(plainText([n])));
    }
  }
}

// ---------- applyEdit: the toolbar's (and the palette's) seam ----------

/**
 * applyEdit(src, sel, op) → { src, selection:{start,end} }
 * sel: {start,end} string indices (clamped, ordered; never throws).
 * ops: {type:"insert",text} · {type:"strong"|"em"|"code"} ·
 *      {type:"link"} · {type:"heading",level} ·
 *      {type:"bullet"|"ordered"|"quote"}
 * Wrapping ops TOGGLE rather than nest (already-wrapped selection unwraps,
 * markers around the selection unwrap). Line ops apply across every line the
 * selection touches, and toggle off only when EVERY non-blank line already
 * carries the marker. The returned selection is exact — the caret's survival
 * is the contract.
 */
function applyEdit(src, sel, op) {
  const s = typeof src === "string" ? src : String(src ?? "");
  let start = Math.max(0, Math.min(s.length, (sel && sel.start) | 0));
  let end = Math.max(0, Math.min(s.length, (sel && sel.end) | 0));
  if (end < start) [start, end] = [end, start];
  if (!op || typeof op.type !== "string")
    return { src: s, selection: { start, end } };

  switch (op.type) {
    case "insert": {
      const t = String(op.text ?? "");
      const out = s.slice(0, start) + t + s.slice(end);
      const caret = start + t.length;
      return { src: out, selection: { start: caret, end: caret } };
    }
    case "strong": return wrapToggle(s, start, end, "**");
    case "em": return wrapToggle(s, start, end, "*");
    case "code": return wrapToggle(s, start, end, "`");
    case "link": {
      if (start === end) {
        const t = "[text](url)";
        return { src: s.slice(0, start) + t + s.slice(end),
          selection: { start: start + 1, end: start + 5 } }; // "text" selected
      }
      const inner = s.slice(start, end);
      const out = s.slice(0, start) + "[" + inner + "](url)" + s.slice(end);
      const u = start + 1 + inner.length + 2;
      return { src: out, selection: { start: u, end: u + 3 } }; // "url" selected
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, op.level | 0 || 1));
      const marker = "#".repeat(level) + " ";
      return lineOp(s, start, end,
        (line) => {
          const cur = line.match(/^(#{1,6})\s+/);
          return !!(cur && cur[1].length === level);
        },
        (line) => { // apply
          const cur = line.match(/^(#{1,6})\s+/);
          return marker + (cur ? line.slice(cur[0].length) : line);
        },
        (line) => line.replace(/^(#{1,6})\s+/, "")); // remove
    }
    case "quote":
      return lineOp(s, start, end,
        (line) => /^> /.test(line),
        (line) => /^> /.test(line) ? line : "> " + line,
        (line) => line.replace(/^> ?/, ""));
    case "bullet":
      return lineOp(s, start, end,
        (line) => /^[-*+] /.test(line),
        (line) => /^[-*+] /.test(line) ? line
          : "- " + line.replace(/^(\d{1,9})[.)]\s+/, ""),
        (line) => line.replace(/^[-*+]\s+/, ""));
    case "ordered": {
      let n = 0;
      return lineOp(s, start, end,
        (line) => /^\d{1,9}[.)] /.test(line),
        (line) => (++n) + ". " +
          line.replace(/^[-*+]\s+/, "").replace(/^\d{1,9}[.)]\s+/, ""),
        (line) => line.replace(/^\d{1,9}[.)]\s+/, ""));
    }
    default: // unknown op: a no-op, never a throw — content is data
      return { src: s, selection: { start, end } };
  }
}

function wrapToggle(s, start, end, m) {
  const L = m.length;
  if (start === end) {
    // empty selection: open a pair, caret between the markers
    const out = s.slice(0, start) + m + m + s.slice(end);
    return { src: out, selection: { start: start + L, end: start + L } };
  }
  const inner = s.slice(start, end);
  if (inner.length >= 2 * L && inner.startsWith(m) && inner.endsWith(m)) {
    // selection includes the markers: unwrap, select the bare text
    const bare = inner.slice(L, inner.length - L);
    return { src: s.slice(0, start) + bare + s.slice(end),
      selection: { start, end: start + bare.length } };
  }
  if (s.slice(start - L, start) === m && s.slice(end, end + L) === m) {
    // markers surround the selection: unwrap, selection shifts left
    return { src: s.slice(0, start - L) + inner + s.slice(end + L),
      selection: { start: start - L, end: end - L } };
  }
  const out = s.slice(0, start) + m + inner + m + s.slice(end);
  return { src: out, selection: { start: start + L, end: end + L } };
}

function lineOp(s, start, end, has, add, remove) {
  const ls = s.lastIndexOf("\n", start - 1) + 1;
  let le = s.indexOf("\n", end);
  if (le < 0) le = s.length;
  const seg = s.slice(ls, le);
  const lines = seg.split("\n");
  const marked = lines.filter((l) => l.trim() !== "");
  const allHave = marked.length > 0 && marked.every(has);
  const outLines = lines.map((l) => l.trim() === "" ? l : (allHave ? remove(l) : add(l)));
  const newSeg = outLines.join("\n");
  const out = s.slice(0, ls) + newSeg + s.slice(le);
  if (start === end && lines.length === 1) {
    // single-line caret: it rides the line's prefix change, clamped to the line
    const delta = outLines[0].length - lines[0].length;
    const caret = Math.max(ls, Math.min(ls + outLines[0].length, start + delta));
    return { src: out, selection: { start: caret, end: caret } };
  }
  // multi-line (or ranged) selection: select the whole transformed range
  return { src: out, selection: { start: ls, end: ls + newSeg.length } };
}

// ---------- load-time assertions (golden rule 1, site form) ----------

{
  const probe = parseMarkdown("# h\n\n**b** *i* `c` [t](https://x)\n\n```chart\nX\n```\n");
  if (probe.children.length !== 3 || probe.children[2].info !== "chart" ||
      probe.children[2].body !== "X")
    throw new Error("markdown: the probe document must parse to its three blocks");
  if (safeHref("javascript:alert(1)") !== null || safeHref("data:text/html,x") !== null)
    throw new Error("markdown: unsafe schemes must refuse");
  if (safeHref("https://a.b") === null || safeHref("#top") === null)
    throw new Error("markdown: safe schemes must pass");
  const e1 = applyEdit("ab", { start: 0, end: 2 }, { type: "strong" });
  if (e1.src !== "**ab**" || e1.selection.start !== 2 || e1.selection.end !== 4)
    throw new Error("markdown: wrap must preserve the selection");
  const e2 = applyEdit(e1.src, e1.selection, { type: "strong" });
  if (e2.src !== "ab") throw new Error("markdown: wrap must toggle, not nest");
  if (JSON.stringify(parseMarkdown("<b>x</b>").children[0].children[0]) !==
      JSON.stringify({ type: "text", text: "<b>x</b>" }))
    throw new Error("markdown: raw HTML must be text, not markup");
}
return { parseMarkdown, safeHref, renderTo, applyEdit };
})();
/* ===== hub/prose-editor.mjs ===== */
const __m_hub_prose_editor_mjs = (() => {
const { applyEdit, safeHref } = __m_engine_markdown_mjs;
/* prose-editor.mjs — WRITING THAT IS FORMATTED AS YOU TYPE, for the focus journal (261217). The idea is 1000 Words'
 * writing pad (Daniel named it as the model), written again here for this family.
 *
 * THE TEXT IS PLAIN MARKDOWN AND IT IS THE TRUTH: the page is drawn from it, one block per line, with every character of
 * the text in the page. A symbol (**, #, [ ]( )) is hidden except where the cursor is, so offsets in the page and in
 * the text are the same numbers. Every edit goes through the text and is drawn back; only an input method (IME,
 * dictation) writes to the page, and is read back when it ends. Formatting is engine/markdown.mjs's applyEdit and links
 * pass its safeHref: no second copy of either. Nodes are built, never parsed from strings, so typed HTML is text. */

const INLINE = /(`)([^`]+)`|(\*\*)(\S(?:.*?\S)?)\*\*|(\*)([^*\s](?:[^*]*[^*\s])?)\*|(\[)([^\]]+)\]\(([^()\s]*)\)/;

/** a line → { kind, lead }: what it is, and how many characters of symbol begin it */
function lineKind(t) {
  let m;
  if (t === "") return { kind: "nil", lead: 0 };
  if ((m = t.match(/^(#{1,3})\s+/))) return { kind: `h${m[1].length}`, lead: m[0].length };
  if (/^-{3,}\s*$/.test(t)) return { kind: "hr", lead: t.length };
  if ((m = t.match(/^>\s?/))) return { kind: "quote", lead: m[0].length };
  if ((m = t.match(/^[-*+]\s+/))) return { kind: "ul", lead: m[0].length };
  if ((m = t.match(/^\d{1,9}[.)]\s+/))) return { kind: "ol", lead: m[0].length };
  return { kind: "p", lead: 0 };
}

/** Enter at `at` → { text, at }: a list goes on (an empty item ends it), a paragraph ends with a blank line */
function enterAt(text, a, b, soft = false) {
  const s = text.lastIndexOf("\n", a - 1) + 1, line = text.slice(s, (text.indexOf("\n", a) + 1 || text.length + 1) - 1);
  const { kind, lead } = lineKind(line);
  if (!soft && ["ul", "ol", "quote"].includes(kind) && a >= s + lead) {
    if (line.length === lead) return { text: text.slice(0, s) + text.slice(b), at: s };
    const n = line.match(/^(\d+)([.)]\s+)/), next = n ? `${Number(n[1]) + 1}${n[2]}` : line.slice(0, lead);
    return { text: text.slice(0, a) + "\n" + next + text.slice(b), at: a + 1 + next.length };
  }
  const gap = soft || kind === "nil" || a === s ? "\n" : "\n\n";
  return { text: text.slice(0, a) + gap + text.slice(b), at: a + gap.length };
}

/** Backspace with nothing selected → the start of what it takes */
function backFrom(text, a) {
  const s = text.lastIndexOf("\n", a - 1) + 1, e = text.indexOf("\n", a), { lead, kind } = lineKind(text.slice(s, e < 0 ? text.length : e));
  if (lead && kind !== "hr" && a === s + lead) return s;
  if (a === s && text.slice(a - 2, a) === "\n\n") return a - 2;
  return a - ([...text.slice(Math.max(0, a - 2), a)].pop() || "").length;
}

/** Bold or italic over a selection → { src, selection }. Markdown's symbols do not reach across lines, so each line of a
 * longer selection is wrapped on its own, after its bullet or heading sign */
function wrapLines(text, a, b, op) {
  const sym = { strong: "**", em: "*" }[op.type], picked = text.slice(a, b);
  if (!sym || !picked.includes("\n")) return applyEdit(text, { start: a, end: b }, op);
  const parts = [];
  let o = text.lastIndexOf("\n", a - 1) + 1;
  for (const line of text.slice(o, b).split("\n")) {
    const whole = text.slice(o, (text.indexOf("\n", o) + 1 || text.length + 1) - 1), { kind, lead } = lineKind(whole);
    let x = Math.max(a, o + lead), y = o + line.length;
    while (x < y && /\s/.test(text[x])) x++;
    while (y > x && /\s/.test(text[y - 1])) y--;
    if (kind !== "hr" && x < y) parts.push([x, y]);
    o += line.length + 1;
  }
  const n = sym.length, has = ([x, y]) => { const s = text.slice(x, y); return s.length > 2 * n && s.startsWith(sym) && s.endsWith(sym) && (n === 2 || !s.startsWith("**") || s.startsWith("***")); };
  const off = parts.length > 0 && parts.every(has);
  let src = text, grew = 0;
  for (const [x, y] of parts.reverse()) {
    if (!off && has([x, y])) continue;
    const s = src.slice(x, y), now = off ? s.slice(n, -n) : sym + s + sym;
    src = src.slice(0, x) + now + src.slice(y); grew += now.length - s.length;
  }
  return { src, selection: { start: a, end: b + grew } };
}

function mountProse(host, { text = "", label, placeholder = "", onChange = () => {}, onFocus = () => {} }) {
  const d = host.ownerDocument, win = d.defaultView;
  const mk = (tag, cls, txt) => { const n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const ed = mk("div", "fj-ed");
  for (const [k, v] of Object.entries({ contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": label, spellcheck: "true" })) ed.setAttribute(k, v);
  host.appendChild(ed);
  let t = text, a = text.length, b = a, busy = false, undo = [], redo = [], last = { key: "", at: 0 };

  /* ---- draw ---- */
  const inline = (into, s) => {
    while (s) {
      const m = s.match(INLINE);
      if (!m) { plain(into, s); return; }
      plain(into, s.slice(0, m.index));
      const open = m[1] || m[3] || m[5] || m[7], inner = m[2] || m[4] || m[6] || m[8];
      const q = mk("span", "fj-tk"); q.dataset.k = { "`": "code", "**": "strong", "*": "em", "[": "link" }[open];
      q.appendChild(mark(open));
      if (open === "`") q.append(inner); else inline(q, inner);
      q.appendChild(mark(m[0].slice(open.length + inner.length)));
      if (open === "[") q.dataset.href = m[9];
      into.appendChild(q); s = s.slice(m.index + m[0].length);
    }
  };
  /* a music sign falls back to a wide symbol font in most serifs: it gets its own span, so it sits against its letter */
  const plain = (into, s) => { for (const part of s.split(/([♭♯♮])/)) if (part) into.append(/^[♭♯♮]$/.test(part) ? mk("span", "fj-ac", part) : part); };
  const mark = (s) => { const n = mk("span", "fj-mk", s); n.hidden = true; return n; };
  const drawLine = (s) => {
    const n = mk("div", "fj-ln"), { kind, lead } = lineKind(s);
    n.dataset.k = kind; n.dataset.open = "false"; n._t = s;
    if (lead && kind !== "ol") { n.appendChild(mark(s.slice(0, lead))); inline(n, s.slice(lead)); } else inline(n, s);
    if (!s || lead === s.length) n.appendChild(d.createElement("br"));
    return n;
  };
  const draw = () => {
    const L = t.split("\n"), was = [...ed.childNodes];
    let i = 0, k = 0;
    while (i < L.length && i < was.length && was[i]._t === L[i] && was[i]._ok) i++;
    while (k < L.length - i && k < was.length - i && was[was.length - 1 - k]._t === L[L.length - 1 - k] && was[was.length - 1 - k]._ok) k++;
    for (const n of was.slice(i, was.length - k)) n.remove();
    const before = ed.childNodes[i] || null;
    for (const s of L.slice(i, L.length - k)) { const n = drawLine(s); n._ok = true; ed.insertBefore(n, before); }
    const all = [...ed.childNodes];
    all.forEach((n, x) => { n.dataset.gap = String(!L[x] && x > 0 && x < L.length - 1 && !!L[x - 1]); });   // the blank line between two paragraphs is their space
    if (t) delete ed.dataset.ph; else ed.dataset.ph = placeholder;
  };
  const marks = () => {
    const here = d.activeElement === ed;
    let o = 0;
    for (const n of ed.childNodes) {
      const end = o + n._t.length, cur = here && b >= o && a <= end;
      n.dataset.open = String(cur);   // its symbols are showing, so a bullet does not stand beside its own dash
      for (const m of n.querySelectorAll(".fj-mk")) {
        const q = m.parentElement;
        if (q === n) { m.hidden = !cur; continue; }
        const [x, y] = [offIn(n, q, 0), offIn(n, q, q.childNodes.length)];
        m.hidden = !(cur && b >= o + x && a <= o + y);
      }
      o = end + 1;
    }
  };

  /* ---- the cursor: text offsets ↔ places in the page ---- */
  const offIn = (line, node, off) => { const r = d.createRange(); r.setStart(line, 0); r.setEnd(node, off); return r.toString().length; };
  const posOf = (node, off) => {
    const kids = [...ed.childNodes], start = (i) => kids.slice(0, i).reduce((n, x) => n + x.textContent.length + 1, 0);
    if (node === ed) return Math.min(t.length, start(off));
    let line = node; while (line && line.parentNode !== ed) line = line.parentNode;
    return line ? Math.min(t.length, start(kids.indexOf(line)) + offIn(line, node, off)) : t.length;
  };
  const placeAt = (p) => {
    let line = ed.firstChild, o = p;
    while (line.nextSibling && o > line._t.length) { o -= line._t.length + 1; line = line.nextSibling; }
    const w = d.createTreeWalker(line, 4);   // text nodes
    let n, hit = null;
    while ((n = w.nextNode())) { if (o <= n.length) { hit = [n, o]; if (o < n.length || !w.nextNode()) break; w.previousNode(); if (!n.parentElement.hidden) break; } o -= n.length; }
    return hit || [line, 0];
  };
  const read = () => {
    const s = win.getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return false;
    const x = posOf(s.anchorNode, s.anchorOffset), y = posOf(s.focusNode, s.focusOffset);
    a = Math.min(x, y); b = Math.max(x, y); return true;
  };
  const place = () => {
    if (d.activeElement !== ed) return;
    const [n, o] = placeAt(a), [m, p] = a === b ? [n, o] : placeAt(b);
    win.getSelection().setBaseAndExtent(n, o, m, p);
    const line = ed.contains(n) && (n.nodeType === 3 ? n.parentElement : n);
    if (line && line.scrollIntoView) line.scrollIntoView({ block: "nearest" });
  };

  /* ---- every edit ---- */
  const put = (next, x, y = x, key = "") => {
    if (next !== t) {
      const now = Date.now();
      if (!key || key !== last.key || now - last.at > 1200) undo.push([t, a, b]);
      if (undo.length > 300) undo.shift();
      redo = []; last = { key, at: now };
    }
    const changed = next !== t;
    t = next; a = x; b = y; draw(); marks(); place();
    if (changed) onChange(t);
  };
  const back = (from, to) => { const h = from.pop(); if (!h) return; to.push([t, a, b]); last.key = ""; [t, a, b] = h; draw(); marks(); place(); onChange(t); };
  const format = (op) => { ed.focus(); const r = wrapLines(t, a, b, op); put(r.src, r.selection.start, r.selection.end); };

  ed.addEventListener("beforeinput", (e) => {
    const k = e.inputType;
    if (busy || e.isComposing || /Composition/.test(k)) return;
    e.preventDefault(); read();
    if (k === "historyUndo") return back(undo, redo);
    if (k === "historyRedo") return back(redo, undo);
    if (k === "formatBold") return format({ type: "strong" });
    if (k === "formatItalic") return format({ type: "em" });
    if (k === "insertParagraph" || k === "insertLineBreak") { const r = enterAt(t, a, b, k === "insertLineBreak"); return put(r.text, r.at); }
    let [x, y] = [a, b];
    const rs = e.getTargetRanges ? e.getTargetRanges() : [];
    if (/^delete/.test(k)) {
      if (x === y) {
        if (k === "deleteContentBackward") x = backFrom(t, a);
        else if (rs[0]) { x = posOf(rs[0].startContainer, rs[0].startOffset); y = posOf(rs[0].endContainer, rs[0].endOffset); }
        if (x === y && k === "deleteContentForward") y = Math.min(t.length, x + 1);
      }
      return x < y ? put(t.slice(0, x) + t.slice(y), x, x, "delete") : undefined;
    }
    const s = e.data ?? (e.dataTransfer ? e.dataTransfer.getData("text/plain") : null);
    if (s == null) return;
    if (k === "insertReplacementText" && rs[0]) { x = posOf(rs[0].startContainer, rs[0].startOffset); y = posOf(rs[0].endContainer, rs[0].endOffset); }
    const clean = s.replace(/\r\n?/g, "\n");
    put(t.slice(0, x) + clean + t.slice(y), x + clean.length, x + clean.length, k === "insertText" && !/\s/.test(clean) ? "type" : "");
  });
  const sync = () => {
    const was = [t, a, b], now = [...ed.childNodes].map((n) => n.textContent).join("\n");
    for (const n of ed.childNodes) n._ok = false;
    t = now; read();
    if (now !== was[0]) { undo.push(was); redo = []; last.key = ""; }
    draw(); marks(); place();
    if (now !== was[0]) onChange(t);
  };
  ed.addEventListener("compositionstart", () => { busy = true; });
  ed.addEventListener("compositionend", () => { busy = false; win.setTimeout(() => { if (!busy) sync(); }, 0); });
  ed.addEventListener("input", () => { if (!busy) sync(); });
  for (const k of ["copy", "cut"]) ed.addEventListener(k, (e) => {
    read(); if (a === b) return;
    e.preventDefault(); e.clipboardData.setData("text/plain", t.slice(a, b));
    if (k === "cut") put(t.slice(0, a) + t.slice(b), a);
  });
  ed.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || busy) return;
    const k = e.key.toLowerCase(), act = { z: () => (e.shiftKey ? back(redo, undo) : back(undo, redo)), y: () => back(redo, undo),
      b: () => format({ type: "strong" }), i: () => format({ type: "em" }), k: () => format({ type: "link" }) }[k];
    if (act) { e.preventDefault(); read(); act(); }
  });
  ed.addEventListener("click", (e) => {
    const q = (e.metaKey || e.ctrlKey) && e.target.closest("[data-href]"), href = q && safeHref(q.dataset.href);
    if (href) win.open(href, "_blank", "noopener");
  });
  ed.addEventListener("focus", () => { onFocus(); win.setTimeout(() => { if (read()) marks(); }, 0); });
  ed.addEventListener("blur", marks);
  const sel = () => { if (!busy && d.activeElement === ed && read()) marks(); };
  d.addEventListener("selectionchange", sel);
  draw();
  return { el: ed, get: () => t, format, focus: () => ed.focus(),
    set: (next) => { put(next, Math.min(a, next.length)); },
    destroy: () => { d.removeEventListener("selectionchange", sel); ed.remove(); } };
}
return { lineKind, enterAt, backFrom, wrapLines, mountProse };
})();
/* ===== hub/focus-seam.mjs ===== */
const __m_hub_focus_seam_mjs = (() => {
/* focus-seam.mjs — WHAT EVERY APP BRINGS TO A focus JOURNAL (261217, Daniel: études "only from multetudes. Is that
 * correct?"). One function, self-contained, carried the way wireThemeToggle is: a door's module calls it, the bridge's
 * pages and the hand pages hold its source verbatim (hub/tests/focus-seam.test.mjs pins every copy).
 *
 * It does one of two things, and the page says which:
 *
 *   AS ITSELF   the app gets a Focus button. The journal is Multetudes' (one journal, one place its rules live); it opens
 *               over the app in a frame and is handed what is on screen: the étude, the app's own words for it, the cards
 *               it can show, the notes in its notepad. On a downloaded copy there is no site to open it from, and the
 *               button says so. Nothing leaves the computer (charter §5, §6).
 *   AS A GUEST  a page carrying the focusGuest mark was put in a journal by the journal. It shows only the cards it
 *               is told to, reports its settings when they change, says when it starts to sound and stops when asked.
 *
 * The app declares, and stays the owner of all of it:
 *   { doc, app, v, title, snapshot(), apply(data), stop(), say(data), name(data), cards, bury, notes() }
 *   say    the étude as a paragraph, read off its own settings · name   a short name for it
 *   cards  [{ id, title, hint, chosen, find() → an element or several }] · bury   what "All settings" still leaves out
 *   read   a location hash → the étude link's { app, snapshot } or { reason } (engine/etude-link.mjs, the one reader): a journal's
 *          "Open in …" comes back through it · link(data)  what may travel in one: data, null (typed changes never do,
 *          charter §6), or false for an app that cannot open a link
 *   notes  { title, pad, entries }, the notepad's document, or absent */
function focusSeam(host) {
  const d = host.doc, win = d.defaultView, root = d.documentElement;
  const el = (tag, text, css) => { const n = d.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const said = (data) => { try { return host.say(data) || ""; } catch (e) { return ""; } };
  const plain = ({ app, v, ...data }) => data;   // an étude block names its app and version itself
  const about = (data) => ({ data: plain(data), said: said(data), name: host.name(data), link: host.link ? ((l) => l && plain(l))(host.link(data)) : plain(data) });
  const cards = () => host.cards.filter((c) => [].concat(c.find() || []).length).map((c) => ({ id: c.id, title: c.title, hint: c.hint, chosen: !!c.chosen }));

  if (d.getElementById("focusGuest")) {
    const tell = (m) => win.parent.postMessage({ focusGuest: 1, ...m }, "*");
    const css = el("style");
    css.textContent = "html.fg,html.fg body{height:auto!important;min-height:0!important;overflow:hidden;background:transparent!important}" +
      "html.fg body{display:flow-root!important;margin:0!important;padding:0!important;max-width:none!important}" +
      "html.fg-cards body :not(.fg-path,.fg-on,.fg-on *){display:none!important}" +
      "html.fg-cards .fg-path{display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;max-width:none!important;width:auto!important}" +
      "html.fg-cards .fg-on{margin:0 0 10px!important;width:auto!important;max-width:none!important}html.fg .fg-bury{display:none!important}";
    d.head.append(css); root.classList.add("fg", "fg-cards");
    try { win.Storage.prototype.setItem = () => {}; } catch (e) { /* no storage here: nothing to protect */ }   // the journal keeps this étude; the app's own saved settings and notes are left as they are
    let show = [], was = "", due = 0, set = false;
    const mark = () => {
      due = 0;
      for (const n of d.querySelectorAll(".fg-on,.fg-path,.fg-bury")) n.classList.remove("fg-on", "fg-path", "fg-bury");
      for (const s of ["#focusBtn", "#themeBtn", ...(host.bury || [])]) for (const n of d.querySelectorAll(s)) n.classList.add("fg-bury");
      for (const c of host.cards) if (show.includes(c.id)) for (const n of [].concat(c.find() || [])) {
        n.classList.add("fg-on");
        for (let p = n.parentElement; p && p !== d.body; p = p.parentElement) p.classList.add("fg-path");
      }
      size();
    };
    const size = () => tell({ say: "size", height: Math.ceil(d.body.getBoundingClientRect().height) });
    const look = () => {   // an app's settings have many doors; whatever was pressed, the answer is its own snapshot
      if (!set) return;
      const data = host.snapshot(), now = JSON.stringify(data);
      if (now !== was) { was = now; tell({ say: "changed", ...about(data) }); }
    };
    let timer = 0;
    const soon = () => { win.clearTimeout(timer); timer = win.setTimeout(look, 160); };
    for (const k of ["input", "change", "click", "pointerup", "keyup"]) d.addEventListener(k, soon, true);
    new win.MutationObserver(() => { if (!due) due = win.requestAnimationFrame(mark); }).observe(d.body, { childList: true, subtree: true });   // a board the app draws again is still the card
    new win.ResizeObserver(size).observe(d.body);
    let heard = 0;
    for (const K of [win.AudioScheduledSourceNode, win.AudioBufferSourceNode]) {
      if (!K || !Object.prototype.hasOwnProperty.call(K.prototype, "start")) continue;
      const start = K.prototype.start;
      K.prototype.start = function (...a) { const t = Date.now(); if (t - heard > 150) { heard = t; tell({ say: "sound" }); } return start.apply(this, a); };
    }
    win.addEventListener("message", (e) => {
      const m = e.data;
      if (e.source !== win.parent || !m || !m.focusHost) return;
      if (m.say === "stop") host.stop();
      if (m.say === "theme" || m.say === "set") { if (m.light) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme"); }
      if (m.say === "set") {
        if (m.data && Object.keys(m.data).length) host.apply(m.data);
        set = true; const data = host.snapshot(); was = JSON.stringify(data);
        tell({ say: "ready", cards: cards(), ...about(data) });
      }
      if (m.say === "set" || m.say === "show") {
        show = m.cards || cards().filter((c) => c.chosen).map((c) => c.id);
        root.classList.toggle("fg-cards", !m.all); mark(); win.dispatchEvent(new win.Event("resize"));
      }
    });
    tell({ say: "hello" });
    return;
  }
  if (host.button === false) return;

  /* ONE HOME IN EVERY APP (261217, Daniel: "put the focus button in the same place on every application"): the end of the
   * Notepad's row, beside the other things that can be done with a note, and drawn as they are. */
  const last = d.getElementById("paletteBtn"), head = d.querySelector("header");
  if (!last) return;
  const btn = el("button", "Focus journal"); btn.className = last.className;
  btn.type = "button"; btn.id = "focusBtn"; btn.title = "Write in a focused journal, with this étude in it";
  last.after(btn);
  const line = () => { const n = el("div", "", "font-size:12px;line-height:1.4;color:var(--gray,#73737A)"); n.setAttribute("role", "status"); return n; };
  const note = line(); btn.parentElement.after(note);
  if (host.read && /^#etude=/.test(win.location.hash)) {   // opened from a journal: cleared once read, so a reload keeps later work
    const r = host.read(win.location.hash);
    try { win.history.replaceState(null, "", win.location.pathname + win.location.search); } catch (e) { /* a local file may refuse; the étude still opens */ }
    const top = line(); if (head) head.append(top);
    if (r.reason) top.textContent = r.reason;
    else if (r.app !== host.app) top.textContent = `This link holds an étude from ${r.app}, so it did not open here.`;
    else host.apply({ ...host.snapshot(), ...r.snapshot });
  }
  let veil = null, frame = null, slow = 0;
  const close = (text) => { win.clearTimeout(slow); if (veil) veil.remove(); veil = frame = null; note.textContent = text || ""; btn.focus(); };
  btn.addEventListener("click", () => {
    if (!/^http/.test(win.location.protocol)) { note.textContent = "Focus opens on atetudes.com. This downloaded copy cannot reach the journal; Save note keeps the étude."; return; }
    host.stop(); note.textContent = "";
    veil = el("div", "", "position:fixed;inset:0;z-index:9999;background:var(--ground,#fbfaf7)");
    frame = el("iframe", "", "position:absolute;inset:0;width:100%;height:100%;border:0"); frame.title = "Focus journal"; frame.allow = "fullscreen";
    frame.src = "../multetudes/study.html?focus=1"; veil.append(frame); d.body.append(veil);
    slow = win.setTimeout(() => close("The journal did not open. Check your connection, then try again."), 20000);
  });
  win.addEventListener("message", (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== win.location.origin || !e.data || !e.data.focusJournal) return;
    if (e.data.say === "done") close();
    if (e.data.say === "ready") {
      win.clearTimeout(slow);
      const doc = host.notes ? host.notes() : { title: "", pad: "", entries: [] };
      const entries = doc.entries.map((n) => (n.payload && n.payload.app === host.app && n.payload.data ? { ...n, ...about(n.payload.data), data: undefined } : n));
      frame.contentWindow.postMessage({ focusHand: 1, app: host.app, v: host.v, title: host.title, cards: cards(), ...about(host.snapshot()), notes: { title: doc.title || "", pad: doc.pad || "", entries } }, win.location.origin);
      frame.focus();
    }
  });
}
return { focusSeam };
})();
/* ===== hub/focus-guests.mjs ===== */
const __m_hub_focus_guests_mjs = (() => {
const { focusSeam } = __m_hub_focus_seam_mjs;
/* focus-guests.mjs — ÉTUDES FROM THE OTHER APPS, LIVE IN A JOURNAL (261217). Each is its own app, whole, in a frame: its
 * own boards, settings and clock, showing the cards the journal asks for (the other half is hub/focus-seam.mjs). So any
 * number can be live at once, two from one app included, and the journal never learns another app's insides.
 *
 * WHERE AN APP COMES FROM: this page's own source, for an étude of the app the journal lives in; the saved page's own
 * copy, when it carries one; the site's published study otherwise. A saved page carries each app it uses once. */

const GUESTS = [
  { app: "multetudes", title: "Multetudes", hint: "any key, chord type and cycle" },
  { app: "modes-from-pentatonic-boxes", title: "Modes from Pentatonic Boxes", hint: "the five boxes, with their mode tones" },
  { app: "triadetudes", title: "Triadetudes", hint: "triads, close and inverted" },
  { app: "tetradetudes", title: "Tetradetudes", hint: "four-note chords" },
  { app: "tetrad-voice-leading", title: "Tetrad Voice Leading", hint: "seventh chords by the smallest moves" },
  { app: "metronome", title: "Metronome", hint: "a click with its own settings" },
  { app: "substitute-teacher", title: "Substitute Teacher", hint: "a chord chart, one chord at a time" },
  { app: "riffraft-too", title: "RiffRaft Too", hint: "a riff, its chords and their backing" },
];
/* A FROZEN STUDY IS NEVER EDITED (engine/tests/_family.mjs): tetrad-voice-leading keeps its published bytes and has no Focus
 * button. The journal brings the seam to it instead: this text joins the copy in the frame, after the page's own script. */
const ADAPT = { "tetrad-voice-leading": `focusSeam({ doc: document, app: HOST.app, v: HOST.version, title: "Tetrad Voice Leading",
  snapshot: () => ({ ...HOST.snapshot(), step: 0 }), apply: (d) => HOST.apply(d), stop: () => { if (state.playing) play(false); if (METRO.running) metroToggle(); },
  name: (d) => DATA.keys[d.key].replace("b", "♭").replace("#", "♯") + " " + DATA.scales[d.scale].name.toLowerCase() + " seventh chords",
  say: (d) => "Seventh chords " + { S: "climb the scale", 4: "move around a cycle of fourths", 5: "move around a cycle of fifths", 6: "move around a cycle of sixths", 3: "move around a cycle of thirds" }[DATA.engines[d.eng].key] +
    " in " + DATA.keys[d.key].replace("b", "♭").replace("#", "♯") + " " + DATA.scales[d.scale].name.toLowerCase() + ", on the " + DATA.sets[d.set].label + " strings. Each chord moves to the next by the smallest steps it can. The first chord has its " +
    { R: "root", 3: "3rd", 5: "5th", 7: "7th" }[DATA.bottoms[d.bot]] + " at the bottom.",
  cards: [{ id: "study", title: "Neck and keys", hint: "the chords on the guitar and the keyboard", chosen: true, find: () => document.getElementById("stageCard") },
    { id: "play", title: "Play and step", hint: "play, and one chord at a time", chosen: true, find: () => document.getElementById("playBtn").closest(".controls") },
    { id: "metronome", title: "Metronome", hint: "the click", find: () => document.querySelector(".card.metro") }],
  link: () => false, bury: ["header", "footer", "#notepadCard", ".board"] });` };
/** an app's page as a frame takes it: marked as a guest, with the seam brought along where the page has none */
const guestPage = (app, html) => {
  const end = "</" + "script>", marked = html.replace(/<head>/i, () => `<head><script type="application/json" id="focusGuest">{}${end}`);
  if (!ADAPT[app]) return marked;
  const at = marked.lastIndexOf("</body>");
  return `${marked.slice(0, at)}<script>${String(focusSeam)}\n${ADAPT[app]}${end}${marked.slice(at)}`;
};
const guestOf = (app) => GUESTS.find((g) => g.app === app) || null;

/** the apps' pages, fetched once each: own { app, html }, carried { app: html }, and the site */
function appSources(win, own, carried) {
  const got = new Map(Object.entries({ ...carried, [own.app]: own.html }).map(([k, v]) => [k, Promise.resolve(v)]));
  return (app) => {
    if (!got.has(app)) {
      const p = guestOf(app) && /^http/.test(win.location.protocol)
        ? win.fetch(`../${app}/study.html`).then((r) => { if (!r.ok) throw new Error(`the site answered ${r.status}`); return r.text(); })
        : Promise.reject(new Error("this page does not carry it, and is not on the site"));
      got.set(app, p); p.catch(() => got.delete(app));   // a failure is asked again, never remembered
    }
    return got.get(app);
  };
}

/** put one in `seat` → { show(), stop(), theme(), remove() }. `want()` is what it should be now: { data, cards, all, light } */
function mountGuest(win, seat, { app, source, want, on }) {
  const d = win.document, frame = d.createElement("iframe");
  frame.title = (guestOf(app) || { title: app }).title; frame.className = "fj-guest"; frame.setAttribute("scrolling", "no");
  const tell = (m) => { if (frame.contentWindow) frame.contentWindow.postMessage({ focusHost: 1, ...m }, "*"); };
  const hear = (e) => {
    const m = e.data;
    if (e.source !== frame.contentWindow || !m || !m.focusGuest) return;
    if (m.say === "hello") tell({ say: "set", ...want() });   // also after a move on the page, which loads a frame again
    else if (m.say === "size") { if (m.height > 0) frame.style.height = `${m.height}px`; }
    else on[m.say](m);
  };
  win.addEventListener("message", hear);
  let gone = false, seen = null;
  const load = () => source(app).then((html) => { if (!gone) frame.srcdoc = guestPage(app, html); },
    (e) => { if (!gone) on.failed(e); });
  seat.append(frame);
  seen = new win.IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { seen.disconnect(); load(); } }, { rootMargin: "600px" });   // an app far down the page waits its turn
  seen.observe(frame);
  return { frame, show: () => { const { cards, all } = want(); tell({ say: "show", cards, all }); }, stop: () => tell({ say: "stop" }), theme: (light) => tell({ say: "theme", light }),
    remove: () => { gone = true; seen.disconnect(); win.removeEventListener("message", hear); frame.remove(); } };
}
return { GUESTS, guestPage, guestOf, appSources, mountGuest };
})();
/* ===== hub/journal-box.mjs ===== */
const __m_hub_journal_box_mjs = (() => {
const { readJournal, wordsJournal, draftMark, etudesIn, etudeOfJournal, bodyOf, tidy, toPage, fileName, PAGE_DATA_ID } = __m_engine_focus_journal_mjs;
const { etudeBlockBody, readEtudeBlock } = __m_engine_etude_block_mjs;
const { toFragment } = __m_engine_etude_link_mjs;
const { mountProse } = __m_hub_prose_editor_mjs;
const { mountGuest, guestOf } = __m_hub_focus_guests_mjs;
/* journal-box.mjs — YOUR JOURNAL, FIRST ON THE SLOG (2026-12-23, Daniel: "that might be kind of cool having the first item in
 * the slog be the users editable current session Slog"). The box above the posts on /blog/.
 *
 * ONE JOURNAL, A SECOND WINDOW ON IT. The Focus journal keeps one draft in this browser (hub/modules/focus-journal.mjs). This
 * box reads that draft with the journal's own reader, shows its newest étude live with the words beside it, and writes back
 * what is typed. It holds no second format and no second rule: the model is engine/focus-journal.mjs, the writing is
 * hub/prose-editor.mjs, the étude is its own app in a frame (hub/focus-guests.mjs), and everything longer happens in the full
 * journal, opened over the page. Nothing is sent anywhere (charter §5, §6).
 *
 * SHIPPED AS ONE FILE: tools/slog_journal.mjs writes site/assets/journal.js from this and what it imports; --check pins it.
 *
 * NEVER LOSES WORDS: a draft it cannot read is left alone; a draft another tab changed is never written over; New, Open and
 * Clear ask first while the journal is not saved to a file, and each can be undone. */





const HOST_APP = "multetudes";              // the app the journal lives in
const DRAFT = `${HOST_APP}.v1.focus`, SAVED = `${DRAFT}.saved`;
const fileMark = (text) => JSON.stringify(draftMark(text));   // as the journal stores it
const CARDS = ["neck", "staff", "keys", "chart-line", "metronome"];   // the bench's cards, as its own seam names them

/** a chord chart with no chord placed yet: Substitute Teacher's start, whose neck shows a chord nobody chose (2026-12-23, Daniel:
 * "having the substitute teacher starter neck view there is more frustrating than useful"). The rule is the app's own isBlank */
function isIdle(body) {
  const r = body ? readEtudeBlock(body) : null;
  if (!r || r.app !== "substitute-teacher") return false;
  const cs = r.snapshot.teacher && r.snapshot.teacher.chords;
  return !Array.isArray(cs) || !cs.length || (cs.length === 1 && !cs[0].anchor && !cs[0].set && !(cs[0].notes && cs[0].notes.length));
}

/** what the box shows of a journal: its newest étude and the section that holds it, or its newest words → { id, section } (id
 * null: the journal's own étude; undefined: words alone) */
function nowIn(j) {
  const it = etudesIn(j).filter((e) => bodyOf(j, e.id) && !isIdle(bodyOf(j, e.id)) && e.sections.length).at(-1);
  if (!it) return { id: undefined, section: j.sections.filter((s) => wrote(j, s)).at(-1) || j.sections.at(-1) };
  const own = it.sections.filter((s) => !(it.id === null && s.id === "s1")), shown = own.filter((s) => s.element && s.element.type !== "metronome");
  return { id: it.id, section: shown.find((s) => s.text.trim()) || shown[0] || own.find((s) => s.text.trim()) || own[0] || it.sections[0] };
}

/** a journal with nothing in it that anybody wrote or chose */
const isBlank = (j) => !j.etude && !j.etudes.length && j.sections.length === 1 && !j.sections[0].text.trim() && !j.sections[0].element && j.title === j.sections[0].title;

/** does a section hold the player's own words: any but the ones the app wrote about its étude */
const wrote = (j, s) => !!s.text.trim() && !(s.id === "s1" && j.etude && s.text === j.prose);

/** a journal an app began on a blank chart, and nobody has gone on with: the box says what a journal is for instead */
const isUnstarted = (j) => etudesIn(j).every((e) => !bodyOf(j, e.id) || isIdle(bodyOf(j, e.id))) && j.title === j.sections[0].title
  && j.sections.every((s) => !wrote(j, s) && (s.id === "s1" || (s.element && (s.of || j.etude))));

/** the player's words out, the études and what their apps say about them left in place */
function clearWords(j) {
  const c = JSON.parse(JSON.stringify(j));
  for (const s of c.sections) s.text = s.id === "s1" && c.etude ? c.prose : "";
  for (const e of c.etudes) delete e.words;
  return c;
}

/** an étude changed in its frame: what the journal then says of it. The titles and the paragraph keep up only while they are
 * still the app's own words */
function follow(j, id, { app, v, data, said, name, link }, was) {
  const h = id === null ? j : j.etudes.find((e) => e.id === id), body = etudeBlockBody(data, { app, v });
  if (body === h.etude) return false;
  h.etude = body;
  if (app === HOST_APP && id === null) { const s = j.sections.find((x) => x.id === "s1"); if (s && said && s.text === j.prose) s.text = j.prose = said; }
  else h.said = said;
  if (app !== HOST_APP) { let f = null; try { f = link === false ? "" : toFragment(link, { app, v }); } catch { /* typed changes stay here (charter §6) */ } h.link = f; }
  const intro = id === null ? j.sections.find((s) => s.id === "s1") : j.sections.find((s) => s.of === id);
  if (intro && was && was !== name && intro.title === was) { intro.title = name; if (id !== null) h.title = name; }
  return true;
}

const LOCK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="1.5"/><path d="M6.8 9V6.2a3.2 3.2 0 0 1 6.4 0V9"/></svg>';
/* the tools and the journal together (2026-12-23, Daniel: "an explanatory paragraph with links to the different tools with hints
 * on how you might use them in conjunction with the Journal"). Tetrad Voice Leading and RiffRaft have no Focus journal button */
const to = (path, name) => `<a href="/${path}/">${name}</a>`;
const TOOLS = `Build a tune’s changes in ${to("studies/substitute-teacher", "Substitute Teacher")} and note which substitutions you’d play again. Run a cycle in ${to("studies/multetudes", "Multetudes")} and name the chord that trips you up.
Work through ${to("studies/triadetudes", "Triadetudes")} or ${to("studies/tetradetudes", "Tetradetudes")}, then come back tomorrow and compare. Follow one voice through ${to("studies/tetrad-voice-leading", "Tetrad Voice Leading")}, or find a mode inside a box you already know in ${to("studies/modes-from-pentatonic-boxes", "Modes from Pentatonic Boxes")}, and describe what you heard.
Log the tempo where it stayed clean on the ${to("studies/metronome", "Metronome")}. Catch a riff in ${to("studies/riffraft-too", "RiffRaft Too")} or the original ${to("tools/riffraft", "RiffRaft")} and say where it came from. Most of these have a Focus journal button that brings what you’re playing into this journal, or you can start here with Add an étude.`;
const PAGE = `<div class="mine-top">${LOCK}<h2>Your journal</h2><span class="where">Only you can see this. It stays in this browser and is never posted.</span>
<span class="mine-chip" hidden><button type="button" class="chip" aria-expanded="false" aria-controls="mineMenu"></button><span class="mine-menu" id="mineMenu" hidden><span class="say"></span>
<button type="button" class="main" data-do="save">Save the journal<span>download it as a web page that opens offline and plays</span></button>
<button type="button" data-do="open">Open…<span>a journal you saved as a web page</span></button><hr>
<button type="button" data-do="new">New journal<span>start fresh</span></button>
<button type="button" data-do="clear">Clear words<span>take your writing out, keep the études</span></button></span></span></div>
<div class="mine-sure" role="alertdialog" aria-labelledby="mineSure" hidden><p id="mineSure"></p><button type="button" data-sure="save">Save it first</button><button type="button" data-sure="go"></button><button type="button" data-sure="no">Cancel</button></div>
<div class="mine-why" hidden><h3>Keep a practice journal</h3><p>The posts below are mine. This space is yours. Write down what you practiced, what you heard and what to try next, and it will be here when you come back.</p></div>
<div class="mine-body"><input class="mine-title" type="text" aria-label="Name of this journal" maxlength="80" autocomplete="off" hidden><p class="date" hidden></p>
<p class="mine-part" hidden></p><div class="mine-words"></div><div class="mine-etude" hidden></div><details class="mine-about" hidden><summary>About this étude</summary><p></p></details></div>
<div class="mine-foot"><button type="button" class="go" data-do="full" hidden>Open the full journal</button><button type="button" data-do="add">Add an étude</button><button type="button" data-do="reopen">Open a saved journal</button><span class="hint"></span></div>
<div class="mine-tools" hidden><h3>Something to write about</h3><p>${TOOLS}</p></div>
<p class="mine-say" role="status"><span></span> <button type="button" data-do="undo" hidden>Undo</button></p><input type="file" accept=".html,text/html" hidden>`;

function mountJournalBox(box) {
  const d = box.ownerDocument, win = d.defaultView, root = d.documentElement;
  box.innerHTML = PAGE;   // fixed text: nothing a player wrote is ever parsed as markup
  const q = (s) => box.querySelector(s), chip = q(".chip"), menu = q(".mine-menu"), sure = q(".mine-sure"), title = q(".mine-title"), words = q(".mine-words"), seat = q(".mine-etude"), file = q("input[type=file]");
  const get = (k) => { try { return win.localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { if (v === null) win.localStorage.removeItem(k); else win.localStorage.setItem(k, v); return true; } catch { return false; } };
  const day = (t, year) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  const light = () => root.getAttribute("data-theme") === "light";
  const pages = new Map();
  const source = (app) => {   // an app's published page, fetched once; a failure is asked again
    if (!pages.has(app)) {
      const p = guestOf(app) ? win.fetch(`/studies/${app}/study.html`).then((r) => { if (!r.ok) throw new Error(`the site answered ${r.status}`); return r.text(); }) : Promise.reject(new Error("this page does not know that app"));
      pages.set(app, p); p.catch(() => pages.delete(app));
    }
    return pages.get(app);
  };

  let j = null, stored = null, stuck = "";   // the journal, the draft's text as this page last read or wrote it, and why it may not be written
  let editor = null, wordsOf = null, frame = null, framed = "", name = "", timer = 0, undone = null, veil = null, wanted = null;
  const say = (text, undo = null) => { q(".mine-say span").textContent = text; undone = undo; q('[data-do="undo"]').hidden = !undo; };

  /* ---- keeping ---- */
  const keep = () => {
    timer = 0;
    if (!j || stuck) return;
    if (get(DRAFT) !== stored) { stuck = "tab"; say("Another tab has changed this journal, so what you type here is not being kept. Copy your words, then reload this page."); return; }
    const text = isBlank(j) ? null : JSON.stringify(tidy(j));
    if (!set(DRAFT, text)) { say("This browser is not keeping your words. Use Save before you leave."); paintChip(); return; }
    stored = text; paintChip();
  };
  const touched = () => { if (!timer) timer = win.setTimeout(keep, 400); say(""); paintChip(); };
  const flush = () => { if (timer) { win.clearTimeout(timer); keep(); } };
  win.addEventListener("pagehide", flush);
  const isSaved = () => !timer && stored !== null && get(SAVED) === fileMark(stored);
  const paintChip = () => {
    const blank = !j || isBlank(j), yes = !blank && isSaved();
    q(".mine-chip").hidden = blank; chip.dataset.saved = String(yes); chip.textContent = yes ? "Saved ▾" : "Not saved ▾";
    menu.querySelector(".say").textContent = yes ? "Saved to a file. This browser keeps it too." : "Not saved to a file. This browser keeps it, so a reload brings it back.";
  };

  /* ---- drawing ---- */
  const read = () => {
    stored = get(DRAFT); stuck = ""; j = null;
    if (stored === null) return;
    let r; try { r = readJournal(JSON.parse(stored)); } catch { r = { reason: "this journal cannot be read: it is damaged" }; }
    if (r.reason) { stuck = "unread"; say(`There is a journal in this browser, but ${r.reason}. It has been left as it is.`); return; }
    j = isUnstarted(r.journal) ? null : r.journal;   // what is kept stays as it is until there are words, or an étude, to take its place
  };
  const began = () => { const t = parseInt(j.id, 36); return t > 1.6e12 && t < 4e12 ? `Started ${day(t, true)}` : ""; };
  const paint = () => {
    const now = j ? nowIn(j) : { id: undefined, section: null }, s = now.section, full = !!j && !isBlank(j);
    q(".mine-why").hidden = q(".mine-tools").hidden = full || !!stuck; box.classList.toggle("new", !full && !stuck);
    title.hidden = !full; q(".date").hidden = !full || !began(); q('[data-do="full"]').hidden = !full; q('[data-do="reopen"]').hidden = full || !!stuck; q('[data-do="add"]').hidden = !!stuck;
    if (full) { title.value = j.title; q(".date").textContent = began(); }
    const part = q(".mine-part"); part.hidden = !(full && s.title && s.title !== j.title && (now.id || now.id === undefined)); part.textContent = part.hidden ? "" : s.title;
    if (!editor || wordsOf !== (s && s.id)) {
      if (editor) editor.destroy(); words.textContent = ""; wordsOf = s ? s.id : null;
      editor = stuck ? null : mountProse(words, { text: s ? s.text : "", label: "Your words", placeholder: now.id === undefined ? "What did you practice today?" : "Write about this étude…", onChange: typed });
    } else if (s && editor.get() !== s.text) editor.set(s.text);
    const h = now.id ? j.etudes.find((e) => e.id === now.id) : j, about = now.id === undefined ? "" : now.id === null ? j.sections[0].id === "s1" ? j.sections[0].text : j.prose || j.said || "" : h.words ?? h.said ?? "";
    q(".mine-about").hidden = !about; q(".mine-about p").textContent = about;
    seatEtude(now);
    menu.querySelector('[data-do="clear"]').hidden = !(j && (j.etude || j.etudes.length));
    const more = full ? j.sections.filter((x) => x !== s && !(x.id === "s1" && now.id === null)).length : 0;
    q(".hint").textContent = stuck ? "" : full ? (more ? `${more} more section${more === 1 ? "" : "s"} in the full journal.` : "") : "";
    paintChip();
  };
  const typed = (t) => {
    if (!j) { const n = `Practice, ${day(Date.now())}`; j = wordsJournal({ id: Date.now().toString(36), title: n }); wordsOf = "s1"; }
    j.sections.find((s) => s.id === wordsOf).text = t; touched();
    if (title.hidden && !isBlank(j)) say("Draft kept in this browser.");
  };
  /* The name and the date join once the first words are down: never under the cursor, and never under a press. They push the
   * buttons down, so a press that ends the writing has to land before they come. */
  let pressed = false;
  const settle = () => win.setTimeout(() => { if (!pressed && !veil && j && title.hidden && !isBlank(j) && !words.contains(d.activeElement)) paint(); }, 60);
  d.addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const up of ["pointerup", "pointercancel"]) d.addEventListener(up, () => { pressed = false; settle(); }, true);
  words.addEventListener("focusout", settle);
  title.addEventListener("input", () => { const s = j.sections.find((x) => x.id === "s1"); if (s && !j.etude && s.title === j.title) s.title = title.value; j.title = title.value; touched(); });

  const seatEtude = ({ id, section: s }) => {
    const r = id === undefined ? null : etudeOfJournal(j, id), app = r && (r.app || HOST_APP), e = s && s.element, cards = !e ? null : e.type === "app" ? e.cards || null : [e.type];
    const known = r && e && guestOf(app) && (e.type === "app" || CARDS.includes(e.type)), key = known ? JSON.stringify([j.id, id, s.id, cards, bodyOf(j, id)]) : "";
    if (key && key === framed) return;
    if (frame) frame.remove(); frame = null; framed = key; name = ""; seat.textContent = ""; seat.hidden = !known;
    if (!known) return;
    const v = r.v || 1;
    frame = mountGuest(win, seat, { app, source, want: () => ({ data: etudeOfJournal(j, id).snapshot, cards, all: false, light: light() }), on: {
      ready: (m) => { name = m.name; }, sound: () => {},
      changed: (m) => {
        if (!follow(j, id, { app, v, ...m }, name)) { name = m.name; return; }
        name = m.name; framed = JSON.stringify([j.id, id, s.id, cards, bodyOf(j, id)]); touched(); paint();
      },
      failed: (err) => { seat.textContent = ""; framed = ""; const p = d.createElement("p"); p.textContent = `The étude could not be opened: ${err.message}. It is still in your journal. `;
        const b = d.createElement("button"); b.type = "button"; b.textContent = "Try again"; b.addEventListener("click", paint); p.append(b); seat.append(p); },
    } });
  };
  new win.MutationObserver(() => { if (frame) frame.theme(light()); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  win.addEventListener("storage", (e) => {   // another tab or an app went on with it
    if (veil) return;
    if (e.key === SAVED) paintChip();
    if ((e.key === DRAFT || e.key === null) && !timer && get(DRAFT) !== stored) { read(); paint(); }
  });

  /* ---- the full journal, over the page (the app side is hub/modules/focus-journal.mjs, "opened over another app") ---- */
  const openFull = (from, add = false) => {
    flush(); if (stuck) return;
    if (!j && add) { j = wordsJournal({ id: Date.now().toString(36), title: `Practice, ${day(Date.now())}` }); stored = JSON.stringify(j); if (!set(DRAFT, stored)) { j = stored = null; say("This browser keeps nothing for this site, so an étude cannot be added here."); return; } }
    if (frame) frame.stop();
    veil = d.createElement("div"); veil.className = "mine-veil"; const p = d.createElement("p"); p.textContent = "Opening your journal…";
    const f = d.createElement("iframe"); f.title = "Your journal"; f.allow = "fullscreen"; f.src = `/studies/${HOST_APP}/study.html?focus=1`; f.style.visibility = "hidden";
    veil.append(p, f); d.body.append(veil); root.style.overflow = "hidden";
    const rest = [...d.body.children].filter((n) => n !== veil && !n.inert); for (const n of rest) n.inert = true;
    const slow = win.setTimeout(() => close("The full journal did not open. Check your connection, then try again."), 20000);
    const hear = (e) => {
      if (e.source !== f.contentWindow || e.origin !== win.location.origin || !e.data || !e.data.focusJournal) return;
      if (e.data.say === "ready") f.contentWindow.postMessage({ focusHand: 1, open: true, add }, win.location.origin);
      if (e.data.say === "open") { win.clearTimeout(slow); f.style.visibility = ""; f.focus(); }
      if (e.data.say === "done") close("");
    };
    const close = (text) => {
      win.clearTimeout(slow); win.removeEventListener("message", hear); veil.remove(); veil = null; root.style.overflow = ""; for (const n of rest) n.inert = false;
      read(); const left = !j && !stuck && stored !== null && !isBlank(readJournal(JSON.parse(stored)).journal);
      if (!j && !stuck && stored !== null && !left) keepBlank();
      say(text || (left ? "Substitute Teacher’s chart is still empty. Place a chord in it and it will show here." : "")); paint(); (from.hidden ? words.querySelector("[contenteditable]") || box : from).focus();
    };
    win.addEventListener("message", hear);
  };
  const keepBlank = () => { if (set(DRAFT, null)) stored = null; };

  /* ---- save, open, new, clear ---- */
  const save = async () => {
    flush(); if (stuck || !j) return false;
    say("Saving…");
    try {
      const of = JSON.stringify(tidy(j)), used = [...new Set(etudesIn(j).filter((e) => bodyOf(j, e.id)).map((e) => etudeOfJournal(j, e.id).app || HOST_APP))].filter((a) => a !== HOST_APP), apps = {}, was = j;
      const page = await source(HOST_APP);
      for (const a of used) apps[a] = await source(a);
      const url = win.URL.createObjectURL(new win.Blob([toPage(JSON.parse(of), page, apps)], { type: "text/html" })), a = d.createElement("a");
      a.href = url; a.download = fileName(was.title, "html"); d.body.append(a); a.click(); a.remove(); win.setTimeout(() => win.URL.revokeObjectURL(url), 10000);
      set(SAVED, fileMark(of)); paintChip(); say(`Saved ${a.download} to your downloads.`); return true;
    } catch (e) { say(`Not saved: ${e.message}. Try again when you are online.`); return false; }
  };
  const swap = (next, saved, text) => {   // one journal takes another's place, and Undo puts it back
    flush(); if (stuck) return;
    const old = stored, mark = get(SAVED), t = next ? JSON.stringify(tidy(next)) : null;
    const put = (x, m) => { const ok = set(DRAFT, x) && set(SAVED, m); read(); paint(); return ok; };
    if (!put(t, saved && t ? fileMark(t) : t && mark)) { say("This browser could not keep that change."); return; }
    say(text, old === null ? null : () => { flush(); put(old, mark); say("It is back."); });
  };
  const GO = { new: ["New journal without saving", () => swap(null, false, "A new journal.")], clear: ["Clear without saving", () => swap(clearWords(j), false, "Your words are out. The études are still here.")],
    open: ["Open without saving", () => { const w = wanted; wanted = null; swap(w.journal, true, `Opened ${w.name}.`); }] };
  let asked = "";
  const ask = (what) => {
    flush(); if (stuck) return;
    if (!j || isBlank(j) || isSaved()) { GO[what][1](); return; }
    asked = what; q("#mineSure").textContent = `“${j.title || "Your journal"}” is not saved to a file.`; q('[data-sure="go"]').textContent = GO[what][0];
    sure.hidden = false; q('[data-sure="save"]').focus();
  };
  const back = () => { sure.hidden = true; wanted = null; if (!q(".mine-chip").hidden) chip.focus(); };
  const shut = () => { menu.hidden = true; chip.setAttribute("aria-expanded", "false"); };
  sure.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-sure]"); if (!b) return;
    if (b.dataset.sure === "no") { back(); return; }
    if (b.dataset.sure === "save") { b.disabled = true; const ok = await save(); b.disabled = false; if (!ok || sure.hidden) return; }
    sure.hidden = true; GO[asked][1](); words.querySelector("[contenteditable]").focus();
  });
  file.addEventListener("change", async () => {
    const f = file.files[0]; file.value = ""; if (!f) return;
    let r; try { const el = new win.DOMParser().parseFromString(await f.text(), "text/html").getElementById(PAGE_DATA_ID); r = el ? readJournal(JSON.parse(el.textContent)) : { reason: "it holds no journal. Choose a web page that Save made" }; }
    catch { r = { reason: "the journal in it is damaged" }; }
    if (r.reason) { say(`${f.name} was not opened: ${r.reason}.`); return; }
    wanted = { journal: r.journal, name: f.name }; ask("open");
  });
  const DO = { save, open: () => file.click(), reopen: () => file.click(), new: () => ask("new"), clear: () => ask("clear"), undo: () => { const u = undone; say(""); if (u) u(); },
    full: (b) => openFull(b), add: (b) => openFull(b, true) };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]"); if (!b) return;
    shut(); DO[b.dataset.do](b);
  });
  chip.addEventListener("click", () => { const on = menu.hidden; menu.hidden = !on; chip.setAttribute("aria-expanded", String(on)); });
  d.addEventListener("pointerdown", (e) => { if (!e.target.closest(".mine-chip")) shut(); });
  box.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (!sure.hidden) back(); else if (!menu.hidden) { shut(); chip.focus(); } });

  read(); paint();
}
return { HOST_APP, DRAFT, isIdle, nowIn, isBlank, isUnstarted, clearWords, follow, mountJournalBox };
})();
const box = document.getElementById("journal");
if (box) __m_hub_journal_box_mjs.mountJournalBox(box);
})();
