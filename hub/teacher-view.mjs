/* teacher-view.mjs — what Substitute Teacher's board tells its staff and keys cards (v1.23, Daniel 2026-12-21: "add the
 * staff and keys views to substitute teacher collapsable of course").
 *
 * The board (hub/modules/teacher-board.mjs) owns the chart. After each render it announces TEACHER_VIEW: every chord as the
 * chart shows it, each note with its sounding midi, its degree family in the chord's key, its role in the chord and its
 * spelled name, all derived there by the same functions that color and label the neck. The cards only draw what they are
 * told; a card asks for a chord with TEACHER_PICK { i }, and the board answers as a tap on that chord's card would.
 *
 *   TEACHER_VIEW  { cur, sounding: { i, j } | null, running, bars: [[i…]…], chords: [{ i, items: [{ name, key, mode, dot,
 *                   notes: [{ midi, fam, label, spelled }] }] }] }
 *   TEACHER_PICK  { i }
 *
 * Names here, not in bus.mjs: the family's contract file is carried byte for byte by every other door.
 */
export const TEACHER_VIEW = "atetudes:teacher-view";
export const TEACHER_PICK = "atetudes:teacher-pick";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const mod12 = (x) => ((x % 12) + 12) % 12;

/**
 * spellByRole(rootName, label, midi) → { letter, acc, oct, name }
 * A chord tone spelled by its ROLE: the letter is the root's letter plus the role's degree (the 3rd of B♭ is a D, its ♭7 an
 * A♭, its ♯11 an E), the accidental is whatever brings that letter to the sounding pitch, and the octave is the letter's.
 * Asserted: the spelled pitch is the midi, and no note takes more than two accidentals.
 */
export function spellByRole(rootName, label, midi) {
  const deg = label === "R" ? 1 : +((/(\d+)/.exec(label) || [])[1]);
  if (!Number.isInteger(deg) || deg < 1) throw new Error(`teacher-view: the role "${label}" names no degree`);
  const li = (LETTERS.indexOf(rootName[0]) + deg - 1) % 7;
  if (LETTERS.indexOf(rootName[0]) < 0) throw new Error(`teacher-view: "${rootName}" is not a spelled root`);
  let acc = mod12(midi - NATURAL[li]);
  if (acc > 6) acc -= 12;
  if (Math.abs(acc) > 2) throw new Error(`teacher-view: ${label} of ${rootName} at midi ${midi} would need ${Math.abs(acc)} accidentals`);
  const oct = Math.floor((midi - acc) / 12) - 1;   // the letter's own octave: a C♭ sounds below its C, a B♯ above its B
  if ((oct + 1) * 12 + NATURAL[li] + acc !== midi) throw new Error(`teacher-view: ${LETTERS[li]} spelled at the wrong pitch`);
  return { letter: LETTERS[li], acc, oct, name: LETTERS[li] + (acc > 0 ? "#".repeat(acc) : "b".repeat(-acc)) };
}

/* load-time assertions (golden rule 1) */
{
  const eq = (a, b, m) => { if (a !== b) throw new Error(`teacher-view self-test: ${m}: ${a} ≠ ${b}`); };
  eq(spellByRole("Bb", "3", 62).name, "D", "the 3rd of B♭");
  eq(spellByRole("Bb", "♭7", 68).name, "Ab", "the ♭7 of B♭");
  eq(spellByRole("C", "♯11", 66).name, "F#", "the ♯11 of C");
  eq(spellByRole("Db", "R", 61).name, "Db", "D♭ itself");
  eq(spellByRole("B", "3", 63).name, "D#", "the 3rd of B");
  eq(spellByRole("Ab", "♭3", 59).name, "Cb", "the ♭3 of A♭");
  eq(spellByRole("Ab", "♭3", 59).oct, 4, "C♭4 sounds as B3");
  eq(spellByRole("C#", "3", 65).name, "E#", "the 3rd of C♯");
}
