/* riff-colors.test.mjs — RiffRaft Too's notes OUTSIDE THE KEY (Daniel 2026-12-27: option 3 of the outside-notes mockup,
 * and "harmonic minor is correct"). Every pitch class is read in every key, major and minor, and held to pitch-class math:
 * a note is outside exactly when its pitch class is not in the key's scale, and its family is the degree its LETTER names
 * (Spec §2.6), never a table.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { keyReadOf, keyFamilyOf } from "../riff-colors.mjs";
import { FAM } from "../../engine/degree-palette.mjs";

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (name) => (PC[name[0]] + (name.match(/#/g) || []).length - (name.match(/b/g) || []).length + 12) % 12;
const STEPS = { major: [0, 2, 4, 5, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };
const TONICS = ["C", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"];
const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B", "C#", "D#", "F#", "G#", "A#", "Cb", "E#", "Fb", "B#"];
const LETTERS = "CDEFGAB";

test("a note is outside exactly when the key's scale lacks its pitch class, and wears the degree its letter names", () => {
  let checked = 0;
  for (const tonic of TONICS) for (const minor of [false, true]) {
    const key = tonic + (minor ? "m" : ""), read = keyReadOf({ key });
    if (!read) continue;   // a key the speller cannot take colors nothing (the roll draws ink)
    const scale = new Set(STEPS[minor ? "harm" : "major"].map((s) => (pcOf(tonic) + s) % 12));
    for (const name of NAMES) {
      const midi = 60 + pcOf(name);
      let r; try { r = read({ pitch: name + "4", midi }); } catch { continue; }   // a spelling three letters off the key
      assert.equal(r.out, !scale.has(pcOf(name)), `${name} in ${key}`);
      const deg = (LETTERS.indexOf(name[0]) - LETTERS.indexOf(tonic[0]) + 7) % 7;
      assert.equal(r.fam, FAM[deg], `${name} in ${key} wears degree ${deg + 1}`);
      checked++;
    }
  }
  assert.ok(checked > 400, `checked ${checked} notes`);
  console.log(`# outside-key reads checked: ${checked}`);
});

test("C minor is harmonic: B is in the key, B♭ A E D♭ G♭ are outside; keyFamilyOf still answers the family alone", () => {
  const read = keyReadOf({ key: "Cm" }), at = (p, m) => read({ pitch: p, midi: m });
  for (const [p, m] of [["C4", 60], ["D4", 62], ["Eb4", 63], ["F4", 65], ["G4", 67], ["Ab4", 68], ["B4", 71]]) assert.equal(at(p, m).out, false, p);
  for (const [p, m] of [["Db4", 61], ["E4", 64], ["Gb4", 66], ["A4", 69], ["Bb4", 70]]) assert.equal(at(p, m).out, true, p);
  assert.equal(at("Gb4", 66).fam, "5"); assert.equal(at("E4", 64).fam, "3"); assert.equal(at("Db4", 61).fam, "2");
  assert.equal(keyFamilyOf({ key: "Cm" })({ pitch: "Bb4", midi: 70 }), "7");
  assert.equal(keyReadOf({ key: null }), null);
});
