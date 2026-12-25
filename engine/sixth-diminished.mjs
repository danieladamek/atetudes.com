/* sixth-diminished.mjs — A CHORD PLAYED THE BARRY HARRIS WAY: as a sixth chord, kept moving through its diminished
 * (Substitute Teacher, 2026-12-22; Daniel: "implement the Barry Harris approach to Harmony in the substitute teacher").
 *
 * THE SIXTH CHORD. sixthsFor() names the sixth chord a chord is played as, by rule on the chord's own tones:
 *   a major chord (a triad, 6, maj7 …)      the major sixth on its root           Cmaj7 → C6
 *   a minor chord with no ♭7                the minor sixth on its root           Cm → Cm6
 *   a minor seventh                         the major sixth on its ♭3             Dm7 → F6     (the same four notes)
 *   a half-diminished                       the minor sixth on its ♭3             Bm7♭5 → Dm6  (the same four notes)
 *   a dominant                              the minor sixth on its 5th            G7 → Dm6     (3 5 ♭7 9)
 *                                           or, altered, on the note a half step up  G7 → A♭m6 (3 ♭7 ♭9 ♭13)
 * A dominant that already carries an altered ninth or fifth takes the altered one only; one with a ♯11 keeps both.
 * A diminished seventh is the moving half of the scale already, and a suspended or augmented chord has no sixth chord.
 *
 * THE MOVE. The sixth chord and one diminished seventh share an eight-note scale (collection.mjs's two sixth-diminished
 * scales). collection-walk.mjs's walk() places that scale of chords up a string set in drop 2, every voice moving one
 * step of the scale each time; walkFrom() reads n chords off it, from the sixth chord nearest a given height, up or
 * down, turning round at the end of the neck. Nothing here places a note.
 *
 * Pure: no DOM, no audio, no state. Load-time assertions at the foot (golden rule 1).
 */
import { parseChord, pcOf, accOf, spellRole } from "./chord.mjs";
import { KEYS, collection } from "./collection.mjs";
import { walk, setsFor, NFRETS } from "./collection-walk.mjs";
import { OPEN_MIDI } from "./field.mjs";
import { REACH, spanOf } from "./grips.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
const pitches = (ns) => [...new Set(ns.map((n) => mod12(n)))].sort((a, b) => a - b).join();
const keyOf = (pc) => KEYS.find((k) => pcOf(k) === mod12(pc));
/** a root as players write it: never a double accidental, C♭, F♭, E♯ or B♯ */
const plain = (name) => (Math.abs(accOf(name)) > 1 || ["Cb", "Fb", "E#", "B#"].includes(name) ? keyOf(pcOf(name)) : name);

/** the note `iv` above a root, on its role's letter, as players write it. The root is made plain first: a form in a deep flat
 *  key asks for an A𝄫7, whose ninth has no letter spelling at all */
const above = (rootName, role, iv) => { const r = plain(rootName); return iv ? plain(spellRole(r, role, mod12(pcOf(r) + iv))) : r; };

/**
 * sixthsFor(chord) → [{ id, as, root, minor, why }], the first one the plainest; [] when the chord has none
 * id: "same" · "root" · "fifth" · "altered"; `as` is the sixth chord's symbol
 */
