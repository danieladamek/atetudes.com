/* riff-roll.mjs — THE ROLL: the riff's notes on a time-by-pitch grid (RiffRaft door, step 1, Daniel 261217 —
 * docs/riffraft-door.md §5). Step 1 draws; editing, recording and playback arrive in step 2.
 *
 * A VIEW OF THE RIFF (rule 10): everything drawn is derived from the announced riff (RIFF) — the bars and beats from
 * its time signature and loop length, the pitch range from its notes, each note's box from its bar, beat and duration
 * (engine/midi-loop.mjs startOf). Nothing is kept here that the riff does not say.
 *
 * LOOK (Spec §2.1, the family redesign brief §3.1): the furniture — rows, the black-key bands, beat and bar lines — is
 * in the grays; the notes are ink until step 4 gives them their degree colour against the riff's key. No hue is spent
 * on a track: tracks are told apart by name and order.
 */
import { notesOf, startOf, fracValue, nameOf } from "../../engine/midi-loop.mjs";
import { RIFF, listen } from "../bus.mjs";

const SVG = "http://www.w3.org/2000/svg";
const BLACK = new Set([1, 3, 6, 8, 10]);
const ROW = 11, GUTTER = 34, MIN_BAR_W = 150;

/** the rows to draw: the notes' span plus a margin, never less than two octaves, centred on middle C when empty */
export function rollRange(riff) {
  const all = riff.tracks.flatMap(notesOf).map((n) => n.midi);
  let lo = all.length ? Math.min(...all) - 3 : 48, hi = all.length ? Math.max(...all) + 3 : 72;
  while (hi - lo < 24) { lo -= 1; hi += 1; }
  return { lo: Math.max(0, lo), hi: Math.min(127, hi) };
}

export const riffRoll = {
  id: "riff-roll",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "boards",
  order: 10,
  controls: ["rfRoll", "rfTracks"],

  markup: `
  <div class="bh"><span>Roll</span></div>
  <div class="rf-tracks" id="rfTracks" data-control="rfTracks"></div>
  <div class="rf-rollwrap" tabindex="0" role="region" aria-label="the roll; scroll sideways for later bars"><svg id="rfRoll" data-control="rfRoll" role="img" aria-label="the riff's notes"></svg></div>
  <div class="hint info">The riff's notes, left to right in time and low to high in pitch. Thin lines are beats, darker lines are bars, and the gray bands are the black keys. Each box is a note, labelled with its pitch. Tracks are listed above in order. Editing in the roll, recording and playback come next; for now, change the riff in its file.</div>`,

  styles: `
.rf-tracks{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--gray);margin:2px 2px 8px}
.rf-tracks b{color:var(--ink);font-weight:600}
.rf-rollwrap{overflow-x:auto;border:1px solid var(--edge);border-radius:8px;background:#fff}
#rfRoll{display:block}
#rfRoll .rf-k{fill:var(--edge);opacity:.55}
#rfRoll .rf-beat{stroke:var(--edge);stroke-width:1}
#rfRoll .rf-bar{stroke:var(--line);stroke-width:1.5}
#rfRoll .rf-lab{font-size:9px;fill:var(--gray)}
`,

  mount(ctx) {
    const d = ctx.doc, svg = ctx.byId("rfRoll"), tracks = ctx.byId("rfTracks");
    const el = (tag, attrs, parent) => {
      const e = d.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      parent.appendChild(e);
      return e;
    };
    let last = null;
    const draw = (riff) => {
      if (!riff || !riff.tracks) return;
      last = riff;
      /* the bars share the board's width, never narrower than MIN_BAR_W (then the roll scrolls sideways) */
      const avail = (svg.parentNode.clientWidth || 0) - 2;
      const BAR_W = Math.max(MIN_BAR_W, (avail - GUTTER) / riff.bars);
      const { lo, hi } = rollRange(riff);
      const rows = hi - lo + 1, barWhole = riff.sig.n / riff.sig.d;
      const W = GUTTER + riff.bars * BAR_W, H = rows * ROW;
      const x = (whole) => GUTTER + (whole / barWhole) * BAR_W;
      const y = (midi) => (hi - midi) * ROW;
      svg.textContent = "";
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      for (let m = lo; m <= hi; m++) {
        if (BLACK.has(m % 12)) el("rect", { class: "rf-k", x: GUTTER, y: y(m), width: W - GUTTER, height: ROW }, svg);
        if (m % 12 === 0) el("text", { class: "rf-lab", x: 3, y: y(m) + ROW - 2 }, svg).textContent = nameOf(m);
      }
      for (let b = 0; b < riff.bars; b++)
        for (let k = 0; k < riff.sig.n; k++)
          el("line", { class: k === 0 ? "rf-bar" : "rf-beat", x1: x(b * barWhole + k / riff.sig.d), x2: x(b * barWhole + k / riff.sig.d), y1: 0, y2: H }, svg);
      el("line", { class: "rf-bar", x1: W - 0.75, x2: W - 0.75, y1: 0, y2: H }, svg);
      for (const t of riff.tracks)
        for (const n of notesOf(t)) {
          const x0 = x(startOf(n, riff.sig)), w = Math.max(3, x(startOf(n, riff.sig) + fracValue(n.dur)) - x0 - 1);
          /* a note's look is written on the note (the door gate holds every CSS rule to something on the page, and an empty
           * riff has no notes): ink box, white label */
          el("rect", { class: "rf-n", style: "fill:var(--ink)", x: x0, y: y(n.midi) + 1, width: w, height: ROW - 2, rx: 2, "data-pitch": n.pitch }, svg);
          if (w > 22) el("text", { class: "rf-nl", style: "font-size:8.5px;fill:#fff", x: x0 + 3, y: y(n.midi) + ROW - 3 }, svg).textContent = n.pitch;
        }
      tracks.textContent = "";
      riff.tracks.forEach((t, i) => {
        const s = d.createElement("span");
        const b = d.createElement("b"); b.textContent = `${i + 1} · ${t.inst}`;
        s.append(b, ` ${notesOf(t).length} note${notesOf(t).length === 1 ? "" : "s"}`);
        tracks.appendChild(s);
      });
    };
    listen(d, RIFF, draw);
    d.defaultView.addEventListener("resize", () => draw(last));
  },
};
