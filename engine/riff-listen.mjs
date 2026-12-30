/* riff-listen.mjs — FROM A SOUND TO A RIFF (Open audio, RiffRaft Too, 2026-12-29; Daniel: "User uploads a short mp3 or wave
 * file … set the end points … auto detect for bars or phrase ends … chords are identified … autotranscribes the melodic
 * content"). Pure: samples and heard notes in, plain values out; no DOM, no audio, no network.
 *
 * Four jobs, in the order a player meets them:
 *   MARK    attacksIn, restsIn and guessSection: where notes are struck, where the playing stops, and a first guess of
 *           the section: from the first note, a whole number of bars, at the tempo the attacks repeat at.
 *   WRITE   lineOf: the notes heard, in seconds, set on a grid of the section's bars: one note at a time or chords too.
 *   SUGGEST guessChords: chords that would fit a line, best first, from how long and how loudly each pitch class sounds.
 *           Which chord is PLAYED, and whether one is, is engine/chord-listen.mjs's.
 *   HAND ON riffFrom: the riff itself, made through engine/riff-edit.mjs and riff-comp.mjs, so every note is spelled,
 *           placed and checked exactly as a played one is.
 *
 * WHAT IS HEARD IS A READING, NOT AUTHORED CONTENT (charter §7): it comes from the user's own sound, the user checks it
 * before it is a riff, and every guess can be changed. The tempo is never asked for: it is the section's length and its bars.
 */
import { frac, fracValue } from "./midi-loop.mjs";
import { parseChord, chromaticSpeller } from "./chord.mjs";
import { emptyRiff } from "./riff.mjs";
import { addNotes, setShape, setKey, setTrackInst, snap, gridOf, loopLength, fcmp, fsub, fadd } from "./riff-edit.mjs";
import { setBarChords, suggestKey } from "./riff-comp.mjs";

// ---------------- the sound: attacks, rests, a first section ----------------

/** a real FFT's magnitudes, in place, radix two: `re` and `im` of a power-of-two length */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const a = re[i]; re[i] = re[j]; re[j] = a; const b = im[i]; im[i] = im[j]; im[j] = b; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(ang * k), s = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}

/** how much new sound arrives at each moment: { flux, fps }, a value every 256 samples (the spectrum's rises, summed) */
export function newSound(x, rate) {
  const N = 1024, HOP = 256, frames = Math.max(0, Math.floor((x.length - N) / HOP) + 1);
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const flux = new Float32Array(frames), was = new Float32Array(N / 2);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let t = 0; t < frames; t++) {
    for (let i = 0; i < N; i++) { re[i] = x[t * HOP + i] * win[i]; im[i] = 0; }
    fft(re, im);
    let s = 0;
    for (let k = 1; k < N / 2; k++) {
      const v = Math.log1p(20 * Math.hypot(re[k], im[k]));
      if (t && v > was[k]) s += v - was[k];
      was[k] = v;
    }
    flux[t] = s;
  }
  return { flux, fps: rate / HOP };
}

/** the moments notes are struck, in seconds: peaks of the new sound that stand above what is around them */
export function attacksIn({ flux, fps }) {
  const out = [], w = Math.round(fps * 0.1), top = flux.reduce((a, b) => Math.max(a, b), 0);
  for (let t = 1; t < flux.length - 1; t++) {
    if (flux[t] < flux[t - 1] || flux[t] <= flux[t + 1] || flux[t] < top * 0.12) continue;
    let s = 0, n = 0, peak = true;
    for (let i = Math.max(0, t - w); i <= Math.min(flux.length - 1, t + w); i++) { s += flux[i]; n++; if (Math.abs(i - t) <= 4 && flux[i] > flux[t]) peak = false; }
    if (peak && flux[t] > 1.6 * (s / n)) out.push((t + 1.5) / fps);     // the window is centered a little after the strike
  }
  return out;
}

/** the loudest hundredth of a second in a sound (its RMS) */
export function loudestOf(x, rate) {
  const hop = Math.max(1, Math.round(rate * 0.01));
  let top = 0;
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; j++) s += x[i + j] ** 2; if (s > top) top = s; }
  return Math.sqrt(top / hop);
}
/** the attacks that are PLAYED: a chair, a breath or a click of the recorder is new sound too, but nowhere near as loud.
 * `top` is the loudest the whole clip gets, when `x` is only a piece of it */
