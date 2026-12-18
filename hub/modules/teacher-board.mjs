/* teacher-board.mjs — SUBSTITUTE TEACHER'S BOARD: one chord, built on the neck (build step 2; plan docs/substitute-teacher.md §1).
 *
 * The flow, each step answered on the neck:
 *   1 CHORD   a root and a character; the neck lights every tone of the triad, read against the root (R, 3, 5).
 *   2 PLACE   tap a lit note; the grips through it that a hand can reach (engine/grips.mjs: four frets, a fifth only when
 *             "Allow a stretch" is on — Daniel's "exceptions on request") are offered, each read back: strings, inversion.
 *   3 KEY     every key that holds the chord (engine/key-finder.mjs: major, harmonic and melodic minor, whole tone and
 *             the diminished scales), with its numeral and the mode the chord's root makes there. Choosing one draws
 *             that scale, faint, in a box around the grip.
 *   4 COLOUR  tap a faint note to bring it in, tap it again to take it out. The chord is renamed by reading its notes
 *             back (nameStack), and the list of keys narrows. Two notes on one string are allowed: the board says once,
 *             in plain grey, that this is an arpeggio, and Play arpeggiates.
 *
 * COLOUR (Daniel 261218, rulings 3 and round-2 1). The number on a dot is always its role in the chord. Its colour reads
 * against the chord's root while the chord is being built; once a key is chosen, the colour WAITS — it changes to the
 * key's reading only when you tap Key — and while it waits a neutral flag says so. Never a degree colour as a signal:
 * the flag is grey type.
 *
 * WHAT IS STORED (relative-state doctrine, charter §7). The file keeps the CHOICES: root, character, the tapped note,
 * the grip's strings, the tones brought in, the key. The grip's notes, the name, the keys and the mode are derived again
 * on open, and a choice that no longer derives (a hand-edited file) is dropped and named, never trusted.
 *
 * Nothing here places a note: every note on the neck comes from the engine's grips, the key's pitch classes, or a tap.
 */
import { parseChord, pcOf } from "../../engine/chord.mjs";
import { OPEN_MIDI } from "../../engine/field.mjs";
import { gripsThrough, NFRETS, REACH } from "../../engine/grips.mjs";
import { keysHolding, readAgainst, readIn, nameStack } from "../../engine/key-finder.mjs";
import { parseAtchart, serializeAtchart, writeApp, readApp } from "../../engine/atchart.mjs";
import { NOTE, MIXER, announce } from "../bus.mjs";
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { fieldDimmer } from "../field-dimmer.mjs";
import { stageSvg, STAGE } from "../stage.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
const APP_ID = "substitute-teacher";
const mod12 = (x) => ((x % 12) + 12) % 12;

/** the twelve roots, spelled as the plan's mockups spell them */
export const ROOTS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
/** the six characters of plan §1, each a chord.mjs suffix (parseChord is the one vocabulary) */
export const CHARACTERS = [
  { id: "maj", label: "major", suffix: "" },
  { id: "min", label: "minor", suffix: "m" },
  { id: "dim", label: "diminished", suffix: "dim" },
  { id: "aug", label: "augmented", suffix: "aug" },
  { id: "sus2", label: "sus2", suffix: "sus2" },
  { id: "sus4", label: "sus4", suffix: "sus4" },
];
const INV = ["root position", "1st inversion", "2nd inversion", "3rd inversion"];

