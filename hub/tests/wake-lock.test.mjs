/* wake-lock.test.mjs — THE SCREEN STAYS ON WHILE AN APP PLAYS (2026-12-18, Daniel). keepAwake asks once while anything
 * holds it, lets go when nothing does, asks again when the page is shown again, and changes nothing where the browser
 * has no wake lock. Every page that plays carries it: the hand pages and the bridge's pages verbatim, the doors by import. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keepAwake } from "../wake-lock.mjs";
import { studyPath } from "../../engine/tests/_carriers.mjs";

function fakeDoc({ api = true, refuse = false } = {}) {
  const log = [], handlers = {}, pending = [];
  const sentinel = () => {
    const on = {};
    const l = { released: false, addEventListener: (n, f) => { on[n] = f; },
      release: () => { if (!l.released) { l.released = true; log.push("release"); on.release && on.release(); } return Promise.resolve(); },
      drop: () => { l.released = true; on.release && on.release(); } };   // the browser letting go by itself
    return l;
  };
  const wakeLock = { request: (kind) => { log.push("request:" + kind); return new Promise((ok, no) => pending.push(() => (refuse ? no(new Error("NotAllowedError")) : ok(sentinel())))); } };
  const doc = { visibilityState: "visible", defaultView: { navigator: api ? { wakeLock } : {} },
    addEventListener: (n, f) => { handlers[n] = f; } };
  const answer = async () => { while (pending.length) pending.shift()(); await new Promise((r) => setTimeout(r)); };
  const show = (state) => { doc.visibilityState = state; handlers.visibilitychange && handlers.visibilitychange(); };
  return { doc, log, answer, show, pending };
}

test("asks once while something plays, lets go when nothing does", async () => {
  const f = fakeDoc(); const awake = keepAwake(f.doc);
  awake("metro", true); awake("metro", true); awake("drone", true);
  assert.deepEqual(f.log, ["request:screen"], "one request, however many things start");
  await f.answer();
  awake("metro", false);
  assert.deepEqual(f.log, ["request:screen"], "the drone still sounds: the screen stays on");
  awake("drone", false);
  assert.deepEqual(f.log, ["request:screen", "release"]);
});

test("stopped while the browser was answering: the lock it hands back is let go", async () => {
  const f = fakeDoc(); const awake = keepAwake(f.doc);
  awake("clock", true); awake("clock", false);
  await f.answer();
  assert.deepEqual(f.log, ["request:screen", "release"]);
});

test("the browser's own release on hide is followed by a new request on show", async () => {
  const f = fakeDoc(); let held = null;
  const req = f.doc.defaultView.navigator.wakeLock.request;
  f.doc.defaultView.navigator.wakeLock.request = (k) => req(k).then((l) => (held = l));
  const awake = keepAwake(f.doc);
  awake("clock", true); await f.answer();
  f.doc.visibilityState = "hidden"; held.drop();
  f.show("visible");
  assert.deepEqual(f.log, ["request:screen", "request:screen"]);
  await f.answer();
  awake("clock", false);
  assert.deepEqual(f.log, ["request:screen", "request:screen", "release"]);
  f.doc.visibilityState = "hidden"; f.show("visible");
  assert.equal(f.log.length, 3, "stopped: showing the page asks nothing");
});

test("hidden when play starts: nothing asked until shown", async () => {
  const f = fakeDoc(); f.doc.visibilityState = "hidden";
  const awake = keepAwake(f.doc);
  awake("clock", true);
  assert.deepEqual(f.log, []);
  f.show("visible");
  assert.deepEqual(f.log, ["request:screen"]);
});

test("a refusal or a browser without the API changes nothing", async () => {
  const f = fakeDoc({ refuse: true }); const awake = keepAwake(f.doc);
  awake("clock", true); await f.answer();
  awake("clock", false); awake("clock", true);
  assert.deepEqual(f.log, ["request:screen", "request:screen"], "refused, then asked again on the next start");
  const g = fakeDoc({ api: false }); const a2 = keepAwake(g.doc);
  assert.doesNotThrow(() => { a2("clock", true); a2("clock", false); });
});

test("every page that plays carries it: hand and bridge pages verbatim, doors through the metronome card", () => {
  for (const slug of ["metronome", "triadetudes", "modes-from-pentatonic-boxes", "tetrad-voice-leading"]) {
    const page = readFileSync(studyPath(slug), "utf8");
    assert.ok(page.includes(String(keepAwake)), `${slug} drifted: tools/wake_lock.py --write, or run its generator`);
    assert.ok(/awake\("[a-z]+", ?/.test(page), `${slug}: carries keepAwake but never holds it`);
  }
  for (const slug of ["multetudes", "tetradetudes"])
    assert.ok(readFileSync(studyPath(slug), "utf8").includes('awake("clock", core.running)'), `${slug}: rebuild the door`);
  assert.ok(readFileSync(new URL("../../site/embed/multetudes/index.html", import.meta.url), "utf8").includes('awake("clock", core.running)'), "the player: rebuild the door");
});