export function strikesIn(x, rate, top = loudestOf(x, rate), ns = newSound(x, rate)) {
  return attacksIn(ns).filter((t) => loudestOf(x.subarray(Math.max(0, Math.floor((t - 0.02) * rate)), Math.ceil((t + 0.1) * rate)), rate) > top * 0.1);
}

/** the places the playing stops for at least `least` seconds: [{ from, to }]; the clip's silent ends are not rests */
export function restsIn(x, rate, least = 0.3) {
  const hop = Math.round(rate * 0.01), n = Math.floor(x.length / hop), rms = new Float32Array(n);
  let top = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < hop; j++) s += x[i * hop + j] ** 2; rms[i] = Math.sqrt(s / hop); if (rms[i] > top) top = rms[i]; }
  const gate = Math.max(top * 0.04, 1e-4), out = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    if (i < n && rms[i] < gate) { if (from < 0) from = i; continue; }
    if (from > 0 && i < n && (i - from) * 0.01 >= least) out.push({ from: from * 0.01, to: i * 0.01 });
    from = -1;
  }
  return out;
}

/** the beat the attacks repeat at, in beats a minute (60–180): the new sound against itself, nearest a walking pace */
export function guessTempo({ flux, fps }) {
  const n = flux.length;
  if (n < fps * 1.5) return null;
  const mean = flux.reduce((a, b) => a + b, 0) / n, y = flux.map((v) => v - mean);
  const like = (lag) => {                              // the likeness at a fractional lag, read between two whole ones
    const i = Math.floor(lag), f = lag - i;
    let a = 0, b = 0;
    for (let t = 0; t + i + 1 < n; t++) { a += y[t] * y[t + i]; b += y[t] * y[t + i + 1]; }
    return ((1 - f) * a + f * b) / (n - i);
  };
  let best = null;
  for (let bpm = 60; bpm <= 180; bpm += 0.5) {
    const lag = (60 / bpm) * fps;
    let s = 0, k = 0;
    for (const m of [0.25, 0.5, 1, 2, 4, 8]) if (lag * m < n * 0.8) { s += like(lag * m); k++; }
    const score = (s / Math.max(1, k)) * Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.8) ** 2);
    if (!best || score > best.score) best = { bpm, score };
  }
  return best && best.score > 0 ? best.bpm : null;
}

/** the clip as a picture: `count` heights (0..1) for the span from–to, each the loudest sample of its slice */
export function peaksOf(x, rate, from, to, count) {
  const out = new Float32Array(count), a = from * rate, per = ((to - from) * rate) / count;
  for (let i = 0; i < count; i++) {
    const lo = Math.max(0, Math.floor(a + i * per)), hi = Math.min(x.length, Math.max(lo + 1, Math.floor(a + (i + 1) * per)));
    const by = Math.max(1, Math.floor((hi - lo) / 400));           // a long slice is sampled: a picture, not a measurement
    let m = 0;
    for (let j = lo; j < hi; j += by) { const v = Math.abs(x[j]); if (v > m) m = v; }
    out[i] = Math.min(1, m);
  }
  return out;
}

/** THE LONGEST SECTION: sixty seconds or sixty-four bars, whichever comes first (a riff holds sixty-four bars) */
export const LONGEST = 60;
export const MOST_BARS = 64;

/** a first section of a clip: { from, to, bars }, from the first strike, up to four bars of `sig` that fit */
export function guessSection(x, rate, sig = { n: 4, d: 4 }) {
  const total = x.length / rate, ns = newSound(x, rate), attacks = strikesIn(x, rate, undefined, ns), rests = restsIn(x, rate);
  const from = attacks.length ? Math.max(0, attacks[0] - 0.01) : 0;
  const bpm = guessTempo(ns);
  let to = Math.min(total, from + LONGEST), bars = 4;
  if (bpm) {
    const bar = (60 / bpm) * sig.n;
    bars = Math.max(1, Math.min(4, Math.floor((total - from + bar * 0.08) / bar)));
    to = Math.min(total, from + bars * bar);
  }
  return { from, to, bars, bpm, attacks, rests, total };
}

/** the tempo a section states: its bars of `sig` in its seconds, in the signature's beats a minute, unrounded */
export const tempoOf = (seconds, bars, sig) => (60 * bars * sig.n) / seconds;

