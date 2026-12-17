/* midi-loop.mjs — the midi-loop block (format v1), read and written losslessly. Pure, no DOM.
 *
 * Spec: docs/riffraft-door.md §3, which adopts the obsidian-riffraft MIDI-LOOP-FORMAT v1 (approved by Daniel
 * 2026-10-11) and closes its §4 gaps by construction, because the door is a new build (Daniel, 261217):
 *   1. a duration is kept as an exact fraction, so 5/16 survives a save;
 *   2. a pitch keeps the spelling it was written with (Bb3 stays Bb3);
 *   3. a fifth `track:` is REFUSED with a reason, never merged into the fourth;
 *   4. one parser, here, for every surface;
 *   5. `//` comment lines in the note section survive a save, in place.
 *
 * A played or typed note is user data (charter §7): this module carries notes, it never derives one.
 *
 * The round-trip law (§7 of the format): read → write → read gives the same riff, write is a fixed point, and a
 * riff written by this writer comes back byte-identical.
 */

export const MAX_TRACKS = 4;
export const INSTRUMENTS = ["piano", "synth", "bass", "drums"];
export const HEADER_DEFAULTS = { tempo: 120, sig: "4/4", bars: 2, inst: "piano" };
const KNOWN_HEADER = ["tempo", "sig", "bars", "inst", "key", "changes"];

// ---------------- pitch ----------------

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PITCH_RE = /^([A-Ga-g])(##|bb|#|b)?(-?\d)$/;

/** a pitch name as written (`C4`, `F#2`, `Bb3`) → MIDI number, C4 = 60; null when it is not a pitch */
export function midiOf(name) {
  const m = PITCH_RE.exec(String(name).trim());
  if (!m) return null;
  const acc = { "#": 1, "##": 2, b: -1, bb: -2 }[m[2] || ""] || 0;
  const midi = 12 * (Number(m[3]) + 1) + LETTER[m[1].toUpperCase()] + acc;
  return midi >= 0 && midi <= 127 ? midi : null;
}

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** a MIDI number → a sharp-spelled pitch name: the spelling for a note nobody has spelled yet (a played note) */
export function nameOf(midi) {
  return SHARP_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

// ---------------- exact fractions ----------------

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export const frac = (n, d = 1) => { const g = gcd(n, d), s = d < 0 ? -1 : 1; return { n: s * n / g, d: s * d / g }; };
export const fracValue = (f) => f.n / f.d;
export const fracText = (f) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);

/** `1/4`, `3/8`, `1`, `0.25` → an exact fraction; null when it is not a positive length */
export function parseLength(s) {
  s = String(s).trim();
  let m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[1]) > 0 && Number(m[2]) > 0 ? frac(Number(m[1]), Number(m[2])) : null;
  m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const dec = m[2] || "", d = 10 ** dec.length, n = Number(m[1]) * d + Number(dec || 0);
  return n > 0 ? frac(n, d) : null;
}

/** `1`, `2.5`, `3/2` → an exact beat position (≥ 1); null otherwise */
export function parseBeat(s) {
  s = String(s).trim();
  const m = /^(\d+)\/(\d+)$/.exec(s);
  const f = m ? frac(Number(m[1]), Number(m[2])) : parseLength(s);
  return f && fracValue(f) >= 1 ? f : null;
}
/** a beat as the writer spells it: a whole number, else the shortest exact decimal, else a fraction */
export function beatText(f) {
  if (f.d === 1) return String(f.n);
  let d = f.d; while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5;
  if (d === 1) return String(f.n / f.d);   // a terminating decimal (2.5, 1.75): JS prints it exactly, parseBeat reads it back
  return fracText(f);                      // a triplet position (4/3) stays a fraction, so it is never rounded
}

// ---------------- the time signature ----------------

export function parseSig(s) {
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(s));
  if (!m) return null;
  const n = Number(m[1]), d = Number(m[2]);
  return n >= 1 && n <= 32 && [2, 4, 8, 16].includes(d) ? { n, d } : null;
}

// ---------------- the note line ----------------

const NOTE_RE = /^\s*(\S+)\s+v(\d+)\s+bar(\d+)\s+beat(\S+)\s+dur(\S+)\s*$/;

/** one note line → { pitch, midi, vel, bar, beat, dur }; null when the line is not a note */
export function parseNoteLine(line) {
  const m = NOTE_RE.exec(line);
  if (!m) return null;
  const midi = midiOf(m[1]), vel = Number(m[2]), bar = Number(m[3]), beat = parseBeat(m[4]), dur = parseLength(m[5]);
  if (midi === null || !(vel >= 1 && vel <= 127) || !(bar >= 1) || !beat || !dur) return null;
  return { pitch: m[1], midi, vel, bar, beat, dur };
}

/** a note → its line, in the one canonical spacing every RiffRaft writer has used */
export function noteLine(n) {
  return `${n.pitch.padEnd(4)} v${n.vel}  bar${n.bar} beat${beatText(n.beat)}  dur${fracText(n.dur)}`;
}

/** where a note starts, in whole notes from the top of bar 1 */
export function startOf(n, sig) {
  return (n.bar - 1) * sig.n / sig.d + (fracValue(n.beat) - 1) / sig.d;
}

// ---------------- the block ----------------

/**
 * parseMidiLoop(text) → { header, tempo, sig, bars, inst, key, changes, tracks, error }
 *
 * `text` is the block's inside (no fence lines). `header` keeps every header line in order as
 * { key, value, raw } or { raw } so unknown keys, blank lines and `#` comments replay verbatim.
 * `tracks` is [{ inst, items }] where items are notes and { comment } lines in written order.
 * `error` is a plain-words reason when the riff must be refused (a fifth track); the riff is then not loaded.
 */
