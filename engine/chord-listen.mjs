/* chord-listen.mjs — WHICH CHORD IS PLAYED, AND WHETHER ONE IS (Open audio, RiffRaft Too, 2026-12-29; Daniel: "it found
 * chords even when they weren't present in the clip and when they were they were wrong"). Pure: what engine/pitch-net.mjs
 * heard in, chord symbols out.
 *
 * Two questions, in this order:
 *   IS THERE ONE?   A chord is three pitch classes or more sounding AT ONCE. The share of the sounding time that holds three
 *                   (overtones of a louder low note left out) must reach a fifth. A line played one note at a time does
 *                   not, however well its notes would spell a chord, and neither does an empty room.
 *   WHICH ONE?      Thirty-six numbers by pitch class, counted from each possible root: how long it sounds, how hard it is
 *                   struck, how low it lies. One weighing of them per chord quality, the same for all twelve roots, fitted
 *                   by plain logistic regression.
 * This replaces reading the chord off the notes found (riff-listen.mjs's guessChords, 2026-12-29 v0.8.0), which had only
 * the notes that passed, counted overtones as notes, and never asked the first question.
 *
 * FITTED on one player's 323 chords (Guitar-TECHS, CC BY 4.0, as recorded and as a phone across a room would hear them),
 * one player's comping (GuitarSet, CC BY 4.0) and 6,000 voicings made by rule. MEASURED on players and guitars kept out of
 * the fitting: docs/riffraft-door.md 6m. What is heard is a reading, which the user checks (charter section 7).
 */
import { frameTime } from "./pitch-net.mjs";
import { parseChord } from "./chord.mjs";
import { keySense } from "./riff-listen.mjs";

const KEYS = 88, LOWEST = 21;                                     // the piano's keys, from A0
/** the net's held layer and struck layer, a byte a key a frame: what a page keeps while its section is being checked */
export function soundingFrames({ note, onset, frames }) {
  const byte = (x) => Uint8Array.from(x, (v) => Math.min(255, v * 255));
  return { note: byte(note), onset: byte(onset), frames };
}

/* a low note's overtones, in semitones over it: the octave, the twelfth, two octaves, and the third over them */
const PARTIALS = [[12, 0.35], [19, 0.3], [24, 0.2], [28, 0.15]];
const SOUNDS = 0.3, TOGETHER = 0.15;

/** the frames of a span of seconds */
function framesOf(net, from, to) {
  let i = 0;
  while (i < net.frames && frameTime(i) < from) i++;
  let j = i;
  while (j < net.frames && frameTime(j) < to) j++;
  return [i, j];
}

/** chordShare(net, from, to) → 0..1: how much of the time anything sounds holds three pitch classes or more (a faint note
 * where a louder low one has an overtone is that overtone) */
export function chordShare(net, from, to) {
  const [i, j] = framesOf(net, from, to);
  let any = 0, three = 0;
  for (let t = i; t < j; t++) {
    const at = t * KEYS, on = (k) => net.note[at + k] / 255 > SOUNDS;
    let pcs = 0, some = false;
    for (let k = 0; k < KEYS; k++) {
      if (!on(k)) continue;
      some = true;
      if (!PARTIALS.some(([h]) => k >= h && on(k - h) && net.note[at + k] < 0.55 * net.note[at + k - h])) pcs |= 1 << ((k + LOWEST) % 12);
    }
    if (some) any++;
    let n = 0;
    for (; pcs; pcs &= pcs - 1) n++;
    if (n >= 3) three++;
  }
  return any ? three / any : 0;
}