// ---------------- the notes, written ----------------

/** a heard loudness (0..1) as a MIDI velocity, and the velocity under which a note is called faint */
export const velOf = (amp) => Math.max(1, Math.min(127, Math.round(40 + 80 * amp)));
export const FAINT = 80;

/** a sung note's own wavering can sound like it was struck twice: one pitch carrying straight on is one note (a note sung
 * again has a breath or a consonant before it, so a real gap) */
export function sungOn(heard, gap = 0.03) {
  const out = [];
  for (const n of [...heard].sort((a, b) => a.start - b.start)) {
    const had = out.find((m) => m.midi === n.midi && n.start - m.end < gap && n.start > m.start);
    if (had) { const p = had.end - had.start, q = n.end - n.start; had.amp = (had.amp * p + n.amp * q) / (p + q); had.end = Math.max(had.end, n.end); }
    else out.push({ ...n });
  }
  return out;
}

/**
 * lineOf(heard, { seconds, bars, sig, grid, single }) → [{ midi, start, dur, vel, top, of }]
 *   heard: [{ start, end, midi, amp }] in seconds from the section's top; start and dur come back as exact fractions of a
 *   whole note, on the grid; `top` is the heard note it is, and `of` every heard note it stands for (indexes).
 * One note at a time (`single`): where several notes land on one place the loudest is written, and each note ends where
 * the next begins. Otherwise every note is written, a pitch struck again ending its own last one.
 */
export function lineOf(heard, { seconds, bars, sig, grid = "1/16", single = true }) {
  const g = gridOf(grid), loop = frac(bars * sig.n, sig.d), whole = fracValue(loop) / seconds;
  const at = new Map();
  heard.forEach((h, i) => {
    if (h.end <= 0 || h.start >= seconds) return;
    let start = snap(Math.max(0, h.start * whole), g);
    if (fcmp(start, loop) >= 0) return;                                  // it belongs to the next time round
    let end = snap(Math.min(seconds, h.end) * whole, g);
    if (fcmp(end, fadd(start, g)) < 0) end = fadd(start, g);
    if (fcmp(end, loop) > 0) end = loop;
    const key = single ? `${start.n}/${start.d}` : `${start.n}/${start.d}:${h.midi}`;
    const n = { midi: h.midi, start, end, amp: h.amp, top: i, of: [i] }, had = at.get(key);
    if (!had) at.set(key, n);
    else at.set(key, { ...(n.amp > had.amp ? n : had), of: [...had.of, i] });
  });
  const all = [...at.values()].sort((a, b) => fcmp(a.start, b.start) || a.midi - b.midi);
  all.forEach((n, i) => {
    const next = all.slice(i + 1).find((m) => fcmp(m.start, n.start) > 0 && (single || m.midi === n.midi));
    if (next && fcmp(n.end, next.start) > 0) n.end = next.start;
  });
  return all.map((n) => ({ midi: n.midi, start: n.start, dur: fsub(n.end, n.start), vel: velOf(n.amp), top: n.top, of: n.of }));
}

/** the grid a line was most likely played on, of eighths, eighth triplets and sixteenths: eighths unless the starts miss
 * them, and then the one they miss least (a start's miss counted against the size of the grid's own step) */
export function guessGrid(heard, { seconds, bars, sig }) {
  const whole = fracValue(frac(bars * sig.n, sig.d)) / seconds;
  const miss = (name) => {
    const g = fracValue(gridOf(name)), at = heard.filter((h) => h.start < seconds).map((h) => Math.max(0, h.start) * whole);
    return at.length ? at.reduce((s, x) => s + Math.abs(x / g - Math.round(x / g)), 0) / at.length : 0;
  };
  if (miss("1/8") < 0.14) return "1/8";
  return ["1/16", "1/8T"].sort((a, b) => miss(a) - miss(b))[0];
}

// ---------------- the chords, named ----------------

/* the qualities listened for; their tones come from the family's own chord parser, never written here */
const QUALITIES = ["", "m", "7", "maj7", "m7", "m7b5", "dim7", "m6", "6"];
const SHAPES = QUALITIES.map((q) => ({ q, ivs: parseChord("C" + q).intervals }));
/* how much a guess gains when its root is the lowest note heard, and when all its tones are in the key */
const LOW_ROOT = 0.12, IN_KEY = 0.05;

