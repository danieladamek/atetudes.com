/* chart-link.mjs — HOW ONE CHORD RELATES TO THE NEXT, and WHAT COULD STAND IN FOR A CHORD (Substitute Teacher, 261218).
 * Plan: docs/substitute-teacher.md §2, §4, §5 and §7 rule 7.
 *
 * A chart chord is { chord, key } — a chord symbol (or parseChord result) and the key entry the user chose for it from
 * key-finder's keysHolding(). Nothing about a link is stored except, for a substitution, which family the user took;
 * everything a card says ("ii7 → V7 in F major", "borrowed from F minor", "pivot: IVmaj7 in F major = Imaj7 in B♭
 * major") is READ OFF the two chords and their keys every time it is drawn.
 *
 * THE LINK, by the first rule that speaks:
 *   same key         both chords carry the same key → diatonic, the two numerals in that key
 *   secondary        a dominant seventh outside the old key whose root is a fifth above a chord of the old key that is
 *                    diatonic there → "V7/x", the old key stays the reference
 *   borrowed         the chord is not in the old key but is in a minor scale on the old key's TONIC (natural, harmonic
 *                    or melodic) → borrowed from that minor
 *   pivot            the key changes and the chord BEFORE is also in the new key → it is the pivot, read in both
 *   new key          the key changes with no pivot → a direct change
 * and, whatever the rule, the ROOT MOTION — the interval the root moves, read on key-finder's ladder (up a 4, down a ♭2).
 *
 * THE SUBSTITUTION CATALOG. Each family is a named rule from the chord (and, where the family needs it, the chord it
 * resolves to); the stand-in chords are spelled on the letters of their roles above the original root (spellRole) and
 * parsed, never typed. Each candidate carries its family, its chords, a reason whose facts are derived, and how many
 * tones the last stand-in shares with the original.
 *   dominant seventh: tritone · its ii in front · back-cycling (two fifths behind) · diminished (the rootless 7♭9) ·
 *                     backdoor (only when it resolves to a major chord a fifth below)
 *   any chord in a major key: parallel (the same degree in the parallel natural minor) · and, for a chord that is not a
 *                     dominant seventh, the diatonic chords that share all but one of its tones (tonic and predominant);
 *                     a triad's stand-ins are triads, a seventh's sevenths
 *   search behind:     the chains that land on any chord, 1–4 deep: dominants behind, ii–Vs behind (searchBehind)
 *   and each stand-in's key, by named rule (standInKey): the original's key, its parallel minor, its harmonic minor,
 *   the key it is the V7 of
 *
 * Pure: no DOM, no audio, no state. Load-time assertions at the foot (golden rule 1).
 */
import { parseChord, scaleNotes, spellRole, pcOf, resolveRoman } from "./chord.mjs";
import { keysHolding, readAgainst, nameStack } from "./key-finder.mjs";
import { collection, chordOn } from "./collection.mjs";
import { progressionOf, chordAt } from "./progression.mjs";
import { field } from "./field.mjs";
import { tonePick, objectOf } from "./selection.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
const parsed = (c) => (typeof c === "string" ? parseChord(c) : c);
/** one key: the same tonic and scale — and a symmetric collection is one key whatever note key-finder anchored it on */
const sameKey = (a, b) => (a.kind === "symmetric" && b.kind === "symmetric"
  ? [...a.pcs].sort((x, y) => x - y).join() === [...b.pcs].sort((x, y) => x - y).join()
  : a.tonic === b.tonic && a.scale === b.scale);
const isDom7 = (ch) => { const iv = ch.intervals.map(mod12); return iv.includes(4) && iv.includes(7) && iv.includes(10) && !iv.includes(11) && !iv.includes(3); };
const holds = (pcs, ch) => ch.pcs.every((p) => pcs.includes(mod12(p)));

/** the minor scales on a tonic: natural (the major scale a minor third up, re-read), harmonic, melodic — spelled */
function minorsOn(tonic) {
  const b3 = scaleNotes(tonic, "harm")[2].name;                 // the minor third, spelled on its letter
  const rel = scaleNotes(b3, "major");
  const natural = [...rel.slice(5), ...rel.slice(0, 5)];        // the relative major from its sixth degree
  if (natural[0].pc !== pcOf(tonic)) throw new Error(`chart-link: the natural minor on ${tonic} must start on ${tonic}`);
  return { natural, harm: scaleNotes(tonic, "harm"), mel: scaleNotes(tonic, "mel") };
}

