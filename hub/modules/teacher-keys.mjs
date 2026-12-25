/* teacher-keys.mjs — SUBSTITUTE TEACHER'S KEYS (v1.23, Daniel 2026-12-21: "add the staff and keys views to substitute
 * teacher collapsable of course").
 *
 * The chord you are on (the one sounding, while the chart plays) on a piano, C2 to C6, at sounding pitch: a dot on each
 * key it sounds, in its degree color in the chord's key, wearing its role. A key rings as its note sounds; a click on any
 * key plays it. The geometry is Multetudes' keys card's (C2–C6 across the card's width), drawn here because that card
 * reads Multetudes' own settings.
 *
 * Nothing here derives music: the notes, colors and roles are the board's (hub/teacher-view.mjs TEACHER_VIEW).
 */
import { TEACHER_VIEW, trButtons, wireTr } from "../teacher-view.mjs";
import { NOTE, MIXER, announce, listen } from "../bus.mjs";
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { legendHTML } from "../legend.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
const BLACK = [1, 3, 6, 8, 10];
const mod12 = (x) => ((x % 12) + 12) % 12;
/* C2–C6 holds every note the neck can sound in standard tuning (E2 … the 15th fret of string 1). A retuned string can go
 * under or over it (v1.28): the keyboard then runs on to the white key that holds the CHART's lowest and highest notes, so
 * it is one keyboard for the whole chart and never moves from chord to chord */
const LO0 = 36, HI0 = 84;