/** the key's letter speller and its pitch classes (a minor key's are its harmonic minor's and its natural seventh) */
export function keySense(key) {
  const m = /^([A-G](?:#|b)?)(m)?$/.exec(key || "");
  if (!m) return { spell: chromaticSpeller("C", "major"), pcs: null };
  const root = parseChord(m[1]).root.pc, steps = m[2] ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11];
  return { spell: chromaticSpeller(m[1], m[2] ? "harm" : "major"), pcs: new Set(steps.map((s) => (root + s) % 12)) };
}

/**
 * guessChords(heard, from, to, { key, most }) → [symbol, …], best first; [] when nothing sounds there.
 * Each pitch class weighs what it sounds for in the span, by its loudness; a chord fits as well as its tones point the
 * same way as that weight (the fifth, the tone a chord does without, counting half).
 */
export function guessChords(heard, from, to, { key = null, most = 5 } = {}) {
  const w = new Array(12).fill(0);
  let low = null;
  for (const h of heard) {
    const d = Math.min(h.end, to) - Math.max(h.start, from);
    if (d <= 0) continue;
    w[h.midi % 12] += d * velOf(h.amp);
    if (d > (to - from) * 0.04 && (low === null || h.midi < low)) low = h.midi;
  }
  const v = w.map(Math.sqrt), size = Math.hypot(...v);
  if (!size) return [];
  const { spell, pcs } = keySense(key), out = [];
  for (let r = 0; r < 12; r++) for (const { q, ivs } of SHAPES) {
    let dot = 0, len = 0;
    for (const iv of ivs) { const k = iv === 7 ? 0.5 : 1; dot += k * v[(r + iv) % 12]; len += k * k; }
    const fit = dot / Math.sqrt(len) / size + (low !== null && low % 12 === r ? LOW_ROOT : 0) + (pcs && ivs.every((iv) => pcs.has((r + iv) % 12)) ? IN_KEY : 0);
    out.push({ fit, r, q });
  }
  out.sort((a, b) => b.fit - a.fit || a.r - b.r);
  return out.slice(0, most).map((c) => parseChord(spell(60 + c.r).name + c.q).symbol);
}

// ---------------- the riff ----------------

/**
 * riffFrom(line, { bars, sig, bpm, chords, key, inst }) → the riff, as the file will hold it
 *   line: lineOf's notes. chords: a bar's symbols each ("" for none). key: null to take the one the notes fit best.
 */
export function riffFrom(line, { bars, sig, bpm, chords = [], key = null, inst = "piano" }) {
  let r = setShape(emptyRiff(), { sig, bars, tempo: Math.max(20, Math.min(400, Math.round(bpm))) }).riff;
  if (inst !== "piano") r = setTrackInst(r, 0, inst).riff;
  r = addNotes(r, line.map((n) => ({ track: 0, midi: n.midi, start: n.start, dur: n.dur, vel: n.vel }))).riff;
  const found = inst === "drums" ? null : key || (suggestKey(r) || {}).key || null;   // drums are in no key
  if (found) r = setKey(r, found).riff;
  chords.slice(0, bars).forEach((c, i) => {
    if (!c) return;
    const s = setBarChords(r, i + 1, c);
    if (s.error) throw new Error(`riff-listen: ${s.error}`);
    r = s.riff;
  });
  if (r.tracks[0].items.length !== line.length) throw new Error(`riff-listen: ${line.length} notes were written and ${r.tracks[0].items.length} arrived`);
  if (fcmp(loopLength(r), frac(bars * sig.n, sig.d)) !== 0) throw new Error("riff-listen: the riff is not as long as its section");
  return r;
}

// ---------------- load-time assertions ----------------
{
  const tone = (midi, start, end, amp = 0.8) => ({ midi, start, end, amp });
  const dm7 = [50, 53, 57, 60].map((m) => tone(m, 0, 2));
  if (guessChords(dm7, 0, 2, { key: "C" })[0] !== "Dm7") throw new Error("riff-listen: D F A C over D is not heard as Dm7");
  if (guessChords(dm7, 2, 4).length) throw new Error("riff-listen: a silent bar was given a chord");
  if (Math.abs(tempoOf(6.4, 4, { n: 4, d: 4 }) - 150) > 1e-9) throw new Error("riff-listen: four bars in 6.4 seconds are not 150");
}
