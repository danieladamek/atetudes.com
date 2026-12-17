/* focus-door.mjs — THE focus BUTTON ON A DOOR WITHOUT A JOURNAL OF ITS OWN (261217): tetradetudes' half of
 * hub/focus-seam.mjs. The journal is Multetudes'; this door says what its étude is, in a sentence or two read off its own
 * settings, and which of its cards a journal may show. Nothing here is music: the chords are the door's. */
import { etudeRecord } from "../etude-record.mjs";
import { notesOf } from "../notes-record.mjs";
import { focusSeam } from "../focus-seam.mjs";
import { announce, CLOCK } from "../bus.mjs";
import { fromFragment } from "../../engine/etude-link.mjs";

const SCALE = { major: "major", harm: "harmonic minor", mel: "melodic minor" };
const WAY = { scale: "up the scale", thirds: "around a cycle of thirds", fourths: "around a cycle of fourths", fifths: "around a cycle of fifths", sixths: "around a cycle of sixths" };
const FAMILY = { close: "close", drop2: "drop-2", drop3: "drop-3" };
const pretty = (k) => String(k || "").replace("b", "♭").replace("#", "♯");

export const focusDoor = {
  id: "focus-door",
  layer: "surface",
  requires: { material: "tetrad" },
  mount_point: "hidden",
  controls: [],
  markup: ``,
  styles: ``,
  mount(ctx) {
    const d = ctx.doc, win = d.defaultView, record = etudeRecord(d);
    if (!win || typeof win.queueMicrotask !== "function" || !d.head) return;   // a headless parse
    const at = (id, box) => () => { const n = ctx.byId(id); return n ? n.closest(box) : null; };
    const key = (c) => `${pretty(c.key)} ${SCALE[c.scale] || c.scale || ""}`.trim();
    win.queueMicrotask(() => focusSeam({ doc: d, app: ctx.door.id, v: 2, title: ctx.door.present.title,
      snapshot: () => record.snapshot(), apply: (data) => record.restore(data), stop: () => announce(d, CLOCK, { run: false }),
      name: (c) => `${key(c)} in four voices`,
      say: (c) => `This étude moves four-note chords ${WAY[c.cycle] || "through their changes"} in ${key(c)}, each to the next by the smallest moves. ` +
        `The chords are ${(c.families || []).map((f) => FAMILY[f] || f).join(" and ") || "four-note"} voicings${Array.isArray(c.strings) && c.strings.length ? ` on strings ${[...c.strings].sort((a, b) => b - a).join(", ").replace(/, (\d)$/, " and $1")}` : ""}. ` +
        `It is set at ${c.bpm} beats a minute in ${c.meter}/4.`,
      cards: [{ id: "neck", title: "On the neck", hint: "the fretboard", chosen: true, find: at("fretSvg", ".board") },
        { id: "chords", title: "The chords", hint: "the changes, bar by bar, with play", chosen: true, find: at("tlBars", ".board,.strip,.card") },
        { id: "staff", title: "End to end", hint: "the étude on the staff", find: at("score", ".board") },
        { id: "keys", title: "On the keys", hint: "the same notes at the keyboard", find: at("kbd", ".board") },
        { id: "metronome", title: "Metronome", hint: "the click", find: at("metroBtn", ".card") }],
      bury: ["header", "footer"], read: fromFragment, notes: () => notesOf(d).read() }));
  },
};
