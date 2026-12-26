/* riff-voices.mjs — WHAT EACH OF A RIFF'S INSTRUMENTS SOUNDS WITH (RiffRaft Too, step 2, Daniel 261225).
 *
 * A riff names one of four instruments per track (piano, synth, bass, drums). The three pitched ones take the family's
 * voices as Daniel picked them by ear (voices.mjs): the piano is the tone, the synth the sustain, the bass the bass. The
 * drums are new to the family and are described here as data, in the same grammar the click uses: a short noise or a
 * falling sine, by the General MIDI drum map's families (kick, snare, hats, toms, cymbals). A host realises these blind.
 *
 * LEVEL: a note's velocity (1..127) scales the role's level, so a soft note is soft. Pure; no audio here.
 */
import { NOTE_VOICES, BASS_VOICE } from "./voices.mjs";

/** the pitched voice for an instrument; null for the drums, which play `drumSpec` */
export function instVoice(inst) {
  if (inst === "bass") return BASS_VOICE;
  if (inst === "synth") return NOTE_VOICES.sustain;
  if (inst === "drums") return null;
  return NOTE_VOICES.tone;
}

/** the level a note sounds at: the role's level times its velocity */
export function levelOf(inst, vel) {
  const base = inst === "bass" ? 0.3 : inst === "synth" ? 0.2 : inst === "drums" ? 0.6 : 0.24;
  return base * Math.max(1, Math.min(127, vel)) / 127;
}

/** THE DRUM MAP's families, by General MIDI number. kick: a sine falling from `from` to `to` Hz; the rest: noise
 * through a filter (`hp` high-pass or `bp` band-pass at that frequency), each with its length in seconds. */
const DRUMS = [
  { at: [35, 36], name: "kick", sine: { from: 150, to: 45 }, dur: 0.32 },
  { at: [37, 39], name: "stick", noise: { bp: 2200 }, dur: 0.05 },
  { at: [38, 40], name: "snare", noise: { bp: 1800 }, body: { from: 220, to: 170 }, dur: 0.18 },
  { at: [42, 44], name: "closed hat", noise: { hp: 7500 }, dur: 0.05 },
  { at: [46], name: "open hat", noise: { hp: 7000 }, dur: 0.32 },
  { at: [41, 43, 45, 47, 48, 50], name: "tom", sine: { from: 0, to: 0 }, dur: 0.28 },
  { at: [49, 51, 52, 53, 55, 57, 59], name: "cymbal", noise: { hp: 5200 }, dur: 0.9 },
];
const FALLBACK = { name: "perc", noise: { bp: 3000 }, dur: 0.06 };

/** a drum note → its description; a tom's pitch follows its number, so the toms run low to high */
export function drumSpec(midi) {
  const d = DRUMS.find((x) => x.at.includes(midi)) || FALLBACK;
  if (d.name === "tom") { const f = 80 * Math.pow(2, (midi - 41) / 12 * 1.5); return { ...d, sine: { from: f * 1.6, to: f } }; }
  return d;
}

/** the drum names, for a readout: "kick", "snare"… */
export const drumName = (midi) => drumSpec(midi).name;

/** THE DRUM STRIP's rows, top to bottom (Daniel 261226: the drums get their own strip): one row a sound, each with the
 * General MIDI number a note drawn in that row is written with. A note keeps its own number; it is shown in its family's row. */
export const DRUM_ROWS = Object.freeze([
  { name: "cymbal", midi: 49 }, { name: "open hat", midi: 46 }, { name: "closed hat", midi: 42 }, { name: "tom", midi: 45 },
  { name: "snare", midi: 38 }, { name: "stick", midi: 37 }, { name: "kick", midi: 36 },
]);
/** a drum note's row in the strip; a number outside the families sits in an extra "perc" row at the bottom */
export const drumRowOf = (midi) => { const i = DRUM_ROWS.findIndex((r) => r.name === drumName(midi)); return i < 0 ? DRUM_ROWS.length : i; };
/** THE COMPUTER KEYS AS DRUMS, when the drum track is picked: the home row from the kick up */
export const DRUM_KEYS = Object.freeze({ KeyA: 36, KeyS: 38, KeyD: 42, KeyF: 46, KeyG: 45, KeyH: 49, KeyW: 37 });

{
  const seen = new Set();
  for (const d of DRUMS) for (const n of d.at) {
    if (seen.has(n)) throw new Error(`riff-voices: drum ${n} has two sounds`);
    seen.add(n);
  }
  for (const i of ["piano", "synth", "bass"]) if (!instVoice(i)) throw new Error(`riff-voices: ${i} has no voice`);
  for (const r of DRUM_ROWS) if (drumName(r.midi) !== r.name) throw new Error(`riff-voices: drum row ${r.name} is written with another sound`);
  for (const [k, m] of Object.entries(DRUM_KEYS)) if (drumRowOf(m) >= DRUM_ROWS.length) throw new Error(`riff-voices: ${k} plays no drum row`);
}