/** the thirty-six numbers of a span, by pitch class from C: how long each sounds, how hard it is struck, how low it lies */
export function pitchPicture(net, from, to) {
  const [i, j] = framesOf(net, from, to), long = new Float64Array(KEYS), hard = new Float64Array(KEYS), top = new Float64Array(KEYS);
  for (let t = i; t < j; t++) for (let k = 0; k < KEYS; k++) {
    const v = net.note[t * KEYS + k] / 255, o = net.onset[t * KEYS + k] / 255;
    if (v > 0.12) long[k] += (v - 0.12) / (j - i);
    if (o > hard[k]) hard[k] = o;
    if (v > top[k]) top[k] = v;
  }
  const own = Float64Array.from(long);
  for (let k = 0; k < KEYS; k++) for (const [h, f] of PARTIALS) if (k >= h) own[k] = Math.max(0, own[k] - f * long[k - h]);
  const out = new Array(36).fill(0);
  let big = 0, weight = 1;
  for (let k = 0; k < KEYS; k++) {
    const pc = (k + LOWEST) % 12;
    out[pc] += own[k];
    if (top[k] > SOUNDS) out[12 + pc] = Math.max(out[12 + pc], hard[k]);
    if (own[k] > big) big = own[k];
  }
  for (let k = 0; k < KEYS && weight >= 0.05; k++) if (own[k] > 0.2 * big) { out[24 + (k + LOWEST) % 12] += weight; weight *= 0.35; }
  let most = 0;
  for (let p = 0; p < 12; p++) { out[p] = Math.sqrt(out[p]); most = Math.max(most, out[p]); }
  if (most) for (let p = 0; p < 12; p++) out[p] /= most;
  return out;
}

/* for each quality: what each of the 36 numbers counts for it, its tones counted from the root, and then its start */
const CHORD_WEIGHTS = {
  "": [1.96, -0.64, -0.68, -1.3, 1.37, -0.06, -0.52, 1.7, -1.07, -1.14, -2.23, -1.69, 1.95, -0.38, 0.03, -0.58, 1.94, 0.18, -0.12, 1.7, 0, -0.81, 0.03, -0.2, 1.84, -0.25, -0.07, -0.32, -0.23, -0.18, -0.06, 0.12, -0.62, -0.67, 0.39, -0.13, 0.38],
  "m": [1.74, -0.3, -0.41, 1.06, -1.28, -0.33, -1.15, 2.31, -0.51, -1.05, -2.24, -0.65, 1.18, -0.69, -0.5, 1.94, -1, -0.67, -0.82, 1.3, -1.42, -0.58, -0.45, -0.85, 1.96, -0.06, -0.09, -0.01, -0.21, -0.15, -0.29, -0.04, -0.14, -0.35, -0.37, -0.21, 0.95],
  "7": [1.99, -1.11, -0.45, -1.04, 2.3, -0.49, -0.1, 0.91, -0.83, -0.95, 2.9, -1.27, 2.01, -1.15, -1.01, -1.4, 1.21, 0.45, -0.06, 0.69, -0.63, 0.7, 1.75, -0.77, 1.03, -0.21, -0.03, -0.1, -0.88, -0.3, 0.4, 0.73, -0.13, -0.31, 0.01, -0.09, -1.25],
  "maj7": [2.13, -0.75, -0.75, -0.61, 1.53, -0.3, -0.48, 0.74, -1, -0.78, -0.97, 3.21, 1.73, -1.14, -0.29, -0.67, 1.42, -0.23, -0.48, 0.57, -1.11, -1, -1.16, 2.05, 1.45, -0.35, -0.35, 0.03, -0.12, -0.17, 0, 0.25, -0.29, -0.45, -0.23, 0.27, -0.76],
  "m7": [1.89, -0.86, -0.63, 2.1, -1.33, -0.15, -1.23, 0.95, -0.97, -0.74, 2.92, -0.12, 1.49, -0.47, -0.57, 1.05, -0.52, -0.24, -1.17, 0.71, -0.61, -0.51, 1.47, 0.13, 1.37, -0.18, -0.25, -0.65, -0.24, -0.33, 0.65, 0.44, -0.45, -0.24, 0.16, -0.39, -0.64],
  "m7b5": [2, -0.61, -0.45, 1.19, -0.26, -0.32, 2.06, -1.24, -0.31, -0.78, 2.66, -0.36, 1.45, -0.72, -0.45, 0.57, -0.43, -0.27, 1.43, -0.27, -0.64, -0.3, 1.56, -0.66, 1.49, -0.1, -0.16, -0.61, -0.04, 0.02, -0.23, -0.25, -0.05, -0.36, 0.38, -0.06, -1.37],
  "dim": [1.44, -0.65, -0.03, 1.49, -0.45, 0.08, 2.31, -0.77, -0.4, -1.97, -1.92, -0.33, 1.01, 0.32, -0.48, 1.42, -0.36, -0.35, 0.86, -0.84, -1.12, -1.48, -0.02, -0.46, 1.54, -0.4, -0.19, 0.17, -0.14, -0.1, -0.55, -0.22, 0.5, -0.23, -0.43, 0.04, 1.08],
  "aug": [1.35, -0.7, -0.41, -0.8, 1.51, -0.69, -0.43, -1, 1.9, -0.72, -0.57, -0.85, 1, -0.64, -0.45, -0.43, 1.15, -0.78, -0.37, -0.87, 1.23, -0.65, -0.55, -0.27, 2.21, -0.21, -0.21, -0.17, -0.12, -0.21, -0.16, -0.19, -0.4, -0.2, -0.1, -0.21, 0.96],
  "dim7": [1.04, -0.48, -0.45, 0.95, -0.61, -0.51, 1.12, -0.51, -0.46, 1.46, -0.6, -0.45, 0.61, -0.53, -0.37, 0.54, -0.59, -0.45, 0.65, -0.66, -0.33, 0.76, -0.78, -0.37, 2.32, -0.16, -0.12, -0.34, -0.09, -0.17, -0.34, -0.1, -0.2, -0.49, -0.15, -0.13, 0.64],
};
const IN_KEY = 0.8;                                                  // what fitting the key counts for
const TWO = 3;

