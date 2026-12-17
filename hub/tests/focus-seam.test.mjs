/* focus-seam.test.mjs — ONE COPY of what an app brings to a focus journal (261217): the hand pages and the bridge's page
 * hold hub/focus-seam.mjs's function verbatim, the frozen study holds none, and the journal's list of apps is the family. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { focusSeam } from "../focus-seam.mjs";
import { GUESTS } from "../focus-guests.mjs";
import { STUDY_SLUGS, studyPath } from "../../engine/tests/_carriers.mjs";

test("every page that carries the seam by hand or by the bridge carries it verbatim", () => {
  for (const slug of ["metronome", "triadetudes", "modes-from-pentatonic-boxes"])
    assert.ok(readFileSync(studyPath(slug), "utf8").includes(String(focusSeam)), `${slug} drifted: tools/focus_seam.py --write, or run its generator`);
  assert.ok(!readFileSync(studyPath("tetrad-voice-leading"), "utf8").includes("focusSeam"), "the frozen study was edited");
});

test("every app a journal offers is a published study", () => {
  for (const { app } of GUESTS) { assert.ok(STUDY_SLUGS.includes(app), app); assert.ok(existsSync(studyPath(app)), app); }
});
