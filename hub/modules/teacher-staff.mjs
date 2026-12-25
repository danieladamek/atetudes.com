/* teacher-staff.mjs — SUBSTITUTE TEACHER'S STAFF (v1.23, Daniel 2026-12-21: "add the staff and keys views to substitute
 * teacher collapsable of course").
 *
 * The whole chart on a staff, four bars to a row (two on a phone), each chord a stack of noteheads in its degree colors,
 * each with its role, the chord you are on shaded and the one sounding ringed as the chart plays. Guitar is written an
 * octave above where it sounds, the 8 under the clef (the family's rule, as Multetudes' staff writes it). Every chord can
 * be in its own key, so there is no key signature: each note carries its own accidental, spelled by its role in the chord
 * (hub/teacher-view.mjs spellByRole, asserted there). A tap on a chord opens it, as a tap on its card does.
 *
 * Nothing here derives music: the notes, colors, roles and spellings are the board's (hub/teacher-view.mjs TEACHER_VIEW);
 * this card only places them on the lines. Colors read from the page's own --ink and --gray, so the card is right on the
 * dark stage and in the light theme without a stage rule.
 */
import { TEACHER_VIEW, TEACHER_PICK, trButtons, wireTr } from "../teacher-view.mjs";
import { announce, listen } from "../bus.mjs";
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { legendHTML } from "../legend.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const ACC = { "-2": "\u{1D12B}", "-1": "\u266D", 1: "\u266F", 2: "\u{1D12A}" };

