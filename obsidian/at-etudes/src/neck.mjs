/* neck.mjs — ONE NECK, AS FEW ELEMENTS AS IT TAKES: the strings and frets are one path; each note is a mark and its number.
 * It draws what it is handed and works nothing out. Marks as the Spec has them (§2.1, §2.6): a circle in the key, a starburst
 * outside it, a hollow dashed ring for a bass note underneath, a small hollow mark for an approach. */
import { FAM_COLOR, FAM_TEXT } from "../../../hub/palette.mjs";
import { starburst } from "../../../hub/marks.mjs";
import { pretty } from "../../../engine/paper.mjs";

const W = 380, X0 = 26, TOP = 13, GAP = 18, R = 8, END = W - 6;
export const glyphs = (s) => pretty(s).replace(/^b(?=\d)/, "♭").replace(/^#(?=\d)/, "♯");
export const inWords = (chord, marks) => `${glyphs(chord.symbol)}: ` + (marks.map((m) => `${m.label ? glyphs(m.label) : "approach"} on string ${m.string}, ${m.fret ? `fret ${m.fret}` : "open"}`).join("; ") || "no notes here");

/** draw into `seat` → the marks' elements by "string/fret", for the player's pulse */
export function drawNeck(seat, chord, { marks, line }, [lo, hi]) {
  const fw = (END - X0) / (hi - lo + 1), y = (s) => TOP + (s - 1) * GAP, x = (f) => (f === 0 ? X0 - 12 : X0 + (f - lo + 0.5) * fw), n = (v) => Math.round(v * 10) / 10;
  const svg = seat.createSvg("svg", { cls: "ae-neck", attr: { viewBox: `0 0 ${W} ${TOP + 5 * GAP + 26}`, role: "img", "aria-label": inWords(chord, marks) } });
  let grid = "";
  for (let f = lo; f <= hi + 1; f++) grid += `M${n(X0 + (f - lo) * fw)} ${TOP}v${5 * GAP}`;
  for (let s = 1; s <= 6; s++) grid += `M${X0} ${y(s)}H${END}`;
  svg.createSvg("path", { cls: "ae-grid", attr: { d: grid } });
  if (lo === 1) svg.createSvg("path", { cls: "ae-nut", attr: { d: `M${X0} ${TOP}v${5 * GAP}` } });
  const text = (cls, tx, ty, t, fill) => { svg.createSvg("text", { cls, attr: { x: n(tx), y: n(ty), ...(fill ? { fill } : {}) } }).textContent = t; };
  for (let f = lo; f <= hi; f++) text("ae-fret", x(f), y(6) + 22, String(f));
  if (line.length > 1) svg.createSvg("polyline", { cls: "ae-line", attr: { points: line.map(([s, f]) => `${n(x(f))},${y(s)}`).join(" ") } });
  const at = new Map();
  for (const m of marks) {
    const cx = n(x(m.fret)), cy = y(m.string), near = /^near/.test(m.kind), hollow = near || m.kind === "under", r = near ? R * 0.6 : m.kind === "passing" ? R * 0.8 : R, c = FAM_COLOR[m.fam];
    const attr = hollow ? { stroke: c } : { fill: c }, cls = `ae-mark ae-${m.kind}${m.fam === "5" ? " ae-five" : ""}`;
    if (/burst$/.test(m.kind)) svg.createSvg("polygon", { cls, attr: { points: starburst(cx, cy, r + 1), ...attr } });
    else svg.createSvg("circle", { cls, attr: { cx, cy, r, ...attr } });
    if (m.label) text(m.label.length > 1 ? "ae-label ae-long" : "ae-label", cx, cy + 3.2, glyphs(m.label), hollow ? undefined : FAM_TEXT[m.fam]);
    at.set(`${m.string}/${m.fret}`, { cx, cy });
  }
  return { svg, at };
}