/** the root motion from one chord to the next, read on the ladder: { up: "4", down: "5" } */
export function rootMotion(a, b) {
  const A = parsed(a), B = parsed(b);
  if (A.root.pc === B.root.pc) return { up: "R", down: "R", text: "same root" };
  const up = readAgainst(A.root.pc, B.root.pc).label, down = readAgainst(B.root.pc, A.root.pc).label;
  return { up, down, text: `root up a ${up}, down a ${down}` };
}

const numeral = (entry) => entry.roman || entry.degreeName;

/**
 * linkBetween(prev, cur, { sub }) → { kind, text, motion }
 * prev, cur: { chord, key } with key a keysHolding() entry. sub: the substitution family the user took, if any.
 */
export function linkBetween(prev, cur, { sub = null } = {}) {
  const A = parsed(prev.chord), B = parsed(cur.chord), motion = rootMotion(A, B);
  if (sub) return { kind: "substitute", text: `${sub} for the chord it replaces`, motion };
  if (sameKey(prev.key, cur.key) && prev.key.kind === "symmetric")   // its degree names are anchored per chord: say the collection
    return { kind: "diatonic", text: `both in ${prev.key.keyName}`, motion };
  if (sameKey(prev.key, cur.key))
    return { kind: "diatonic", text: `${numeral(prev.key)} → ${numeral(cur.key)} in ${cur.key.keyName}`, motion };
  const old = prev.key;
  if (!holds(old.pcs, B)) {
    if (isDom7(B) && old.kind === "seven") {
      const target = mod12(B.root.pc + 5), deg = old.pcs.indexOf(target);
      if (deg >= 0) {
        const tChord = [0, 2, 4].map((k) => old.pcs[(deg + k) % 7]), third = mod12(tChord[1] - tChord[0]), fifth = mod12(tChord[2] - tChord[0]);
        if (fifth === 7) {                                       // a dominant resolves to a major or minor chord, never a diminished one
          const roman = ["I", "II", "III", "IV", "V", "VI", "VII"][deg];
          return { kind: "secondary", text: `V7/${third === 3 ? roman.toLowerCase() : roman} in ${old.keyName}`, motion };
        }
      }
    }
    if (old.kind === "seven") {
      const m = minorsOn(old.tonic);
      for (const [which, notes] of Object.entries(m))
        if (holds(notes.map((n) => n.pc), B)) {
          const name = which === "natural" ? `${old.tonic} minor` : `${old.tonic} ${which === "harm" ? "harmonic" : "melodic"} minor`;
          return { kind: "borrowed", text: `borrowed from ${name}`, motion };
        }
    }
  }
  if (holds(cur.key.pcs, A)) {
    const there = keysHolding(A).find((k) => sameKey(k, cur.key));
    return { kind: "pivot", text: `pivot: ${numeral(prev.key)} in ${prev.key.keyName} = ${numeral(there)} in ${cur.key.keyName}`, motion };
  }
  return { kind: "new key", text: `new key: ${cur.key.keyName}`, motion };
}

/* ---------------- the substitution catalog ---------------- */

/** THE PLAYER'S SPELLING (song-forms' bar fills have it; the stand-ins since 2026-12-22): a root the letter rule spells F♭,
 *  C♭, E♯ or B♯ is written E, B, F or C — F7's tritone sub is B7, not C♭7 */