export const teacherKeys = {
  id: "teacher-keys",
  layer: "surface",
  requires: { surface: "substitute-teacher" },
  mount_point: "boards",
  order: 22,
  controls: ["tkSvg"],

  markup: `
  <div class="bh" id="tkHead"><span>On the keys</span><span id="tkMode"><i id="tkDot"></i><span id="tkName"></span></span><span id="tkTr" role="group" aria-label="the chart's transport">${trButtons()}</span></div>
  <div class="hint info">The chord you are on, on a piano from C2 to C6, at the pitch the guitar sounds: each note in its degree color in the chord's key, wearing its role in the chord. While the chart plays, the keys follow the chord that is sounding. A key rings as its note sounds; click any key to hear it.</div>
  <div id="tkWrap" tabindex="0" role="region" aria-label="the keyboard, scrolls sideways"><svg id="tkSvg" data-control="tkSvg" viewBox="0 0 1290 132" role="group" aria-label="the chord on the keys"></svg></div>
  <div class="legend" id="tkLegend"></div>`,

  styles: `#tkTr{display:inline-flex;gap:4px;margin-left:auto;flex:none}
#tkTr button{font:inherit;font-size:11px;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink);line-height:1.5;letter-spacing:0}
#tkTr button:hover{border-color:var(--ink)}
#tkTr button:disabled{opacity:.45;cursor:default}
#tkSvg{width:100%;height:auto;display:block}
#tkWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
@media (max-width:640px){#tkSvg{width:860px;max-width:none}}
#tkSvg rect{cursor:pointer}
#tkDot{display:inline-block;width:11px;height:11px;border-radius:50%;align-self:center;flex:0 0 11px}
#tkMode{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;border:1px solid var(--edge);border-radius:8px;background:var(--field,#fff);padding:3px 12px;font-size:14px;font-weight:bold;color:var(--ink);letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;margin-left:10px;min-width:0}
@media (max-width:640px){#tkHead{flex-wrap:wrap;row-gap:6px}#tkMode{order:9;margin-left:0;flex:1 1 100%;box-sizing:border-box}}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    let v = null;
    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const W = 1290 - 40, X0 = 20, Y0 = 6, H = 118;
    let LO = LO0, HI = HI0, whites = [], ww = 0;
    const span = () => {
      const ms = v ? v.chords.flatMap((c) => c.items.flatMap((it) => it.notes.map((n) => n.midi))) : [];
      LO = Math.min(LO0, ...ms); if (BLACK.includes(mod12(LO))) LO -= 1;
      HI = Math.max(HI0, ...ms); if (BLACK.includes(mod12(HI))) HI += 1;
      whites = []; for (let m = LO; m <= HI; m++) if (!BLACK.includes(mod12(m))) whites.push(m);
      ww = W / whites.length;
    };
    const xOf = (m) => { const i = whites.indexOf(m); return i >= 0 ? X0 + i * ww : X0 + whites.filter((w) => w < m).length * ww - ww * 0.3; };
    const spot = (m) => { const black = BLACK.includes(mod12(m)); return [xOf(m) + (black ? ww * 0.3 : ww / 2), black ? Y0 + H * 0.46 : Y0 + H - 24]; };
    const play = (m) => { announce(d, MIXER, { on: true }); announce(d, NOTE, { midi: m, dur: 1.2 }); };

    const shown = () => {   // the chord the keys show: the sounding one while the chart plays, else the one you are on
      if (!v || !v.chords.length) return null;
      const at = v.running && v.sounding ? v.sounding : { i: v.cur, j: 0 };
      const c = v.chords[at.i]; return c ? c.items[at.j] || c.items[0] : null;
    };
    const render = () => {
      const svg = byId("tkSvg"); svg.textContent = ""; span();
      for (const m of whites) {
        const r = el("rect", { x: xOf(m), y: Y0, width: ww - 1.5, height: H, fill: "#FFFFFF", stroke: "#B9B9BF", "stroke-width": 1, rx: 2, "data-tkmidi": m }, svg);
        r.addEventListener("click", () => play(m));
        if (mod12(m) === 0) { const t = el("text", { x: xOf(m) + ww / 2, y: Y0 + H - 6, "text-anchor": "middle", "font-size": "9", fill: "#8A8A94", "pointer-events": "none" }, svg); t.textContent = "C" + (Math.floor(m / 12) - 1); }
      }
      for (let m = LO; m <= HI; m++) if (BLACK.includes(mod12(m))) {
        const r = el("rect", { x: xOf(m), y: Y0, width: ww * 0.6, height: H * 0.62, fill: "#212126", rx: 2, "data-tkmidi": m }, svg);
        r.addEventListener("click", () => play(m));
      }
      const it = shown();
      if (it) for (const n of it.notes) {
        if (n.midi < LO || n.midi > HI) continue;
        const [cx, cy] = spot(n.midi);
        el("circle", { cx, cy, r: 10, fill: FAM_COLOR[n.fam], stroke: "#FFFFFF", "stroke-width": 1.6, "pointer-events": "none", "data-tksel": n.midi, "data-fam": n.fam }, svg);
        const t = el("text", { x: cx, y: cy + 3.4, "text-anchor": "middle", "font-size": n.label.length > 2 ? "7.6" : "9", "font-weight": "bold", fill: FAM_TEXT[n.fam], "pointer-events": "none" }, svg);
        t.textContent = n.label;
      }
      el("g", { id: "tkRings" }, svg);
      // on a phone the keyboard scrolls: bring the chord into view
      const wrap = byId("tkWrap");
      if (it && it.notes.length && wrap.scrollWidth > wrap.clientWidth + 4) {
        // only when a note of it is out of view: the keyboard stays where it is for chords already in sight (v1.27.2)
        const xs = it.notes.map((n) => spot(n.midi)[0]), k = wrap.scrollWidth / 1290, a = Math.min(...xs) * k - 12, z = Math.max(...xs) * k + 12;
        const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
        if (a < wrap.scrollLeft || z > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = Math.max(0, mid * k - wrap.clientWidth / 2);
      }
      byId("tkName").textContent = it ? `${it.name}${it.mode ? " \u2014 " + it.mode : ""}` : "no chord yet";
      const dt = byId("tkDot"); dt.style.background = it && it.dot ? FAM_COLOR[it.dot] : "transparent"; dt.style.boxShadow = it && it.dot === "5" ? "0 0 0 1.5px var(--ink)" : "";
      byId("tkLegend").innerHTML = legendHTML();
      const w = byId("tkLegend").querySelector(".legend-words"); if (w) w.textContent = "color = function against the chord's key";
    };
    // a key rings as its note sounds (the family's pulse: a ring at the drawn key, for a third of a second)
    listen(d, NOTE, (m) => {
      if (!m || !Number.isFinite(m.midi) || m.midi < LO || m.midi > HI) return;
      const g = byId("tkSvg").querySelector("#tkRings"); if (!g) return;
      const [cx, cy] = spot(m.midi);
      const ring = el("circle", { cx, cy, r: 13, fill: "none", stroke: "#73737A", "stroke-width": 2.4, "pointer-events": "none", "data-tkring": m.midi }, g);
      d.defaultView.setTimeout(() => ring.remove(), 320);
    });
    const paintTr = wireTr(d, byId("tkTr"), announce);
    listen(d, TEACHER_VIEW, (m) => { v = m; render(); paintTr(m); });
    render();
  },
};