export function sixthsFor(chord) {
  const ch = typeof chord === "string" ? parseChord(chord) : chord, ivs = ch.intervals.map(mod12), has = (x) => ivs.includes(x);
  const at = (iv, role, minor, id, why) => {
    let root = above(ch.root.name, role, iv);
    if (minor && Math.abs(accOf(spellRole(root, 3, mod12(pcOf(root) + 3)))) > 1) root = keyOf(pcOf(root));   // F♯m6, whose third is A, not G♭m6 with its B𝄫
    return { id, as: root + (minor ? "m6" : "6"), root, minor, why };
  };
  if (has(4) && has(10)) {
    const alt = at(1, 9, true, "altered", "the altered sound: its 3, ♭7, ♭9 and ♭13");
    return has(1) || has(3) || has(8) || (has(6) && !has(7)) ? [alt] : [at(7, 5, true, "fifth", "its 3, 5, ♭7 and 9, without the root"), alt];
  }
  if (has(4)) return has(8) && !has(7) || has(6) && !has(7) ? [] : [at(0, "R", false, "root", "the sixth on its own root")];
  if (!has(3)) return [];
  if (has(10)) return has(6) && !has(7) ? [at(3, 3, true, "same", "the same four notes")] : has(8) && !has(7) ? [] : [at(3, 3, false, "same", "the same four notes")];
  return has(7) ? [at(0, "R", true, "root", "the minor sixth on its own root")] : [];
}

/** a sixth chord's walk on one string set, each chord named: the sixth by its symbol, the diminished on the scale's second */
export function sixthWalk(six, strings, { opens = OPEN_MIDI, nfrets = NFRETS } = {}) {
  const id = [six.as, strings.join("-"), strings.map((s) => opens[s]).join("-"), nfrets].join("|");
  if (!placedWalks.has(id)) placedWalks.set(id, placeWalk(six, strings, opens, nfrets));
  return placedWalks.get(id);
}
const placedWalks = new Map();   // a walk is placed and asserted once: a chart asks for the same ones at every drawing
function placeWalk(six, strings, opens, nfrets) {
  const w = walk({ key: keyOf(pcOf(six.root)), id: six.minor ? "sixth-dim-minor" : "sixth-dim-major", k: 2, family: "drop2",
    set: { strings, opens: strings.map((s) => opens[s]) }, nfrets });
  const dim = above(six.root, 9, 2) + "dim7";
  return w.positions.map((p) => {
    const sixth = p.degree % 2 === 0;
    return { sixth, symbol: sixth ? six.as : dim, notes: p.notes.map((n) => ({ string: n.string, fret: n.fret, midi: n.midi })) };
  });
}

/** the eight pitch classes the sixth chord and its diminished share, in step order from its root */
export const scaleOf = (six) => collection({ key: keyOf(pcOf(six.root)), id: six.minor ? "sixth-dim-minor" : "sixth-dim-major" }).notes.map((n) => n.pc);

/** the string sets the walk runs on, low → high: the three runs of four neighbouring strings */
export const WALK_SETS = setsFor(4).map((s) => s.strings);
const height = (ns) => ns.reduce((a, n) => a + n.midi, 0) / ns.length;

/**
 * walkFrom(six, from, { n, dir, shift, stretch, opens, nfrets }) → { strings, chords, cost, shift, low, high, turned } | null
 * n chords of the walk (sixth, diminished, sixth …), dir +1 up the neck or −1 down it.
 *   from     the notes it starts beside: the chord as placed, or the end of the walk before it, which it then carries on. The set is theirs when they sit on four neighbouring strings, else the one
 *            sharing the most strings with them, then the higher. The start is the sixth chord nearest them in height.
 *   shift    so many sixth chords higher (or lower) than that start, held on the neck; low / high say it can go no further
 * At the end of the neck the walk turns round, and `turned` says it did. Every chord is inside the reach, or the next set is tried; null when none is.
 */
