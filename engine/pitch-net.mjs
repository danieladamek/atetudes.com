/* pitch-net.mjs — THE NOTE FINDER (Open audio, RiffRaft Too, 2026-12-29; Daniel: "Let's build it so I can use it").
 * Sound in, the notes heard out. Pure: no DOM, no network, nothing installed.
 *
 * This is Spotify's BASIC PITCH (Apache 2.0; Bittner et al., ICASSP 2022), run by the few loops below in place of a
 * machine-learning library: its network is small enough (about 37,000 numbers, engine/pitch-net-weights.mjs) that the
 * library was most of the weight. The port follows the published model layer by layer:
 *   1. a constant-Q spectrum: nine octaves, 36 bins each, the sound halved between octaves; in decibels, scaled 0..1;
 *   2. the spectrum stacked against itself at the harmonics (½, 1, 2 … 7), so a note and its overtones line up;
 *   3. three small stacks of filters: the pitch contour, the notes held, the notes struck.
 * and its note maker (note_creation.py): a strike opens a note, the held layer says when it ends, and what is still loud
 * and unexplained afterwards becomes a note too.
 * engine/tests/pitch-net.test.mjs holds it to the original's own output on a recorded sound.
 *
 * The heavy work is a GENERATOR: it hands control back every few dozen milliseconds with how far it has got, so a page
 * stays alive while it listens. What it hears is a reading of the user's own sound, which the user checks (charter §7).
 */
import { PITCH_NET_PARTS, PITCH_NET_B64 } from "./pitch-net-weights.mjs";

export const NET_RATE = 22050;                       // the sound must come at this rate, one channel
const HOP = 256, WIN = 43844, FRAMES = 172, LAP = 30 * HOP, STEP = WIN - LAP;
const BINS = 264, KEYS = 88, LOW_MIDI = 21;          // three bins a semitone from A0; one key a semitone

let W = null;
function weights() {
  if (W) return W;
  const raw = atob(PITCH_NET_B64), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const all = new Float32Array(bytes.buffer);
  const out = {};
  let at = 0;
  for (const [k, n] of Object.entries(PITCH_NET_PARTS)) { out[k] = all.subarray(at, at + n); at += n; }
  if (at !== all.length) throw new Error(`pitch-net: the weights hold ${all.length} numbers, their list says ${at}`);
  return (W = out);
}

/* ---------- 1. the spectrum ---------- */

/** pad both ends: mirrored about the end sample, or with silence */
function padded(x, n, mirror) {
  const out = new Float32Array(x.length + 2 * n);
  out.set(x, n);
  if (mirror) for (let i = 1; i <= n; i++) { out[n - i] = x[i]; out[n + x.length - 1 + i] = x[x.length - 1 - i]; }
  return out;
}
/** `count` kernels of 256 slid over x by `stride` */
function slide(x, kernels, count, stride) {
  const n = Math.floor((x.length - 256) / stride) + 1, out = new Float32Array(count * n);
  for (let k = 0; k < count; k++) {
    let lo = k * 256, hi = lo + 256;
    while (lo < hi && kernels[lo] === 0) lo++;
    while (hi > lo && kernels[hi - 1] === 0) hi--;
    const off = lo - k * 256;
    for (let t = 0; t < n; t++) {
      let s = 0;
      for (let i = lo, j = t * stride + off; i < hi; i++, j++) s += kernels[i] * x[j];
      out[k * n + t] = s;
    }
  }
  return out;
}
function spectrum(sound) {
  const w = weights(), OCT = 9, ALL = OCT * 36, DROP = ALL - 309;
  const mag = new Float32Array(FRAMES * 309);
  let x = sound;
  for (let o = 0; o < OCT; o++) {
    const p = padded(x, 128, true), stride = HOP >> o;
    const re = slide(p, w.cqtRe, 36, stride), im = slide(p, w.cqtIm, 36, stride);
    for (let k = 0; k < 36; k++) {
      const bin = (OCT - 1 - o) * 36 + k - DROP;     // the first pass is the highest octave
      if (bin < 0) continue;
      const len = w.len[bin];
      for (let t = 0; t < FRAMES; t++) { const a = re[k * FRAMES + t] * len, b = im[k * FRAMES + t] * len; mag[t * 309 + bin] = a * a + b * b; }
    }
    if (o < OCT - 1) x = slide(padded(x, 127, false), w.low, 1, 2);
  }
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < mag.length; i++) { const v = 10 * Math.log10(mag[i] + 1e-10); mag[i] = v; if (v < min) min = v; }
  for (let i = 0; i < mag.length; i++) { mag[i] -= min; if (mag[i] > max) max = mag[i]; }
  for (let i = 0; i < mag.length; i++) mag[i] = (max ? mag[i] / max : 0) * 2.480741024017334 - 0.8769183158874512;
  return mag;
}

