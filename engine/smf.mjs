/* smf.mjs — A RIFF AS A STANDARD MIDI FILE, and back (RiffRaft Too, step 3, Daniel 261226 — docs/riffraft-door.md §2, §5).
 *
 * WRITE: a format-1 file at 480 ticks a quarter. The first track holds the tempo, the time signature, the key (when the
 * riff states one) and the loop's end; then one track per riff track, named, on its own channel (the drums on channel
 * 10, as General MIDI places them), with its instrument's program, and its mix as volume and pan.
 *
 * READ: format 0 or 1. Notes are grouped by track and channel; at most four groups come in (the four with the most notes,
 * in the file's order), and the reader SAYS what it left out. Times are snapped to the riff's fine grid (a 96th of a
 * whole note), the tempo is the file's first, the meter its first time signature, the key its first key signature. The
 * loop is as many bars as the notes need, or as the tracks run (to their end-of-track), up to 64; notes past that are left out and counted.
 *
 * Nothing here derives a note: a MIDI file's notes are user data (charter §7), carried as they were played. Pure, no DOM.
 */
import { frac, fracValue } from "./midi-loop.mjs";
import { emptyRiff } from "./riff.mjs";
import { addNotes, snap, FINE, loopLength, startFrac, barLength, mixOf, setMix, fcmp } from "./riff-edit.mjs";
import { notesOf } from "./midi-loop.mjs";

export const PPQ = 480;
const WHOLE = PPQ * 4;
/** an instrument's General MIDI program (0-based): acoustic grand, saw lead, fingered bass; drums take channel 10 */
export const GM_PROGRAM = Object.freeze({ piano: 0, synth: 81, bass: 33 });
const DRUM_CH = 9;
const MAJOR_KEYS = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR_KEYS = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];

// ---------------- bytes ----------------

const vlq = (n) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [(n >>> 8) & 255, n & 255];
const text = (s) => [...new TextEncoder().encode(s)];
const chunk = (id, body) => [...text(id), ...u32(body.length), ...body];

/** events [{tick, bytes, order}] → an MTrk body, delta-timed, closed with end-of-track at `end` (or the last event) */
function trackBody(events, end = 0) {
  const ev = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const out = [];
  let t = 0;
  for (const e of ev) { out.push(...vlq(e.tick - t), ...e.bytes); t = e.tick; }
  out.push(...vlq(Math.max(0, end - t)), 0xff, 0x2f, 0x00);
  return out;
}

