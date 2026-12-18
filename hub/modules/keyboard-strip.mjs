/* keyboard-strip.mjs — the reference's keyboard strip.
 *
 * `#kbd` in static/studies/triadetudes/study.html, ported: C2–C6 across a
 * 660-wide viewBox (drawn at the board's full width, as the study draws it),
 * whites then blacks, C labels, and the current chord's notes as coloured dots
 * on their keys — degree-coloured, labelled, the black-key dots outlined in
 * white. The study's KBD geometry constants are used verbatim.
 *
 * WHAT CHANGES AT FOUR VOICES: nothing — a dot per sounding note is the same
 * loop at four. The pedal is drawn too, as the reference draws its bass, when
 * the Harmony panel asks for one.
 */
import { tetradPass } from "../../engine/tetrad-sequence.mjs";
import { alteredDegree } from "../../engine/chord.mjs";
import { CONFIG_CHANGED, STEP_CHANGED, NOTE, listen, announce } from "../bus.mjs";
import { mountMini } from "../mini.mjs";
// the degree palette, stated once (260918, item 2a — was a hand-copied literal here)
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { stageSvg } from "../stage.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
const KBD = { LO: 36, HI: 84, WK: 22, WH: 92, BH: 56, BW: 13 };
const isWhite = (m) => [0, 2, 4, 5, 7, 9, 11].includes(m % 12);

/* a dot's colour is its function in the KEY, its label its role in the CHORD (Daniel, 2026-12-18 — the home neck's rule,
 * 2026-12-17). Until then the colour was read off the role label, i.e. against the chord's root. */
const DEG_FAM = ["R", "2", "3", "4", "5", "6", "7"];

function geom(midi) {
  if (midi < KBD.LO || midi > KBD.HI) return null;
  let wi = 0; for (let m = KBD.LO; m < midi; m++) if (isWhite(m)) wi++;
  return isWhite(midi)
    ? { x: wi * KBD.WK + KBD.WK / 2, y: KBD.WH - 20, r: 7.5, black: false }
    : { x: wi * KBD.WK, y: KBD.BH - 12, r: 6, black: true };
}

export const keyboardStrip = {
  id: "keyboard-strip",
  layer: "surface",
  requires: { material: "tetrad" },
  mount_point: "boards",
  order: 24,
  controls: ["kbd", "kbMini"],

  markup: `
  <span id="kbMini" data-control="kbMini"></span>
  <div class="bh"><span>On the keys</span></div>
  <svg id="kbd" data-control="kbd" viewBox="0 0 660 96" aria-label="keyboard"></svg>
  <!-- the ⓘ (261013): what this card is for and how to use it — the review sheet is the run note -->
  <div class="hint info">This chord on a piano, C2 to C6: the four voicing notes as dots in their degree colours, each labelled, and the root below them when the pedal is on. Click any key to hear it.</div>`,
  styles: `${stageSvg("#kbd", ["midText", "fiveDot"])}#kbd rect{cursor:pointer}
/* right:70px since 261012d — 44 cleared the chevron alone; the save sentence gave this board an ⓘ (right:38) that lay over ⏭ */
#kbMini{position:absolute;top:7px;right:70px;display:flex;gap:4px;z-index:6}
#kbMini button{font:inherit;font-size:11px;padding:2px 8px;border:1px solid var(--line);
  border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink);line-height:1.5}
#kbMini button:hover{border-color:var(--ink)}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    const lock = ctx.door.lock || {};
    const families = Array.isArray(lock.families) && lock.families.length ? lock.families : ["drop2"];
    let cfg = { key: "C", scale: "major", cycle: "fourths", bottom: 0, setIndex: 0, bass: "root" };
    let step = 0, pass = null;
    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };

    const render = () => {
      const svg = byId("kbd"); svg.textContent = "";
      const { LO, HI, WK, WH, BH, BW } = KBD;
      const whites = []; for (let m = LO; m <= HI; m++) if (isWhite(m)) whites.push(m);
      const xOf = {}; whites.forEach((m, i) => xOf[m] = i * WK);
      const act = new Map();
      const s = pass && pass.steps[step];
      if (s) {
        const altered = alteredDegree(cfg.key, cfg.scale), keyFam = (midi) => DEG_FAM[altered(midi).deg];
        s.voicing.notes.forEach((n, k) => act.set(n.midi, { fam: keyFam(n.midi), lab: s.labels[k] }));
        if (cfg.bass !== "none") {
          const low = Math.min(...s.voicing.notes.map((n) => n.midi));
          let bm = low - ((((low - s.chord.root.pc) % 12) + 12) % 12);
          if (bm >= low) bm -= 12; if (bm < 28) bm += 12;
          if (!act.has(bm)) act.set(bm, { fam: keyFam(bm), lab: "R" });
        }
      }
      // a key press SOUNDS (shell parity N5, the triad keyboard's behaviour):
      // the board announces the note and the audio realiser plays it — the
      // board never owns a context, and the dots stay pointer-transparent so
      // the key underneath is always the target
      const press = (midi) => (r) => r.addEventListener("click", () => announce(d, NOTE, { midi }));
      for (const m of whites) {
        press(m)(el("rect", { x: xOf[m], y: 0, width: WK, height: WH, fill: "#fff", stroke: "#D8D8DC", "stroke-width": 0.8 }, svg));
        if (m % 12 === 0) {
          const t = el("text", { x: xOf[m] + WK / 2, y: WH - 4, "text-anchor": "middle", "font-size": "7.5", fill: "#B9B9BF" }, svg);
          t.textContent = "C" + (Math.floor(m / 12) - 1);
        }
        if (act.has(m)) {
          const a = act.get(m), g = geom(m);
          el("circle", { cx: g.x, cy: g.y, r: g.r, fill: FAM_COLOR[a.fam], "data-midi": m, "pointer-events": "none" }, svg);
          const t = el("text", { x: g.x, y: g.y + 3, "text-anchor": "middle", "font-size": "7", fill: FAM_TEXT[a.fam], class: "dot-label" }, svg);
          t.textContent = a.lab;
        }
      }
      for (const m of whites) {
        const nb = m + 1;
        if (nb <= HI && !isWhite(nb)) {
          press(nb)(el("rect", { x: xOf[m] + WK - BW / 2, y: 0, width: BW, height: BH, fill: "#212126" }, svg));
          if (act.has(nb)) {
            const a = act.get(nb), g = geom(nb);
            el("circle", { cx: g.x, cy: g.y, r: g.r, fill: FAM_COLOR[a.fam], stroke: "#fff", "stroke-width": 1.2, "data-midi": nb, "pointer-events": "none" }, svg);
            const t = el("text", { x: g.x, y: g.y + 2.8, "text-anchor": "middle", "font-size": "6", fill: FAM_TEXT[a.fam], class: "dot-label" }, svg);
            t.textContent = a.lab;
          }
        }
      }
    };

    listen(d, CONFIG_CHANGED, (m) => { cfg = { ...cfg, ...m }; step = 0; pass = tetradPass({ families, ...cfg }); render(); });
    listen(d, STEP_CHANGED, (m) => { if (m && m.request !== true && typeof m.index === "number") { step = m.index; render(); } });
    mountMini(ctx, byId("kbMini"));   // ⏮ ▶ ⏹ ⏭ over the keyboard, driving the one clock
    pass = tetradPass({ families, ...cfg }); render();
  },
};
