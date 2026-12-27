/* riff-staff.mjs — A RIFF WRITTEN ON THE STAFF (RiffRaft Too v0.7.0, Daniel 2026-12-27: "make sure that riffraft too
 * incorporates the staff representation consistent with the rest of the apps").
 *
 * The family's staff, as Multetudes' score and Substitute Teacher's staff draw it: a grand staff for keys (Spec §7 rule 5,
 * the left hand's notes under middle C on the bass clef), noteheads in their degree colors with their degree inside, a
 * note outside the key drawn as §2.6's starburst with its altered degree inside, no key signature (every note carries its
 * own accidental, as the riff spells it). A bass is written an octave above where it sounds, the 8 under the clef, as the
 * family writes guitar. Drums are not written (a staff note is a pitch).
 *
 * WHAT THIS MODULE DERIVES, and asserts before anything is drawn: the riff's notes as written values. Time is counted in
 * ticks, 96 to the whole note, and a riff's starts and lengths are written to the nearest 32nd (3 ticks). Notes that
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
const valueOf = new Map(VALUES.map((v) => [v[0], v]));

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

/** cut [p, p+len) inside one bar into allowed values (rules 2–5); `beat` and `bar` in ticks */
export function cutSpan(p, len, beat, bar) {
  const out = [];
  while (len > 0) {
    const nextBeat = (Math.floor(p / beat) + 1) * beat;
    const v = VALUES.find(([L, plain, dots]) => L <= len && p + L <= bar && (dots ? p % (2 * plain) === 0 || p % L === 0 : p % plain === 0) &&
      (L < beat ? p + L <= nextBeat : p % beat === 0 && L % beat === 0));
    if (!v) throw new Error(`riff-staff: no value fits ${len} ticks at ${p} (beat ${beat}, bar ${bar})`);
    out.push({ at: p, len: v[0] });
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
  const tick = (f) => Math.round((fracValue(f) * TICKS) / GRAIN) * GRAIN;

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
    const mine = notesOf(t).filter((n) => staves.length === 1 || (si === 0 ? n.midi >= SPLIT : n.midi < SPLIT))
      .map((n) => ({ n, on: tick(startFrac(n, sig)), off: tick(startFrac(n, sig)) + Math.max(GRAIN, tick(n.dur)) }))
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
        for (const c of cutSpan(a - b * bar, end - a, beat, bar)) pieces.push({ b, ...c });
        a = end;
      }
      pieces.forEach((pc, i) => {
        const v = valueOf.get(pc.len);
        bars[pc.b][si].push({ at: pc.at, len: pc.len, dots: v[2], beams: v[3], rest: !sp.notes,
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
      if (!valueOf.has(x.len)) throw new Error(`riff-staff: ${x.len} ticks is not a written value`);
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
}