export const teacherStaff = {
  id: "teacher-staff",
  layer: "surface",
  requires: { surface: "substitute-teacher" },
  mount_point: "boards",
  order: 20,
  controls: ["tsSvg"],

  markup: `
  <div class="bh" id="tsHead"><span>The chart on the staff</span><span id="tsMode"><i id="tsDot"></i><span id="tsName"></span></span><span id="tsTr" role="group" aria-label="the chart's transport">${trButtons()}</span></div>
  <div class="hint info">Every chord of the chart on the staff, four bars to a row, the chord you are on shaded. Guitar is written an octave above where it sounds (the 8 under the clef). Each chord can be in its own key, so there is no key signature: every note carries its own accidental, spelled by its role in the chord, and wears its degree color in the chord's key. Tap a chord to open it.</div>
  <svg id="tsSvg" data-control="tsSvg" role="group" aria-label="the chart on the staff"></svg>
  <div class="legend" id="tsLegend"></div>`,

  styles: `#tsTr{display:inline-flex;gap:4px;margin-left:auto;flex:none}
#tsTr button{font:inherit;font-size:11px;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink);line-height:1.5;letter-spacing:0}
#tsTr button:hover{border-color:var(--ink)}
#tsTr button:disabled{opacity:.45;cursor:default}
#tsSvg{width:100%;height:auto;display:block}
#tsDot{display:inline-block;width:11px;height:11px;border-radius:50%;align-self:center;flex:0 0 11px}
#tsMode{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;border:1px solid var(--edge);border-radius:8px;background:var(--field,#fff);padding:3px 12px;font-size:14px;font-weight:bold;color:var(--ink);letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;margin-left:10px;min-width:0}
@media (max-width:640px){#tsHead{flex-wrap:wrap;row-gap:6px}#tsMode{order:9;margin-left:0;flex:1 1 100%;box-sizing:border-box}}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    let v = null;
    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const txt = (a, s, p) => { const t = el("text", a, p); t.textContent = s; return t; };

    const render = () => {
      const svg = byId("tsSvg"); svg.textContent = "";
      byId("tsLegend").innerHTML = legendHTML();
      const w = byId("tsLegend").querySelector(".legend-words"); if (w) w.textContent = "color = function against each chord's key";
      if (!v || !v.chords.length) return;
      const narrow = d.defaultView.innerWidth < 640, PER = narrow ? 2 : 4;
      const W = narrow ? 440 : 1290, X0 = 62, BW = (W - X0 - 10) / PER, GAP = 9, R = 8.2;
      const ink = "var(--ink)", gray = "var(--gray)";
      const items = (i) => v.chords[i].items;
      const stepOf = (n) => (n.spelled.oct + 1) * 7 + LETTERS.indexOf(n.spelled.letter);   // WRITTEN an octave above
      const rows = [];
      for (let r = 0; r * PER < v.bars.length; r++) rows.push(v.bars.slice(r * PER, r * PER + PER));
      // each row is as tall as its notes: the names ride above its highest note, the low ledgers fit under the staff
      let y = 6;
      const geo = rows.map((bars) => {
        const steps = bars.flatMap((bar) => bar.flatMap((i) => items(i).flatMap((it) => it.notes.map(stepOf))));
        const hi = Math.max(38, ...steps), lo = Math.min(30, ...steps);
        const above = (hi - 38) * GAP + 46, below = Math.max((30 - lo) * GAP, 34) + 30;
        const TY = y + above; y = TY + GAP * 8 + below;
        return { bars, TY, nameY: TY - (hi - 38) * GAP - 26, bottom: y };
      });
      svg.setAttribute("viewBox", `0 0 ${W} ${y + 4}`);
      for (const { bars, TY, nameY, bottom } of geo) {
        const yOf = (step) => TY + GAP * 8 - (step - (4 * 7 + 2)) * GAP;   // E4 (written) is the bottom line
        const x1 = X0 + bars.length * BW, r0 = geo.indexOf(geo.find((g) => g.TY === TY));
        for (let k = 0; k < 5; k++) el("line", { x1: X0 - 46, y1: TY + k * GAP * 2, x2: x1, y2: TY + k * GAP * 2, style: `stroke:${gray};opacity:.55`, "stroke-width": 1 }, svg);
        txt({ x: X0 - 48, y: TY + GAP * 6.4, "font-size": "46", style: `fill:${ink}` }, "\u{1D11E}", svg);
        txt({ x: X0 - 36, y: TY + GAP * 10.4, "text-anchor": "middle", "font-size": "11", style: `fill:${gray}` }, "8", svg);
        bars.forEach((bar, b) => {
          const bx = X0 + b * BW, barNo = r0 * PER + b + 1;
          el("line", { x1: bx + BW, y1: TY, x2: bx + BW, y2: TY + GAP * 8, style: `stroke:${gray};opacity:.7`, "stroke-width": 1 }, svg);
          if (b === 0) el("line", { x1: bx, y1: TY, x2: bx, y2: TY + GAP * 8, style: `stroke:${gray};opacity:.7`, "stroke-width": 1 }, svg);
          txt({ x: bx + 3, y: nameY - 20, "font-size": "10", style: `fill:${gray}` }, String(barNo), svg);
          const cols = bar.flatMap((i) => items(i).map((it, j) => ({ i, j, it })));
          const CW = BW / cols.length;
          cols.forEach(({ i, j, it }, c) => {
            const cx = bx + CW * (c + 0.5);
            const on = v.running ? v.sounding && v.sounding.i === i && v.sounding.j === j : i === v.cur && j === 0;
            const hit = el("rect", { x: bx + CW * c + 2, y: nameY - 16, width: CW - 4, height: bottom - nameY - 14, rx: 6,
              style: on ? `fill:${ink};opacity:.09;cursor:pointer` : "fill:transparent;cursor:pointer", "data-tsi": i, "data-tsj": j }, svg);
            if (on) hit.setAttribute("data-tson", "true");
            hit.setAttribute("role", "button"); hit.setAttribute("tabindex", "0");
            hit.setAttribute("aria-label", `Chord ${i + 1}, ${it.name}: open it`);
            hit.addEventListener("click", () => announce(d, TEACHER_PICK, { i }));
            hit.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); announce(d, TEACHER_PICK, { i }); } });
            txt({ x: cx, y: nameY, "text-anchor": "middle", "font-size": "15", "font-weight": "bold", style: `fill:${ink};pointer-events:none` }, it.name, svg);
            if (it.key) txt({ x: cx, y: nameY + 13, "text-anchor": "middle", "font-size": "10", style: `fill:${gray};pointer-events:none` }, it.key, svg);
            if (!it.notes.length) { txt({ x: cx, y: TY + GAP * 4.4, "text-anchor": "middle", "font-size": "10", style: `fill:${gray};pointer-events:none` }, "not placed", svg); return; }
            const ns = it.notes.map((n) => ({ ...n, step: stepOf(n) })).sort((a, b) => a.step - b.step);
            const lo = ns[0].step, hi = ns[ns.length - 1].step;
            for (let s2 = 28; s2 >= lo; s2 -= 2) el("line", { x1: cx - 14, y1: yOf(s2), x2: cx + 14, y2: yOf(s2), style: `stroke:${gray};opacity:.7`, "stroke-width": 1, "pointer-events": "none" }, svg);
            for (let s2 = 40; s2 <= hi; s2 += 2) el("line", { x1: cx - 14, y1: yOf(s2), x2: cx + 14, y2: yOf(s2), style: `stroke:${gray};opacity:.7`, "stroke-width": 1, "pointer-events": "none" }, svg);
            // a second (two notes a step apart) sets the upper one to the right, as a chord is written
            let prev = null, side = false;
            for (const n of ns) {
              side = prev && n.step - prev.step === 1 ? !side : false;
              const x = cx + (side ? R * 2 + 1 : 0), yy = yOf(n.step);
              const dot = el("circle", { cx: x, cy: yy, r: R, fill: FAM_COLOR[n.fam], "stroke-width": 1.4, "pointer-events": "none", "data-tsmidi": n.midi, "data-fam": n.fam,
                style: n.fam === "5" ? `stroke:${ink}` : "stroke:none" }, svg);
              dot.setAttribute("role", "img"); dot.setAttribute("aria-label", `${n.spelled.name}, the ${n.label}`);
              txt({ x, y: yy + 3.2, "text-anchor": "middle", "font-size": n.label.length > 2 ? "6.6" : "8.2", "font-weight": "bold", fill: FAM_TEXT[n.fam], "pointer-events": "none" }, n.label, svg);
              if (n.spelled.acc) txt({ x: cx - R - 7, y: yy + 5, "text-anchor": "middle", "font-size": "15", style: `fill:${ink};pointer-events:none`, "data-tsacc": n.spelled.acc }, ACC[n.spelled.acc], svg);
              prev = n;
            }
          });
        });
      }
      const c = v.chords[v.cur], it = c && c.items[0];
      byId("tsName").textContent = it ? `${it.name}${it.mode ? " \u2014 " + it.mode : ""}` : "no chord yet";
      const dt = byId("tsDot"); dt.style.background = it && it.dot ? FAM_COLOR[it.dot] : "transparent"; dt.style.boxShadow = it && it.dot === "5" ? "0 0 0 1.5px var(--ink)" : "";
    };
    const paintTr = wireTr(d, byId("tsTr"), announce);
    listen(d, TEACHER_VIEW, (m) => { v = m; render(); paintTr(m); });
    let narrow = d.defaultView.innerWidth < 640;   // a phone takes two bars to a row
    d.defaultView.addEventListener("resize", () => { const n = d.defaultView.innerWidth < 640; if (n !== narrow) { narrow = n; render(); } });
  },
};
