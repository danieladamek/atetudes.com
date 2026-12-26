/* riff-comp.mjs — THE CHANGES AND THE BACKING (RiffRaft Too, step 4, Daniel 261226 — docs/riffraft-door.md §5).
 *
 * THE LANE. A riff's chord changes are bars of chord symbols, written as the family chart block writes them
 * (`| Bb | Eb7 |`). `barsOf` reads them bar by bar; `setBarChords` changes one bar, every symbol read by the family's own
 * chord parser (a symbol it cannot read is refused by name, and nothing changes). The chart block keeps no empty bar, so
 * a bar typed past the lane's end fills the bars before it by HOLDING the last chord, and a bar cleared in the middle
 * holds the chord before it; only the lane's last bar can be taken away.
 *
 * COMP. A backing derived from the changes, never typed: for each chord, the chord's tones (from chord.mjs), at most four
 * voices — the named rule: the fifth is left out first, then the root (the bass plays it) — in close position, every
 * inversion and octave whose lowest voice sits in the comping register (F3..F4) a candidate. The voicings are chosen by
 * dynamic programming for the least total voice movement across the whole loop (golden rule 7's minimum-movement
 * principle), and asserted before anything is written: each stack ascends, every voice is a tone of its chord, the third
 * and the seventh are kept when the chord has them. The bass plays each chord's root (its slash bass when it has one) in
 * C2..B2. Each chord sounds for its share of its bar: the bar's beats split evenly between the chords written in it.
 *
 * Pure, no DOM. Every note goes in through riff-edit.mjs's addNotes.
 */
import { parseChord, spellRole } from "./chord.mjs";
import { frac, notesOf, MAX_TRACKS } from "./midi-loop.mjs";
import { addNotes, addTrack, clearTrack, setMix, mixOf, barLength, fadd, fmul } from "./riff-edit.mjs";

export const COMP_NAME = "Comp";
export const COMP_BASS_NAME = "Comp bass";
export const COMP_REGISTER = Object.freeze([53, 65]);   // the lowest comping voice: F3..F4
export const BASS_REGISTER = Object.freeze([36, 47]);   // the bass: C2..B2

// ---------------- the lane ----------------

/** the riff's changes, bar by bar: [[symbol, …], …] (a bar per `|`, in written order) */
export function barsOf(riff) {
  return (riff.changes || []).join(" ").split("|").map((t) => t.trim()).filter(Boolean)
    .map((t) => t.split(/\s+/).filter((s) => !/^:$/.test(s)));
}

const laneText = (bars) => (bars.length ? "| " + bars.map((b) => b.join(" ")).join(" | ") + " |" : "");

/**
 * setBarChords(riff, bar, text) → { riff, error }
 * bar is 1-based. text is the bar's chords, space-separated ("Dm7 G7"); empty text clears the bar.
 */
export function setBarChords(riff, bar, text) {
  const syms = String(text || "").trim().split(/\s+/).filter(Boolean);
  for (const s of syms) {
    try { parseChord(s); } catch (e) { return { riff, error: `"${s}" isn't a chord symbol the family reads (${e.message}). Nothing changed.` }; }
  }
  if (syms.length > 4) return { riff, error: "A bar holds at most four chords here. Nothing changed." };
  const bars = barsOf(riff).map((b) => [...b]);
  const i = bar - 1;
  if (!(i >= 0)) return { riff, error: null };
  if (!syms.length) {
    if (i >= bars.length) return { riff, error: null };
    if (i === bars.length - 1) bars.pop();
    else bars[i] = [bars[i - 1] ? bars[i - 1][bars[i - 1].length - 1] : bars[i + 1][0]];   // a cleared bar holds
  } else {
    while (bars.length < i) bars.push([bars.length ? bars[bars.length - 1][bars[bars.length - 1].length - 1] : syms[0]]);
    bars[i] = syms;
  }
  const r = JSON.parse(JSON.stringify(riff));
  r.changes = bars.length ? [laneText(bars)] : [];
  return { riff: r, error: null };
}

// ---------------- the voicings ----------------

/** the tones a comping voicing holds (intervals above the root, ascending): at most four — the fifth left out first,
 * then the root */