/** a spelled name in the family's glyphs: Bb → B♭, F# → F♯ */
export const glyph = (name) => name[0] + name.slice(1).replace(/bb/g, "𝄫").replace(/##/g, "𝄪").replace(/b/g, "♭").replace(/#/g, "♯");

/**
 * roleLabel(rootPc, pc, pcs, entry) → the number a dot wears: its role in the chord. Read on the mode's ladder when a
 * key is chosen (so B♭ Lydian's E is ♯4), else on the major ladder; a second, fourth or sixth above a chord that has
 * its third (or its seventh, for the sixth) is named as the extension it is: 9, 11, 13.
 */
export function roleLabel(rootPc, pc, pcs, entry = null) {
  const r = entry ? readIn(entry, pc, "chord") : readAgainst(rootPc, pc);
  const ivs = new Set(pcs.map((p) => mod12(p - rootPc)));
  const third = ivs.has(3) || ivs.has(4), seventh = ivs.has(10) || ivs.has(11);
  const acc = r.label.replace(/\d+$/, "");
  if (r.step === 1 && third) return acc + "9";
  if (r.step === 3 && third) return acc + "11";
  if (r.step === 5 && seventh && !(ivs.has(9) && !ivs.has(10) && !ivs.has(11))) return acc + "13";
  return r.label;
}

export const teacherBoard = {
  id: "teacher-board",
  layer: "surface",
  requires: { surface: "substitute-teacher" },
  mount_point: "boards",
  order: 10,
  controls: ["tchRoot", "tchChar", "tchStretch", "tchNeck", "tchGrips", "tchKeys", "tchColour", "tchPlay", "tchSave", "tchOpen", "tchReset"],

  markup: `
  <div class="bh"><span>One chord</span></div>
  <div class="tchRow">
    <div><label for="tchRoot">Root</label><select id="tchRoot" data-control="tchRoot"></select></div>
    <div><label for="tchChar">Character</label><select id="tchChar" data-control="tchChar"></select></div>
    <label class="chk tchStretch"><input type="checkbox" id="tchStretch" data-control="tchStretch"> Allow a stretch (five frets)</label>
    <div class="tchFile">
      <button id="tchSave" data-control="tchSave" type="button">Save</button>
      <button id="tchOpen" data-control="tchOpen" type="button">Open…</button>
      <input id="tchFileIn" type="file" hidden>
    </div>
  </div>
  <div class="tchHead">
    <span id="tchName"></span>
    <span id="tchRoman"></span>
    <span id="tchMode"></span>
    <span class="transport tchTr">
      <button id="tchPlay" data-control="tchPlay" class="primary" type="button">Play</button>
      <button id="tchReset" data-control="tchReset" type="button">Re-place</button>
    </span>
  </div>
  <div id="tchStep"></div>
  <div id="tchNeckWrap"><svg id="tchNeck" data-control="tchNeck" role="group" aria-label="the neck"></svg></div>
  <div id="tchFlag"></div>
  <div id="tchColour" data-control="tchColour" role="group" aria-label="Colour reads against">
    <span>Colour reads against</span>
    <button type="button" data-colour="chord" id="tchByChord">the chord</button>
    <button type="button" data-colour="key" id="tchByKey">the key</button>
  </div>
  <div id="tchGrips" data-control="tchGrips"></div>
  <div id="tchKeys" data-control="tchKeys"></div>
  <div id="tchSays"></div>
  <div class="hint info">Pick a root and a character, then tap any lit note: the grips through it that a hand can reach are offered. Choose one, then a key. Every key that holds the chord is listed with the mode its root makes there; ▶ plays the chord and then that mode. Tap the key's faint notes to add them: the chord is renamed from its notes, and only the keys that still hold it stay. Colours read against the chord's root until you switch them to the key. Save writes the chord to a chart file (the family's atchart format); Open reads one back.</div>`,

  styles: `
.tchRow{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:flex-end;margin-bottom:8px}
.tchRow>div{flex:0 1 auto}
.tchStretch{margin:0 0 6px}
.tchFile{margin-left:auto;display:flex;gap:6px}
.tchFile button,#tchColour button,#tchGrips button,#tchKeys button{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.tchHead{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:10px 0 2px}
#tchName{font-size:24px;font-weight:bold;color:var(--ink)}
#tchRoman{font-size:16px;color:var(--ink)}
#tchMode{font-size:14px;color:var(--gray)}
.tchTr{margin-left:auto}
#tchStep{font-size:13px;color:var(--gray);margin:2px 0 6px}
#tchNeckWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
#tchNeck{width:100%;min-width:720px;height:auto;display:block}
#tchNeck [data-tap]{cursor:pointer}
#tchFlag{font-size:12.5px;color:var(--gray);min-height:1em;margin:4px 0}
#tchColour{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--gray);margin:2px 0 8px}
#tchColour button[aria-pressed="true"],#tchGrips button[aria-pressed="true"],#tchKeys>div[data-on="true"]>button:first-child{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
#tchGrips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
#tchGrips button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}
#tchGrips small{color:var(--gray);font-size:11.5px}
#tchKeys{display:flex;flex-direction:column;gap:2px;margin:6px 0}
#tchKeys>div{display:grid;grid-template-columns:minmax(150px,1.3fr) 54px minmax(150px,1.4fr) auto 40px;gap:4px 10px;align-items:center;padding:3px 0;border-top:1px solid var(--edge)}
#tchKeys>div>button:first-child{text-align:left;font-weight:bold;border-color:transparent;background:transparent}
#tchKeys>div>span:nth-child(3){color:var(--gray);font-size:13px}
#tchKeys svg{display:block;max-width:100%;height:auto}
#tchSays{font-size:12.5px;color:var(--gray);margin-top:6px;line-height:1.45}
@media (max-width:600px){#tchKeys>div{grid-template-columns:1fr auto 44px}#tchKeys>div>span:nth-child(3),#tchKeys svg{grid-column:1/-1}#tchKeys>div>button:last-child{grid-column:3;grid-row:1}.tchFile{margin-left:0}}
${STAGE} #tchKeys rect[data-fam="5"]{stroke:#FFFFFF;stroke-width:1.5px}
${STAGE} #tchNeck rect[stroke-dasharray]{stroke:#C6C6CD}
${STAGE} #tchNeck circle[data-back]{fill:#0B0B0E}
${stageSvg("#tchNeck", ["inkLine", "grayLine", "grayText", "midLine", "inlay", "fiveDot"])}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId, view = d.defaultView;
    fieldDimmer(d, byId("tchNeckWrap"));
    byId("tchFileIn").setAttribute("accept", ".md,.atchart.md,text/markdown,text/plain");
    const opens = OPEN_MIDI;   // the default tuning: this door offers no tuning control yet

    /* THE CHOICES — the whole of the state; everything shown is derived from these */
    let st = { root: "Bb", character: "maj", anchor: null, set: null, added: [], key: null, colour: "chord", stretch: false };
    let note = "";   // a line about the last open, when something in a file was not applied

    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const opt = (sel, value, text, on) => { const o = d.createElement("option"); o.value = value; o.textContent = text; if (on) o.selected = true; sel.appendChild(o); };
    const h = (tag, cls, text) => { const e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

    /* ---------------- derivations ---------------- */
    const triad = () => parseChord(st.root + CHARACTERS.find((c) => c.id === st.character).suffix);
    const rootPc = () => pcOf(st.root);
    const grips = () => (st.anchor ? gripsThrough(triad(), st.anchor, { stretch: st.stretch, opens }) : []);
    const grip = () => (st.set ? grips().find((g) => g.set.join() === st.set.join()) || null : null);
    const notesNow = () => {
      const g = grip(); if (!g) return [];
      return [...g.notes.map((n) => ({ ...n, from: "grip" })), ...st.added.map((a) => ({ string: a.string, fret: a.fret, midi: opens[a.string] + a.fret, from: "added" }))]
        .sort((a, b) => a.midi - b.midi);
    };
    const pcsNow = () => { const ns = notesNow(); return ns.length ? [...new Set(ns.map((n) => mod12(n.midi)))] : [...new Set(triad().pcs.map(mod12))]; };
    /** the stack as the key finder reads a chord: its root, its pitch classes, its intervals */
    const stack = () => {
      const pcs = pcsNow(), r = triad().root;
      return { root: r, pcs, intervals: pcs.map((p) => mod12(p - r.pc)), symbol: name() };
    };
    const name = () => {
      const ns = notesNow();
      if (!ns.length) return triad().symbol;
      return nameStack(st.root, pcsNow(), mod12(ns[0].midi));
    };
    const keys = () => keysHolding(stack());
    const entry = () => (st.key ? keys().find((k) => k.tonic === st.key.tonic && k.scale === st.key.scale) || null : null);
    const twoOnAString = () => { const ns = notesNow(); return ns.some((n, i) => ns.findIndex((m) => m.string === n.string) !== i); };
    /** the dot's colour family: against the chord root, or (once switched) the key's tonic */
    const famOf = (pc) => {
      const e = entry();
      if (e && st.colour === "key") return readIn(e, pc, "key").fam;
      return (e ? readIn(e, pc, "chord") : readAgainst(rootPc(), pc)).fam;
    };
    const labelOf = (pc) => roleLabel(rootPc(), pc, pcsNow(), entry());

    /* ---------------- the neck ---------------- */
    const G = { X0: 40, FW: 46, Y0: 22, SG: 26, R: 11.5, r: 9 };
    const fx = (f) => (f === 0 ? G.X0 - 16 : G.X0 + (f - 0.5) * G.FW);
    const sy = (s) => G.Y0 + (s - 1) * G.SG;

    const dot = (svg, n, { faint = false, tap = null, ring = false } = {}) => {
      const pc = mod12(opens[n.string] + n.fret), fam = famOf(pc), lab = labelOf(pc);
      const g = el("g", { "data-str": String(n.string), "data-fret": String(n.fret), "data-fam": fam, "data-lab": lab }, svg);
      if (tap) { g.setAttribute("data-tap", tap); g.setAttribute("role", "button"); g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", `${lab} on string ${n.string}, fret ${n.fret}`); }
      const r = faint ? G.r : G.R;
      if (faint) el("circle", { cx: fx(n.fret), cy: sy(n.string), r, fill: "#FFFFFF", "data-back": "" }, g);   // opaque under the faint dot
      const c = el("circle", { cx: fx(n.fret), cy: sy(n.string), r, fill: FAM_COLOR[fam] }, g);
      if (faint) c.setAttribute("fill-opacity", "0.4");
      const t = el("text", { x: fx(n.fret), y: sy(n.string) + (faint ? 3.2 : 3.8), "text-anchor": "middle", "font-size": faint ? "8.5" : lab.length > 2 ? "9" : "10.5",
        "font-weight": "bold", fill: FAM_TEXT[fam], class: "dot-lab" }, g);
      if (faint) t.setAttribute("fill-opacity", "0.75");
      t.textContent = lab;
      if (ring) el("circle", { cx: fx(n.fret), cy: sy(n.string), r: G.R + 4, fill: "none", "stroke-width": "2", style: "stroke:var(--ink)" }, g);   // the neutral ring (Spec §2.3), in the page's ink
      return g;
    };

    const drawNeck = () => {
      const svg = byId("tchNeck"); svg.textContent = "";
      const W = G.X0 + G.FW * NFRETS + 12, H = sy(6) + 34;
      // at a phone's width, once a grip is chosen, the neck is a window of six frets around it (as Chromatetudes' is);
      // before that the whole neck scrolls sideways, so any note can be tapped
      const g0 = grip(), narrow = !!(view.matchMedia && view.matchMedia("(max-width: 600px)").matches);
      if (narrow && g0) {
        const fr = g0.notes.map((n) => n.fret), lo = Math.max(0, Math.min(NFRETS - 5, Math.min(...fr) - 1));
        const x0 = lo === 0 ? 0 : G.X0 + (lo - 1) * G.FW - 6, x1 = G.X0 + (lo + 5) * G.FW + 6;
        svg.setAttribute("viewBox", `${x0} 0 ${x1 - x0} ${H}`);
        svg.style.minWidth = "0";
      } else { svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.minWidth = ""; }
      for (const f of [3, 5, 7, 9, 15]) el("circle", { cx: fx(f), cy: (sy(3) + sy(4)) / 2, r: 3.5, fill: "#D8D8DC" }, svg);
      for (const k of [2, 4]) el("circle", { cx: fx(12), cy: (sy(k) + sy(k + 1)) / 2, r: 3.5, fill: "#D8D8DC" }, svg);
      for (let f = 0; f <= NFRETS; f++)
        el("line", { x1: G.X0 + f * G.FW, y1: sy(1), x2: G.X0 + f * G.FW, y2: sy(6), stroke: f === 0 ? "#212126" : "#B9B9BF", "stroke-width": f === 0 ? 4 : 1 }, svg);
      for (let s = 1; s <= 6; s++)
        el("line", { x1: G.X0, y1: sy(s), x2: G.X0 + NFRETS * G.FW, y2: sy(s), stroke: "#73737A", "stroke-width": (0.8 + s * 0.22).toFixed(2) }, svg);
      for (const f of [3, 5, 7, 9, 12, 15]) {
        const t = el("text", { x: fx(f), y: sy(6) + 28, "text-anchor": "middle", "font-size": "10.5", fill: "#73737A" }, svg);
        t.textContent = String(f);
      }
      const g = grip(), tones = new Set(triad().pcs.map(mod12));
      if (!g) {
        // steps 1–2: every tone of the triad, everywhere; the tapped one (if any) ringed while its grips are chosen
        for (let s = 1; s <= 6; s++) for (let f = 0; f <= NFRETS; f++)
          if (tones.has(mod12(opens[s] + f)))
            dot(svg, { string: s, fret: f }, { tap: "anchor", ring: !!(st.anchor && st.anchor.string === s && st.anchor.fret === f) });
        return;
      }
      // steps 3–4: the grip and the tones brought in; with a key, its scale faint in a box around the grip
      const ns = notesNow(), at = new Set(ns.map((n) => `${n.string}/${n.fret}`));
      const e = entry();
      if (e) {
        const fr = g.notes.map((n) => n.fret), lo = Math.max(0, Math.min(...fr) - 1), hi = Math.min(NFRETS, Math.max(...fr) + 1);
        const x0 = lo === 0 ? fx(0) - 14 : G.X0 + (lo - 1) * G.FW + 2, x1 = G.X0 + hi * G.FW - 2;
        el("rect", { x: x0, y: sy(1) - 16, width: x1 - x0, height: sy(6) - sy(1) + 32, rx: 9, fill: "none", stroke: "#73737A", "stroke-width": "1.6", "stroke-dasharray": "7 5" }, svg);
        const inKey = new Set(e.pcs);
        const faint = el("g", { "data-nct": "", style: "opacity:var(--nct,1);transition:opacity .15s" }, svg);
        for (let s = 1; s <= 6; s++) for (let f = lo; f <= hi; f++)
          if (inKey.has(mod12(opens[s] + f)) && !at.has(`${s}/${f}`)) dot(faint, { string: s, fret: f }, { faint: true, tap: "add" });
      }
      for (const n of ns) dot(svg, n, { tap: n.from === "added" ? "remove" : "sound" });
    };

    /* ---------------- the panels ---------------- */
    const fill = () => {
      const sr = byId("tchRoot"); sr.textContent = "";
      for (const r of ROOTS) opt(sr, r, glyph(r), r === st.root);
      const sc = byId("tchChar"); sc.textContent = "";
      for (const c of CHARACTERS) opt(sc, c.id, c.label, c.id === st.character);
      byId("tchStretch").checked = st.stretch;
    };

    /** the mode as a row of degree chips: a picture (an svg with the degrees as its name), like every degree mark */
    const chipRow = (e) => {
      const labs = e.modeIvs.map((iv) => readAgainst(0, iv, e.kind === "seven" ? e.modeIvs : null));
      const CW = 26, GAP = 3, svg = el("svg", { viewBox: `0 0 ${labs.length * (CW + GAP)} 20`, width: String(labs.length * (CW + GAP)), height: "20",
        role: "img", "aria-label": labs.map((r) => r.label).join(" ") });
      labs.forEach((r, i) => {
        el("rect", { x: i * (CW + GAP) + 0.75, y: 0.75, width: CW - 1.5, height: 18.5, rx: 4, fill: FAM_COLOR[r.fam], "data-fam": r.fam }, svg);
        const t = el("text", { x: i * (CW + GAP) + CW / 2, y: 14, "text-anchor": "middle", "font-size": "11.5", "font-weight": "bold", fill: FAM_TEXT[r.fam], class: "chip-lab" }, svg);
        t.textContent = r.label;
      });
      return svg;
    };

    const render = () => {
      fill();
      const g = grip(), e = entry(), ns = notesNow();
      const nm = name();
      byId("tchName").textContent = glyph(nm || triad().symbol);
      byId("tchRoman").textContent = e ? (e.roman || e.degreeName || "") : "";
      byId("tchMode").textContent = e ? `${glyph(e.mode)} · in ${glyph(e.keyName)}` : "";
      byId("tchPlay").textContent = twoOnAString() ? "Arpeggiate" : "Play";
      byId("tchPlay").disabled = !g;
      byId("tchReset").disabled = !st.anchor;
      byId("tchStep").textContent = !st.anchor ? `1 · Tap any lit note to build ${glyph(triad().symbol)} there.`
        : !g ? `2 · Choose a grip through string ${st.anchor.string}, fret ${st.anchor.fret}.`
        : !e ? "3 · Choose a key: every key that holds the chord is listed."
        : "4 · Tap the key's faint notes to bring them in or out.";
      // the flag (ruling, round 2): the colour waits for a tap, and says so while it waits
      byId("tchFlag").textContent = e && st.colour === "chord"
        ? `Colours still read against ${glyph(st.root)} (the chord). Tap “the key” to read them in ${glyph(e.keyName)}.` : "";
      byId("tchColour").style.display = e ? "" : "none";
      byId("tchByChord").setAttribute("aria-pressed", String(st.colour === "chord"));
      byId("tchByKey").setAttribute("aria-pressed", String(st.colour === "key"));

      // grips (step 2, and kept in view after so the choice can change)
      const gb = byId("tchGrips"); gb.textContent = "";
      if (st.anchor) {
        const list = grips();
        if (!list.length) gb.appendChild(h("span", null, `No grip of ${glyph(triad().symbol)} through string ${st.anchor.string}, fret ${st.anchor.fret} fits in four frets.` + (st.stretch ? "" : " Allow a stretch, or tap another note.")));
        for (const gr of list) {
          const b = h("button", null); b.type = "button";
          b.setAttribute("aria-pressed", String(!!(st.set && st.set.join() === gr.set.join())));
          b.appendChild(h("b", null, `Strings ${gr.set.join("-")}`));
          const fr = gr.notes.map((n) => n.fret);
          b.appendChild(h("small", null, `${INV[gr.inv] || ""} · frets ${Math.min(...fr)}–${Math.max(...fr)}${gr.stretch ? " · a stretch" : ""}`));
          b.addEventListener("click", () => { st.set = [...gr.set]; st.added = []; st.key = null; st.colour = "chord"; note = ""; update(); soundChord(); });
          gb.appendChild(b);
        }
      }

      // keys (steps 3–4)
      const kb = byId("tchKeys"); kb.textContent = "";
      if (g) {
        const list = keys();
        for (const k of list) {
          const row = h("div", null);
          row.dataset.on = String(!!(e && e.tonic === k.tonic && e.scale === k.scale));
          const pick = h("button", null, glyph(k.keyName)); pick.type = "button";
          pick.setAttribute("aria-pressed", row.dataset.on);
          pick.addEventListener("click", () => chooseKey(k));
          row.appendChild(pick);
          row.appendChild(h("span", null, k.roman || k.degreeName || ""));
          row.appendChild(h("span", null, glyph(k.mode)));
          row.appendChild(chipRow(k));
          const play = h("button", null, "▶"); play.type = "button";
          play.setAttribute("aria-label", `Play the chord, then ${glyph(k.mode)}`);
          play.addEventListener("click", () => { chooseKey(k); playAll(); });
          row.appendChild(play);
          kb.appendChild(row);
        }
      }

      const says = [];
      if (g && twoOnAString()) says.push("Two notes on one string: this is an arpeggio, not a grip.");
      if (g && !nm) says.push("These notes have no chord symbol the family's vocabulary can read back; they are drawn as they are.");
      if (g) says.push(`${keys().length} key${keys().length === 1 ? "" : "s"} hold${keys().length === 1 ? "s" : ""} ${glyph(nm || triad().symbol)}: ` +
        ns.map((n) => `${labelOf(mod12(n.midi))} on string ${n.string}`).join(" · ") + ".");
      if (note) says.push(note);
      byId("tchSays").textContent = says.join(" ");
      drawNeck();
    };

    const update = () => render();
    const chooseKey = (k) => { st.key = { tonic: k.tonic, scale: k.scale }; update(); };

    /* ---------------- sound ---------------- */
    let timers = [];
    const hush = () => { timers.forEach((t) => view.clearTimeout(t)); timers = []; };
    const at = (ms, fn) => timers.push(view.setTimeout(fn, ms));
    const soundChord = (t0 = 0) => {
      const ns = notesNow(); if (!ns.length) return 0;
      announce(d, MIXER, { on: true });
      const arp = twoOnAString(), gap = arp ? 260 : 28;
      ns.forEach((n, i) => at(t0 + i * gap, () => announce(d, NOTE, { midi: n.midi, dur: arp ? 0.9 : 1.6 })));
      return t0 + (ns.length - 1) * gap + (arp ? 700 : 1100);
    };
    /** the chord, then its mode from the chord's root, up an octave */
    const playAll = () => {
      hush();
      const t = soundChord(0), e = entry(), ns = notesNow();
      if (!e || !ns.length) return;
      const low = ns[0].midi, r0 = low - mod12(low - rootPc());
      const steps = [...e.modeIvs, 12];
      steps.forEach((iv, i) => at(t + i * 230, () => announce(d, NOTE, { midi: r0 + iv, dur: 0.5 })));
    };

    /* ---------------- taps ---------------- */
    byId("tchNeck").addEventListener("click", (ev) => {
      const gEl = ev.target.closest && ev.target.closest("[data-tap]");
      if (!gEl) return;
      const s = Number(gEl.dataset.str), f = Number(gEl.dataset.fret), kind = gEl.dataset.tap;
      if (kind === "anchor") {
        st.anchor = { string: s, fret: f }; st.set = null; st.added = []; st.key = null; st.colour = "chord"; note = "";
        const list = grips();
        if (list.length === 1) st.set = [...list[0].set];   // one grip: it is the grip
      } else if (kind === "add") st.added.push({ string: s, fret: f });
      else if (kind === "remove") st.added = st.added.filter((a) => !(a.string === s && a.fret === f));
      announce(d, MIXER, { on: true });
      announce(d, NOTE, { midi: opens[s] + f });
      update();
    });
    byId("tchNeck").addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-tap]")) { ev.preventDefault(); ev.target.closest("[data-tap]").dispatchEvent(new view.MouseEvent("click", { bubbles: true })); }
    });
    const restart = () => { st.anchor = null; st.set = null; st.added = []; st.key = null; st.colour = "chord"; note = ""; update(); };
    byId("tchRoot").addEventListener("change", (e) => { st.root = e.target.value; restart(); });
    byId("tchChar").addEventListener("change", (e) => { st.character = e.target.value; restart(); });
    byId("tchStretch").addEventListener("change", (e) => {
      st.stretch = e.target.checked;
      if (st.set && !grip()) { st.set = null; st.added = []; st.key = null; }   // a stretch grip, with the stretch turned off
      update();
    });
    byId("tchReset").addEventListener("click", restart);
    byId("tchPlay").addEventListener("click", playAll);
    byId("tchByChord").addEventListener("click", () => { st.colour = "chord"; update(); });
    byId("tchByKey").addEventListener("click", () => { st.colour = "key"; update(); });

    /* ---------------- the file: .atchart.md (charter §8) ---------------- */
    const fileText = () => {
      const e = entry(), sym = name() || triad().symbol;
      const keyLine = e && e.kind === "seven" ? `key: ${e.tonic}${e.scale === "major" ? "" : "m"}\n` : "";
      const doc = parseAtchart(`---\natchart: 1\ntitle: ${sym}\n${keyLine}---\n\n\`\`\`chart\n| ${sym} |\n\`\`\`\n`);
      return serializeAtchart(writeApp(doc, APP_ID, { v: 1, chords: [{
        root: st.root, character: st.character, stretch: st.stretch,
        ...(st.anchor ? { anchor: [st.anchor.string, st.anchor.fret] } : {}),
        ...(st.set ? { strings: st.set } : {}),
        ...(st.added.length ? { added: st.added.map((a) => [a.string, a.fret]) } : {}),
        ...(st.key ? { key: [st.key.tonic, st.key.scale], colour: st.colour } : {}),
      }] }));
    };
    byId("tchSave").addEventListener("click", () => {
      const blob = new view.Blob([fileText()], { type: "text/markdown" });
      const a = d.createElement("a");
      a.href = view.URL.createObjectURL(blob);
      a.download = `${(name() || triad().symbol).replace(/[^A-Za-z0-9#-]+/g, "_")}.atchart.md`;
      d.body.appendChild(a); a.click(); a.remove();
      view.setTimeout(() => view.URL.revokeObjectURL(a.href), 1000);
    });
    byId("tchOpen").addEventListener("click", () => byId("tchFileIn").click());
    byId("tchFileIn").addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      f.text().then((t) => { openText(t); ev.target.value = ""; });
    });

    /** read a file back: every choice is checked against what the engine derives, and dropped by name if it does not hold */
    const openText = (text) => {
      let doc;
      try { doc = parseAtchart(text); } catch (err) { note = `That file could not be read as an .atchart.md chart: ${err.message}.`; update(); return; }
      const app = readApp(doc, APP_ID), c = app && Array.isArray(app.chords) ? app.chords[0] : null;
      const dropped = [];
      const next = { root: "C", character: "maj", anchor: null, set: null, added: [], key: null, colour: "chord", stretch: false };
      if (c && ROOTS.includes(c.root) && CHARACTERS.some((x) => x.id === c.character)) {
        next.root = c.root; next.character = c.character; next.stretch = c.stretch === true;
      } else {
        // no entry of ours: take the chart's first chord, as a root and a triad
        const first = doc.sections.flatMap((s) => s.bars).flatMap((b) => b.chords)[0];
        const p = first && first.parsed;
        const ch = p && CHARACTERS.find((x) => x.id === ({ maj: "maj", min: "min", dim: "dim", aug: "aug", sus2: "sus2", sus4: "sus4" })[p.triad]);
        const r = p && ROOTS.find((x) => pcOf(x) === p.root.pc);
        if (!ch || !r) { note = "That chart has no chord this board can start from."; update(); return; }
        next.root = r; next.character = ch.id;
        dropped.push(`only its first chord's root and triad were read (${first.symbol})`);
      }
      st = next;
      const ok = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger);
      if (c && ok(c.anchor)) {
        const [s, f] = c.anchor;
        if (s >= 1 && s <= 6 && f >= 0 && f <= NFRETS && triad().pcs.map(mod12).includes(mod12(opens[s] + f))) st.anchor = { string: s, fret: f };
        else dropped.push("the tapped note is not a tone of the chord");
      }
      if (st.anchor && c && Array.isArray(c.strings)) {
        if (grips().some((g) => g.set.join() === c.strings.join())) st.set = c.strings.map(Number);
        else dropped.push(`no grip in reach on strings ${c.strings.join("-")}`);
      }
      if (st.set && c && Array.isArray(c.key) && c.key.length === 2) {
        const k = keys().find((x) => x.tonic === c.key[0] && x.scale === c.key[1]);
        if (k) { st.key = { tonic: k.tonic, scale: k.scale }; st.colour = c.colour === "key" ? "key" : "chord"; }
        else dropped.push(`${c.key.join(" ")} does not hold the chord`);
      }
      if (st.key && c && Array.isArray(c.added)) {
        for (const a of c.added) {
          if (!ok(a)) { dropped.push("a tone that is not a string and fret"); continue; }
          const [s, f] = a, e = entry(), fr = grip().notes.map((n) => n.fret);
          const inBox = f >= Math.max(0, Math.min(...fr) - 1) && f <= Math.max(...fr) + 1;
          if (s >= 1 && s <= 6 && inBox && e && e.pcs.includes(mod12(opens[s] + f)) && !st.added.some((x) => x.string === s && x.fret === f)) st.added.push({ string: s, fret: f });
          else dropped.push(`string ${s}, fret ${f} is not a note of the key beside the grip`);
        }
        if (!entry()) { st.added = []; dropped.push("the tones brought in"); }
      }
      note = dropped.length ? `Opened. Not applied: ${dropped.join("; ")}.` : "Opened.";
      update();
    };

    if (view.matchMedia) {
      const mq = view.matchMedia("(max-width: 600px)");
      if (mq.addEventListener) mq.addEventListener("change", () => update());
    }
    update();
  },
};

if (REACH !== 3) throw new Error("teacher-board: the plan's reach is four frets (REACH 3); grips.mjs says otherwise");
