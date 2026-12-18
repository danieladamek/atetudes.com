/* grips.mjs — WHERE A CHORD GOES ON THE NECK: grips through a tapped note, the voice-led move to the next chord, and the
 * whole-neck shapes of the chord library and Fireside (Substitute Teacher, 261218). Plan: docs/substitute-teacher.md §1–§3,
 * §4b, §6 and §7 rules 5–6.
 *
 * NOTHING HERE PLACES A NOTE BY HAND. Grips come from the family's candidate generators (triad-voicings' one rotation
 * rule, tetrad-voicings' close / drop-2 / drop-3); this module only chooses among them, by named rules:
 *
 *   REACH (Daniel 261218: four frets, exceptions on request). A grip's span is its highest fretted fret minus its lowest
 *     (open strings do not count). Span ≤ REACH (3, i.e. four frets) is offered; REACH + 1 is offered only when the caller
 *     asks for a stretch, and is marked `stretch: true`. Nothing wider is ever offered.
 *   THE SETS. A grip of n tones sits on n strings, one per string: every run of n neighbouring strings, and for four tones
 *     also the runs with ONE string skipped under the top three (6-4-3-2, 5-3-2-1), the drop-3 sets.
 *   THE MOVE. The next chord is voiced on the same strings; of its candidates in reach, the one whose voices travel the
 *     fewest semitones in total (voice i to voice i, low to high), then the smallest shift of the hand (the mean fret).
 *   THE SHAPE (the library and Fireside). Six strings, each muted or fretted inside a four-fret window (or open when the
 *     window starts at the nut); the sounded strings are a run that ends on string 1 (strummable: no gaps); the lowest
 *     sounded note is the root; every chord tone sounds, except that a seventh chord may rest its perfect fifth (C7 as
 *     x32310 — the shell's own omission, Spec §3.4); four fingers at most, where the notes at the window's lowest
 *     fret count as ONE finger (a barre) only when no string rings open and the barre starts at the bass; and two fingers on one fret never have both a
 *     higher-fretted note and an open string between them (D, G and B7 pass; B♭ as x10331 does not). Among those, by rank: the most open strings;
 *     then every tone present; then five or six strings sounding; then the lowest window; then the most strings; then the smallest fret sum.
 *     The familiar forms (C x32010, F 133211, B♭ x13331) are this rule's output, asserted below — never a table.
 *   BUILD ON (Fireside's colour). One string moves to bring in the new chord's tone; the smallest finger move wins, then
 *     the highest string (the colour on top).
 *
 * THE TUNING IS THE CALLER'S (the family rule: OPEN_MIDI is only the default). Every function takes `opens`, defaulting
 * to standard tuning; a shape carries the opens it was found in, so building on it stays in that tuning.
 *
 * Pure: no DOM, no audio, no state. Load-time assertions at the foot (golden rule 1).
 */
import { parseChord } from "./chord.mjs";
import { OPEN_MIDI, STRINGS } from "./field.mjs";
import { triadCandidates } from "./triad-voicings.mjs";
import { tetradCandidates } from "./tetrad-voicings.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
export const REACH = 3;
export const NFRETS = 15;

const parsed = (c) => (typeof c === "string" ? parseChord(c) : c);
const distinct = (ch) => [...new Set(ch.pcs.map(mod12))];

/** a grip's span: highest fretted fret minus lowest; open strings do not count */
export function spanOf(notes) {
  const fr = notes.map((n) => n.fret).filter((f) => f > 0);
  return fr.length ? Math.max(...fr) - Math.min(...fr) : 0;
}

/** the string sets for n tones, low → high: neighbouring runs, and for four tones the one-skip-under-the-top-three sets */
export function setsFor(n) {
  const low = [...STRINGS];                       // 6 … 1
  const runs = [];
  for (let i = 0; i + n <= low.length; i++) runs.push(low.slice(i, i + n));
  if (n === 4) for (let i = 0; i + 5 <= low.length; i++) runs.push([low[i], ...low.slice(i + 2, i + 5)]);
  return runs;
}

