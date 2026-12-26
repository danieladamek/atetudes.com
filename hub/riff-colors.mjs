/* riff-colors.mjs — A RIFF'S NOTES READ IN ITS KEY (RiffRaft Too). Shared by the roll and the takes list, so both color a
 * note the same way: its degree in the riff's key (the family's key-center rule, 2026-12-18; Spec §2.1), a note the key
 * lacks wearing the color of the degree it alters, and nothing (ink) when the riff states no key. Pure: no DOM.
 */
import { alteredDegree } from "../engine/chord.mjs";
import { FAM } from "../engine/degree-palette.mjs";

/** a note's family in the riff's key ("R".."7"), or null when the riff states no key the speller can take */
export function keyFamilyOf(riff) {
  const k = riff && riff.key ? String(riff.key).trim() : "";
  const m = /^([A-G](?:#|b)?)(m|min|-)?$/.exec(k);
  if (!m) return null;
  let alt;
  try { alt = alteredDegree(m[1], m[2] ? "harm" : "major"); } catch { return null; }
  return (n) => {
    const spelled = String(n.pitch).replace(/-?\d+$/, "");
    try { return FAM[alt(n.midi, spelled).deg]; } catch { return FAM[alt(n.midi).deg]; }
  };
}

/** a key as it is read aloud: flats and sharps as signs, minor said */
export const keyLabel = (k) => k.replace(/^([A-G])b/, "$1♭").replace(/^([A-G])#/, "$1♯").replace(/m$/, " minor");
