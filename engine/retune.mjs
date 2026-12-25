/* retune.mjs — A PLACED CHORD, WHEN THE GUITAR IS RETUNED UNDER IT (Substitute Teacher v1.28, Daniel 2026-12-22: "add the
 * alternate tuning controls just like they are in multitudes to the substitute teacher").
 *
 * Multetudes derives every fret from the field, so a retune moves its frets and nothing else. A Substitute Teacher chord
 * is the notes the player chose, so the same promise (the music stays, the frets follow) is kept here by rule:
 *
 *   KEEP   every note stays on its string at its own pitch: its fret moves against the string. Kept when every fret is on
 *          the neck and the hand still holds it: no wider than the reach (or than it already was), no more than four
 *          fingers (or than it already took).
 *   FIND   else the nearest grip that sounds the same tones, one to a string, inside the reach and four fingers
 *          (open strings only from a place at the nut, as grips.mjs THE SHAPE has it). Ranked:
 *          as many notes; the same bass; a barre a hand can lay (grips.mjs barreFromBass, splitFret); the fewest half
 *          steps moved, voice for voice from the top; the smallest shift of the hand; the lowest place.
 *   null   no such grip: the caller says so and leaves the chord to place by hand. Never a clamp, never a dropped tone.
 *
 * Pure: no DOM, no state. The tunings are the caller's (tunings.mjs, field.mjs opensOf). Load-time assertions at the foot.
 */
import { STRINGS, OPEN_MIDI, opensOf } from "./field.mjs";
import { NFRETS, REACH, spanOf, fingersOf, barreFromBass, splitFret } from "./grips.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
const lowFirst = (ns) => [...ns].sort((a, b) => b.string - a.string);
const onePerString = (ns) => new Set(ns.map((n) => n.string)).size === ns.length;
const meanFret = (ns) => ns.reduce((a, n) => a + n.fret, 0) / ns.length;
/** muted strings between the lowest and the highest that sound */
const gaps = (ns) => { const s = ns.map((n) => n.string); return Math.max(...s) - Math.min(...s) + 1 - ns.length; };

/** a note at its own pitch on its own string under another tuning; null when that is off the neck */
export function refret(note, from, to, nfrets = NFRETS) {
  const fret = note.fret + from[note.string] - to[note.string];
  return fret < 0 || fret > nfrets ? null : { string: note.string, fret };
}

/** the nearest grip under `to` that sounds the tones of `notes` (sounding midis, one to a string), or null */
export function nearestGrip(notes, to, { stretch = false, nfrets = NFRETS } = {}) {
  const pcs = [...new Set(notes.map((n) => mod12(n.midi)))], reach = REACH + (stretch ? 1 : 0);
  const old = [...notes].sort((a, b) => a.midi - b.midi), bass = mod12(old[0].midi), open = gaps(notes);
  let best = null;
  const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  for (let lo = 0; lo + reach <= nfrets; lo++) {
    const at = STRINGS.map((s) => {
      const out = [];
      for (let f = lo; f <= lo + reach; f++) if (pcs.includes(mod12(to[s] + f))) out.push(f);
      return out;
    });
    const walk = (i, acc) => {
      if (acc.length + STRINGS.length - i < pcs.length || acc.length > old.length) return;
      if (i === STRINGS.length) {
        if (!pcs.every((p) => acc.some((n) => mod12(n.midi) === p)) || spanOf(acc) > reach || fingersOf(acc) > 4 || gaps(acc) > open) return;
        const up = [...acc].sort((a, b) => a.midi - b.midi);
        let travel = 0;
        for (let k = 1; k <= up.length; k++) travel += Math.abs(up[up.length - k].midi - old[old.length - k].midi);
        const score = [old.length - acc.length, mod12(up[0].midi) === bass ? 0 : 1, splitFret(acc) || !barreFromBass(acc) ? 1 : 0,
          travel, Math.abs(meanFret(acc) - meanFret(old)), meanFret(acc)];
        if (!best || less(score, best.score)) best = { score, notes: acc.map((n) => ({ string: n.string, fret: n.fret })) };
        return;
      }
      walk(i + 1, acc);
      for (const f of at[i]) walk(i + 1, [...acc, { string: STRINGS[i], fret: f, midi: to[STRINGS[i]] + f }]);
    };
    walk(0, []);
  }
  return best && best.notes;
}

/**
 * retuneChord({ notes, added }, from, to, { stretch, nfrets }) → { how: "same" | "kept" | "moved", notes, added } | null
 * `notes` one to a string ({ string, fret }); `added` the notes tapped in beside them. "moved" folds the added notes into
 * the grip it found.
 */
export function retuneChord({ notes, added = [] }, from, to, { stretch = false, nfrets = NFRETS } = {}) {
  const all = [...notes, ...added], pick = (n) => ({ string: n.string, fret: n.fret });
  if (all.every((n) => from[n.string] === to[n.string])) return { how: "same", notes: notes.map(pick), added: added.map(pick) };
  const sounding = (ns, opens) => ns.map((n) => ({ ...pick(n), midi: opens[n.string] + n.fret }));
  const kept = notes.map((n) => refret(n, from, to, nfrets)), keptMore = added.map((n) => refret(n, from, to, nfrets));
  if ([...kept, ...keptMore].every(Boolean)) {
    // two notes on one string are an arpeggio: the hand holds the grip, not every note at once
    const hand = onePerString(all), was = lowFirst(hand ? all : notes), is = lowFirst(hand ? [...kept, ...keptMore] : kept);
    if (spanOf(is) <= Math.max(REACH + (stretch ? 1 : 0), spanOf(was)) && fingersOf(is) <= Math.max(4, fingersOf(was)))
      return { how: "kept", notes: kept, added: keptMore };
  }
  const found = nearestGrip(sounding(all, from), to, { stretch, nfrets });
  if (!found) return null;
  const pcs = (ns, opens) => [...new Set(sounding(ns, opens).map((n) => mod12(n.midi)))].sort((a, b) => a - b).join();
  if (pcs(found, to) !== pcs(all, from)) throw new Error("retune: the grip found is not the same chord");
  return { how: "moved", notes: found, added: [] };
}

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const fail = (m) => { throw new Error("retune: " + m); };
  const dropD = opensOf({ 6: -2 }), text = (r) => STRINGS.map((s) => { const n = r.notes.find((x) => x.string === s); return n ? n.fret : "x"; }).join("");
  const shape = (t) => ({ notes: STRINGS.map((s, i) => (t[i] === "x" ? null : { string: s, fret: +t[i] })).filter(Boolean) });
  const G = retuneChord(shape("320003"), OPEN_MIDI, dropD), C = retuneChord(shape("x32010"), OPEN_MIDI, dropD);
  if (!C || C.how !== "same" || text(C) !== "x32010") fail("C never touches string 6, so drop D leaves it alone");
  const Gm7 = retuneChord(shape("3x333x"), OPEN_MIDI, dropD);
  if (!Gm7 || Gm7.how !== "kept" || text(Gm7) !== "5x333x") fail(`the swing Gm7 keeps its notes in drop D as 5x333x, found ${Gm7 && text(Gm7)}`);
  if (!G || dropD[6] + G.notes[0].fret !== 43) fail("G keeps its low G in drop D");
  const F = retuneChord(shape("133211"), OPEN_MIDI, dropD);
  if (!F || F.how !== "moved" || fingersOf(F.notes) > 4 || spanOf(F.notes) > REACH || F.notes.length !== 6) fail("the F barre has no hand in drop D, so it takes the nearest grip of F");
}