export function compTones(chord) {
  let iv = [...chord.intervals];
  if (iv.length > 4) iv = iv.filter((x) => x !== 7);
  if (iv.length > 4) iv = iv.filter((x) => x !== 0);
  if (iv.length > 4) iv = iv.slice(0, 4);   // never reached by the family's symbols; held by the assertion below
  return iv;
}

/** every close-position stack of a chord whose lowest voice is in the comping register, as ascending MIDI numbers */
export function compCandidates(chord) {
  const tones = compTones(chord).map((x) => (x + chord.root.pc) % 12);
  const out = [];
  for (let inv = 0; inv < tones.length; inv++) {
    /* close position from this tone: the others in the order they come above it (a 9th sits just over the root) */
    const order = [...tones].sort((a, b) => ((a - tones[inv] + 12) % 12) - ((b - tones[inv] + 12) % 12));
    for (let low = COMP_REGISTER[0]; low <= COMP_REGISTER[1]; low++) {
      if (low % 12 !== order[0]) continue;
      const stack = [low];
      for (const pc of order.slice(1)) { let m = stack[stack.length - 1] + 1; while (m % 12 !== pc) m++; stack.push(m); }
      out.push(stack);
    }
  }
  return out;
}

const moveCost = (a, b) => {
  const n = Math.min(a.length, b.length);
  let c = 4 * Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) c += Math.abs(a[i] - b[i]);
  return c;
};

/** the least-movement voicing for each chord in order (dynamic programming over the candidates) */
export function compVoicings(chords) {
  if (!chords.length) return [];
  const cands = chords.map(compCandidates);
  const START = 57;   // the first chord is drawn toward A3, the middle of the register
  let best = cands[0].map((v) => ({ cost: Math.abs(v[0] - START) * 0.5, from: -1 }));
  const trail = [best];
  for (let k = 1; k < chords.length; k++) {
    best = cands[k].map((v) => {
      let m = { cost: Infinity, from: -1 };
      cands[k - 1].forEach((u, j) => { const c = trail[k - 1][j].cost + moveCost(u, v); if (c < m.cost) m = { cost: c, from: j }; });
      return m;
    });
    trail.push(best);
  }
  let j = best.reduce((bi, x, i, a) => (x.cost < a[bi].cost ? i : bi), 0);
  const out = [];
  for (let k = chords.length - 1; k >= 0; k--) { out.unshift(cands[k][j]); j = trail[k][j].from; }
  /* asserted before drawing (golden rule 1) */
  out.forEach((v, k) => {
    const c = chords[k], pcs = new Set(c.pcs), third = c.intervals.find((x) => x === 3 || x === 4), sev = c.intervals.find((x) => x === 10 || x === 11 || (x === 9 && c.seventh === "dim7"));
    if (!v.every((m, i) => i === 0 || m > v[i - 1])) throw new Error(`riff-comp: ${c.symbol}'s voicing does not ascend: ${v}`);
    if (!v.every((m) => pcs.has(m % 12))) throw new Error(`riff-comp: ${c.symbol}'s voicing holds a tone outside the chord: ${v}`);
    if (v.length > 4) throw new Error(`riff-comp: ${c.symbol}'s voicing has ${v.length} voices`);
    for (const need of [third, sev]) if (need !== undefined && !v.some((m) => (m - c.root.pc - need) % 12 === 0)) throw new Error(`riff-comp: ${c.symbol}'s voicing lost a guide tone: ${v}`);
  });
  return out;
}

/** A COMP NOTE IS SPELLED BY ITS CHORD (chord.mjs spellRole: the root's letter stepped by the tone's role), so Bb's
 * root is Bb and its 3rd D, whatever key the riff states or none. The role is read from the interval, with the chord's
 * own structure deciding the three spellings an interval alone cannot: a diminished 5th, an augmented 5th, a
 * diminished 7th. A tone the speller cannot take falls back to the riff's speller (null). */