const PLAIN = { Fb: "E", Cb: "B", "E#": "F", "B#": "C" };
export const plainRoot = (sym) => sym.replace(/^([A-G](?:bb|##|b|#)?)/, (r) => PLAIN[r] || r);
/** a chord on a root a given interval above `rootName`, its root spelled on the letter of `role` (plainly), its quality a suffix */
function on(rootName, iv, role, suffix) {
  let name; try { name = spellRole(rootName, role, mod12(pcOf(rootName) + iv)); } catch (err) {   // from an E𝄫 or an A𝄫 (a form in G♭, reharmonized) some letters need three accidentals: from D or G, then
    const r = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"][mod12(pcOf(rootName))]; name = spellRole(r, role, mod12(pcOf(r) + iv)); }
  return parseChord(plainRoot(name) + suffix).symbol;
}
const shared = (a, b) => [...new Set(parsed(a).pcs.map(mod12))].filter((p) => parsed(b).pcs.map(mod12).includes(p)).length;

/**
 * substitutionsFor(chord, { key, next, prev }) → [{ family, chords, why, shared }]
 * key: the chord's key entry (needed for the parallel and the shared-tone families); next / prev: the neighbouring
 * chord symbols, when there are any (a family that is already in place — the ii already in front — is not offered).
 */
export function substitutionsFor(chord, { key = null, next = null, prev = null } = {}) {
  const ch = parsed(chord), R = ch.root.name, out = [];
  const add = (family, chords, why) => out.push({ family, chords, why, shared: shared(chords[chords.length - 1], ch) });
  if (isDom7(ch)) {
    const tri = on(R, 6, 5, "7");                                         // a root on the 5th's letter, a tritone up: C → G♭
    add("Tritone substitution", [tri], `the same 3 and ♭7, swapped; the root moves a tritone, to ${parseChord(tri).root.name}`);
    const ii = on(R, 7, 5, "m7");
    if (!(prev && parsed(prev).symbol === ii)) add("Its ii, in front", [ii, ch.symbol], `${ii} is the ii of ${ch.symbol}'s key: ii–V`);
    const v2 = on(R, 7, 5, "7"), v3 = on(v2, 7, 5, "7");
    add("Back-cycling (fourths behind)", [v3, v2, ch.symbol], `each chord is the V7 of the next: ${v3} → ${v2} → ${ch.symbol}`);
    const dim = on(R, 4, 3, "dim7");
    add("Diminished", [dim], `${ch.symbol}♭9 without its root: ${parseChord(dim).pcs.length} tones, every one a minor third apart`);
    if (next) {
      const N = parsed(next);
      if (mod12(N.root.pc - ch.root.pc) === 5 && N.intervals.map(mod12).includes(4)) {
        const iv = on(N.root.name, 5, 11, "m7"), bVII = on(N.root.name, 10, 7, "7");
        add("Backdoor", [iv, bVII], `iv7 and ♭VII7 of ${N.symbol}, borrowed from its minor; ${parseChord(bVII).root.name} rises a whole step to ${N.root.name}`);
      }
    }
  }
  if (key && key.kind === "seven" && key.scale === "major") {   // (a dominant's three-tone neighbours are its own families above)
    const d = key.degree, nat = minorsOn(key.tonic).natural;
    const n = new Set(ch.pcs.map(mod12)).size, steps = n === 3 ? [0, 2, 4] : [0, 2, 4, 6];   // a triad stands in for a triad
    const stack = steps.map((k) => nat[(d + k) % 7]);
    const name = nameStack(stack[0].name, stack.map((n) => n.pc));
    if (name && !holds(key.pcs, parseChord(name)))
      add("Parallel (modal interchange)", [name], `degree ${d + 1} of ${key.tonic} minor in place of degree ${d + 1} of ${key.tonic} major`);
    const maj = scaleNotes(key.tonic, "major");
    const words = { 2: "two", 3: "three" };
    for (let k = 0; k < 7 && !isDom7(ch) && n <= 4; k++) {
      if (k === d) continue;
      const st = steps.map((j) => maj[(k + j) % 7]), sym = nameStack(st[0].name, st.map((x) => x.pc));
      if (sym && shared(sym, ch) >= n - 1)
        add(`Shares ${words[n - 1]} tones`, [sym], `diatonic in ${key.keyName}, ${words[n - 1]} of its ${n === 3 ? "three" : "four"} tones are ${ch.symbol}'s`);
    }
  }
  for (const c of out) for (const s of c.chords) parseChord(s);           // every stand-in parses
  return out;
}

/**
 * searchBehind(target, depth) → [{ family, depth, chords, why }]
 * Search behind (plan §5): the chains that land on a target chord, run backwards from it, `depth` chords or pairs deep.
 *   Dominants behind   each chord is the V7 of the next, a fifth above it: depth 2 into Fmaj7 is G7 C7 Fmaj7
 *   ii–Vs behind       each pair is the ii and V7 of the next pair's ii (or of the target): depth 2 into Fmaj7 is
 *                      Am7 D7 Gm7 C7 Fmaj7
 * Every root is spelled on the letter of its role (a fifth above: the 5th's letter) and parsed, never typed. The target
 * ends every chain: the chain is the target with its approach in front of it.
 */
export function searchBehind(target, depth = 2) {
  const T = parsed(target);
  if (!Number.isInteger(depth) || depth < 1 || depth > 4) throw new Error(`chart-link: search behind runs 1 to 4 deep, not ${depth}`);
  const doms = [T.symbol];
  for (let k = 0; k < depth; k++) doms.unshift(on(parsed(doms[0]).root.name, 7, 5, "7"));
  const pairs = [T.symbol];
  for (let k = 0; k < depth; k++) {
    const t = parsed(pairs[0]).root.name, ii = on(t, 2, 9, "m7"), V = on(t, 7, 5, "7");   // the ii a step above the chord it leads to, the V a fifth above
    pairs.unshift(ii, V);
  }
  return [
    { family: "Dominants behind", depth, chords: doms, why: `each chord is the V7 of the next: ${doms.join(" → ")}` },
    { family: "ii–Vs behind", depth, chords: pairs, why: `each pair is the ii–V of the chord after it: ${pairs.join(" → ")}` },
  ];
}

/**
 * standInKey(symbol, key) → a keysHolding() entry, or null
 * The key a stand-in is read in, by the first rule that holds it:
 *   1. the key of the chord it stands in for
 *   2. that key's parallel minor (a major key only; read as its relative major, since the natural minor is that scale)
 *   3. the harmonic minor on that key's tonic (where the diminished seventh lives: E°7 in F harmonic minor)
 *   4. for a dominant seventh, the major key it is the V7 of (G♭7 in C♭ major, D7 in G major)
 *   5. the first key that holds it
 */
export function standInKey(symbol, key = null) {
  const ch = parsed(symbol), ks = keysHolding(ch);
  if (!ks.length) return null;
  const pcsKey = (k) => [...k.pcs].sort((a, b) => a - b).join();
  if (key) {
    const same = ks.find((k) => sameKey(k, key));
    if (same) return same;
    if (key.kind === "seven" && key.scale === "major") {
      const nat = minorsOn(key.tonic).natural.map((x) => x.pc).sort((a, b) => a - b).join();
      const par = ks.find((k) => k.scale === "major" && pcsKey(k) === nat);
      if (par) return par;
    }
    if (key.kind === "seven") {
      const hm = ks.find((k) => k.scale === "harm" && pcOf(k.tonic) === pcOf(key.tonic));
      if (hm) return hm;
    }
  }
  if (isDom7(ch)) { const v = ks.find((k) => k.scale === "major" && pcOf(k.tonic) === mod12(ch.root.pc + 5)); if (v) return v; }
  return ks[0];
}

/**
 * guessKeys(chords) → [keysHolding() entry | null], one per chord
 * The keys an imported chart arrives with (plan §8), guessed and then confirmed by you, by one rule: walk the chords,
 * and keep a run going while some seven-note key holds every chord of it; the run's key is the one whose tonic is the
 * root of a chord in the run, then a major key before a minor one, then the key finder's own order. A chord no
 * seven-note key holds (a diminished seventh alone, say) takes the finder's first key.
 */
export function guessKeys(chords) {
  const chs = chords.map(parsed), out = new Array(chs.length).fill(null);
  const ORDER = { major: 0, harm: 1, mel: 2 };
  for (let i = 0; i < chs.length;) {
    let pool = keysHolding(chs[i]).filter((k) => k.kind === "seven"), j = i + 1;
    if (!pool.length) { out[i] = keysHolding(chs[i])[0] || null; i += 1; continue; }
    for (; j < chs.length; j++) { const keep = pool.filter((k) => holds(k.pcs, chs[j])); if (!keep.length) break; pool = keep; }
    const run = chs.slice(i, j), rank = (k) => [run.some((c) => c.root.pc === pcOf(k.tonic)) ? 0 : 1, ORDER[k.scale] ?? 3];
    const pick = pool.map((k, n) => [rank(k), n, k]).sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1] || a[1] - b[1])[0][2];
    for (let k = i; k < j; k++) out[k] = keysHolding(chs[k]).find((x) => sameKey(x, pick)) || null;
    i = j;
  }
  return out;
}

/**
 * asEtude(symbols, key) → an étude snapshot: the chart as a Multetudes étude's own progression (source custom, the
 * chart line in its `custom`), in the key given ({ tonic, scale }, a seven-note key). Settings only: the étude's
 * notes are etude-timeline's, derived when it plays. The bench's defaults (tetrads, arpeggiated, strings 4-3-2-1)
 * are left to the étude, so the snapshot carries only what the chart decides.
 */
export function asEtude(symbols, key) {
  if (!symbols.length) throw new Error("chart-link: an étude needs at least one chord");
  if (!key || !["major", "harm", "mel"].includes(key.scale)) throw new Error("chart-link: an étude is in a seven-note key");
  return { key: key.tonic, scale: key.scale, source: "custom", custom: "| " + symbols.map((x) => parsed(x).symbol).join(" | ") + " |" };
}

/**
 * etudeChords(snapshot) → the chord symbols a Multetudes étude walks, or throws naming why not.
 * The calls etude-timeline's barAt makes to name a bar's chord, and only those: progressionOf, then chordAt in the
 * étude's field with the object its tones make (selection's tonePick and objectOf, as etudeOf derives it). The voicing
 * and the walk are not needed to name the chords, so an import does not carry the timeline. A setting the étude omits
 * is refused by name, never defaulted (the block's writer writes every setting, so a real link or block carries them);
 * a scale étude walks no chords. engine/tests/substitute-teacher.test.mjs holds this equal to etudeTimeline's bars over
 * the whole étude corpus.
 */
export function etudeChords(snap) {
  if (!snap || typeof snap !== "object") throw new Error("chart-link: no étude");
  for (const k of ["key", "scale", "source"]) if (!(k in snap)) throw new Error(`the étude does not say its ${k}`);
  if (!("tones" in snap) && !("dyad" in snap)) throw new Error("the étude does not say its tones");
  const pick = tonePick(snap), object = objectOf(pick);
  if (object === "scale") throw new Error("it is a scale étude, which walks no chords");
  const prog = progressionOf(snap, snap.key, snap.scale);
  if (prog.err) throw new Error(String(prog.err));
  const fld = field({ key: snap.key, scale: snap.scale, tuning: snap.tuning ?? null });
  return prog.chords.map((_, i) => chordAt(prog, i, fld, object, pick).symbol);
}

/* ---------------- the next chord: the key's own chords, and the chords its minor lends ---------------- */

/** n tones stacked in thirds on each degree of a seven-note scale (spelled notes), named by read-back; unnamed stacks skipped */
function stacksOf(notes, n) {
  const out = [];
  for (let d = 0; d < 7; d++) {
    const st = [0, 2, 4, 6].slice(0, n).map((k) => notes[(d + k) % 7]);
    const symbol = nameStack(st[0].name, st.map((x) => x.pc));
    if (symbol) out.push({ degree: d, symbol });
  }
  return out;
}

/**
 * chordsOfKey(entry, n) → [{ degree, symbol, key }]
 * The key's own chords of n tones (3 or 4): stacked thirds on each degree of a seven-note key; for a symmetric key, the
 * collection's chords stacked on every other note (collection.mjs's chordOn), where that gives n tones. `key` is the
 * keysHolding() entry of each chord in THIS key, so its numeral and mode read off it.
 */
export function chordsOfKey(entry, n) {
  if (![3, 4].includes(n)) throw new Error(`chart-link: a chord of the key has 3 or 4 tones, not ${n}`);
  const pcsKey = (k) => [...k.pcs].sort((x, y) => x - y).join();
  // a symmetric key is one pitch-class set however key-finder anchors it (it prefers the chord's own root)
  const here = (symbol) => keysHolding(symbol).find((k) => (entry.kind === "seven" ? sameKey(k, entry) : k.kind === "symmetric" && pcsKey(k) === pcsKey(entry)));
  if (entry.kind === "seven")
    return stacksOf(scaleNotes(entry.tonic, entry.scale), n).map((c) => ({ ...c, key: here(c.symbol) })).filter((c) => c.key);
  const coll = collection({ key: entry.tonic, id: entry.scale }), out = [], seen = new Set();
  for (let d = 0; d < coll.N; d++) {
    const ch = chordOn(coll, d, 2), pcs = ch.members.map((m) => coll.notes[m].pc);
    if (pcs.length !== n) continue;
    const symbol = nameStack(coll.notes[d].name, pcs);
    const set = [...pcs].sort((x, y) => x - y).join();   // a symmetric chord is one chord under every name (C°7 = E♭°7)
    if (!symbol || seen.has(set)) continue;
    seen.add(set);
    const key = here(symbol);
    if (key) out.push({ degree: d, symbol, key });
  }
  return out;
}

/**
 * borrowedChords(entry, n) → [{ symbol, from, key }]
 * For a major key: the chords of n tones in the minor scales on its tonic (natural, harmonic, melodic) that the key
 * itself does not hold, each once, named with the minor it comes from. Its `key` is that minor where key-finder lists
 * it (harmonic, melodic), and for the natural minor its relative major — the same notes.
 */
export function borrowedChords(entry, n) {
  if (entry.kind !== "seven" || entry.scale !== "major") return [];
  const m = minorsOn(entry.tonic), out = [], seen = new Set();
  for (const [which, notes] of Object.entries(m)) {
    const keyScale = which === "natural" ? { tonic: null, pcs: notes.map((x) => x.pc) } : { tonic: entry.tonic, scale: which };
    for (const c of stacksOf(notes, n)) {
      const ch = parseChord(c.symbol);
      if (seen.has(c.symbol) || holds(entry.pcs, ch)) continue;
      const key = keysHolding(ch).find((k) => k.kind === "seven" && (keyScale.tonic
        ? sameKey(k, keyScale) : k.scale === "major" && [...k.pcs].sort().join() === [...keyScale.pcs].sort().join()));
      if (!key) continue;
      seen.add(c.symbol);
      out.push({ symbol: c.symbol, from: which === "natural" ? `${entry.tonic} minor` : `${entry.tonic} ${which === "harm" ? "harmonic" : "melodic"} minor`, key });
    }
  }
  return out;
}

/* ---------------- presets: a form, resolved in a key (plan §3, §6) ---------------- */

/**
 * THE FORMS, each written ONCE as degrees with their seventh-chord qualities — the structures.mjs rule (a degree pattern,
 * resolved through chord.mjs's resolveRoman, never twelve typed tables). `scale` is the scale the numerals are read in.
 * Triads are the same chords with the seventh left off; shells keep the seventh and leave out the fifth (grips places them).
 */
export const FORMS = [
  { id: "I-vi-ii-V", name: "I–vi–ii–V", scale: "major", romans: ["Imaj7", "vi7", "ii7", "V7"] },
  { id: "ii-V-I", name: "ii–V–I", scale: "major", romans: ["ii7", "V7", "Imaj7"] },
  { id: "I-IV-V", name: "I–IV–V", scale: "major", romans: ["Imaj7", "IVmaj7", "V7", "Imaj7"] },
  { id: "I-vi-IV-V", name: "I–vi–IV–V", scale: "major", romans: ["Imaj7", "vi7", "IVmaj7", "V7"] },
  { id: "minor-ii-V-i", name: "minor ii–V–i", scale: "harm", romans: ["iiø7", "V7", "i7"] },
  { id: "cycle", name: "Cycle of fourths", scale: "major", romans: ["Imaj7", "IVmaj7", "viiø7", "iii7", "vi7", "ii7", "V7", "Imaj7"] },
  { id: "blues", name: "Twelve-bar blues", scale: "major", romans: ["I7", "IV7", "I7", "I7", "IV7", "IV7", "I7", "I7", "V7", "IV7", "I7", "V7"] },
];
const TRIAD_SUFFIX = { maj: "", min: "m", dim: "dim", aug: "aug" };

/**
 * resolvePreset(formId, tonic, chords) → [{ symbol, roman, key }]
 * chords: "sevenths" | "triads" | "shells" (shells are sevenths; their placement leaves out the fifth).
 * Each chord's key is the form's key where that key holds it (ii–V–I in F: all three in F major); for a minor form, else a
 * seven-note key on the same tonic, else the natural minor's notes (the relative major: the minor ii–V–i's i7 is not in
 * harmonic minor); else the first major key that holds it (a blues I7 or IV7 reads as the V7 of the key a fourth up).
 * Read off, never set.
 */
export function resolvePreset(formId, tonic, chords = "sevenths") {
  const form = FORMS.find((f) => f.id === formId);
  if (!form) throw new Error(`chart-link: no form "${formId}"`);
  return resolveRomans(form, tonic, chords);
}
/**
 * resolveRomans({ scale, romans, read }, tonic, chords) → [{ symbol, roman, key }]: a list of numerals made chords in a key,
 * each with the key it is heard in (the home key where it holds the chord). `read` is the scale the numerals are spelled
 * against (default the form's own scale); song forms write every numeral against the major scale of the tonic, with
 * accidentals (♭III, ♭VI), and name their home scale apart. resolvePreset is this for one of FORMS.
 */
export function resolveRomans(form, tonic, chords = "sevenths") {
  const home = keysHolding(parseChord(tonic + (form.scale === "major" ? "" : "m"))).find((k) => k.tonic === tonic && k.scale === form.scale);
  if (!home) throw new Error(`chart-link: ${tonic} ${form.scale} is not a key the key finder lists`);
  return form.romans.map((roman) => {
    const r = resolveRoman(roman, tonic, form.read || form.scale);
    if (!r) throw new Error(`chart-link: ${roman} did not resolve in ${tonic} ${form.scale}`);
    const seventh = parseChord(r.symbol);
    const symbol = chords === "triads" ? parseChord(seventh.root.name + TRIAD_SUFFIX[seventh.triad]).symbol : seventh.symbol;
    const ks = keysHolding(symbol).filter((k) => k.kind === "seven");
    const pcsOfRel = home.scale === "major" ? null : minorsOn(tonic).natural.map((x) => x.pc).sort((a, b) => a - b).join();
    const key = ks.find((k) => sameKey(k, home))
      || (form.scale !== "major" && ks.find((k) => k.tonic === tonic))
      || (pcsOfRel && ks.find((k) => k.scale === "major" && [...k.pcs].sort((a, b) => a - b).join() === pcsOfRel))
      || ks.find((k) => k.scale === "major") || ks[0] || null;
    return { symbol, roman, key };
  });
}

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const fail = (m) => { throw new Error("chart-link: " + m); };
  const K = (sym, tonic, scale = "major") => keysHolding(sym).find((k) => k.tonic === tonic && k.scale === scale);
  const at = (sym, tonic, scale) => ({ chord: sym, key: K(sym, tonic, scale) });
  // the plan's chart: a turnaround, a borrowed backdoor and a pivot into B♭
  if (linkBetween(at("Gm7", "F"), at("C7", "F")).text !== "ii7 → V7 in F major") fail("Gm7 → C7 in F is ii7 → V7");
  if (linkBetween(at("Fmaj7", "F"), { chord: "Bbm7", key: K("Bbm7", "Ab") }).kind !== "borrowed") fail("B♭m7 after F is borrowed from F minor");
  const piv = linkBetween(at("Bbmaj7", "F"), at("Ebmaj7", "Bb"));
  if (piv.kind !== "pivot" || piv.text !== "pivot: IVmaj7 in F major = Imaj7 in Bb major") fail(`B♭maj7 is the pivot from F to B♭: ${piv.text}`);
  if (linkBetween(at("Fmaj7", "F"), { chord: "D7", key: K("D7", "G") }).text !== "V7/ii in F major") fail("D7 after F is V7/ii");
  if (rootMotion("G7", "C").text !== "root up a 4, down a 5") fail("G → C is up a fourth");
  // the catalog on C7 → Fmaj7
  const subs = substitutionsFor("C7", { next: "Fmaj7", prev: "Gm7", key: K("C7", "F") });
  const fam = (f) => subs.find((s) => s.family === f);
  if (fam("Tritone substitution").chords.join() !== "Gb7" || fam("Tritone substitution").shared !== 2) fail("C7's tritone sub is G♭7, sharing two tones");
  const f7 = substitutionsFor("F7", { next: "Bb7", key: K("F7", "Bb") }).find((s) => s.family === "Tritone substitution");
  if (f7.chords.join() !== "B7" || standInKey("B7", K("F7", "Bb")).keyName !== "E major") fail(`F7's tritone sub is written B7, in E major: ${f7.chords}`);
  if (fam("Its ii, in front")) fail("the ii is already in front of this C7; it must not be offered again");
  if (fam("Back-cycling (fourths behind)").chords.join(" ") !== "D7 G7 C7") fail("back-cycling into C7 is D7 G7 C7");
  if (fam("Diminished").chords.join() !== "Edim7" || fam("Diminished").shared !== 3) fail("C7's diminished stand-in is E°7, three shared");
  if (fam("Backdoor").chords.join(" ") !== "Bbm7 Eb7") fail("the backdoor into F is B♭m7 E♭7");
  if (fam("Parallel (modal interchange)").chords.join() !== "Cm7") fail("V7 in F, from F minor, is Cm7");
  // search behind (plan §5): G7 C7 into Fmaj7, and Am7 D7 Gm7 C7
  const sb = searchBehind("Fmaj7", 2);
  if (sb[0].chords.join(" ") !== "G7 C7 Fmaj7" || sb[1].chords.join(" ") !== "Am7 D7 Gm7 C7 Fmaj7") fail(`search behind Fmaj7: ${sb.map((x) => x.chords.join(" ")).join(" / ")}`);
  if (searchBehind("Bbmaj7", 1)[0].chords.join(" ") !== "F7 Bbmaj7") fail("one dominant behind B♭ is F7");
  // the stand-ins' keys: the chord's own, its parallel minor, the harmonic minor, the key it is V7 of
  const kF = K("C7", "F"), sk = (s) => standInKey(s, kF).keyName;
  if (sk("Gm7") !== "F major" || sk("Bbm7") !== "Ab major" || sk("Cm7") !== "Ab major" || sk("Edim7") !== "F harmonic minor" || sk("D7") !== "G major")
    fail(`stand-in keys from C7 in F: ${["Gm7", "Bbm7", "Cm7", "Edim7", "D7"].map(sk).join(", ")}`);
  if (!/^C(b|♭)? major$/.test(sk("Gb7")) && sk("Gb7") !== "B major") fail(`G♭7 reads as the V7 of C♭ (B) major: ${sk("Gb7")}`);
  // a triad's stand-ins are triads
  const tri = substitutionsFor("F", { key: K("F", "F") }).map((s) => s.family + ": " + s.chords.join(" "));
  if (tri.join(" / ") !== "Parallel (modal interchange): Fm / Shares two tones: Am / Shares two tones: Dm") fail(`F's stand-ins: ${tri.join(" / ")}`);
  // imported keys, guessed by the run rule (plan §8)
  const gk = guessKeys(["Dm7", "G7", "Cmaj7", "Cm7", "F7", "Bbmaj7"]).map((k) => k && k.keyName).join(", ");
  if (gk !== "C major, C major, C major, Bb major, Bb major, Bb major") fail(`a ii–V–I in C, then in B♭: ${gk}`);
  if (guessKeys(["Fmaj7", "Dm7", "Gm7", "C7"]).some((k) => k.keyName !== "F major")) fail("the turnaround in F is in F");
  if (asEtude(["Fmaj7", "Dm7", "Gm7", "C7", "Fmaj7"], { tonic: "F", scale: "major" }).custom !== "| Fmaj7 | Dm7 | Gm7 | C7 | Fmaj7 |") fail("a chart as an étude's chart line");
  const tonic = substitutionsFor("Fmaj7", { key: K("Fmaj7", "F") }).filter((s) => s.family === "Shares three tones").map((s) => s.chords[0]);
  if (tonic.join(" ") !== "Am7 Dm7") fail(`Fmaj7 shares three tones with Am7 and Dm7, found ${tonic.join(" ")}`);
  // the next chord (plan §2, f5): F major's sevenths, and what F minor lends
  const inF = chordsOfKey(K("Fmaj7", "F"), 4).map((c) => c.symbol).join(" ");
  if (inF !== "Fmaj7 Gm7 Am7 Bbmaj7 C7 Dm7 Em7b5") fail(`F major's sevenths, found ${inF}`);
  const lent = borrowedChords(K("Fmaj7", "F"), 4).map((c) => c.symbol);
  for (const want of ["Bbm7", "Eb7", "Dbmaj7", "Abmaj7", "Cm7"]) if (!lent.includes(want)) fail(`F minor lends ${want}; found ${lent.join(" ")}`);
  // presets (plan §3, f8): the turnaround in F, the minor ii–V–i in D, the blues' first chord read as a V7
  if (resolvePreset("I-vi-ii-V", "F").map((c) => c.symbol).join(" ") !== "Fmaj7 Dm7 Gm7 C7") fail("I–vi–ii–V in F is Fmaj7 Dm7 Gm7 C7");
  if (resolvePreset("I-IV-V", "F", "triads").map((c) => c.symbol).join(" ") !== "F Bb C F") fail("I–IV–V in F, triads, is F B♭ C F");
  const mn = resolvePreset("minor-ii-V-i", "D");
  if (mn.map((c) => c.symbol).join(" ") !== "Em7b5 A7 Dm7" || mn[1].key.keyName !== "D harmonic minor" || mn[2].key.keyName !== "F major") fail("minor ii–V–i in D");
  if (resolvePreset("blues", "F")[0].key.keyName !== "Bb major") fail("the blues' F7 reads as V7 of B♭");
}
