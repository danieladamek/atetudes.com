/* riff-edit.mjs — CHANGING A RIFF (RiffRaft Too, step 2, Daniel 261225 — docs/riffraft-door.md §5).
 *
 * Every change a player makes to a riff — a note added, moved, stretched, deleted, played in or quantized — is one of
 * the pure functions here. Each takes a riff (as engine/midi-loop.mjs reads it) and returns a NEW riff; the one handed
 * in is never touched, so an undo is the riff from before.
 *
 * TIME IS EXACT. Positions and lengths are fractions of a whole note, as the block writes them: a quantized note lands
 * on its grid exactly (a triplet eighth is 1/12, never 0.0833), and an unquantized one on the FINE grid (1/96 of a whole
 * note: every 32nd and every 16th-note triplet is on it). A float reaches this file only as a played moment, and is
 * snapped on the way in.
 *
 * THE LOOP IS THE ROOM. Every note starts inside the loop and ends by its end; a move or a stretch that would leave it
 * is held at the edge, never wrapped and never dropped. Pitches stay inside MIDI (0..127).
 *
 * SPELLING. A note someone plays has no spelling yet; it takes the riff's key when the riff states one (the family's
 * chromatic speller, the same one every app spells with), and sharps when it does not. A note already written keeps
 * the spelling it was written with when it moves in time; a note moved in pitch is spelled again.
 */
import { frac, fracValue, notesOf, sortTrack, nameOf } from "./midi-loop.mjs";
import { chromaticSpeller } from "./chord.mjs";

// ---------------- exact arithmetic on fractions of a whole note ----------------

export const fadd = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const fsub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const fmul = (a, k) => frac(a.n * k, a.d);
export const fcmp = (a, b) => a.n * b.d - b.n * a.d;
const fmin = (a, b) => (fcmp(a, b) <= 0 ? a : b);
const fmax = (a, b) => (fcmp(a, b) >= 0 ? a : b);

/** the quantize grids a player can pick, as fractions of a whole note; "off" snaps to FINE */
export const FINE = frac(1, 96);
export const GRIDS = Object.freeze({
  off: FINE, "1/4": frac(1, 4), "1/8": frac(1, 8), "1/16": frac(1, 16), "1/8T": frac(1, 12), "1/16T": frac(1, 24),
});
export const GRID_NAMES = Object.keys(GRIDS);
export const gridOf = (name) => GRIDS[name] || FINE;

/** a moment in whole notes (a float) → the nearest point of the grid, exactly */
export function snap(whole, grid = FINE) {
  const k = Math.round((whole * grid.d) / grid.n);
  return frac(k * grid.n, grid.d);
}

// ---------------- where things are ----------------

export const barLength = (sig) => frac(sig.n, sig.d);
export const loopLength = (riff) => frac(riff.bars * riff.sig.n, riff.sig.d);
/** seconds per whole note at the riff's tempo: the tempo counts the signature's beat (a quarter in 4/4, an eighth in 6/8) */
export const wholeSeconds = (riff) => (60 / riff.tempo) * riff.sig.d;

/** a note's start, exactly, in whole notes from the top of bar 1 */
export function startFrac(n, sig) {
  return fadd(fmul(barLength(sig), n.bar - 1), frac(n.beat.n - n.beat.d, n.beat.d * sig.d));
}

/** a start in whole notes → the bar (1-based) and the beat (1-based, exact) the block writes */
export function barBeatOf(start, sig) {
  const bl = barLength(sig);
  const bar = Math.floor(fracValue(start) / fracValue(bl) + 1e-9) + 1;
  const inBar = fsub(start, fmul(bl, bar - 1));
  return { bar, beat: fadd(frac(1), fmul(inBar, sig.d)) };
}