/* ---------- 2. the harmonics ---------- */
const SHIFTS = [-36, 0, 36, 57, 72, 84, 93, 101];
function harmonics(spec) {
  const out = new Float32Array(8 * FRAMES * BINS);
  SHIFTS.forEach((s, c) => {
    for (let t = 0; t < FRAMES; t++)
      for (let b = Math.max(0, -s); b < BINS && b + s < 309; b++) out[(c * FRAMES + t) * BINS + b] = spec[t * 309 + b + s];
  });
  return out;
}

/* ---------- 3. the filters ---------- */

/** one layer: `outN` filters of kh × kw over `inN` maps of FRAMES × wide, stepping `sw` across; ends by hand-back */
function* layer(x, inN, wide, w, bias, outN, kh, kw, sw, ph, pw, end) {
  const wOut = Math.floor((wide + 2 * pw - kw) / sw) + 1, out = new Float32Array(outN * FRAMES * wOut);
  const wp = wide + 2 * pw, px = new Float32Array(inN * FRAMES * wp);     // the sides padded once, so the inner loop never asks
  for (let r = 0; r < inN * FRAMES; r++) px.set(x.subarray(r * wide, (r + 1) * wide), r * wp + pw);
  for (let o = 0; o < outN; o++) {
    const map = out.subarray(o * FRAMES * wOut, (o + 1) * FRAMES * wOut).fill(bias[o]);
    for (let c = 0; c < inN; c++) for (let ky = 0; ky < kh; ky++) {
      const at = ((o * inN + c) * kh + ky) * kw;
      for (let t = Math.max(0, ph - ky); t < Math.min(FRAMES, FRAMES + ph - ky); t++) {
        const src = (c * FRAMES + t + ky - ph) * wp, dst = t * wOut;
        let k = 0;
        for (; k < kw - 3; k += 4) {                      // four weights a pass, each pass along the row: the fastest order measured
          const w0 = w[at + k], w1 = w[at + k + 1], w2 = w[at + k + 2], w3 = w[at + k + 3];
          for (let b = 0, j = src + k; b < wOut; b++, j += sw) map[dst + b] += w0 * px[j] + w1 * px[j + 1] + w2 * px[j + 2] + w3 * px[j + 3];
        }
        for (; k < kw; k++) { const w0 = w[at + k]; for (let b = 0, j = src + k; b < wOut; b++, j += sw) map[dst + b] += w0 * px[j]; }
      }
    }
    if (end === "relu") { for (let i = 0; i < map.length; i++) if (map[i] < 0) map[i] = 0; }
    else for (let i = 0; i < map.length; i++) map[i] = 1 / (1 + Math.exp(-map[i]));
    yield inN * kh * kw * wOut;
  }
  return out;
}

/** one window of 43,844 samples → { onset, note }: FRAMES × 88 each, 0..1. Yields the work done since the last yield. */
function* listenWindow(sound) {
  const w = weights();
  const x = harmonics(spectrum(sound));
  yield 0;
  const c1 = yield* layer(x, 8, BINS, w.contourIn, w.contourInB, 8, 3, 39, 1, 1, 19, "relu");
  const contour = yield* layer(c1, 8, BINS, w.contourOut, w.contourOutB, 1, 5, 5, 1, 2, 2, "sigmoid");
  const n1 = yield* layer(contour, 1, BINS, w.noteIn, w.noteInB, 32, 7, 7, 3, 3, 2, "relu");
  const note = yield* layer(n1, 32, KEYS, w.noteOut, w.noteOutB, 1, 7, 3, 1, 3, 1, "sigmoid");
  const o1 = yield* layer(x, 8, BINS, w.onsetIn, w.onsetInB, 32, 5, 5, 3, 2, 1, "relu");
  const both = new Float32Array(33 * FRAMES * KEYS);
  both.set(note, 0); both.set(o1, FRAMES * KEYS);
  const onset = yield* layer(both, 33, KEYS, w.onsetOut, w.onsetOutB, 1, 3, 3, 1, 1, 1, "sigmoid");
  return { onset, note };
}
/* the work in one window, in the units layer() yields */
const WORK = 8 * 8 * 3 * 39 * BINS + 8 * 25 * BINS + 32 * 49 * KEYS + 32 * 21 * KEYS + 32 * 8 * 25 * KEYS + 33 * 9 * KEYS;

/**
 * hearFrames(sound) — a generator. `sound`: Float32Array, one channel at NET_RATE. Yields how far it has got (0..1);
 * returns { onset, note, frames }: frames × 88, a frame every 256 samples.
 */
