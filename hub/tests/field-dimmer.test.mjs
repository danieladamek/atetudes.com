/* field-dimmer.test.mjs — the faint notes' dimmer (2026-12-17): one copy of the control, and every board that draws faint
 * notes puts them in the one group the dimmer turns down, and calls it. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fieldDimmer } from "../field-dimmer.mjs";
import { studyPath } from "../../engine/tests/_carriers.mjs";

const GROUP = 'style:"opacity:var(--nct,1);transition:opacity .15s"';

test("the hand page carries the dimmer verbatim, calls it, and groups its faint notes", () => {
  const page = readFileSync(studyPath("triadetudes"), "utf8");
  assert.ok(page.includes(String(fieldDimmer)), "triadetudes drifted: python3 tools/field_dimmer.py --write");
  assert.ok(page.includes('\nfieldDimmer(document, document.getElementById("fret"));\n'), "triadetudes never calls it");
  assert.ok(page.includes(`el("g",{"data-nct":"",${GROUP}},svg)`), "triadetudes' faint notes are not in the dimmer's group");
});

test("every door board with faint notes calls the dimmer and groups them", () => {
  for (const m of ["field-board", "fretboard-stage", "collection-board"]) {
    const src = readFileSync(new URL(`../modules/${m}.mjs`, import.meta.url), "utf8");
    assert.ok(/\n    fieldDimmer\(ctx\.doc, ctx\.byId\("(fieldSvg|fretSvg|cxNeck)"\)\);\n/.test(src), `${m} never calls fieldDimmer under its neck`);
    assert.equal((src.match(/"data-nct": "", style: "opacity:var\(--nct,1\);transition:opacity \.15s"/g) || []).length, 1, `${m}: one faint group`);
    assert.ok(/\}, faint\);/.test(src), `${m}: nothing is drawn into the faint group`);
  }
});

test("the published doors carry the dimmer", () => {
  for (const p of ["multetudes", "tetradetudes"]) assert.ok(readFileSync(studyPath(p), "utf8").includes("function fieldDimmer(doc, neck)"), p);
});
