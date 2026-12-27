/* multetudes.mjs — AN ÉTUDE BLOCK, READ FOR A NOTE. Pure: text in, a model out; no DOM, no sound.
 *
 * No music is worked out here. The block is read by engine/etude-block.mjs, the chords, notes and rhythm are
 * engine/etude-timeline.mjs's (what Multetudes itself plays), and a note's color is its degree in the key of its bar
 * (Spec §2.1), by the same calls hub/modules/field-board.mjs makes. test/against-app.py holds the two necks together.
 */
import { readEtudeBlock, checkEtude, ETUDE_V } from "../../../engine/etude-block.mjs";
import { etudeOf, chordCount, barAt, DEFAULT_METER } from "../../../engine/etude-timeline.mjs";
import { progressionOf, chordAt, keyAt } from "../../../engine/progression.mjs";
import { pickOf } from "../../../engine/selection.mjs";
import { centreMaterialRef, centreDegreeOf } from "../../../engine/reference.mjs";
import { field, degAgainst } from "../../../engine/field.mjs";
import { alteredDegree } from "../../../engine/chord.mjs";
import { toFragment, linkable } from "../../../engine/etude-link.mjs";
import { FAM } from "../../../engine/degree-palette.mjs";
import { DEFAULT_BPM } from "../../../hub/tempo.mjs";

const APP = "multetudes", HOME = "https://atetudes.com/studies/multetudes/study.html";