export const hearFrames = function* (sound) {
  const n = sound.length, frames = Math.floor(n * (Math.floor(NET_RATE / HOP) / NET_RATE)), half = LAP / 2 / HOP;
  const x = new Float32Array(n + LAP / 2); x.set(sound, LAP / 2);          // half a lap of silence first, as the original
  const windows = Math.ceil(x.length / STEP), keep = FRAMES - 2 * half;
  const onset = new Float32Array(windows * keep * KEYS), note = new Float32Array(windows * keep * KEYS);
  let done = 0;
  for (let i = 0; i < windows; i++) {
    const w = new Float32Array(WIN); w.set(x.subarray(i * STEP, i * STEP + WIN));
    const run = listenWindow(w);
    let r = run.next();
    while (!r.done) { done += r.value; yield Math.min(1, done / (WORK * windows)); r = run.next(); }
    onset.set(r.value.onset.subarray(half * KEYS, (half + keep) * KEYS), i * keep * KEYS);
    note.set(r.value.note.subarray(half * KEYS, (half + keep) * KEYS), i * keep * KEYS);
  }
  const f = Math.min(frames, windows * keep);
  return { onset: onset.subarray(0, f * KEYS), note: note.subarray(0, f * KEYS), frames: f };
};

/* ---------- the notes ---------- */

/** a frame's moment in the sound, in seconds (the original's own correction for its overlapping windows) */
const OFFSET = (HOP / NET_RATE) * (FRAMES - WIN / HOP) + 0.0018;
export const frameTime = (i) => (i * HOP) / NET_RATE - OFFSET * Math.floor(i / FRAMES);

/**
 * notesHeard(heard, opts) → [{ start, end, midi, amp }] by start then pitch; start and end in seconds, amp 0..1.
 *   strike  how sure a note's start must be (0.5)    hold  how sure it must stay to go on sounding (0.3)
 *   least   the shortest note kept, in frames of 11.6 ms (11)    low, high  the lowest and highest MIDI note listened for
 */
export function notesHeard({ onset, note, frames }, { strike = 0.5, hold = 0.3, least = 11, low = 40, high = 89 } = {}) {
  const N = frames, on = Float32Array.from(onset), fr = Float32Array.from(note), TOL = 11;
  const lo = low - LOW_MIDI, hi = high - LOW_MIDI;
  for (let t = 0; t < N; t++) for (let k = 0; k < KEYS; k++) if (k < lo || k >= hi) { on[t * KEYS + k] = 0; fr[t * KEYS + k] = 0; }
  /* a sudden rise in what is held counts as a strike too */
  const rise = new Float32Array(on.length);
  let onMax = 0, riseMax = 0;
  for (let i = 0; i < on.length; i++) if (on[i] > onMax) onMax = on[i];
  for (let t = 2; t < N; t++) for (let k = 0; k < KEYS; k++) {
    const i = t * KEYS + k, d = Math.max(0, Math.min(fr[i] - fr[i - KEYS], fr[i] - fr[i - 2 * KEYS]));
    rise[i] = d; if (d > riseMax) riseMax = d;
  }
  if (riseMax > 0) for (let i = 0; i < on.length; i++) on[i] = Math.max(on[i], (onMax * rise[i]) / riseMax);
  const left = Float32Array.from(fr), out = [];
  const clear = (t, k) => { left[t * KEYS + k] = 0; if (k < KEYS - 1) left[t * KEYS + k + 1] = 0; if (k > 0) left[t * KEYS + k - 1] = 0; };
  const put = (a, b, k) => {
    let s = 0;
    for (let t = a; t < b; t++) s += fr[t * KEYS + k];
    out.push({ start: frameTime(a), end: frameTime(b), midi: k + LOW_MIDI, amp: s / (b - a) });
  };
  for (let t = N - 2; t >= 1; t--) for (let k = KEYS - 1; k >= 0; k--) {
    const v = on[t * KEYS + k];
    if (!(v >= strike && v > on[(t - 1) * KEYS + k] && v > on[(t + 1) * KEYS + k])) continue;
    let i = t + 1, quiet = 0;
    while (i < N - 1 && quiet < TOL) { quiet = left[i * KEYS + k] < hold ? quiet + 1 : 0; i++; }
    i -= quiet;
    if (i - t <= least) continue;
    for (let j = t; j < i; j++) clear(j, k);
    put(t, i, k);
  }
  /* what is still loud with no strike to explain it, loudest first */
  for (;;) {
    let best = 0, at = -1;
    for (let i = 0; i < left.length; i++) if (left[i] > best) { best = left[i]; at = i; }
    if (!(best > hold)) break;
    const mid = Math.floor(at / KEYS), k = at % KEYS;
    left[at] = 0;
    let i = mid + 1, quiet = 0;
    while (i < N - 1 && quiet < TOL) { quiet = left[i * KEYS + k] < hold ? quiet + 1 : 0; clear(i, k); i++; }
    const end = i - 1 - quiet;
    i = mid - 1; quiet = 0;
    while (i > 0 && quiet < TOL) { quiet = left[i * KEYS + k] < hold ? quiet + 1 : 0; clear(i, k); i--; }
    const start = i + 1 + quiet;
    if (end - start <= least) continue;
    put(start, end, k);
  }
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}
