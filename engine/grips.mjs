/* grips.mjs — WHERE A CHORD GOES ON THE NECK: grips through a tapped note, the voice-led move to the next chord, and the
 * whole-neck shapes of the chord library and Campfire Chords (Substitute Teacher, 261218). Plan: docs/substitute-teacher.md §1–§3,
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
 *   THE SHAPE (the library and Campfire Chords). Six strings, each muted or fretted inside a four-fret window (or open when the
 *     window starts at the nut); the sounded strings are a run that ends on string 1 (strummable: no gaps); the lowest
 *     sounded note is the root; every chord tone sounds, except that a seventh chord may rest its perfect fifth (C7 as
 *     x32310 — the shell's own omission, Spec §3.4); four fingers at most, where the notes at the window's lowest
 *     fret count as ONE finger (a barre) only when no string rings open and the barre starts at the bass; and two fingers on one fret never have both a
 *     higher-fretted note and an open string between them (D, G and B7 pass; B♭ as x10331 does not). Among those, by rank: the most open strings;
 *     then every tone present; then five or six strings sounding; then the lowest window; then the most strings; then the smallest fret sum.
 *     The familiar forms (C x32010, F 133211, B♭ x13331) are this rule's output, asserted below — never a table.
 *   BUILD ON (a Campfire chord's colour). One string moves to bring in the new chord's tone; the smallest finger move wins, then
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
import { tetradCandidates, shellCandidates } from "./tetrad-voicings.mjs";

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

/* ---------------- the whole-neck shape: the library and Campfire Chords ---------------- */

/** a barre is the index finger lying across from the bass string: when the shape counts one, the bass is on its fret */
export function barreFromBass(sounded) {
  const fretted = sounded.filter((n) => n.fret > 0);
  if (!fretted.length || sounded.some((n) => n.fret === 0)) return true;
  const lo = Math.min(...fretted.map((n) => n.fret));
  return fretted.filter((n) => n.fret === lo).length < 2 || sounded[0].fret === lo;
}

/** the fingers a set of sounded notes takes (a barre at the lowest fret is one finger, and only with no open string) */
export function fingersOf(sounded) {
  const fretted = sounded.filter((n) => n.fret > 0);
  if (!fretted.length) return 0;
  const lo = Math.min(...fretted.map((n) => n.fret)), atLo = fretted.filter((n) => n.fret === lo).length;
  const open = sounded.some((n) => n.fret === 0);
  return open || atLo < 2 ? fretted.length : 1 + fretted.length - atLo;   // a barre is one finger, and only with no open string
}

/** two fingers on one fret (no barre) with BOTH a higher-fretted note and an open string between them: one finger
 * arching over a higher note while leaving an open string clear is not a grip (D's 2–3–2 passes, G's 3…3 passes,
 * B♭ as x10331 does not) */
export function splitFret(notes) {
  const barre = !notes.some((n) => n.fret === 0);   // a barre lies under everything at its fret; it crosses nothing
  return notes.some((a) => a.fret > 0 && notes.some((b) => b.string < a.string && b.fret === a.fret &&
    !(barre && a.fret === Math.min(...notes.filter((n) => n.fret > 0).map((n) => n.fret))) &&
    notes.some((m) => m.string < a.string && m.string > b.string && m.fret > a.fret) &&
    notes.some((o) => o.string < a.string && o.string > b.string && o.fret === 0)));
}

/**
 * chordShape(chord, { maxLo, minLo }) → { frets: [s6 … s1] (null = muted), notes, lo, open, fingers } | null
 * The library's shape for a chord (THE SHAPE rule above). maxLo 0 is Campfire Chords: open position only. null when no shape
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

/* ---------------- a whole form, placed: the preset's chain ---------------- */

/** the shell sets: the root on string 6 or 5, the guide tones on the next strings up but one (6-4-3, 5-4-3) */
export const SHELL_SETS = [[6, 4, 3], [5, 4, 3]];

/** every placement of a chord on the given sets, inside the reach: grips (3 or 4 tones) or shells (R-3-7, R-7-3) */
function placements(ch, sets, kind, stretch, nfrets, opens) {
  const out = [];
  for (const set of sets) {
    const cands = kind === "shell"
      ? shellCandidates(ch.symbol, { set: set.map((s) => opens[s]), strings: set, nfrets })
      : kind === "swing" ? candidatesOn(ch, set, nfrets, opens).filter((c) => c.family === (set[0] === 6 ? "drop3" : "drop2") && mod12(c.notes[0].midi) === ch.root.pc)
      : kind === "neo" ? stackCandidates(ch, set, nfrets, opens)
      : candidatesOn(ch, set, nfrets, opens);
    for (const c of cands) {
      if (c.notes.some((n) => n.fret > nfrets)) continue;
      const r = reachOf(c, stretch);
      if (r) out.push({ ...r, set });
    }
  }
  return out;
}