/** a block's text → { title, chords, bar(i), bpm, meter, click, … } or { reason } when there is nothing to show */
export function readMultetudes(text) {
  const got = readEtudeBlock(text);
  if (!got.lines.some((l) => l.kind === "pair")) return { reason: "This étude block is empty. In Multetudes, use Copy note block and paste it here." };
  if (got.app && got.app !== APP) return { reason: `This étude comes from ${got.app}, which this plugin can't show yet.` };
  if (got.v !== null && got.v > ETUDE_V) return { reason: `This étude was written by a newer Multetudes (version ${got.v}). Update the plugin to show it.` };
  /* a bad value is left out and named, never guessed at (docs/etude-block-format.md §6) */
  const snap = { ...got.snapshot }, bad = got.flagged.map((f) => `${f.key || `line ${f.n}`}: ${f.reason}`);
  for (const b of checkEtude(snap)) { delete snap[b.key]; bad.push(`${b.key}: ${b.reason}`); }

  let cfg, prog, chords;
  const meter = typeof snap.meter === "number" && snap.meter > 0 ? snap.meter : DEFAULT_METER;
  const bars = [];
  try {
    cfg = etudeOf(snap); prog = progressionOf(cfg, cfg.key, cfg.scale);
    if (prog.err) bad.push(`custom: ${prog.err}`);
    let at = 0;
    for (let i = 0; i < chordCount(cfg); i++) { const b = barAt(cfg, i, meter); bars.push({ ...b, at }); at += b.beats; }
    chords = bars.map((b) => ({ symbol: b.symbol, roman: b.roman }));
  } catch (e) { return { reason: `This étude can't be shown. ${e.message || e}` }; }

  const scaleWise = cfg.object === "scale", drawn = new Map();
  /** what chord i shows → { marks: [{ string, fret, midi, fam, label, kind }], line: [[string, fret]] }.
   * kind: note · burst (outside the key) · under (the reference, dashed) · near and nearburst (an approach) · passing (played, not in the pick) */
  const draw = (i) => {
    const kb = keyAt(cfg, i, prog), of = kb.chart ? kb : cfg;
    const fld = field({ key: of.key, scale: of.scale, tuning: cfg.tuning, ref: scaleWise ? centreMaterialRef(cfg.centreSrc, cfg.ref) : cfg.ref });
    const alt = alteredDegree(of.key, of.scale), chord = chordAt(prog, i, fld, cfg.object, pickOf(cfg));
    /* a scale is read from its center, which may move with the chords; a chord's notes are read as the field is */
    const center = scaleWise ? centreDegreeOf(cfg.centreSrc, cfg.ref, chord.degree) : null;
    const degree = (midi) => (center >= 0 && center !== null ? FAM[degAgainst(fld.pcs.indexOf(midi % 12), center)] : FAM[fld.degOf(midi)]);
    const played = bars[i].events.filter((e) => e.string);
    /* the whole pick: the same bar with no figure, which plays every note it holds */
    const pick = cfg.figure ? barAt({ ...cfg, figure: "" }, i, meter).events.filter((e) => e.string) : played;
    const mark = (e, kind) => {
      const inKey = fld.degOf(e.midi) >= 0;
      if (kind === "under") return { ...e, kind, fam: FAM[fld.degOf(e.midi)], label: FAM[fld.degOf(e.midi)] };
      if (kind === "near") return inKey ? { ...e, kind, fam: FAM[fld.degOf(e.midi)], label: "" } : { ...e, kind: "nearburst", fam: FAM[alt(e.midi).deg], label: "" };
      if (inKey) return { ...e, kind, fam: degree(e.midi), label: e.role || degree(e.midi) };
      const tone = (chord.tones || []).find((t) => t.role === e.role), a = alt(e.midi, tone && tone.name);
      return { ...e, kind: kind === "note" ? "burst" : kind, fam: FAM[a.deg], label: a.label };
    };
    const marks = [], seat = (e) => `${e.string}/${e.fret}`, held = new Set();
    for (const e of pick) if (e.role !== "bass" && !held.has(seat(e))) { held.add(seat(e)); marks.push(mark(e, "note")); }
    for (const e of played) {
      if (e.role === "bass") marks.unshift(mark(e, "under"));
      else if (!held.has(seat(e))) { held.add(seat(e)); marks.push(mark(e, e.role === "approach" ? "near" : "passing")); }
    }
    return { marks: marks.map(({ string, fret, midi, fam, label, kind }) => ({ string, fret, midi, fam, label, kind })),
      line: cfg.figure ? played.filter((e) => e.role !== "bass").map((e) => [e.string, e.fret]) : [] };
  };
  const bar = (i) => { if (!drawn.has(i)) drawn.set(i, draw(i)); return drawn.get(i); };
  try { chords.forEach((_, i) => bar(i)); } catch (e) { return { reason: `This étude can't be shown. ${e.message || e}` }; }

  const mix = snap.mixer && typeof snap.mixer === "object" ? snap.mixer : {}, level = (k) => (typeof mix[k] === "number" ? mix[k] : 1);
  const home = field({ key: cfg.key, scale: cfg.scale });
  const canLink = linkable(snap) === true;
  return {
    app: "Multetudes", key: `${cfg.key} ${{ major: "major", harm: "harmonic minor", mel: "melodic minor" }[cfg.scale] || cfg.scale}`, tonic: home.notes[0].name,
    chords, bars, bar, bad, meter, beats: bars.reduce((t, b) => t + b.beats, 0),
    bpm: typeof snap.bpm === "number" && snap.bpm > 0 ? snap.bpm : DEFAULT_BPM,
    repeat: cfg.repeat === true, voice: mix.voice, levels: { chord: level("chord"), bass: level("bass"), pad: level("pad") },
    click: snap.click === true ? { sub: snap.sub || 1, voice: snap.clickVoice, vol: snap.clickLevel ?? 0.8, accents: snap.accents !== false } : null,
    /* typed changes never travel in a link (charter §6): then the block is copied instead, to paste in the app */
    open: canLink ? HOME + toFragment(snap, { app: APP, v: ETUDE_V }) : HOME, carries: canLink,
  };
}

/** the frets a set of chords is cut to: one window for all when it stays readable, so a move along the neck shows */
export function windowOf(model, i, most = 9) {
  const reach = (list) => { const f = list.flatMap((k) => model.bar(k).marks.map((m) => m.fret)); if (!f.length) return [1, 4];
    const lo = Math.min(...f) === 0 ? 1 : Math.min(...f); return [lo, Math.max(lo + 3, ...f)]; };
  const all = reach(model.chords.map((_, k) => k));
  return all[1] - all[0] < most ? all : reach([i]);
}
