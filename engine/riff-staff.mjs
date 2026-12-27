/* riff-staff.mjs — A RIFF WRITTEN ON THE STAFF (RiffRaft Too v0.7.0, Daniel 2026-12-27: "make sure that riffraft too
 * incorporates the staff representation consistent with the rest of the apps").
 *
 * The family's staff, as Multetudes' score and Substitute Teacher's staff draw it: a grand staff for keys (Spec §7 rule 5,
 * the left hand's notes under middle C on the bass clef), noteheads in their degree colors with their degree inside, a
 * note outside the key marked as on the roll (outlined, striped, its altered degree inside), no key signature (every note carries its
 * own accidental, as the riff spells it). A bass is written an octave above where it sounds, the 8 under the clef, as the
 * family writes guitar. Drums are not written (a staff note is a pitch).
 *
 * WHAT THIS MODULE DERIVES, and asserts before anything is drawn: the riff's notes as written values. Time is counted in
 * ticks, 96 to the whole note. TRIPLETS (Daniel 2026-12-27: "Why triplets at 32s rather than triplet notation?"): in a
 * meter whose beat is a quarter, a beat where a note starts or ends on an 8th- or 16th-triplet tick (a multiple of 4
 * that is not a multiple of 3) is a TRIPLET BEAT: its starts and ends are written to the nearest 16th triplet, its
 * values are triplet values (a quarter, a dotted 8th, an 8th, a 16th of the triplet, each two thirds of its plain
 * length), and the beat carries a 3. Every other beat is written to the nearest 32nd (3 ticks). Notes that
 * start together are one chord. A staff holds one voice: a note held past the next start on its staff is written up to
 * that start (the roll keeps its true length). The gaps are rests. Each note or rest is then cut into values the
 * named rules allow, in order:
 *   1. nothing crosses a barline (a held note is tied over it);
 *   2. a value shorter than the beat never crosses a beat;
 *   3. a value longer than the beat starts on a beat and lasts whole beats;
 *   4. a plain value starts on a multiple of itself (a half on beat 1 or 3 of 4/4, never beat 2); a dotted value on a
 *      multiple of twice its plain value or of its own length (a dotted 8th on the beat; a dotted quarter on either half
 *      of a 6/8 bar);
 *   5. the longest value that fits these rules is taken first.
 * The pieces of one note are tied. Inside a beat (a dotted quarter in 6/8, 9/8, 12/8) the notes shorter than a quarter
 * are beamed together. Load-time and per-call assertions: each bar of each staff sums to the bar, every value is one the
 * rules allow, and every written note is one of the riff's.
 *
 * Pure, no DOM.
 */
import { notesOf, fracValue } from "./midi-loop.mjs";
import { startFrac } from "./riff-edit.mjs";
import { alteredDegree } from "./chord.mjs";
import { FAM } from "./degree-palette.mjs";

export const TICKS = 96;                         // to the whole note
const GRAIN = 3;                                 // a 32nd: the finest value written
/* the values a piece may take, longest first: [ticks, plain value in ticks, dots, beams] */
export const VALUES = Object.freeze([
  [96, 96, 0, 0], [72, 48, 1, 0], [48, 48, 0, 0], [36, 24, 1, 0], [24, 24, 0, 0],
  [18, 12, 1, 1], [12, 12, 0, 1], [9, 6, 1, 2], [6, 6, 0, 2], [3, 3, 0, 3],
]);
/* the values inside a triplet beat (a quarter beat of 24 ticks): [ticks, plain value in ticks, dots, beams, written as] —
 * "written as" is the plain value the head, stem and rest are drawn as (a triplet 8th of 8 ticks is drawn as an 8th) */
export const TRIPLET_VALUES = Object.freeze([
  [16, 16, 0, 0, 24], [12, 8, 1, 1, 12], [8, 8, 0, 1, 12], [4, 4, 0, 2, 6],
]);
const LENGTHS = new Set([...VALUES.map((v) => v[0]), ...TRIPLET_VALUES.map((v) => v[0])]);