/** placementsOf(chord, { sets, kind, stretch, nfrets, opens }) → every placement of ONE chord on the sets, inside the reach
 *  (the same candidates placeChain chooses among): kind "grip", "shell", "swing" or "neo" */
export function placementsOf(chord, { sets, kind = "grip", stretch = false, nfrets = NFRETS, opens = OPEN_MIDI } = {}) {
  return placements(parsed(chord), sets, kind, stretch, nfrets, opens);
}

/**
 * placeChain(symbols, { sets, kind, stretch, nfrets, opens }) → [{ symbol, notes, set, travel }]
 * THE PRESET'S PLACEMENT (plan §3): every chord of a form placed on the given string sets, inside the reach, so that the
 * TOTAL travel (voice i to voice i, low to high, in semitones) over the whole chain is the least; ties go to the smaller
 * total hand shift (mean fret), then the lower first chord. Exact, by dynamic programming over each chord's placements —
 * the family's DP optimiser rule (minimum voice movement, position continuity) on this module's candidates.
 * kind "grip" places triads or tetrads (every chord the same count); "shell" places sevenths as R-3-7 / R-7-3.
 * Refuses by name when a chord has no placement in reach.
 */
export function placeChain(symbols, { sets, kind = "grip", stretch = false, nfrets = NFRETS, opens = OPEN_MIDI } = {}) {
  const chs = symbols.map((x) => parsed(kind === "neo" ? neoOf(x) : x));
  if (kind === "swing" || kind === "neo") for (const ch of chs) if (distinct(ch).length < 4)
    throw new Error(`grips: ${ch.symbol} is a triad; ${kind === "swing" ? "swing" : "neo-soul"} grips are four-note chords`);
  const layers = chs.map((ch) => {
    const ps = placements(ch, sets, kind, stretch, nfrets, opens);
    if (!ps.length) throw new Error(`grips: ${ch.symbol} has no ${kind} in reach on strings ${sets.map((s) => s.join("-")).join(" or ")}`);
    return ps;
  });
  const mean = (ns) => ns.reduce((a, n) => a + n.fret, 0) / ns.length;
  const travel = (a, b) => a.notes.reduce((t, n, i) => t + Math.abs(n.midi - b.notes[i].midi), 0);
  const better = (x, y) => x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
  // best[i][j] = [total travel, total shift, first chord's mean fret] of the best chain ending in placement j of chord i
  let best = layers[0].map((p) => ({ score: [0, 0, mean(p.notes)], from: -1 }));
  const back = [best];
  for (let i = 1; i < layers.length; i++) {
    best = layers[i].map((p) => {
      let win = null;
      layers[i - 1].forEach((q, k) => {
        const prev = back[i - 1][k].score;
        const sc = [prev[0] + travel(q, p), prev[1] + Math.abs(mean(p.notes) - mean(q.notes)), prev[2]];
        if (!win || better(sc, win.score)) win = { score: sc, from: k };
      });
      return win;
    });
    back.push(best);
  }
  let j = 0;
  best.forEach((b, k) => { if (better(b.score, best[j].score)) j = k; });
  const out = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const p = layers[i][j];
    out.unshift({ symbol: chs[i].symbol, notes: p.notes.map((n) => ({ string: n.string, fret: n.fret, midi: n.midi })), set: p.set, span: p.span, stretch: p.stretch });
    j = back[i][j].from;
  }
  out.forEach((c, i) => { c.travel = i ? travel(out[i - 1], c) : 0; });
  return out;
}

/* ---------------- THE GENRE GRIPS (plan "Grips by genre", Daniel 2026-12-20) ---------------- */

/** Swing grips (the Mickey Baker book's four-note grips): the root in the bass on string 6 as a drop-3, or on string 5 as
 * a drop-2, the hand moving between the two by the least travel */
export const SWING_SETS = [[6, 4, 3, 2], [5, 4, 3, 2]];
/** Neo-soul grips: the root in the bass on string 5 or 4, the 5 giving way to the 9 */
export const NEO_SETS = [[5, 4, 3, 2], [4, 3, 2, 1]];

/** THE NEO-SOUL RULE: a major, minor or dominant seventh takes its 9 in place of its 5 (maj7 → maj9, m7 → m9, 7 → 9);
 * every other chord keeps its own four tones */
