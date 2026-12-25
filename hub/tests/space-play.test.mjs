/* space-play.test.mjs — every page with a play control carries hub/space-play.mjs verbatim and calls it (2026-12-22, Daniel).
 * What a press does is asked of the published pages, in a browser: hub/tests/space_play.py. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spacePlays } from "../space-play.mjs";
import { studyPath } from "../../engine/tests/_carriers.mjs";

const PAGES = ["metronome", "triadetudes", "tetradetudes", "multetudes", "tetrad-voice-leading", "modes-from-pentatonic-boxes"].map((s) => [s, studyPath(s)]);
PAGES.push(["the player", new URL("../../site/embed/multetudes/index.html", import.meta.url)]);

for (const [name, path] of PAGES) test(`${name} carries spacePlays verbatim, and calls it once`, () => {
  const page = readFileSync(path, "utf8");
  assert.equal(page.split(String(spacePlays)).length, 2, `${name} drifted: tools/wake_lock.py --write, run its generator, or rebuild the door`);
  assert.equal(page.match(/^\s*spacePlays\((d|document), ?\(\)/gm)?.length, 1, `${name}: carries it but never calls it`);
});