function candidatesOn(ch, set, nfrets, tuning) {
  const opens = set.map((s) => tuning[s]), n = distinct(ch).length;
  if (n === 3) return triadCandidates(ch, { set: opens, strings: set, nfrets, reach: 0 }).map((c) => ({ ...c, family: "close" }));
  if (n === 4) return tetradCandidates(ch.symbol, { set: opens, strings: set, nfrets, families: ["close", "drop2", "drop3"] });
  throw new Error(`grips: ${ch.symbol} has ${n} tones — a grip is placed for three or four; build bigger chords by adding tones`);
}

/** keep a candidate inside the reach; a stretch only when asked, and marked */
function reachOf(c, stretch) {
  const span = spanOf(c.notes);
  if (span <= REACH) return { ...c, span, stretch: false };
  if (stretch && span === REACH + 1) return { ...c, span, stretch: true };
  return null;
}

/**
 * gripsThrough(chord, { string, fret }, { stretch, nfrets }) → [{ set, notes, inv, family, span, stretch }]
 * Every grip of the chord, on every set, that sounds the tapped note and sits inside the reach.
 */
export function gripsThrough(chord, anchor, { stretch = false, nfrets = NFRETS, opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord);
  if (!distinct(ch).includes(mod12(opens[anchor.string] + anchor.fret)))
    throw new Error(`grips: string ${anchor.string} fret ${anchor.fret} is not a tone of ${ch.symbol}`);
  const out = [];
  for (const set of setsFor(distinct(ch).length))
    for (const c of candidatesOn(ch, set, nfrets, opens)) {
      if (!c.notes.some((n) => n.string === anchor.string && n.fret === anchor.fret)) continue;
      const r = reachOf(c, stretch);
      if (r) out.push({ ...r, set });
    }
  return out;
}

/**
 * voiceLead(fromNotes, chord, { stretch, nfrets }) → { notes, cost, moving, movers }
 * The next chord on the same strings: the smallest total travel, then the smallest hand shift. Refuses by name when the
 * arity changes (a triad cannot be voice-led voice-for-voice into a tetrad on the same strings).
 */
export function voiceLead(fromNotes, chord, { stretch = false, nfrets = NFRETS, opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord), from = [...fromNotes].sort((a, b) => a.midi - b.midi);
  if (distinct(ch).length !== from.length)
    throw new Error(`grips: ${ch.symbol} has ${distinct(ch).length} tones and the grip before it has ${from.length} — voice-for-voice needs the same count`);
  const set = from.map((n) => n.string);
  const cands = candidatesOn(ch, set, nfrets, opens).map((c) => reachOf(c, stretch)).filter(Boolean);
  if (!cands.length) throw new Error(`grips: no grip of ${ch.symbol} on strings ${set.join("-")} is inside the reach`);
  const travel = (c) => c.notes.reduce((a, n, i) => a + Math.abs(n.midi - from[i].midi), 0);
  const mean = (ns) => ns.reduce((a, n) => a + n.fret, 0) / ns.length;
  const shift = (c) => Math.abs(mean(c.notes) - mean(from));
  const best = cands.sort((a, b) => travel(a) - travel(b) || shift(a) - shift(b))[0];
  const movers = from.filter((n, i) => n.midi !== best.notes[i].midi).map((n) => ({ string: n.string, fret: n.fret }));
  return { notes: best.notes, cost: travel(best), moving: movers.length, movers, span: best.span, stretch: best.stretch };
}

/* ---------------- the whole-neck shape: the library and Fireside ---------------- */

/** a barre is the index finger lying across from the bass string: when the shape counts one, the bass is on its fret */
function barreFromBass(sounded) {
  const fretted = sounded.filter((n) => n.fret > 0);
  if (!fretted.length || sounded.some((n) => n.fret === 0)) return true;
  const lo = Math.min(...fretted.map((n) => n.fret));
  return fretted.filter((n) => n.fret === lo).length < 2 || sounded[0].fret === lo;
}