export function spellIn(chord, midi) {
  const iv = ((midi - chord.root.pc) % 12 + 12) % 12;
  let role = ["R", "9", "9", "3", "3", "11", "11", "5", "13", "13", "7", "7"][iv];
  if (iv === 6 && (chord.triad === "dim" || chord.seventh === "m7b5" || chord.seventh === "dim7") && !chord.intervals.includes(7)) role = "5";
  if (iv === 8 && chord.triad === "aug") role = "5";
  if (iv === 9 && chord.seventh === "dim7") role = "7";
  try {
    const name = spellRole(chord.root.name, role, midi % 12);
    const acc = (name.match(/#/g) || []).length - (name.match(/b/g) || []).length;
    return name + (Math.floor((midi - acc) / 12) - 1);
  } catch { return null; }
}

/** the bass note of a chord: its slash bass or its root, in C2..B2 */
export const bassOf = (chord) => {
  const pc = chord.bass ? chord.bass.pc : chord.root.pc;
  return BASS_REGISTER[0] + ((pc - BASS_REGISTER[0]) % 12 + 12) % 12;
};

// ---------------- the backing, written into the riff ----------------

/** the loop's chords in time: [{ chord, start, dur }] for every bar of the loop the lane reaches */
export function chordTimes(riff) {
  const bars = barsOf(riff), bl = barLength(riff.sig), out = [];
  for (let b = 0; b < Math.min(bars.length, riff.bars); b++) {
    const syms = bars[b], share = frac(bl.n, bl.d * syms.length);
    syms.forEach((s, i) => out.push({ chord: parseChord(s), start: fadd(fmul(bl, b), fmul(share, i)), dur: share }));
  }
  return out;
}

const findNamed = (riff, name) => riff.tracks.findIndex((t) => mixOf(t).name === name);

/**
 * compRiff(riff) → { riff, said, error }
 * Writes the backing into two tracks named Comp (piano) and Comp bass (bass), replacing what they held; a missing one is
 * added when a track is free. The rest of the riff is untouched.
 */
export function compRiff(riff) {
  let times;
  try { times = chordTimes(riff); } catch (e) { return { riff, said: "", error: `The changes can't be read: ${e.message}.` }; }
  if (!times.length) return { riff, said: "", error: "There are no chords to comp: type chords in the lane above the roll first." };
  let r = riff;
  const ensure = (name, inst) => {
    let i = findNamed(r, name);
    if (i >= 0) { r = clearTrack(r, i).riff; return i; }
    if (r.tracks.length >= MAX_TRACKS) return -1;
    const res = addTrack(r, inst); r = setMix(res.riff, res.track, { name }).riff; return res.track;
  };
  const ci = ensure(COMP_NAME, "piano");
  const bi = ensure(COMP_BASS_NAME, "bass");
  if (ci < 0 && bi < 0) return { riff, said: "", error: `Comp needs a free track: a riff holds ${MAX_TRACKS}. Remove one, or rename one "${COMP_NAME}" to write into it.` };
  const voicings = compVoicings(times.map((t) => t.chord));
  const specs = [];
  times.forEach((t, k) => {
    if (ci >= 0) for (const midi of voicings[k]) specs.push({ track: ci, midi, start: t.start, dur: t.dur, vel: 80, pitch: spellIn(t.chord, midi) });
    if (bi >= 0) {
      const midi = bassOf(t.chord), c = t.chord;
      const pitch = c.bass ? c.bass.name + (Math.floor((midi - ((c.bass.name.match(/#/g) || []).length - (c.bass.name.match(/b/g) || []).length)) / 12) - 1) : spellIn(c, midi);
      specs.push({ track: bi, midi, start: t.start, dur: t.dur, vel: 96, pitch });
    }
  });
  r = addNotes(r, specs).riff;
  const wrote = [ci >= 0 ? "chords" : null, bi >= 0 ? "bass" : null].filter(Boolean).join(" and ");
  const left = ci < 0 ? " (no track was free for the chords)" : bi < 0 ? " (no track was free for the bass)" : "";
  return { riff: r, said: `Comp wrote ${wrote} for ${times.length} chord${times.length === 1 ? "" : "s"}${left}.`, error: null, comp: ci, bass: bi };
}

/** the riff's changes as a family chart block, for a note or another app */
export const chartBlockOf = (riff) => "```chart\n" + (riff.changes.length ? riff.changes.join("\n") + "\n" : "") + "```\n";

// ---------------- the key a riff's notes suggest ----------------

/* THE KEYS A RIFF CAN STATE: the twelve major tonics and the twelve minor ones, spelled as the family spells keys of that
 * kind (key-finder.mjs's tonic lists); a minor key is written with "m" (Bbm), as the roll's colors read it */
const MAJOR_TONICS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const MINOR_TONICS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
export const KEY_CHOICES = Object.freeze([...MAJOR_TONICS, ...MINOR_TONICS.map((t) => t + "m")]);
/* The Krumhansl–Kessler key profiles (Krumhansl 1990, Cognitive Foundations of Musical Pitch, table 4.1): how well each of
 * the twelve pitch classes, counted up from a tonic, was heard to fit a major and a minor key. They are measurements, not
 * notes; the key is the tonic and mode whose profile correlates best with how long each pitch class sounds. */
const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const corr = (a, b) => {
  const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length;
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? n / Math.sqrt(da * db) : 0;
};

/** how long each pitch class sounds in the riff, in whole notes: every pitched note, and each chord's tones for its span */
export function pitchWeights(riff) {
  const w = new Array(12).fill(0);
  for (const t of riff.tracks) if (t.inst !== "drums") for (const n of notesOf(t)) w[((n.midi % 12) + 12) % 12] += n.dur.n / n.dur.d;
  let times = [];
  try { times = chordTimes(riff); } catch { times = []; }
  for (const { chord, dur } of times) for (const iv of chord.intervals) w[(chord.root.pc + iv) % 12] += dur.n / dur.d;
  return w;
}

/**
 * suggestKey(riff) → { key, fit, runnerUp } | null
 * The key the riff's notes and chords fit best, by the profiles above: null when nothing pitched sounds. `fit` is the
 * correlation (−1..1); `runnerUp` the next best key, so a caller can say when two keys fit almost equally.
 */
export function suggestKey(riff) {
  const w = pitchWeights(riff);
  if (!w.some((x) => x > 0)) return null;
  const scored = [];
  for (let t = 0; t < 12; t++) {
    const rot = w.map((_, i) => w[(i + t) % 12]);
    scored.push({ key: MAJOR_TONICS[t], fit: corr(rot, KK_MAJOR) });
    scored.push({ key: MINOR_TONICS[t] + "m", fit: corr(rot, KK_MINOR) });
  }
  scored.sort((a, b) => b.fit - a.fit);
  return { key: scored[0].key, fit: scored[0].fit, runnerUp: scored[1].key };
}

// ---------------- load-time assertions ----------------
{
  const v = compVoicings(["Dm7", "G7", "Cmaj7"].map(parseChord));
  /* the ii–V–I moves by step: the least-movement path holds common tones (each change moves at most 2 voices by ≤ 2) */
  for (let k = 1; k < v.length; k++) {
    const moved = v[k].filter((m, i) => m !== v[k - 1][i]);
    if (moved.length > 3 || v[k].some((m, i) => Math.abs(m - v[k - 1][i]) > 2))
      throw new Error(`riff-comp: the ii–V–I does not lead smoothly: ${JSON.stringify(v)}`);
  }
  if (notesOf({ items: [] }).length !== 0) throw new Error("riff-comp: notesOf");
  /* the key finder: a scale played up from its tonic names that key, major and minor (asserted on weights, the finder's input) */
  const probe = (pcs, lens) => { const w = new Array(12).fill(0); pcs.forEach((p, i) => { w[p] += lens ? lens[i] : 1; }); return w; };
  const best = (w) => { let top = null; for (let t = 0; t < 12; t++) for (const [prof, name] of [[KK_MAJOR, MAJOR_TONICS[t]], [KK_MINOR, MINOR_TONICS[t] + "m"]]) {
    const f = corr(w.map((_, i) => w[(i + t) % 12]), prof); if (!top || f > top.f) top = { f, name }; } return top.name; };
  if (best(probe([10, 0, 2, 3, 5, 7, 9], [2, 1, 1, 1, 1, 1, 1])) !== "Bb") throw new Error("riff-comp: a Bb major scale is not found in Bb");
  if (best(probe([9, 0, 4, 9, 11, 0, 2, 4], null)) !== "Am") throw new Error("riff-comp: an A minor line is not found in Am");
  for (const k of KEY_CHOICES) if (!/^[A-G](#|b)?m?$/.test(k)) throw new Error(`riff-comp: ${k} is not a key the riff can state`);
}
