/* riff-bus.mjs — THE RIFF, said whole, and its undo (RiffRaft Too, Daniel 261217; undo 261225).
 *
 * The riff is one value — tempo, signature, bars, key, changes, tracks and their notes, exactly as the riff engine
 * reads them — and every change to it (a file opened, a note drawn, a take recorded) is said whole on the bus under
 * RIFF. Every view (the roll, the file, the readout, the player) derives what it shows from the last riff said. A view
 * that mounts late hears the current riff at once.
 *
 * THE HISTORY LIVES HERE, beside the value, so undo means the same thing whoever made the change: each change pushes
 * the riff it replaced; a change that continues one already pushed (the second note of a take, a drag still moving)
 * says so with `{ undo: false }` and pushes nothing, so one gesture is one undo.
 *
 * Its own file, not the family bus's: RIFF is only this door's word, and the family's shared files stay byte for byte
 * what every published app was built from.
 */
import { announce, listen } from "./bus.mjs";

export const RIFF = "atetudes:riff";
const LIMIT = 200;

const stateOf = (doc) => (doc.__atetudesRiff ||= { riff: null, undo: [], redo: [] });

/** the riff last said, or null before anything has been */
export const riffOf = (doc) => stateOf(doc).riff;

/** say a new riff. `undo: false` continues the change already on the history instead of starting one */
export function setRiff(doc, riff, { undo = true } = {}) {
  const s = stateOf(doc);
  if (undo && s.riff) { s.undo.push(s.riff); if (s.undo.length > LIMIT) s.undo.shift(); s.redo = []; }
  s.riff = JSON.parse(JSON.stringify(riff));
  announce(doc, RIFF, s.riff);
}

/** step back (or forward) one change; false when there is nothing to step to */
export function undoRiff(doc) {
  const s = stateOf(doc);
  if (!s.undo.length) return false;
  s.redo.push(s.riff); s.riff = s.undo.pop();
  announce(doc, RIFF, s.riff);
  return true;
}
export function redoRiff(doc) {
  const s = stateOf(doc);
  if (!s.redo.length) return false;
  s.undo.push(s.riff); s.riff = s.redo.pop();
  announce(doc, RIFF, s.riff);
  return true;
}
export const canUndo = (doc) => stateOf(doc).undo.length > 0;
export const canRedo = (doc) => stateOf(doc).redo.length > 0;

/** hear every riff said from now on, and the current one at once */
export function listenRiff(doc, fn) {
  const off = listen(doc, RIFF, fn);
  const s = stateOf(doc);
  if (s.riff) fn(JSON.parse(JSON.stringify(s.riff)));
  return off;
}

/* THE DOOR'S CHOICES that more than one card acts on: the track a note goes into (drawn or played), the grid it lands
 * on, and step input (step 3): whether it is on, and its cursor `stepAt` (a fraction of a whole note from the loop's top).
 * Kept beside the riff, said as RIFF_UI, heard at once by a late listener. Not part of the riff: a choice of how to work,
 * so it is never saved in the file. */
export const RIFF_UI = "atetudes:riff-ui";
const uiOf = (doc) => (doc.__atetudesRiffUi ||= { track: 0, grid: "1/8", step: false, stepAt: { n: 0, d: 1 } });
export const riffUi = (doc) => ({ ...uiOf(doc) });
export function setRiffUi(doc, patch) {
  Object.assign(uiOf(doc), patch);
  announce(doc, RIFF_UI, riffUi(doc));
}
export function listenRiffUi(doc, fn) {
  const off = listen(doc, RIFF_UI, fn);
  fn(riffUi(doc));
  return off;
}

/* THE PLAYHEAD: where the loop is, said on every beat while it plays — `{ playing, at, lead, wholeSec }`: the loop
 * position `at` (whole notes) sounds `lead` seconds from now, and a whole note lasts `wholeSec`. Event-shaped. */
export const RIFF_HEAD = "atetudes:riff-head";

/* A SOUND TO WORK ON (Open audio, 2026-12-29): `{ file }`, the file a player picked, or null to open the page empty. The
 * header's buttons say it; the Open audio page hears it. And A RIFF OPENED FROM ELSEWHERE: `{ name, said }`, so the file
 * card starts a new file under that name instead of writing the riff into the one that was open. */
export const RIFF_AUDIO = "atetudes:riff-audio";
export const RIFF_FILE = "atetudes:riff-file";
