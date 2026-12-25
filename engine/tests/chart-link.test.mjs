/* chart-link.test.mjs — stand-ins on deep-flat roots */
import test from "node:test";
import assert from "node:assert/strict";
import { substitutionsFor } from "../chart-link.mjs";
import { parseChord } from "../chord.mjs";

test("a chord on a double-flat root still has its stand-ins, spelled plainly (found 2026-12-22: the page stopped on E𝄫7)", () => {
  for (const [c, tri] of [["Ebb7", "G#7"], ["Abb7", "C#7"], ["Dbb7", "F#7"]]) {
    const subs = substitutionsFor(c, {}), t = subs.find((x) => x.family === "Tritone substitution").chords[0];
    assert.equal(parseChord(t).root.pc, parseChord(tri).root.pc, `${c}: ${t}`);
    assert.ok(subs.length >= 4 && subs.every((x) => x.chords.every((y) => parseChord(y))));
  }
});