function fingersOf(sounded) {
  const fretted = sounded.filter((n) => n.fret > 0);
  if (!fretted.length) return 0;
  const lo = Math.min(...fretted.map((n) => n.fret)), atLo = fretted.filter((n) => n.fret === lo).length;
  const open = sounded.some((n) => n.fret === 0);
  return open || atLo < 2 ? fretted.length : 1 + fretted.length - atLo;   // a barre is one finger, and only with no open string
}

/** two fingers on one fret (no barre) with BOTH a higher-fretted note and an open string between them: one finger
 * arching over a higher note while leaving an open string clear is not a grip (D's 2–3–2 passes, G's 3…3 passes,
 * B♭ as x10331 does not) */
function splitFret(notes) {
  const barre = !notes.some((n) => n.fret === 0);   // a barre lies under everything at its fret; it crosses nothing
  return notes.some((a) => a.fret > 0 && notes.some((b) => b.string < a.string && b.fret === a.fret &&
    !(barre && a.fret === Math.min(...notes.filter((n) => n.fret > 0).map((n) => n.fret))) &&
    notes.some((m) => m.string < a.string && m.string > b.string && m.fret > a.fret) &&
    notes.some((o) => o.string < a.string && o.string > b.string && o.fret === 0)));
}

/**
 * chordShape(chord, { maxLo, minLo }) → { frets: [s6 … s1] (null = muted), notes, lo, open, fingers } | null
 * The library's shape for a chord (THE SHAPE rule above). maxLo 0 is Fireside: open position only. null when no shape
 * meets the rule inside the windows asked.
 */
export function chordShape(chord, { maxLo = 12, minLo = 0, opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord), want = distinct(ch);
  const fifth = mod12(ch.root.pc + 7);
  const need = want.length > 3 && want.includes(fifth) ? want.filter((p) => p !== fifth) : want;   // the perfect fifth may rest in a seventh chord
  let best = null;
  const rank = (s) => [s.open, s.complete, s.notes.length >= 5 ? 1 : 0, -s.lo, s.notes.length, -s.notes.reduce((a, n) => a + n.fret, 0)];
  const better = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  for (let lo = minLo; lo <= maxLo; lo++) {
    const frets = lo === 0 ? [0, 1, 2, 3] : [lo, lo + 1, lo + 2, lo + 3];
    const opts = STRINGS.map((s) => [null, ...frets.filter((f) => want.includes(mod12(opens[s] + f)))]);
    const walk = (i, acc) => {
      if (i === 6) {
        const first = acc.findIndex((f) => f != null);
        if (first < 0 || acc.slice(first).some((f) => f == null)) return;                       // strummable: a run to string 1
        const notes = acc.map((f, j) => (f == null ? null : { string: STRINGS[j], fret: f, midi: opens[STRINGS[j]] + f })).filter(Boolean);
        if (notes.length < 3 || mod12(notes[0].midi) !== ch.root.pc) return;                    // the root in the bass
        if (!need.every((p) => notes.some((n) => mod12(n.midi) === p))) return;                 // every tone sounds (a perfect fifth may rest)
        if (lo > 0 && !notes.some((n) => n.fret === lo)) return;                                 // the window is where the hand is
        if (fingersOf(notes) > 4 || splitFret(notes) || !barreFromBass(notes)) return;
        const complete = want.every((p) => notes.some((n) => mod12(n.midi) === p)) ? 1 : 0;
        const s = { frets: acc.slice(), notes, lo, complete, opens, open: notes.filter((n) => n.fret === 0).length, fingers: fingersOf(notes) };
        if (!best || better(s, best)) best = s;
        return;
      }
      for (const o of opts[i]) walk(i + 1, acc.concat([o]));
    };
    walk(0, []);
  }
  return best;
}

/** a shape written the way players write it: low E first, x for muted — "x32010" */
export const shapeText = (s) => s.frets.map((f) => (f == null ? "x" : f)).join("");

