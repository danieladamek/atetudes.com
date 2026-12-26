/* riff-focus.mjs — RIFFRAFT TOO'S HALF OF THE FOCUS JOURNAL (Daniel 261226: "be piped out to a focus journal as well").
 *
 * The journal is the family's one journal; this module says what a riff is to it, the way every app does through the
 * focus seam: the riff as a snapshot (the whole page's settings, the riff among them, as the notepad files them), a name
 * and a paragraph read off the riff, and the cards a journal may show live — the roll and the Play bar. The Focus button
 * sits at the end of the notepad's row, where every app keeps it.
 *
 * A riff opens in a journal as its own app in a frame once the journal lists RiffRaft Too among its guests and the door is
 * published (docs/riffraft-door.md §5, step 5). A riff is not sent in a link: it can be long, and the file is its channel.
 */
import { etudeRecord } from "../etude-record.mjs";
import { notesOf } from "../notes-record.mjs";
import { focusSeam } from "../focus-seam.mjs";
import { announce, CLOCK } from "../bus.mjs";
import { readRiff, describeRiff } from "../../engine/riff.mjs";

export const riffFocus = {
  id: "riff-focus",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "hidden",
  controls: [],
  markup: ``,
  styles: ``,
  mount(ctx) {
    const d = ctx.doc, win = d.defaultView, record = etudeRecord(d);
    if (!win || typeof win.queueMicrotask !== "function" || !d.head) return;   // a headless parse
    const riffOfData = (c) => { const r = c && typeof c.riff === "string" ? readRiff(c.riff) : null; return r && !r.error ? r.riff : null; };
    const at = (id, box) => () => { const n = ctx.byId(id); return n ? n.closest(box) : null; };
    win.queueMicrotask(() => focusSeam({ doc: d, app: ctx.door.id, v: 1, title: ctx.door.present.title,
      snapshot: () => record.snapshot(), apply: (data) => record.restore(data), stop: () => announce(d, CLOCK, { run: false }),
      name: (c) => { const r = riffOfData(c); return r ? `A riff${r.key ? ` in ${r.key}` : ""}, ${r.bars} bar${r.bars === 1 ? "" : "s"}` : "A riff"; },
      say: (c) => { const r = riffOfData(c); return r ? `A riff: ${describeRiff(r)}.` : "An empty riff."; },
      link: () => null,
      cards: [{ id: "roll", title: "The roll", hint: "the riff's notes, under its chords", chosen: true, find: at("rfRoll", ".card") },
        { id: "play", title: "Play and record", hint: "the transport", chosen: true, find: at("rfPlayBtn", ".card") }],
      bury: ["header", "footer"], notes: () => notesOf(d).read() }));
  },
};