export function parseMidiLoop(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  const sep = lines.findIndex((l) => l.trim() === "---");
  const head = sep < 0 ? lines : lines.slice(0, sep);
  const body = sep < 0 ? [] : lines.slice(sep + 1);
  const header = [];
  const r = { header, tempo: HEADER_DEFAULTS.tempo, sig: parseSig(HEADER_DEFAULTS.sig), bars: HEADER_DEFAULTS.bars,
              inst: HEADER_DEFAULTS.inst, key: null, changes: [], tracks: [], hasSeparator: sep >= 0, error: null };
  for (const raw of head) {
    const m = /^\s*([A-Za-z][\w-]*)\s*:\s*(.*?)\s*$/.exec(raw);
    if (!m || raw.trim().startsWith("#")) { header.push({ raw }); continue; }
    const key = m[1], value = m[2];
    header.push({ key, value, raw });
    if (key === "tempo" && Number(value) > 0) r.tempo = Number(value);
    else if (key === "sig" && parseSig(value)) r.sig = parseSig(value);
    else if (key === "bars" && /^\d+$/.test(value) && Number(value) >= 1) r.bars = Number(value);
    else if (key === "inst" && value) r.inst = value;
    else if (key === "key" && value) r.key = value;
    else if (key === "changes") r.changes.push(value);
  }
  let cur = null;
  const pending = [];   // comment and stray lines before the first track line of a one-track riff
  for (const raw of body) {
    const t = /^\s*track\s*:\s*(.*?)\s*$/.exec(raw);
    if (t) {
      if (r.tracks.length === MAX_TRACKS) {
        r.error = `A riff holds at most ${MAX_TRACKS} tracks; this one starts a fifth (track: ${t[1]}). Nothing was loaded.`;
        return r;
      }
      cur = { inst: t[1] || HEADER_DEFAULTS.inst, named: true, items: [...pending.splice(0)] };
      r.tracks.push(cur);
      continue;
    }
    const n = parseNoteLine(raw);
    const item = n || { comment: raw };
    if (!n && raw.trim() === "") continue;     // blank lines carry nothing
    if (!cur) {
      if (n) { cur = { inst: r.inst, named: false, items: [...pending.splice(0)] }; r.tracks.push(cur); }
      else { pending.push(item); continue; }
    }
    cur.items.push(item);
  }
  if (pending.length) {
    // comments with no note and no track: an empty one-track riff that still says something
    r.tracks.push({ inst: r.inst, named: false, items: pending.splice(0) });
  }
  if (!r.tracks.length) r.tracks.push({ inst: r.inst, named: false, items: [] });   // a riff always has a track to play into
  return r;
}

/** the notes of a track, in written order (comments skipped) */
export const notesOf = (track) => track.items.filter((x) => !("comment" in x));

/** sort a track's notes by start then pitch, each comment staying attached to the note it preceded */
export function sortTrack(track, sig) {
  const groups = [];
  let lead = [];
  for (const it of track.items) {
    if ("comment" in it) lead.push(it);
    else { groups.push({ note: it, lead }); lead = []; }
  }
  groups.sort((a, b) => startOf(a.note, sig) - startOf(b.note, sig) || a.note.midi - b.note.midi);
  track.items = [...groups.flatMap((g) => [...g.lead, g.note]), ...lead];
  return track;
}

/**
 * writeMidiLoop(riff) → the block's inside. Header lines replay verbatim except the known keys, which are written
 * from the riff's values in place (and appended when new). A one-track riff whose track was never named is written
 * in the original one-track form, so old riffs stay byte-for-byte.
 */
export function writeMidiLoop(riff) {
  const out = [];
  const want = {
    tempo: String(riff.tempo), sig: `${riff.sig.n}/${riff.sig.d}`, bars: String(riff.bars),
    key: riff.key || null,
  };
  const oneTrack = riff.tracks.length <= 1 && !(riff.tracks[0] && riff.tracks[0].named);
  if (oneTrack) want.inst = riff.tracks[0] ? riff.tracks[0].inst : riff.inst;
  const seen = new Set();
  const changes = [...riff.changes];
  for (const h of riff.header || []) {
    if (!h.key || !KNOWN_HEADER.includes(h.key)) { out.push(h.raw); continue; }
    if (h.key === "changes") { if (changes.length) out.push(`changes: ${changes.shift()}`); continue; }
    if (seen.has(h.key)) continue;
    seen.add(h.key);
    if (h.key === "inst" && !oneTrack) continue;
    if (want[h.key] === null || want[h.key] === undefined) continue;
    out.push(h.value === want[h.key] ? h.raw : `${h.key}: ${want[h.key]}`);
  }
  for (const k of ["tempo", "sig", "bars", "inst", "key"])
    if (!seen.has(k) && want[k] !== null && want[k] !== undefined) {
      if (k === "inst" && want.inst === HEADER_DEFAULTS.inst && (riff.header || []).length) continue;   // an old riff that never said inst: keeps not saying it
      out.push(`${k}: ${want[k]}`);
    }
  for (const c of changes) out.push(`changes: ${c}`);
  out.push("---");
  for (const tr of riff.tracks) {
    if (!oneTrack) out.push(`track: ${tr.inst}`);
    for (const it of tr.items) out.push("comment" in it ? it.comment : noteLine(it));
  }
  return out.join("\n") + "\n";
}

/** a whole Markdown text → the inside of its first ```midi-loop fence, or null */
export function findMidiLoopFence(md) {
  const m = /(^|\n)```midi-loop[^\n]*\n([\s\S]*?)\n?```/.exec(String(md).replace(/\r\n?/g, "\n"));
  return m ? m[2] + "\n" : null;
}
