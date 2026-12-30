/* beat-listen.mjs — A BEATBOX, WRITTEN AS DRUMS (Open audio, RiffRaft Too, 2026-12-29; Daniel: "needs to include
 * beatboxing"). Pure: samples in, hits out; no DOM, no audio, no network.
 *
 *   hitsIn         every hit in a sound: when, how loud, how long, and what it is LIKE: how its energy is spread over
 *                  fourteen bands in its first 30, next 45 and next 75 thousandths of a second.
 *   drumsHeard     what each hit is: a kick, a snare or a hat (open when it rings on), by one weighing of that likeness.
 *                  A hit the user names by hand settles itself and every hit that sounds nearly the same.
 *
 * THE WEIGHTS were fitted by a plain logistic regression to the "BaDumTss" Beatbox Dataset (MIT,
 * maxardito/beatbox on Hugging Face), as single sounds and as made-up patterns with room noise. Recordings held out of the
 * fitting: 99% of 575 single sounds and 98% of 3,071 hits in patterns named right. What is heard is a reading, which the
 * user checks (charter section 7).
 */
import { newSound, attacksIn } from "./riff-listen.mjs";

const BANDS = [0, 90, 160, 250, 380, 560, 800, 1150, 1650, 2350, 3300, 4600, 6300, 8500, 11025];
const RATE = 22050;
const SLICES = [[0, 0.03], [0.03, 0.075], [0.075, 0.15]];
const N = 512, HOP = 128;
const WIN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
/** the energy in each band of 23 ms of sound at sample `at` */
function power(x, at) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[at + i] || 0) * WIN[i];
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const h = len >> 1; for (let k = 0; k < h; k++) { const c = Math.cos((2 * Math.PI * k) / len), s = -Math.sin((2 * Math.PI * k) / len); for (let i = k; i < N; i += len) { const j = i + h, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } } }
  const out = new Float64Array(BANDS.length - 1);
  for (let k = 1, b = 0; k < N / 2; k++) { const hz = (k * 22050) / N; while (hz >= BANDS[b + 1]) b++; out[b] += re[k] ** 2 + im[k] ** 2; }
  return out;
}
/** what a hit is like: its energy by band in three slices, against its own loudest (0..1, a unit a hundredfold) */
export function likenessOf(x, start, until = Infinity) {
  const rows = [];
  for (const [a, b] of SLICES) {
    const sum = new Float64Array(BANDS.length - 1);
    let n = 0;
    for (let t = a; t < b && (t === 0 || start + t + 0.008 < until); t += HOP / RATE) { n++; const p = power(x, Math.round((start + t) * RATE) - N / 4); for (let i = 0; i < sum.length; i++) sum[i] += p[i]; }
    rows.push(n ? sum.map((v) => v / n) : rows.at(-1).map((v) => v / 4));
  }
  let top = 0;
  for (const r of rows) for (const v of r) if (v > top) top = v;
  return rows.flatMap((r) => [...r].map((v) => Math.max(-4.5, Math.log10(v / (top || 1) + 1e-9)) / 2 + 1));
}
/** hitsIn(x) → [{ start, end, amp, like }], x at 22050 a second; start and end in seconds, amp 0..1 */
export function hitsIn(x) {
  const h = 64, n = Math.floor(x.length / h), e = new Float32Array(n);
  let top = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < h; j++) s += x[i * h + j] ** 2; e[i] = Math.sqrt(s / h); if (e[i] > top) top = e[i]; }
  const at = (t) => Math.max(0, Math.min(n - 1, Math.round((t * RATE) / h))), sec = (i) => (i * h) / RATE, out = [];
  for (const t of attacksIn(newSound(x, RATE))) {
    let peak = at(t - 0.02);
    for (let i = at(t - 0.02); i <= at(t + 0.05); i++) if (e[i] > e[peak]) peak = i;
    if (e[peak] < top * 0.05) continue;
    let from = peak;
    while (from > 0 && sec(peak - from) < 0.06 && e[from - 1] > e[peak] * 0.18) from--;
    const start = sec(from), had = out.at(-1);
    if (had && start - had.start < 0.07) { had.peak = Math.max(had.peak, e[peak]); continue; }
    out.push({ start, peak: e[peak], i: peak });
  }
  return out.map((o, k) => {
    const next = out[k + 1] ? out[k + 1].start : x.length / RATE;
    let i = o.i;
    while (i < n - 1 && sec(i) < next && Math.max(e[i], e[i + 1], e[Math.min(n - 1, i + 2)]) > o.peak * 0.12) i++;
    return { start: o.start, end: Math.max(o.start + 0.03, Math.min(next, sec(i))), amp: Math.sqrt(o.peak / top), like: likenessOf(x, o.start, next) };
  });
}