/** where middle C splits the hands on a grand staff: C4 and above are the right hand's */
export const SPLIT = 60;

const spelled = (pitch) => {
  const m = /^([A-G])(#{1,2}|b{1,2})?(-?\d+)$/.exec(String(pitch));
  if (!m) throw new Error(`riff-staff: "${pitch}" is not a spelled pitch`);
  const acc = !m[2] ? 0 : m[2][0] === "#" ? m[2].length : -m[2].length;
  return { letter: m[1], acc, oct: +m[3] };
};

/** the staves a track is written on: a bass has one (bass clef, an octave up), keys and synth a grand staff, drums none */
export function stavesOf(inst) {
  if (inst === "drums") return [];
  if (inst === "bass") return [{ clef: "bass", octave: 1 }];
  return [{ clef: "treble", octave: 0 }, { clef: "bass", octave: 0 }];
}

/** cut [p, p+len) inside one bar into allowed values (rules 2–5); `beat` and `bar` in ticks; `trip` the bar's triplet
 * beats (their indices) → [{ at, len, dots, beams, written, trip }] */
export function cutSpan(p, len, beat, bar, trip = new Set()) {
  const out = [];
  while (len > 0) {
    const nextBeat = (Math.floor(p / beat) + 1) * beat;
    if (trip.has(Math.floor(p / beat)) && !(p % beat === 0 && len >= beat)) {   // inside a triplet beat: triplet values, never past the beat (a note through the whole beat is plain)
      const q = p % beat;
      const t = TRIPLET_VALUES.find(([L, plain, dots]) => L <= len && p + L <= nextBeat && (dots ? q % L === 0 : q % Math.min(L, 8) === 0));
      if (!t) throw new Error(`riff-staff: no triplet value fits ${len} ticks at ${p}`);
      out.push({ at: p, len: t[0], dots: t[2], beams: t[3], written: t[4], trip: true });
      p += t[0]; len -= t[0];
      continue;
    }
    const v = VALUES.find(([L, plain, dots]) => L <= len && p + L <= bar && (dots ? p % (2 * plain) === 0 || p % L === 0 : p % plain === 0) &&
      (L < beat ? p + L <= nextBeat : p % beat === 0 && L % beat === 0));
    if (!v) throw new Error(`riff-staff: no value fits ${len} ticks at ${p} (beat ${beat}, bar ${bar})`);
    out.push({ at: p, len: v[0], dots: v[2], beams: v[3], written: v[1], trip: false });
    p += v[0]; len -= v[0];
  }
  return out;
}

/** the beam group a meter gives: a dotted quarter in compound time (6/8, 9/8, 12/8), else the beat */
export const beamGroupOf = (sig) => (sig.d === 8 && sig.n % 3 === 0 && sig.n > 3 ? 36 : TICKS / sig.d);

/**
 * writeStaff(riff, trackIndex) → { staves, bars, beat, bar } or null for a track with no staff (drums)
 * staves: [{ clef, octave }]; bars: [[ [piece, …] per staff ] per bar], a piece being
 *   { at, len, dots, beams, rest, notes: [{ midi, pitch, letter, acc, oct (written), fam, out, label }], tie, beam }
 * `fam` and `label` come from the riff's key (a minor key read as harmonic minor, as the roll reads it); with no key
 * they are null and "" and the notes are ink.
 */
export function writeStaff(riff, trackIndex) {
  const t = riff.tracks[trackIndex];
  if (!t) return null;
  const staves = stavesOf(t.inst);
  if (!staves.length) return null;
  const sig = riff.sig, beat = TICKS / sig.d, bar = (TICKS * sig.n) / sig.d, total = bar * riff.bars;
  if (!Number.isInteger(beat) || !Number.isInteger(bar)) throw new Error(`riff-staff: ${sig.n}/${sig.d} does not count in ticks`);
  const group = beamGroupOf(sig);
  const k = String(riff.key || "").trim(), km = /^([A-G](?:#|b)?)(m|min|-)?$/.exec(k);
  let alt = null;
  if (km) { try { alt = alteredDegree(km[1], km[2] ? "harm" : "major"); } catch { alt = null; } }
  const raw = (f) => fracValue(f) * TICKS;
  /* the triplet beats of a staff: a quarter beat where one of its notes starts or ends on a triplet tick */
  const tripletBeats = (notes) => {
    const out = new Set();
    if (beat === 24) for (const n of notes) for (const x of [raw(startFrac(n, sig)), raw(startFrac(n, sig)) + raw(n.dur)]) {
      const r4 = Math.round(x / 4) * 4;
      if (Math.abs(x - r4) < 1e-6 && r4 % 3 !== 0) out.add(Math.floor(r4 / beat));
    }
    return out;
  };

  const read = (n, staff) => {
    const s = spelled(n.pitch);
    let fam = null, out = false, label = "";
    if (alt) {
      let a; try { a = alt(n.midi, s.letter + (s.acc > 0 ? "#".repeat(s.acc) : "b".repeat(-s.acc))); } catch { a = alt(n.midi); }
      fam = FAM[a.deg]; out = a.chromatic; label = a.label.replace(/b/g, "♭").replace(/#/g, "♯");
    }
    return { midi: n.midi, pitch: n.pitch, letter: s.letter, acc: s.acc, oct: s.oct + staff.octave, fam, out, label };
  };

  const bars = Array.from({ length: riff.bars }, () => staves.map(() => []));
  staves.forEach((staff, si) => {
    const own = notesOf(t).filter((n) => staves.length === 1 || (si === 0 ? n.midi >= SPLIT : n.midi < SPLIT));
    const tripBeats = tripletBeats(own);
    const grainAt = (x) => (tripBeats.has(Math.floor(x / beat)) ? 4 : GRAIN);
    const tick = (x) => Math.round(x / grainAt(x)) * grainAt(x);
    const mine = own
      .map((n) => { const a = raw(startFrac(n, sig)), on = tick(a); return { n, on, off: Math.max(on + grainAt(on), tick(a + raw(n.dur))) }; })
      .filter((e) => e.on < total);
    /* chords: the notes that start together; each sounds until the next start on this staff, the bar's end of the riff */
    const starts = [...new Set(mine.map((e) => e.on))].sort((a, b) => a - b);
    const events = starts.map((on, i) => {
      const here = mine.filter((e) => e.on === on);
      const off = Math.min(Math.max(...here.map((e) => e.off)), i + 1 < starts.length ? starts[i + 1] : total, total);
      const notes = here.map((e) => read(e.n, staff)).sort((a, b) => a.midi - b.midi)
        .filter((x, j, all) => j === 0 || all[j - 1].midi !== x.midi);
      return { on, off, notes };
    });
    /* the timeline: notes and the rests between them, then cut at the barlines and into values */
    const spans = [];
    let p = 0;
    for (const e of events) {
      if (e.on > p) spans.push({ on: p, off: e.on, notes: null });
      spans.push(e); p = e.off;
    }
    if (p < total) spans.push({ on: p, off: total, notes: null });
    for (const sp of spans) {
      const pieces = [];
      for (let a = sp.on; a < sp.off;) {
        const b = Math.floor(a / bar), end = Math.min(sp.off, (b + 1) * bar);
        const tb = new Set([...tripBeats].filter((k) => Math.floor((k * beat) / bar) === b).map((k) => k - (b * bar) / beat));
        for (const c of cutSpan(a - b * bar, end - a, beat, bar, tb)) pieces.push({ b, ...c });
        a = end;
      }
      pieces.forEach((pc, i) => {
        bars[pc.b][si].push({ at: pc.at, len: pc.len, dots: pc.dots, beams: pc.beams, written: pc.written,
          tuplet: pc.trip ? pc.b * (bar / beat) + Math.floor(pc.at / beat) + 1 : null, rest: !sp.notes,
          notes: sp.notes || [], tie: !!sp.notes && i < pieces.length - 1, beam: null });
      });
    }
  });

  /* beams: inside a beam group, consecutive notes shorter than a quarter, two or more */
  let gid = 0;
  for (const row of bars) for (const pieces of row) {
    let run = [];
    const close = () => { if (run.length > 1) { gid++; for (const x of run) x.beam = gid; } run = []; };
    pieces.forEach((x, i) => {
      const prev = pieces[i - 1];
      if (prev && Math.floor(prev.at / group) !== Math.floor(x.at / group)) close();
      if (!x.rest && x.beams > 0) run.push(x); else close();
    });
    close();
  }

  /* the assertions, on what will be drawn */
  const want = new Set(notesOf(t).map((n) => n.midi));
  bars.forEach((row, b) => row.forEach((pieces, si) => {
    const sum = pieces.reduce((s, x) => s + x.len, 0);
    if (sum !== bar) throw new Error(`riff-staff: bar ${b + 1}, staff ${si + 1} sums to ${sum} ticks, not ${bar}`);
    let at = 0;
    for (const x of pieces) {
      if (x.at !== at) throw new Error(`riff-staff: bar ${b + 1} has a gap or overlap at ${at}`);
      if (!LENGTHS.has(x.len)) throw new Error(`riff-staff: ${x.len} ticks is not a written value`);
      for (const nn of x.notes) if (!want.has(nn.midi)) throw new Error(`riff-staff: ${nn.pitch} is not in the track`);
      at += x.len;
    }
  }));
  return { staves, bars, beat, bar };
}

{
  /* the rules, asserted at load on cases a player can check by eye */
  const say = (xs) => xs.map((x) => `${x.at}+${x.len}`).join(" ");
  const eq = (got, want, what) => { if (say(got) !== want) throw new Error(`riff-staff: ${what} wrote ${say(got)}, not ${want}`); };
  eq(cutSpan(0, 96, 24, 96), "0+96", "a whole bar of 4/4");
  eq(cutSpan(24, 48, 24, 96), "24+24 48+24", "a half on beat 2");   // rule 4: written as two quarters, tied
  eq(cutSpan(48, 48, 24, 96), "48+48", "a half on beat 3");
  eq(cutSpan(12, 24, 24, 96), "12+12 24+12", "a quarter off the beat");   // rule 2: tied over the beat
  eq(cutSpan(0, 72, 24, 96), "0+72", "a dotted half on beat 1");
  eq(cutSpan(0, 18, 24, 96), "0+18", "a dotted 8th");
  eq(cutSpan(0, 36, 12, 72), "0+36", "a dotted quarter in 6/8");
  eq(cutSpan(36, 36, 12, 72), "36+36", "the second dotted quarter of 6/8");
  eq(cutSpan(24, 72, 24, 96), "24+24 48+48", "three beats from beat 2");
  eq(cutSpan(3, 21, 24, 96), "3+3 6+6 12+12", "the rest of a beat after a 32nd");
  const T = new Set([0]);
  eq(cutSpan(0, 8, 24, 96, T), "0+8", "a triplet 8th");
  eq(cutSpan(0, 16, 24, 96, T), "0+16", "a triplet quarter");
  eq(cutSpan(8, 16, 24, 96, T), "8+16", "a triplet quarter after a triplet 8th");
  eq(cutSpan(4, 20, 24, 96, T), "4+4 8+16", "the rest of a triplet beat after a triplet 16th");
  eq(cutSpan(16, 32, 24, 96, T), "16+8 24+24", "a triplet 8th held into a plain beat");
}