export function neoOf(symbol) {
  const ch = parsed(symbol), m = /^([A-G](?:bb|##|b|#)?)(maj7|m7|7)$/.exec(ch.symbol);
  return m ? m[1] + { maj7: "maj9", m7: "m9", "7": "9" }[m[2]] : ch.symbol;
}

/** the neo-soul stack on a set: the root on the set's lowest string, the other tones (the 5 left out when a 9 is there)
 * one to each string above it in any order, every voice above the one under it */
function stackCandidates(ch, set, nfrets, opens) {
  const iv = (p) => mod12(p - ch.root.pc);
  let tones = distinct(ch);
  if (tones.length === 5 && tones.some((p) => iv(p) === 2)) tones = tones.filter((p) => iv(p) !== 7);
  if (tones.length !== 4) throw new Error(`grips: ${ch.symbol} does not make a four-note neo-soul grip`);
  const upper = tones.filter((p) => p !== ch.root.pc), out = [];
  const perms = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));
  for (let f0 = 1; f0 <= nfrets; f0++) {   // a moving grip: every voice fretted, no open string
    if (mod12(opens[set[0]] + f0) !== ch.root.pc) continue;
    for (const order of perms(upper)) {
      const notes = [{ string: set[0], fret: f0, midi: opens[set[0]] + f0 }];
      for (let i = 0; i < 3; i++) {
        const s = set[i + 1], prev = notes[notes.length - 1].midi;
        let f = mod12(order[i] - opens[s]) || 12;
        while (opens[s] + f <= prev) f += 12;
        if (f > nfrets) break;
        notes.push({ string: s, fret: f, midi: opens[s] + f });
      }
      if (notes.length === 4) out.push({ notes, family: "neo" });
    }
  }
  return out;
}

/** a rock and pop barre: the open E-form and A-form shapes of the same quality (THE SHAPE rule at the nut), moved up the
 * neck by the frets from E or A to this chord's root (the nut becomes the barre) — the CAGED rule's two barre forms,
 * for any quality that has an open E or A shape */
export function barreForms(chord, { opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord), q = ch.symbol.slice(ch.root.name.length), out = [];
  for (const f of ["E", "A"]) {
    const key = f + q + "|" + STRINGS.map((s) => opens[s]).join();
    if (!openForms.has(key)) { let o = null; try { o = chordShape(f + q, { maxLo: 0, opens }); } catch (err) { o = null; } openForms.set(key, o); }
    const o = openForms.get(key);
    if (!o) continue;
    const k = mod12(ch.root.pc - parseChord(f).root.pc);
    const notes = o.notes.map((n) => ({ string: n.string, fret: n.fret + k, midi: n.midi + k }));
    if (notes.some((n) => n.fret > NFRETS)) continue;
    if (mod12(notes[0].midi) !== ch.root.pc || distinct(ch).some((p) => !notes.some((n) => mod12(n.midi) === p)) || notes.some((n) => !distinct(ch).includes(mod12(n.midi))))
      throw new Error(`grips: the ${f} form of ${ch.symbol} left the chord`);
    out.push({ form: f, frets: o.frets.map((x) => (x == null ? null : x + k)), notes, lo: k });
  }
  return out;
}

/**
 * rockChain(symbols, { opens }) → [{ symbol, notes, form, lo, move }]
 * Rock and pop barres for a whole form: each chord's E-form or A-form barre, chosen so the hand moves the fewest frets over
 * the whole chain (ties to the lower first chord), by the same dynamic programming as placeChain. Refuses by name.
 */
export function rockChain(symbols, { opens = OPEN_MIDI } = {}) {
  const chs = symbols.map(parsed);
  const layers = chs.map((ch) => { const fs = barreForms(ch, { opens }); if (!fs.length) throw new Error(`grips: ${ch.symbol} has no E-form or A-form barre`); return fs; });
  let back = [layers[0].map((p) => ({ score: [0, p.lo], from: -1 }))];
  for (let i = 1; i < layers.length; i++)
    back.push(layers[i].map((p) => {
      let win = null;
      layers[i - 1].forEach((q, k) => { const pr = back[i - 1][k].score, sc = [pr[0] + Math.abs(p.lo - q.lo), pr[1]]; if (!win || sc[0] < win.score[0] || (sc[0] === win.score[0] && sc[1] < win.score[1])) win = { score: sc, from: k }; });
      return win;
    }));
  const last = back[back.length - 1];
  let j = 0;
  last.forEach((b, k) => { if (b.score[0] < last[j].score[0] || (b.score[0] === last[j].score[0] && b.score[1] < last[j].score[1])) j = k; });
  const out = [];
  for (let i = layers.length - 1; i >= 0; i--) { const p = layers[i][j]; out.unshift({ symbol: chs[i].symbol, notes: p.notes, form: p.form, lo: p.lo }); j = back[i][j].from; }
  out.forEach((c, i) => { c.move = i ? Math.abs(c.lo - out[i - 1].lo) : 0; });
  return out;
}