/**
 * buildOn(shape, chord) → { frets, notes, moved: { string, from, to } } | null
 * One string of `shape` moves (inside its window) so the chord becomes `chord`: the smallest finger move, then the highest
 * string. null when no single move does it.
 */
export function buildOn(shape, chord) {
  const opens = shape.opens;   // the shape knows the tuning it was found in
  const ch = parsed(chord), want = distinct(ch);
  const window = shape.lo === 0 ? [0, 1, 2, 3] : [shape.lo, shape.lo + 1, shape.lo + 2, shape.lo + 3];
  let best = null;
  shape.frets.forEach((f0, j) => {
    if (f0 == null) return;
    for (const f of window) {
      if (f === f0) continue;
      const frets = shape.frets.slice(); frets[j] = f;
      const notes = frets.map((x, i) => (x == null ? null : { string: STRINGS[i], fret: x, midi: opens[STRINGS[i]] + x })).filter(Boolean);
      if (mod12(notes[0].midi) !== ch.root.pc) continue;
      if (!notes.every((n) => want.includes(mod12(n.midi))) || !want.every((p) => notes.some((n) => mod12(n.midi) === p))) continue;
      if (fingersOf(notes) > 4 || splitFret(notes) || !barreFromBass(notes)) continue;
      const score = [-Math.abs(f - f0), -STRINGS[j]];
      if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && score[1] > best.score[1]))
        best = { frets, notes, moved: { string: STRINGS[j], from: f0, to: f }, score };
    }
  });
  if (!best) return null;
  const { score, ...out } = best;
  return out;
}

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const fail = (m) => { throw new Error("grips: " + m); };
  // the plan's worked case: B♭ tapped on string 4 fret 8 — three grips in reach, one per set
  const g = gripsThrough("Bb", { string: 4, fret: 8 });
  if (g.map((x) => x.set.join("-")).join(" ") !== "6-5-4 5-4-3 4-3-2") fail("B♭ through 4:8 should be on 6-5-4, 5-4-3 and 4-3-2");
  for (const x of g) {
    if (x.span > REACH) fail("a grip outside the reach was offered");
    for (const n of x.notes) if (!parseChord("Bb").pcs.includes(mod12(n.midi)) || OPEN_MIDI[n.string] + n.fret !== n.midi) fail("a grip note left the chord");   // the default tuning
  }
  // the familiar shapes fall out of the rule
  const want = { C7: "x32310", Ab: "466544", "C#": "x46664", C: "x32010", D: "xx0232", Em: "022000", Am: "x02210", G: "320003", E: "022100", A: "x02220", F: "133211", Bb: "x13331", Bm: "x24432" };
  for (const [sym, txt] of Object.entries(want)) { const s = chordShape(sym); if (!s || shapeText(s) !== txt) fail(`${sym} should be ${txt}, the rule found ${s ? shapeText(s) : "nothing"}`); }
  // (F in open position is checked in the tests: what the rule prints there is reviewed, not assumed)
  // one finger moves: C → Cadd9, D → Dsus4
  const c9 = buildOn(chordShape("C"), "Cadd9"), d4 = buildOn(chordShape("D"), "Dsus4");
  if (!c9 || shapeText(c9) !== "x32030" || !d4 || shapeText(d4) !== "xx0233") fail("C → Cadd9 is x32030 and D → Dsus4 is xx0233");
  // a voice-led move stays on its strings, in reach, every voice a chord tone
  const from = gripsThrough("Bbmaj7", { string: 4, fret: 8 }).find((x) => x.set.join() === "4,3,2,1");
  if (!from) fail("B♭maj7 has a close grip on 4-3-2-1 through 4:8");
  const to = voiceLead(from.notes, "Gm7");
  if (to.notes.map((n) => n.string).join() !== "4,3,2,1" || to.span > REACH) fail("the move stays on 4-3-2-1, in reach");
  for (const n of to.notes) if (!parseChord("Gm7").pcs.includes(mod12(n.midi))) fail("a moved voice left Gm7");
}
