/* riff.mjs — a RiffRaft riff as a family file. Pure, no DOM.
 *
 * Spec: docs/riffraft-door.md §3 (Daniel, 261217: "Go as planned"). A riff is an `.atchart.md`:
 *   - the frontmatter carries key, meter and tempo, as the format defines them (docs/atchart-format.md §2.1);
 *   - `apps: { riffraft: {v: 1, bars: N} }` carries the loop length, RiffRaft's own configuration (§2.6);
 *     with `tracks: [{name, level, pan, mute, solo}, …]` beside it once a track's mix differs from the defaults;
 *   - the chart block carries the changes (the old `changes:` lane), one bar per `|` — empty when there are none;
 *   - a ```midi-loop fence in the body carries the notes (§2.5 keeps it verbatim for every other family app), one
 *     `track:` section per track, in midi-loop v1 note lines (engine/midi-loop.mjs).
 *
 * The file is the only handoff channel (atchart §5). An old bare `midi-loop` block, or a Markdown note holding one,
 * IMPORTS: its notes, tempo, meter, bars, key and lane all carry over, nothing is dropped.
 *
 * Nothing here derives a note. A riff's notes are user data (charter §7) and are carried as written.
 */
import { parseAtchart, serializeAtchart, readApp, writeApp } from "./atchart.mjs";
import { parseMidiLoop, writeMidiLoop, findMidiLoopFence, parseSig, notesOf, MAX_TRACKS } from "./midi-loop.mjs";
import { MIX_DEFAULTS, plainMix, trackName } from "./riff-edit.mjs";

export const RIFF_APP = "riffraft";
/** the mix keys a file carries, each only when it is not the default (so a plain track writes `{}`) */
function pickMix(m) {
  const out = {};
  for (const k of Object.keys(MIX_DEFAULTS))
    if (k in m && m[k] !== MIX_DEFAULTS[k] && typeof m[k] === typeof MIX_DEFAULTS[k]) out[k] = m[k];
  return out;
}
export const RIFF_APP_V = 1;
const FENCE_OPEN = /^```midi-loop\b/;
const FENCE_CLOSE = /^```\s*$/;

/** an empty riff: one piano track, two bars of 4/4 at 120, no key, no changes */
export function emptyRiff() {
  return parseMidiLoop("tempo: 120\nsig: 4/4\nbars: 2\ninst: piano\n---\n");
}

/** the lane, as the chart block writes it: bars of the parsed sections, in written order */
function laneOf(doc) {
  const bars = doc.sections.flatMap((s) => s.bars);
  if (!bars.length) return [];
  return ["| " + bars.map((b) => b.chords.map((c) => c.symbol).join(" ")).join(" | ") + " |"];
}

/** does the frontmatter STATE a key? atchart defaults key to C; a riff without one assumes nothing (format §5.1) */
const statesKey = (text) => /^key\s*:/m.test(String(text).split(/\n---\s*(\n|$)/)[0]);

/** where the notes fence sits in the parsed body: [open, close] indexes, or null */
function fenceIn(body) {
  const open = body.findIndex((l) => FENCE_OPEN.test(l));
  if (open < 0) return null;
  const close = body.findIndex((l, i) => i > open && FENCE_CLOSE.test(l));
  return close < 0 ? null : [open, close];
}

/**
 * readRiff(text) → { riff, doc, from, error }
 *   from: "atchart" (a family file), "midi-loop" (an old block or a note holding one), or "empty".
 *   doc:  the parsed atchart document when from === "atchart", kept so a save replays everything else verbatim.
 *   error: a plain-words reason when nothing was loaded.
 */
export function readRiff(text) {
  const src = String(text).replace(/\r\n?/g, "\n");
  if (!src.trim()) return { riff: emptyRiff(), doc: null, from: "empty", error: null };
  if (/^---\n/.test(src) && /\natchart\s*:/.test(src.split(/\n---\s*(\n|$)/)[0] + "\n")) {
    let doc;
    try { doc = parseAtchart(src); }
    catch (e) { return { riff: null, doc: null, from: "atchart", error: `This file isn't a readable chart: ${e.message}.` }; }
    const f = fenceIn(doc.body);
    const inner = f ? doc.body.slice(f[0] + 1, f[1]).join("\n") : "";
    const notes = parseMidiLoop("---\n" + inner);
    if (notes.error) return { riff: null, doc, from: "atchart", error: notes.error };
    const app = readApp(doc, RIFF_APP) || {};
    const lane = laneOf(doc);
    const barsInChart = doc.sections.reduce((a, s) => a + s.bars.length, 0);
    const sig = parseSig(doc.meta.meter) || parseSig("4/4");
    const riff = {
      header: [], tempo: Number(doc.meta.tempo) > 0 ? Number(doc.meta.tempo) : 120, sig,
      bars: Math.min(64, Number(app.bars) >= 1 ? Number(app.bars) : (barsInChart || 2)),   // the loop's ceiling (riff-edit's setShape)
      inst: notes.tracks[0] ? notes.tracks[0].inst : "piano",
      key: statesKey(src) ? String(doc.meta.key) : null,
      changes: lane, tracks: notes.tracks.length ? notes.tracks : emptyRiff().tracks, error: null,
    };
    /* each track's mix (step 3): kept in RiffRaft's app entry, one entry per track in order; a missing one is the defaults */
    if (Array.isArray(app.tracks))
      riff.tracks.forEach((t, i) => {
        const m = app.tracks[i];
        if (m && typeof m === "object" && !plainMix(m)) t.mix = { ...MIX_DEFAULTS, ...pickMix(m) };
      });
    return { riff, doc, from: "atchart", error: null };
  }
  const inner = findMidiLoopFence(src) ?? src;
  const riff = parseMidiLoop(inner);
  if (riff.error) return { riff: null, doc: null, from: "midi-loop", error: riff.error };
  if (!riff.hasSeparator && !riff.tracks.some((t) => notesOf(t).length))
    return { riff: null, doc: null, from: "midi-loop", error: "This text holds no riff: no midi-loop block, no chart file, and no note lines." };
  return { riff, doc: null, from: "midi-loop", error: null };
}

