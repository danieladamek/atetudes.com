/* stretch.mjs — SLOWER, AT THE SAME PITCH (Open audio, RiffRaft Too, 2026-12-29; Daniel, of the slow-down apps: "Would be
 * really cool if it could have the features of" them). Pure: samples in, samples out.
 *
 * The method is WSOLA (Verhelst and Hansen, 1993): the sound is cut into overlapping windows and laid out again further
 * apart, each window taken from wherever, within a few milliseconds of its place, it best continues the one before. The
 * pitch is untouched because nothing is resampled. Every channel is cut at the same places, so a stereo clip keeps its image.
 *
 * It is worked out ahead of time, not while playing, so a slowed clip loops to the sample and stays with the notes.
 */

/**
 * stretchTime(channels, speed, rate) → channels, each round(length / speed) samples long
 * speed: 0.25–2 (0.5 is half speed, twice as long). At 1 the same samples come back.
 */
export function stretchTime(channels, speed, rate) {
  if (!(speed >= 0.25 && speed <= 2)) throw new Error(`stretch: ${speed} is not a speed between 0.25 and 2`);
  const n = channels[0].length, long = Math.round(n / speed);
  if (speed === 1 || !n) return channels.map((c) => Float32Array.from(c));
  const HALF = Math.round(rate * 0.023), WIN = HALF * 2, SEEK = Math.round(rate * 0.012), COARSE = Math.max(1, Math.round(rate / 11025));
  /* the sound to compare with, all channels as one, with silence past both ends so no look needs a check */
  const PAD = WIN + 2 * SEEK + 8, mix = new Float32Array(n + 2 * PAD);
  for (const c of channels) for (let i = 0; i < n; i++) mix[PAD + i] += c[i];
  const win = Float32Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WIN));   // two of these, half a window apart, sum to 1
  const out = channels.map(() => new Float32Array(long));
  const hold = (i) => Math.max(0, Math.min(mix.length - HALF - 1, PAD + i));
  /** how well the sound at `a` carries on from the sound at `b`: their likeness over half a window, sampled every `by` */
  const like = (a, b, by) => {
    const x = hold(a), y = hold(b);
    let s = 0, p = 1e-9;
    for (let i = 0; i < HALF; i += by) { const v = mix[x + i]; s += v * mix[y + i]; p += v * v; }
    return s / Math.sqrt(p);
  };
  let from = -HALF;                                    // where in the sound the last window was taken
  for (let k = 0; k * HALF - HALF < long; k++) {
    const at = k * HALF - HALF;                        // where this one goes; the first is half outside, so the start is whole
    if (k > 0) {
      const want = Math.round(at * speed), next = from + HALF;
      let best = want, top = -Infinity;
      for (let d = -SEEK; d <= SEEK; d += COARSE) { const v = like(want + d, next, COARSE); if (v > top) { top = v; best = want + d; } }
      const near = best; top = -Infinity;
      for (let a = near - COARSE; a <= near + COARSE; a++) { const v = like(a, next, 2); if (v > top) { top = v; best = a; } }
      from = best;
    }
    channels.forEach((c, ch) => {
      const o = out[ch];
      for (let i = Math.max(0, -at, -from); i < WIN && at + i < long && from + i < n; i++) o[at + i] += c[from + i] * win[i];
    });
  }
  return out;
}

// ---------------- load-time assertions ----------------
{
  const r = 8000, tone = Float32Array.from({ length: r }, (_, i) => Math.sin((2 * Math.PI * 200 * i) / r));
  const slow = stretchTime([tone], 0.5, r)[0];
  if (slow.length !== 2 * r) throw new Error(`stretch: a second at half speed is ${slow.length / r} seconds long`);
  let ups = 0;
  for (let i = 1; i < slow.length; i++) if (slow[i - 1] < 0 && slow[i] >= 0) ups++;
  if (Math.abs(ups - 400) > 4) throw new Error(`stretch: two slowed seconds of a 200 Hz tone cross zero ${ups} times, not about 400`);
}