/**
 * campfire(symbol, { opens }) → { shape, open: true } | { shape, open: false } | null
 * A Campfire chord: the open-position shape (THE SHAPE rule, window at the nut); a chord with none in open position takes
 * the rule's lowest shape up the neck, and says so (open: false).
 */
export function campfire(symbol, { opens = OPEN_MIDI } = {}) {
  const o = chordShape(symbol, { maxLo: 0, opens });
  if (o) return { shape: o, open: true };
  const up = chordShape(symbol, { minLo: 1, opens });
  return up ? { shape: up, open: false } : null;
}

/**
 * cagedForms(chord, { opens }) → [{ form, frets: [s6 … s1], notes, lo }] in neck order, lowest first; [] for any chord but a
 * major or minor triad. THE CAGED RULE (Daniel 2026-12-20, the CAGED lesson): a triad's five forms are the open shapes (THE
 * SHAPE rule at the nut) of C, A, G, E and D of the same quality, each moved up the neck by the frets from that chord's root
 * to this one; the open strings become the barre (the nut moves with the hand). The shapes are the rule's, never a table.
 */
const CAGED = ["C", "A", "G", "E", "D"];
const openForms = new Map();
export function cagedForms(chord, { opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord), d = distinct(ch).map((p) => mod12(p - ch.root.pc)).sort((x, y) => x - y).join();
  const q = d === "0,4,7" ? "" : d === "0,3,7" ? "m" : null;
  if (q == null) return [];
  const out = [];
  for (const f of CAGED) {
    const key = f + q + "|" + STRINGS.map((s) => opens[s]).join();
    if (!openForms.has(key)) openForms.set(key, chordShape(f + q, { maxLo: 0, opens }));
    const o = openForms.get(key);
    if (!o) continue;
    const k = mod12(ch.root.pc - parseChord(f).root.pc);
    const notes = o.notes.map((n) => ({ string: n.string, fret: n.fret + k, midi: n.midi + k }));
    if (notes.some((n) => n.fret > NFRETS)) continue;
    if (mod12(notes[0].midi) !== ch.root.pc || distinct(ch).some((p) => !notes.some((n) => mod12(n.midi) === p)) || notes.some((n) => !distinct(ch).includes(mod12(n.midi))))
      throw new Error(`grips: the ${f} form of ${ch.symbol} left the chord`);
    out.push({ form: f, frets: o.frets.map((x) => (x == null ? null : x + k)), notes, lo: k });
  }
  return out.sort((a, b) => a.lo - b.lo);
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
  // CAGED: C major's five forms are the ones every teacher draws, in the order C A G E D up the neck
  const cf = cagedForms("C").map((x) => `${x.form}@${x.lo}:${x.frets.map((f) => (f == null ? "x" : f)).join(".")}`).join(" ");
  if (cf !== "C@0:x.3.2.0.1.0 A@3:x.3.5.5.5.3 G@5:8.7.5.5.5.8 E@8:8.10.10.9.8.8 D@10:x.x.10.12.13.12") fail(`C's CAGED forms should be C A G E D at 0 3 5 8 10, the rule found ${cf}`);
  for (const r of ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]) for (const q of ["", "m"])
    if (cagedForms(r + q).length !== 5) fail(`${r + q} should have all five CAGED forms on the neck`);
  if (cagedForms("C7").length) fail("CAGED is for a major or minor triad");
  // one finger moves: C → Cadd9, D → Dsus4
  const c9 = buildOn(chordShape("C"), "Cadd9"), d4 = buildOn(chordShape("D"), "Dsus4");
  if (!c9 || shapeText(c9) !== "x32030" || !d4 || shapeText(d4) !== "xx0233") fail("C → Cadd9 is x32030 and D → Dsus4 is xx0233");
  // a voice-led move stays on its strings, in reach, every voice a chord tone
  const from = gripsThrough("Bbmaj7", { string: 4, fret: 8 }).find((x) => x.set.join() === "4,3,2,1");
  if (!from) fail("B♭maj7 has a close grip on 4-3-2-1 through 4:8");
  const to = voiceLead(from.notes, "Gm7");
  if (to.notes.map((n) => n.string).join() !== "4,3,2,1" || to.span > REACH) fail("the move stays on 4-3-2-1, in reach");
  for (const n of to.notes) if (!parseChord("Gm7").pcs.includes(mod12(n.midi))) fail("a moved voice left Gm7");
  // the preset chain: the plan's f8 turnaround in F, sevenths on 4-3-2-1, every voice a chord tone, every grip in reach
  const chain = placeChain(["Fmaj7", "Dm7", "Gm7", "C7"], { sets: [[4, 3, 2, 1]] });
  for (const c of chain) {
    if (c.notes.map((n) => n.string).join() !== "4,3,2,1" || c.span > REACH) fail(`${c.symbol}: on 4-3-2-1, in reach`);
    for (const n of c.notes) if (!parseChord(c.symbol).pcs.map(mod12).includes(mod12(n.midi))) fail(`${c.symbol}: a voice left the chord`);
  }
  // the genre grips. Swing: F's ii–V–I as the book draws it, Gm7 on string 6 (drop-3), C7 on string 5 (drop-2), Fmaj7
  // back on string 6, every grip with its root in the bass
  const sw = placeChain(["Gm7", "C7", "Fmaj7"], { sets: SWING_SETS, kind: "swing" });
  if (sw.map((c) => c.set[0]).join() !== "6,5,6" || sw.some((c, i) => mod12(c.notes[0].midi) !== parseChord(c.symbol).root.pc || c.span > REACH))
    fail(`swing grips: Gm7 C7 Fmaj7 go 6, 5, 6, root in the bass, found ${sw.map((c) => c.set[0]).join()}`);
  if (shapeText({ frets: STRINGS.map((s) => (sw[0].notes.find((n) => n.string === s) || { fret: null }).fret) }) !== "3x333x") fail(`swing Gm7 should be 3x333x`);
  // neo-soul: the 5 gives way to the 9; Cmaj9 x3243x, Cm9 x3133x and C9 x3233x on string 5 are the familiar grips
  if (["Cmaj7", "Cm7", "C7", "Cm7b5", "C6"].map(neoOf).join() !== "Cmaj9,Cm9,C9,Cm7b5,C6") fail("the neo-soul rule: maj7 → maj9, m7 → m9, 7 → 9, the rest stay");
  for (const [sym, txt] of [["Cmaj9", "x3243x"], ["Cm9", "x3133x"], ["C9", "x3233x"]]) {
    const got = stackCandidates(parseChord(sym), [5, 4, 3, 2], NFRETS, OPEN_MIDI).map((c) => STRINGS.map((s) => { const n = c.notes.find((m) => m.string === s); return n ? n.fret : "x"; }).join(""));
    if (!got.includes(txt)) fail(`neo-soul ${sym} should include ${txt}`);
  }
  const neo = placeChain(["Dm7", "G7", "Cmaj7"], { sets: NEO_SETS, kind: "neo" });
  for (const c of neo) { const t = distinct(parseChord(c.symbol)); if (c.notes.some((n) => !t.includes(mod12(n.midi))) || c.notes.some((n) => mod12(n.midi - parseChord(c.symbol).root.pc) === 7)) fail(`${c.symbol}: the 9 in place of the 5`); }
  if (neo.map((c) => c.symbol).join() !== "Dm9,G9,Cmaj9") fail("neo-soul ii–V–I is Dm9 G9 Cmaj9");
  // rock and pop: the E and A barres are the familiar ones; G C D walk the least frets
  const bf = (x) => barreForms(x).map((f) => f.form + ":" + f.frets.map((v) => (v == null ? "x" : v)).join(".")).join(" ");
  if (bf("F") !== "E:1.3.3.2.1.1 A:x.8.10.10.10.8" || bf("Bm") !== "E:7.9.9.7.7.7 A:x.2.4.4.3.2") fail(`barres: F is 133211 / x8.10.10.10.8 and Bm 799777 / x24432, found ${bf("F")} · ${bf("Bm")}`);
  const rk = rockChain(["G", "C", "D", "G"]);
  if (rk.map((c) => c.form + c.lo).join() !== "E3,A3,A5,E3") fail(`rock G C D G is E3 A3 A5 E3, found ${rk.map((c) => c.form + c.lo).join()}`);
  // Campfire Chords: G, C, D in open position (F too, as the first-fret barre); A♭ has none there and goes up the neck
  if (["G", "C", "D"].some((x) => !campfire(x).open) || campfire("Ab").open) fail("G, C and D are open chords; A♭ is not");
}