/** the riff's speller: a MIDI number → a written pitch, in its key when it states one */
export function spellerFor(riff) {
  const k = riff && riff.key ? String(riff.key).trim() : "";
  const m = /^([A-G](?:#|b)?)(m|min|-)?$/.exec(k);
  if (m) {
    try {
      /* a minor key spells as its relative major does: the same letters (the key signature), the same chromatic choices */
      const tonic = m[2] ? relativeMajor(m[1]) : m[1];
      const sp = chromaticSpeller(tonic, "major");
      return (midi) => { const s = sp(midi); return s.name + s.oct; };
    } catch { /* a key the speller cannot take: fall through to sharps */ }
  }
  return nameOf;
}
const MAJOR_OF_MINOR = { C: "Eb", "C#": "E", Db: "E", D: "F", "D#": "F#", Eb: "Gb", E: "G", F: "Ab", "F#": "A", Gb: "A",
  G: "Bb", "G#": "B", Ab: "Cb", A: "C", "A#": "C#", Bb: "Db", B: "D" };
const relativeMajor = (t) => MAJOR_OF_MINOR[t] || t;

// ---------------- making notes ----------------

/** a note at an exact start and length, clipped to the loop; null when nothing of it is inside */
export function placeNote(riff, { midi, start, dur, vel = 96, pitch = null }) {
  const loop = loopLength(riff);
  if (!(midi >= 0 && midi <= 127)) return null;
  if (fcmp(start, frac(0)) < 0 || fcmp(start, loop) >= 0) return null;
  const end = fmin(fadd(start, dur), loop);
  const len = fsub(end, start);
  if (fcmp(len, frac(0)) <= 0) return null;
  const { bar, beat } = barBeatOf(start, riff.sig);
  return { pitch: pitch || spellerFor(riff)(midi), midi, vel: Math.max(1, Math.min(127, Math.round(vel))), bar, beat, dur: len };
}

const clone = (riff) => JSON.parse(JSON.stringify(riff));
const PICK = "__pick";

/** run `fn` on a copy of the riff, then sort every touched track and say where the marked notes now sit */
function edit(riff, fn) {
  const r = clone(riff);
  const touched = fn(r) || new Set(r.tracks.keys());
  const picked = [];
  for (const t of touched) {
    sortTrack(r.tracks[t], r.sig);
    notesOf(r.tracks[t]).forEach((n, i) => { if (n[PICK]) { picked.push({ track: t, index: i }); delete n[PICK]; } });
  }
  return { riff: r, picked };
}

/** the notes a pick names, as [{track, index, note}] — a pick that names nothing is skipped */
export function pickedNotes(riff, picks) {
  const out = [];
  for (const p of picks || []) {
    const t = riff.tracks[p.track];
    const n = t && notesOf(t)[p.index];
    if (n) out.push({ ...p, note: n });
  }
  return out;
}

// ---------------- the changes ----------------

/** add one note to a track; it is the pick afterwards */
export function addNote(riff, track, spec) {
  return edit(riff, (r) => {
    const t = r.tracks[track];
    if (!t) return new Set();
    const n = placeNote(r, spec);
    if (!n) return new Set();
    n[PICK] = true;
    t.items.push(n);
    return new Set([track]);
  });
}

/** add many notes (a take, an import): [{track, midi, start, dur, vel}] */
export function addNotes(riff, specs) {
  return edit(riff, (r) => {
    const touched = new Set();
    for (const s of specs) {
      const t = r.tracks[s.track];
      const n = t && placeNote(r, s);
      if (!n) continue;
      n[PICK] = true;
      t.items.push(n);
      touched.add(s.track);
    }
    return touched;
  });
}

/** delete the picked notes; a comment written above a deleted note stays, attached to the next */
export function removeNotes(riff, picks) {
  const { riff: r } = edit(riff, (r) => {
    const touched = new Set();
    const gone = new Set(pickedNotes(r, picks).map((p) => p.note));
    for (const [i, t] of r.tracks.entries()) {
      const before = t.items.length;
      t.items = t.items.filter((x) => !gone.has(x));
      if (t.items.length !== before) touched.add(i);
    }
    return touched;
  });
  return { riff: r, picked: [] };
}

/** move the picked notes together by an exact time and a number of semitones; held at the loop's edges and MIDI's */
export function moveNotes(riff, picks, dStart, dMidi = 0) {
  return edit(riff, (r) => {
    const ps = pickedNotes(r, picks);
    if (!ps.length) return new Set();
    const loop = loopLength(r);
    const starts = ps.map((p) => startFrac(p.note, r.sig));
    const ends = ps.map((p, i) => fadd(starts[i], p.note.dur));
    /* the group moves as one: the earliest start may not pass 0, the latest end may not pass the loop's end */
    let dt = dStart;
    const lo = starts.reduce(fmin), hi = ends.reduce(fmax);
    if (fcmp(fadd(lo, dt), frac(0)) < 0) dt = fsub(frac(0), lo);
    if (fcmp(fadd(hi, dt), loop) > 0) dt = fsub(loop, hi);
    const mids = ps.map((p) => p.note.midi);
    let dm = Math.round(dMidi);
    dm = Math.max(dm, -Math.min(...mids));
    dm = Math.min(dm, 127 - Math.max(...mids));
    const spell = spellerFor(r);
    ps.forEach((p, i) => {
      const { bar, beat } = barBeatOf(fadd(starts[i], dt), r.sig);
      p.note.bar = bar; p.note.beat = beat;
      if (dm) { p.note.midi += dm; p.note.pitch = spell(p.note.midi); }
      p.note[PICK] = true;
    });
    return new Set(ps.map((p) => p.track));
  });
}

/** give the picked notes a new length (at least `min`), each ending no later than the loop */
export function resizeNotes(riff, picks, dur, min = FINE) {
  return edit(riff, (r) => {
    const ps = pickedNotes(r, picks);
    const loop = loopLength(r);
    for (const p of ps) {
      const s = startFrac(p.note, r.sig);
      p.note.dur = fmin(fmax(dur, min), fsub(loop, s));
      p.note[PICK] = true;
    }
    return new Set(ps.map((p) => p.track));
  });
}

/** snap the picked notes (every note when picks is null) to a grid: starts to the nearest point, lengths to at least one step */
export function quantizeNotes(riff, picks, grid) {
  return edit(riff, (r) => {
    const all = picks ? pickedNotes(r, picks)
      : r.tracks.flatMap((t, track) => notesOf(t).map((note, index) => ({ track, index, note })));
    const loop = loopLength(r);
    for (const p of all) {
      let s = snap(fracValue(startFrac(p.note, r.sig)), grid);
      if (fcmp(s, loop) >= 0) s = fsub(loop, grid);
      let len = fmax(snap(fracValue(p.note.dur), grid), grid);
      len = fmin(len, fsub(loop, s));
      const { bar, beat } = barBeatOf(s, r.sig);
      p.note.bar = bar; p.note.beat = beat; p.note.dur = len;
      p.note[PICK] = true;
    }
    return new Set(all.map((p) => p.track));
  });
}

/** empty one track (a take that replaces): its comments stay */
export function clearTrack(riff, track) {
  return edit(riff, (r) => {
    const t = r.tracks[track];
    if (!t) return new Set();
    t.items = t.items.filter((x) => "comment" in x);
    return new Set([track]);
  });
}

/** a new tempo, a new signature, a new loop length. Notes past a shorter loop are kept in the file's order but clipped
 * or dropped only when they would start outside it — said in the count returned, so a view can say it */
export function setShape(riff, { tempo, sig, bars }) {
  let dropped = 0;
  const { riff: r } = edit(riff, (r) => {
    if (Number.isFinite(tempo) && tempo >= 20 && tempo <= 400) r.tempo = Math.round(tempo);
    if (sig && sig.n >= 1 && sig.d >= 1) r.sig = { n: sig.n, d: sig.d };
    if (Number.isInteger(bars) && bars >= 1 && bars <= 64) r.bars = bars;
    const loop = loopLength(r);
    for (const t of r.tracks) {
      t.items = t.items.filter((x) => {
        if ("comment" in x) return true;
        const s = startFrac(x, riff.sig);   // where it sat, in the riff it came from
        if (fcmp(s, loop) >= 0) { dropped++; return false; }
        const { bar, beat } = barBeatOf(s, r.sig);
        x.bar = bar; x.beat = beat;
        x.dur = fmin(x.dur, fsub(loop, s));
        return true;
      });
    }
  });
  return { riff: r, picked: [], dropped };
}

// ---------------- playing it ----------------

/** every note of the riff as a sounding event, in whole notes from the loop's top, sorted by start */
export function eventsOf(riff) {
  const out = [];
  riff.tracks.forEach((t, track) => {
    for (const n of notesOf(t)) {
      const s = startFrac(n, riff.sig);
      out.push({ track, inst: t.inst, midi: n.midi, vel: n.vel, start: fracValue(s), dur: fracValue(n.dur) });
    }
  });
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}

/** the events that start in [from, to) whole notes of the loop (a window inside one pass) */
export function eventsBetween(events, from, to) {
  return events.filter((e) => e.start >= from - 1e-9 && e.start < to - 1e-9);
}

// ---------------- the computer keyboard as a piano ----------------

/** THE KEYS AS A KEYBOARD (the layout every music program uses): the home row is the white keys from C, the row above
 * holds the black keys between them. `code` is KeyboardEvent.code, so the layout does not move with the keyboard's
 * language. The value is semitones above the octave's C. */
export const KEY_SEMITONES = Object.freeze({
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
  KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
});
/** Z and X move the keyboard down and up an octave */
export const OCTAVE_KEYS = Object.freeze({ KeyZ: -1, KeyX: 1 });

// ---------------- load-time assertions (golden rule 1, site form) ----------------
{
  for (const [n, g] of Object.entries(GRIDS))
    if (fcmp(snap(fracValue(g) * 3, g), fmul(g, 3)) !== 0) throw new Error(`riff-edit: the ${n} grid does not snap onto itself`);
  /* FINE holds every grid: a quantized note is also on the fine grid, so turning quantize off never moves it */
  for (const [n, g] of Object.entries(GRIDS))
    if ((FINE.d * g.n) % (g.d * FINE.n) !== 0) throw new Error(`riff-edit: the ${n} grid is not on the fine grid`);
  const semis = Object.values(KEY_SEMITONES);
  if (new Set(semis).size !== semis.length) throw new Error("riff-edit: two keys play the same note");
}