// ---------------- which drum ----------------

/** the three sounds told apart, as the MIDI drums they are written as; a hat that rings on is written open */
const HEARD_AS = [36, 38, 42], OPEN_HAT = 46, RINGS = 0.17;
/* a row for each: what every one of the 42 likeness numbers counts for it, and then its start */
const DRUM_WEIGHTS = [
  [0.34, 1.02, 0.47, 0.53, 0.3, -0.02, -0.63, 0.69, -0.14, -0.35, -0.92, -1.25, -0.05, -0.12, 0.25, 1.04, 0.69, 0.45, 0.78, 0.66, -0.23, 0.82, -0.26, -0.44, -0.98, -1.19, -0.29, -0.69, -0.06, 0.99, 0.25, 0.77, 0.8, -0.08, -0.32, -0.05, -0.29, -1.16, -1.08, -0.74, 0.19, -0.15, -1.83],
  [-1.74, -0.09, -0.4, 0.64, 0.89, 1.93, 0.87, 0.43, 0.64, 0.73, 0.67, -0.75, -0.56, -1.02, -0.86, 0.21, -0.91, 0.14, -0.35, 0.44, -0.3, -0.75, -0.14, -0.31, -0.06, -1.21, 0.01, 0.75, -0.59, 0.22, 0.09, -0.79, -0.78, -0.61, 0.23, 0.89, 1.33, 1.53, 1.45, -0.1, 0.09, -0.38, 2.7],
  [1.4, -0.94, -0.07, -1.17, -1.19, -1.91, -0.24, -1.12, -0.5, -0.38, 0.25, 2, 0.61, 1.14, 0.62, -1.25, 0.22, -0.59, -0.43, -1.11, 0.53, -0.07, 0.4, 0.75, 1.04, 2.4, 0.27, -0.06, 0.65, -1.21, -0.34, 0.02, -0.02, 0.68, 0.09, -0.84, -1.04, -0.37, -0.36, 0.84, -0.29, 0.54, -0.87],
];
/* two hits closer than this are the same sound made twice (half of all same-sound pairs measured lie under 0.21, and
 * 3 in 100 different-sound pairs under 0.57) */
const TWINS = 0.4;
const apart = (p, q) => Math.sqrt(p.reduce((s, v, i) => s + (v - q[i]) ** 2, 0) / p.length);

/** the drum one hit is heard as, before anyone corrects it */
export function drumLike({ like, start, end }) {
  let best = 0, top = -Infinity;
  DRUM_WEIGHTS.forEach((w, k) => { const s = like.reduce((a, v, i) => a + v * w[i], w[42]); if (s > top) { top = s; best = k; } });
  return HEARD_AS[best] === 42 && end - start > RINGS ? OPEN_HAT : HEARD_AS[best];
}

/** drumsHeard(hits) → the hits with `midi` filled in. One with `byHand` (a MIDI drum) is that, and so is any hit not named
 * by hand that sounds nearly the same as it: the nearest named one decides */
export function drumsHeard(hits) {
  const named = hits.filter((h) => h.byHand);
  return hits.map((h) => {
    if (h.byHand) return { ...h, midi: h.byHand };
    let midi = drumLike(h), gap = TWINS;
    for (const n of named) { const g = apart(h.like, n.like); if (g < gap) { gap = g; midi = n.byHand; } }
    return { ...h, midi };
  });
}

// ---------------- load-time assertions ----------------
if (DRUM_WEIGHTS.some((w) => w.length !== SLICES.length * (BANDS.length - 1) + 1)) throw new Error("beat-listen: a drum's weights do not match what is measured");