/** every chord there is for a span, likeliest first: [{ r, q, p }], p the log of how likely */
function ranked(net, from, to, key) {
  const v = pitchPicture(net, from, to), { pcs } = keySense(key), out = [];
  for (const [q, w] of Object.entries(CHORD_WEIGHTS)) {
    const tones = parseChord("C" + q).intervals;
    for (let r = 0; r < 12; r++) {
      let p = w[36];
      for (let i = 0; i < 36; i++) p += w[i] * v[Math.floor(i / 12) * 12 + ((i + r) % 12)];
      if (pcs && tones.every((iv) => pcs.has((r + iv) % 12))) p += IN_KEY;
      out.push({ r, q, p });
    }
  }
  const top = Math.max(...out.map((c) => c.p)), sum = Math.log(out.reduce((s, c) => s + Math.exp(c.p - top), 0)) + top;
  for (const c of out) c.p -= sum;
  return out.sort((a, b) => b.p - a.p || a.r - b.r);
}

/**
 * barChords(net, from, to, { key, most }) → { played, chords, guesses }
 *   net: soundingFrames of what hearFrames heard; from, to: seconds in it. played: whether a chord sounds there at all.
 *   chords: the likeliest symbol, or two when each half of the bar plainly holds its own; none when none is played.
 *   guesses: the likeliest symbols for the whole bar, best first.
 */
export function barChords(net, from, to, { key = null, most = 5 } = {}) {
  if (chordShare(net, from, to) < TOGETHER) return { played: false, chords: [], guesses: [] };
  const { spell } = keySense(key), name = (c) => parseChord(spell(60 + c.r).name + c.q).symbol, all = ranked(net, from, to, key);
  const guesses = all.slice(0, most).map(name), mid = (from + to) / 2;
  let chords = [guesses[0]];
  if (to - from > 0.8 && chordShare(net, from, mid) >= TOGETHER && chordShare(net, mid, to) >= TOGETHER) {
    const one = ranked(net, from, mid, key), two = ranked(net, mid, to, key);
    const alone = (list, c) => list.find((x) => x.r === c.r && x.q === c.q).p;
    if (one[0].r !== two[0].r) {
      const together = Math.max(...all.slice(0, 8).map((c) => alone(one, c) + alone(two, c)));
      if (one[0].p + two[0].p > together + TWO) chords = [name(one[0]), name(two[0])];
    }
  }
  return { played: true, chords, guesses };
}

// ---------------- load-time assertions ----------------
for (const [q, w] of Object.entries(CHORD_WEIGHTS)) {
  if (w.length !== 37) throw new Error(`chord-listen: C${q} has ${w.length} weights, not 37`);
  parseChord("C" + q);
}