/** the note section a family file carries: every track named, so the fence needs no header of its own */
function notesFence(riff) {
  const named = { ...riff, header: [], changes: [], key: null, tracks: riff.tracks.map((t) => ({ ...t, named: true })) };
  return writeMidiLoop(named).split("\n---\n")[1].replace(/\n$/, "");
}

/**
 * writeRiff(riff, doc?) → the `.atchart.md` text.
 * With `doc` (the file the riff was opened from), everything RiffRaft does not own — the title, prose, other apps'
 * entries, unknown keys, the practice log — replays verbatim; only meter, tempo, key, the chart block, RiffRaft's
 * own app entry and the notes fence are rewritten.
 */
export function writeRiff(riff, doc = null) {
  if (riff.tracks.length > MAX_TRACKS) throw new Error(`a riff holds at most ${MAX_TRACKS} tracks`);
  const meter = `${riff.sig.n}/${riff.sig.d}`;
  const lane = riff.changes.join("\n");
  const fence = ["```midi-loop", ...notesFence(riff).split("\n"), "```"];
  if (!doc) {
    const fm = ["---", "atchart: 1"];
    if (riff.key) fm.push(`key: ${riff.key}`);
    fm.push(`meter: ${meter}`, `tempo: ${riff.tempo}`, "---", "", "```chart", ...(lane ? [lane] : []), "```", "", ...fence, "");
    doc = parseAtchart(fm.join("\n"));
  } else {
    doc = JSON.parse(JSON.stringify(doc));
    // the chart block: re-read from the lane text through the format's own parser, never assembled here
    /* a chart opened from another app keeps its own sections, lines and repeats until its chords are changed here */
    if (lane !== laneOf(doc).join("\n")) {
      const laneDoc = parseAtchart(`---\natchart: 1\n---\n\`\`\`chart\n${lane}\n\`\`\`\n`);
      doc.sections = laneDoc.sections;
    }
    doc.meta.meter = meter;
    doc.meta.tempo = riff.tempo;
    if (riff.key) doc.meta.key = riff.key;
    const f = fenceIn(doc.body);
    if (f) doc.body.splice(f[0], f[1] - f[0] + 1, ...fence);
    else doc.body.push("", ...fence);
    if (!riff.key && statesKey(serializeAtchart(doc))) {
      // the riff no longer has a key: drop the stated line rather than let the format's C default speak for it
      doc._fm = (doc._fm || []).filter((x) => !(x.kind === "key" && x.key === "key"));
      delete doc.meta.key;
    }
  }
  const mixes = riff.tracks.map((t) => (t.mix && !plainMix(t.mix) ? pickMix(t.mix) : {}));
  const entry = { v: RIFF_APP_V, bars: riff.bars };
  if (mixes.some((m) => Object.keys(m).length)) entry.tracks = mixes;   // written only when a track's mix says something
  doc = writeApp(doc, RIFF_APP, entry);
  return serializeAtchart(doc);
}

/** the riff as an old bare `midi-loop` block (for a note in Obsidian, or the frozen RiffRaft), fence included */
export function riffToMidiLoopBlock(riff) {
  return "```midi-loop\n" + writeMidiLoop(riff) + "```\n";
}

/** the riff, said once in words: "3 bars of 4/4 in Bb at 96 · piano · 10 notes · changes: Dm7 G7 Cmaj7" */
export function describeRiff(riff) {
  const n = riff.tracks.reduce((a, t) => a + notesOf(t).length, 0);
  const parts = [`${riff.bars} bar${riff.bars === 1 ? "" : "s"} of ${riff.sig.n}/${riff.sig.d}` +
    (riff.key ? ` in ${riff.key}` : "") + ` at ${riff.tempo}`];
  parts.push(riff.tracks.map(trackName).join(", "));
  parts.push(`${n} note${n === 1 ? "" : "s"}`);
  const chords = riff.changes.join(" ").split(/[|\s]+/).filter(Boolean);
  if (chords.length) parts.push(`changes: ${chords.join(" ")}`);
  return parts.join(" · ");
}