export function walkFrom(six, from, { n = 4, dir = 1, shift = 0, stretch = false, opens = OPEN_MIDI, nfrets = NFRETS } = {}) {
  if (!Number.isInteger(n) || n < 1 || n > 8) throw new Error(`sixth-diminished: a walk is 1 to 8 chords, not ${n}`);
  if (dir !== 1 && dir !== -1) throw new Error("sixth-diminished: a walk goes up (1) or down (-1)");
  const mine = new Set(from.map((x) => x.string)), shares = (s) => s.filter((x) => mine.has(x)).length, h0 = height(from);
  const sets = [...WALK_SETS].reverse().map((s, i) => [s, i]).sort((a, b) => shares(b[0]) - shares(a[0]) || a[1] - b[1]).map(([s]) => s);
  for (const strings of sets) {
    const w = sixthWalk(six, strings, { opens, nfrets });
    const run = (i) => { const out = [i]; let at = i, d = dir; while (out.length < n) { if (!w[at + d]) d = -d; at += d; out.push(at); } return out; };
    const starts = w.map((_, i) => i).filter((i) => w[i].sixth && run(i).every((j) => spanOf(w[j].notes) <= REACH + (stretch ? 1 : 0)));
    if (!starts.length) continue;
    const near = starts.reduce((a, b) => (Math.abs(height(w[b].notes) - h0) < Math.abs(height(w[a].notes) - h0) ? b : a));
    const at = Math.max(0, Math.min(starts.length - 1, starts.indexOf(near) + shift));
    const chords = run(starts[at]).map((i) => w[i]);
    const cost = chords.slice(1).reduce((t, c, i) => t + c.notes.reduce((a, x, v) => a + Math.abs(x.midi - chords[i].notes[v].midi), 0), 0);
    return { strings, chords, cost, shift: at - starts.indexOf(near), low: at === 0, high: at === starts.length - 1,
      turned: chords.some((x, i) => i > 0 && (height(x.notes) - height(chords[i - 1].notes)) * dir < 0) };
  }
  return null;
}

/**
 * headingOf(six, from, dir, opts) → 1 | -1
 * THE WAY A LINE GOES ON: a walk after a walk keeps its heading while the neck has room for all of it, and turns round when
 * it has not. Without this a long chart walked "up" reaches the top frets in a few bars and stays there.
 */
export function headingOf(six, from, dir, opts = {}) {
  const go = (d) => walkFrom(six, from, { ...opts, dir: d, shift: 0 }), on = go(dir);
  return on && on.turned && !go(-dir).turned ? -dir : dir;
}

/**
 * sixthIn(chord, next) → one of sixthsFor(chord), or null: the choice made for a whole chart. A dominant takes the altered
 * sound where it resolves to a minor chord a fourth above it (its ♭9 and ♭13 are that minor key's own notes); every other
 * chord takes its plainest.
 */
export function sixthIn(chord, next = null) {
  const six = sixthsFor(chord), a = typeof chord === "string" ? parseChord(chord) : chord, b = next ? parseChord(next) : null;
  const intoMinor = b && mod12(b.root.pc - a.root.pc) === 5 && b.intervals.map(mod12).includes(3) && !b.intervals.map(mod12).includes(4);
  return (intoMinor && six.find((x) => x.id === "altered")) || six[0] || null;
}

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const tones = (sym, root) => parseChord(sym).pcs.map((p) => mod12(p - pcOf(root)));
  for (const R of KEYS) {
    const as = (q) => sixthsFor(R + q).map((s) => s.as);
    for (const q of ["m7", "m7b5"]) if (as(q).length !== 1 || pitches(tones(as(q)[0], R)) !== pitches(tones(R + q, R))) throw new Error(`sixth-diminished: ${R}${q} and ${as(q)[0]} are not the same notes`);
    const [five, alt] = as("7");
    if (pitches(tones(five, R)) !== "2,4,7,10" || pitches(tones(alt, R)) !== "1,4,8,10") throw new Error(`sixth-diminished: ${R}7 is played as ${five} or ${alt}, which are not 3 5 ♭7 9 and 3 ♭7 ♭9 ♭13`);
    if (sixthIn(R + "7", keyOf(pcOf(R) + 5) + "m").id !== "altered" || pitches(tones(alt, R).map((p) => p - 5)).split(",").some((p) => ![0, 2, 3, 5, 7, 8, 11].includes(+p))) throw new Error(`sixth-diminished: ${R}7 into its minor`);
    if (as("maj7").join() !== R + "6" || as("m").join() !== R + "m6" || as("dim7").length) throw new Error(`sixth-diminished: ${R}'s tonic chords`);
  }
}