/** the riff's key as a key signature: [sharps (−7..7), minor?]; null when it states none the table holds */
function keySig(key) {
  const m = /^([A-G](?:#|b)?)(m|min|-)?$/.exec(String(key || "").trim());
  if (!m) return null;
  const minor = !!m[2], i = (minor ? MINOR_KEYS : MAJOR_KEYS).indexOf(m[1]);
  return i < 0 ? null : [i - 7, minor];
}

/** each track's MIDI channel (0-based): the drums on 10 (General MIDI), the others 1, 2, 3… in order, skipping 10.
 * One rule for the file and for MIDI out. */
export function channelsOf(riff) {
  let ch = 0;
  return riff.tracks.map((t) => {
    if (t.inst === "drums") return DRUM_CH;
    if (ch === DRUM_CH) ch++;
    return ch++;
  });
}

/** writeSmf(riff) → Uint8Array, a format-1 Standard MIDI File */
export function writeSmf(riff) {
  const ticks = (whole) => Math.round(fracValue(whole) * WHOLE);
  const loopEnd = ticks(loopLength(riff));
  const uspq = Math.round((60e6 / riff.tempo) * (riff.sig.d / 4));   // the tempo counts the signature's beat
  const conductor = [
    { tick: 0, order: 0, bytes: [0xff, 0x51, 0x03, (uspq >> 16) & 255, (uspq >> 8) & 255, uspq & 255] },
    { tick: 0, order: 1, bytes: [0xff, 0x58, 0x04, riff.sig.n, Math.round(Math.log2(riff.sig.d)), 24, 8] },
  ];
  const ks = keySig(riff.key);
  if (ks) conductor.push({ tick: 0, order: 2, bytes: [0xff, 0x59, 0x02, ks[0] & 255, ks[1] ? 1 : 0] });
  const tracks = [trackBody(conductor, loopEnd)];
  const chans = channelsOf(riff);
  riff.tracks.forEach((t, ti) => {
    const drums = t.inst === "drums";
    const c = chans[ti];
    const mix = mixOf(t), name = text(mix.name || t.inst);
    const ev = [{ tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(name.length), ...name] }];
    if (!drums) ev.push({ tick: 0, order: 1, bytes: [0xc0 | c, GM_PROGRAM[t.inst] ?? 0] });
    ev.push({ tick: 0, order: 2, bytes: [0xb0 | c, 7, Math.round((mix.mute ? 0 : mix.level) * 127 / 100)] });
    ev.push({ tick: 0, order: 3, bytes: [0xb0 | c, 10, Math.max(0, Math.min(127, 64 + Math.round(mix.pan * 63 / 50)))] });
    for (const n of notesOf(t)) {
      const s = ticks(startFrac(n, riff.sig)), e = Math.max(s + 1, s + ticks(n.dur));
      ev.push({ tick: s, order: 5, bytes: [0x90 | c, n.midi, n.vel] });
      ev.push({ tick: e, order: 4, bytes: [0x80 | c, n.midi, 0] });   // an end before a start at the same tick
    }
    tracks.push(trackBody(ev, loopEnd));
  });
  const bytes = [...chunk("MThd", [...u16(1), ...u16(tracks.length), ...u16(PPQ)]), ...tracks.flatMap((b) => chunk("MTrk", b))];
  return Uint8Array.from(bytes);
}

// ---------------- reading ----------------

/** is this a MIDI file? (its first four bytes) */
export const isSmf = (bytes) => bytes && bytes.length >= 14 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;

/** the raw parse: { format, ppq, tracks: [{ name, events: [{tick, type, ...}] }] }; throws on a broken file */
export function parseSmf(bytes) {
  let p = 0;
  const need = (n) => { if (p + n > bytes.length) throw new Error("the file ends in the middle of a chunk"); };
  const rd32 = () => { need(4); const v = (bytes[p] << 24 | bytes[p + 1] << 16 | bytes[p + 2] << 8 | bytes[p + 3]) >>> 0; p += 4; return v; };
  const rd16 = () => { need(2); const v = bytes[p] << 8 | bytes[p + 1]; p += 2; return v; };
  const rdV = () => { let v = 0, b; do { need(1); b = bytes[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };
  const id = () => { need(4); const s = String.fromCharCode(...bytes.slice(p, p + 4)); p += 4; return s; };
  if (id() !== "MThd") throw new Error("this is not a MIDI file");
  const hl = rd32(), format = rd16(), ntr = rd16(), div = rd16();
  p += hl - 6;
  if (div & 0x8000) throw new Error("this MIDI file counts time in frames (SMPTE), which RiffRaft Too does not read");
  const tracks = [];
  while (p < bytes.length && tracks.length < ntr) {
    const cid = id(), len = rd32(), stop = p + len;
    if (cid !== "MTrk") { p = stop; continue; }
    const events = [];
    let tick = 0, run = 0, name = "", end = 0;
    while (p < stop) {
      tick += rdV();
      need(1);
      let st = bytes[p];
      if (st < 0x80) { if (!run) throw new Error("a MIDI event without a status byte"); st = run; } else p++;
      if (st === 0xff) {
        need(1); const type = bytes[p++], l = rdV(); need(l);
        const data = bytes.slice(p, p + l); p += l;
        if (type === 0x2f) { end = tick; break; }
        if (type === 0x03 && !name) name = new TextDecoder().decode(data).trim();
        events.push({ tick, type: "meta", meta: type, data: [...data] });
        run = 0;
      } else if (st === 0xf0 || st === 0xf7) {
        const l = rdV(); need(l); p += l; run = 0;
      } else {
        run = st;
        const hi = st & 0xf0, c = st & 0x0f, n1 = hi === 0xc0 || hi === 0xd0 ? 1 : 2;
        need(n1);
        const a = bytes[p], b = n1 === 2 ? bytes[p + 1] : 0; p += n1;
        if (hi === 0x90 && b > 0) events.push({ tick, type: "on", ch: c, midi: a, vel: b });
        else if (hi === 0x80 || hi === 0x90) events.push({ tick, type: "off", ch: c, midi: a });
        else if (hi === 0xc0) events.push({ tick, type: "program", ch: c, program: a });
        else if (hi === 0xb0) events.push({ tick, type: "cc", ch: c, cc: a, value: b });
      }
    }
    p = stop;
    tracks.push({ name, events, end: Math.max(end, tick) });
  }
  return { format, ppq: div, tracks };
}

/** a group's instrument: channel 10 is the drums; GM's basses (33–40) the bass, its leads and pads (81–104) the synth */
const instOf = (ch, program) => (ch === DRUM_CH ? "drums" : program >= 32 && program <= 39 ? "bass" : program >= 80 && program <= 103 ? "synth" : "piano");

/**
 * readSmf(bytes) → { riff, said, error }
 *   said: plain words on what came in and what was left out (or "").
 *   error: plain words when nothing could be read.
 */
export function readSmf(bytes) {
  let smf;
  try { smf = parseSmf(bytes); } catch (e) { return { riff: null, said: "", error: `This MIDI file can't be read: ${e.message}.` }; }
  const all = smf.tracks.flatMap((t, ti) => t.events.map((e) => ({ ...e, track: ti })));
  const firstMeta = (type) => all.filter((e) => e.type === "meta" && e.meta === type).sort((a, b) => a.tick - b.tick)[0];
  const tempoEv = firstMeta(0x51), sigEv = firstMeta(0x58), keyEv = firstMeta(0x59);
  const sig = sigEv ? { n: sigEv.data[0], d: 2 ** sigEv.data[1] } : { n: 4, d: 4 };
  if (!(sig.n >= 1 && sig.n <= 32 && [1, 2, 4, 8, 16].includes(sig.d))) Object.assign(sig, { n: 4, d: 4 });
  const uspq = tempoEv ? (tempoEv.data[0] << 16 | tempoEv.data[1] << 8 | tempoEv.data[2]) : 500000;
  const tempo = Math.max(20, Math.min(400, Math.round((60e6 * sig.d) / (4 * uspq))));
  let key = null;
  if (keyEv) {
    const sf = (keyEv.data[0] << 24) >> 24, mi = keyEv.data[1];
    if (sf >= -7 && sf <= 7) key = mi ? MINOR_KEYS[sf + 7] + "m" : MAJOR_KEYS[sf + 7];
  }
  /* the groups: each (track, channel) that sounds a note; a program or a controller is read where it was set, at tick 0 */
  const groups = new Map();
  const groupOf = (e) => {
    const k = `${smf.format === 0 ? 0 : e.track}:${e.ch}`;
    if (!groups.has(k)) groups.set(k, { key: k, track: e.track, ch: e.ch, program: 0, vol: null, pan: null, notes: [], open: new Map(), order: groups.size });
    return groups.get(k);
  };
  for (const e of [...all].sort((a, b) => a.tick - b.tick || (a.type === "off" ? -1 : 0) - (b.type === "off" ? -1 : 0))) {
    if (e.type === "program") groupOf(e).program = e.program;
    else if (e.type === "cc" && (e.cc === 7 || e.cc === 10)) { const g = groupOf(e); if (e.cc === 7 && g.vol === null) g.vol = e.value; if (e.cc === 10 && g.pan === null) g.pan = e.value; }
    else if (e.type === "on") { const g = groupOf(e); const q = g.open.get(e.midi) || []; q.push(e); g.open.set(e.midi, q); }
    else if (e.type === "off") {
      const g = groupOf(e), q = g.open.get(e.midi);
      const on = q && q.shift();
      if (on) g.notes.push({ midi: e.midi, vel: on.vel, s: on.tick, e: Math.max(e.tick, on.tick + 1) });
    }
  }
  let sounding = [...groups.values()].filter((g) => g.notes.length);
  if (!sounding.length) return { riff: null, said: "", error: "This MIDI file holds no notes." };
  let left = 0;
  if (sounding.length > 4) {
    const keep = new Set([...sounding].sort((a, b) => b.notes.length - a.notes.length).slice(0, 4));
    left = sounding.length - 4;
    sounding = sounding.filter((g) => keep.has(g));
  }
  sounding.sort((a, b) => a.order - b.order);
  /* the loop: as many bars as the notes need (at most 64) */
  const whole = (t) => t / (smf.ppq * 4);
  const bl = fracValue(barLength(sig));
  /* the loop is as long as the notes, or as the file's tracks say they run (a riff's MIDI file ends at the loop's end) */
  const lastEnd = Math.max(...sounding.flatMap((g) => g.notes.map((n) => whole(n.e))), ...smf.tracks.map((t) => whole(t.end) - 1e-9));
  const bars = Math.max(1, Math.min(64, Math.ceil(lastEnd / bl - 1e-9)));
  let riff = emptyRiff();
  riff.tempo = tempo; riff.sig = sig; riff.bars = bars; riff.key = key;
  riff.tracks = sounding.map((g) => ({ inst: instOf(g.ch, g.program), named: true, items: [] }));
  if (riff.tracks.length === 1) riff.inst = riff.tracks[0].inst;
  const loop = fracValue(loopLength(riff));
  let past = 0;
  const specs = [];
  sounding.forEach((g, track) => {
    for (const n of g.notes) {
      const s = snap(whole(n.s), FINE);
      if (fracValue(s) >= loop) { past++; continue; }
      let dur = snap(whole(n.e - n.s), FINE);
      if (fcmp(dur, FINE) < 0) dur = FINE;
      specs.push({ track, midi: n.midi, start: s, dur, vel: n.vel });
    }
  });
  riff = addNotes(riff, specs).riff;
  sounding.forEach((g, track) => {
    const name = smf.tracks[g.track] && smf.tracks[g.track].name;
    const patch = {};
    if (name && smf.format === 1) patch.name = name;
    if (g.vol !== null) patch.level = (g.vol * 100) / 127;
    if (g.pan !== null) patch.pan = ((g.pan - 64) * 50) / 63;
    if (Object.keys(patch).length) riff = setMix(riff, track, patch).riff;
  });
  const n = specs.length;
  const parts = [`${n} note${n === 1 ? "" : "s"} on ${riff.tracks.length} track${riff.tracks.length === 1 ? "" : "s"}, ${bars} bar${bars === 1 ? "" : "s"} of ${sig.n}/${sig.d} at ${tempo}${key ? ` in ${key}` : ""}`];
  if (left) parts.push(`${left} more part${left === 1 ? "" : "s"} left out (a riff holds four tracks)`);
  if (past) parts.push(`${past} note${past === 1 ? "" : "s"} past bar 64 left out`);
  return { riff, said: parts.join("; ") + ".", error: null };
}

// ---------------- load-time assertions ----------------
{
  if (vlq(0x0fffffff).length !== 4 || vlq(127).length !== 1 || vlq(128).join() !== "129,0") throw new Error("smf: variable-length numbers are wrong");
  for (const [i, k] of MAJOR_KEYS.entries()) if (keySig(k)[0] !== i - 7) throw new Error("smf: the key-signature table is wrong");
  if (fracValue(frac(WHOLE, WHOLE)) !== 1) throw new Error("smf: ticks per whole note");
}
