/* progression-card.mjs — v0.9's PROGRESSION card, LIVE (child 7).
 *
 * THE OWNER of the progression half of the configuration: source (cycle ·
 * form · custom), the cycle, the form, the custom line, and Start on. It
 * announces; every board derives its own bars from the same message through
 * engine/progression.mjs (§4.2.3 — nobody reads this card's state).
 *
 * THE BAR COUNT IS DERIVED AND HAS NO CONTROL — the walk comes home and
 * that is the length (PRD §2.7; setting it by hand only ever padded the
 * tail). "Start on" renders ONLY under a cycle: a form or a typed line
 * carries its own roots, and a control that means nothing must not stand
 * there implying it does. "Form" is the surface's word; the engine module
 * stays structures.mjs (§2.7 is the written reason — §4.4).
 *
 * TYPED CHANGES (G28 closes): the custom line takes romans (the case rule:
 * ii7 is a MINOR seventh), chord symbols, or a chart line with | bars — the
 * same grammar the file's chart block speaks, which is what makes the
 * palette → note → progression round trip byte-clean. A token nothing
 * accepts is REFUSED BY NAME on the card's face, in red, while the boards
 * hold the tonic bar. "From the note's chart" copies the pad's own chart
 * fence into the line — §8's one handoff channel, closing.
 */
import { CYCLES } from "../../engine/tetrad-sequence.mjs";
import { STRUCTURES } from "../../engine/structures.mjs";
import { progressionOf, chartBodyOf, keyAt } from "../../engine/progression.mjs";
import { parseAtchart, readApp, writeApp, serializeAtchart } from "../../engine/atchart.mjs";
import { CONFIG_CHANGED, CLOCK, CLOCK_STATE, listen, announce, announceAfter } from "../bus.mjs";
import { etudeRecord } from "../etude-record.mjs";
import { chordAt, chartKeysFrom } from "../../engine/progression.mjs";
import { clockMarkup, mountClock } from "../clock.mjs";
import { parseTones, degreeOfTone, renderPick, defaultPick, objectDegrees, pickOf, tonePick, objectOf } from "../../engine/selection.mjs";
import { field } from "../../engine/field.mjs";
import { SHARED } from "../../engine/shared-config.mjs";

/* THE OBJECT AND ITS TONES (night 64, 261014e — from harmony-card.mjs, where they lived since v0.9): Daniel —
 * "Object really does belong to Progression, because that is what the progression is acting on." The table and
 * the rules came verbatim; what changed is the ruling in §3b: ONE EDITOR PER CARD — Centricity edits the field,
 * this card edits the object. At Object = scale the Tones field READS the field's notes and is TYPED in roles;
 * typing roles derives an object and leaves scale (the exit). Typed note names set no gamut any more. */
const OBJECTS = [
  ["scale", "Scale or mode", true],
  ["dyad", "Dyad", true],           // child 4: two chord tones, by role — since 260917 picked in the Tones field
  ["triad", "Triad", true],
  ["tetrad", "Tetrad", true],
  ["ninth", "9th chord", true],     // 260914 item 3: depth is data —
  ["eleventh", "11th chord", true], // offsets 2i to the named extension,
  ["thirteenth", "13th chord", true], // mod7; Grip drops by a NAMED rule
  ["shell", "Shell", true],         // child 4: R + the guide tones
];


/* THE ADDRESS THE PAGE OPENED AT, read as this file loads: the presets card reads a #etude= link and clears it while the
 * cards mount (presets-card), so by this card's mount the fragment may be gone; an étude opened from a link must never
 * meet the chart kept from last time (staging's link gate, 2026-12-23: the kept tempo came back over the link's) */
const OPENED_AT = typeof location === "object" && location ? String(location.hash || "") : "";

const ORD = ["root", "2nd", "3rd", "4th", "5th", "6th", "7th"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

export const progressionCard = {
  id: "progression-card",
  layer: "surface",
  requires: { surface: "multetudes" },
  mount_point: "cards",
  order: 11,
  controls: ["pgStateBtn", "pgStSave", "pgStOpen", "pgStNew", "pgStClear", "pgSureSave", "pgSureGo", "pgSureNo", "pgClock", "hcObj", "hcTones", "pgSrcSeg", "pgCycle", "pgForm", "pgCustom", "pgChartBtn", "pgModes", "pgStart"],   // hcObj, hcTones: night 64, their ids kept (every pin, message and saved étude addresses them)

  markup: `
  <h2>Progression</h2>
  <!-- NOT SAVED (2026-12-23 — Daniel: "indicate that there are changes in memory and offer a new, save, clear menu"; he
       picked the mockup "Build it in both apps"): one chip says whether the chart has changes no file holds yet, and opens
       the chart's menu. The chart is what plays: the chords, each chord's key, the home key and the tempo. -->
  <div id="pgState">
    <button id="pgStateBtn" data-control="pgStateBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="pgStateMenu"><i id="pgStateDot"></i><span id="pgStateWord">Nothing to save</span> ▾</button>
    <div id="pgStateMenu" role="group" aria-label="The chart" style="display:none">
      <div id="pgStateSay"></div>
      <button id="pgStSave" data-control="pgStSave" type="button">Save the chart<small>download it as a chart file, named with the date and time</small></button>
      <button id="pgStOpen" data-control="pgStOpen" type="button">Open…<small id="pgStOpenSay">a chart file (.atchart.md), as Import opens it</small></button>
      <div id="pgStateRule"></div>
      <button id="pgStNew" data-control="pgStNew" type="button">New chart<small>start fresh: everything back to how the app opens (your notes stay)</small></button>
      <button id="pgStClear" data-control="pgStClear" type="button">Clear chart<small>take the chords out, keep your key, tempo and tones</small></button>
    </div>
    <div id="pgSure" role="alertdialog" aria-labelledby="pgSureSay" style="display:none"><span id="pgSureSay"></span>
      <button id="pgSureSave" data-control="pgSureSave" type="button">Save it first</button><button id="pgSureGo" data-control="pgSureGo" type="button"></button><button id="pgSureNo" data-control="pgSureNo" type="button">Cancel</button></div>
  </div>
  <!-- THE CLOCK, SEATED HERE (night 69 — ruling 261026, D5 approved): a second VIEW of the clock (hub/clock.mjs),
       addressed by data-role, owning nothing. TWO DECLARED ROWS — bar split · bpm, then the click · its pulse —
       Daniel's grouping, a wrapper per row, never a wrap flex finds. The neck keeps its own view. -->
  <div class="pg-clock" id="pgClock" data-control="pgClock">${clockMarkup({ rows: (a, b) => `<span class="clk-row">${a}</span><span class="clk-row">${b}</span>` })}</div>
  <!-- OBJECT AND TONES FIRST, above Source (night 64): they are what the progression acts on, so they are read
       before how it moves. STACKED, not adjacent — this card is a narrow column (281 px at 1280, 250 at 390) and
       its own idiom is label-above-control at full width; two selects side by side would clip the object's
       longest name at 390. Object still POPULATES Tones; editing Tones re-names the Object (night 59). -->
  <label>Object</label>
  <select id="hcObj" data-control="hcObj"></select>
  <label id="hcTonesLab">Tones</label>
  <input type="text" id="hcTones" data-control="hcTones" autocomplete="off">
  <div class="hint" id="pgObjNote"></div>
  <label>Source</label>
  <div class="seg" id="pgSrcSeg" data-control="pgSrcSeg">
    <button data-src="cycle" class="on">cycle</button>
    <button data-src="form">form</button>
    <button data-src="custom">custom</button>
  </div>
  <label class="pg-cyc">Cycle</label>
  <select id="pgCycle" data-control="pgCycle" class="pg-cyc"></select>
  <label class="pg-frm pg-hid">Form</label>
  <select id="pgForm" data-control="pgForm" class="pg-frm pg-hid"></select>
  <label class="pg-cus pg-hid">Custom — romans, symbols, or | bars |</label>
  <input type="text" id="pgCustom" data-control="pgCustom" class="pg-cus pg-hid"
    placeholder="ii7 V7 Imaj7 · or · | Cm7 F7 | Bbmaj7 |">
  <button id="pgChartBtn" data-control="pgChartBtn" class="pg-cus pg-hid" disabled
    title="the pad holds no chart block yet">From the note's chart</button>
  <!-- MODES FROM THE CHART (2026-12-21): shown only when the chart brought each chord's key (a Substitute Teacher file) -->
  <div id="pgModesRow" class="pg-hid">
    <label class="pg-modes"><input type="checkbox" id="pgModes" data-control="pgModes"> Modes from the chart</label>
    <div class="hint" id="pgModesNote"></div>
  </div>
  <label class="pg-cyc">Start on</label>
  <select id="pgStart" data-control="pgStart" class="pg-cyc"></select>
  <div class="hint" id="pgNote"></div>
  <!-- the ⓘ (261013): what this card is for and how to use it — the review sheet is the run note -->
  <div class="hint info">This card says what is played, over which chords. The object names the material — a scale or mode, a dyad, triad or tetrad, a 9th, 11th or 13th chord, or a shell — and the tones beneath list it by role (R, 3, 5, 7…): type fewer to narrow it, or others and the object renames itself to match. The chords come from a cycle (with the degree it starts on), a stock form, or your own: romans or chord symbols, one per bar, or chord symbols between | bar lines |; when your note holds a chart block, one click brings it in. A chart saved by Substitute Teacher also carries each chord's key: open it with the notepad's Import and Modes from the chart plays every chord in its own key and mode (Dm7 in C as D Dorian, A7 in D minor as A Phrygian dominant), the neck's position holding still while its notes change; untick it and every chord plays in the key set in Centricity. The bar split, tempo and click along the top are the same clock as everywhere else on the page.</div>`,

  styles: `
#pgState{position:relative;margin:0 0 10px}
#pgStateBtn{display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:12.5px;padding:5px 11px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;white-space:nowrap;min-height:30px;min-width:158px;justify-content:center}
#pgStateDot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ink)}
#pgStateMenu{position:absolute;z-index:30;left:0;top:calc(100% + 6px);width:min(300px,86vw);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:6px;box-shadow:0 8px 30px rgba(0,0,0,.45)}
#pgStateSay{padding:7px 9px 6px;color:var(--gray);font-size:12px;line-height:1.4}
#pgStateMenu button{display:block;width:100%;text-align:left;font:inherit;font-size:13.5px;color:var(--ink);background:transparent;border:0;border-radius:7px;padding:8px 9px;cursor:pointer}
#pgStateMenu button:hover{background:var(--field,rgba(127,127,127,.12))}
#pgStateMenu button small{display:block;color:var(--gray);font-size:11.5px;margin-top:2px;line-height:1.35}
#pgStateRule{border-top:1px solid var(--line);margin:4px 0}
#pgSureSay{display:block}
#pgSure{margin-top:8px;padding:9px 10px;border:1px solid var(--ink);border-radius:9px;font-size:12.5px;line-height:1.4}
#pgSure button{font:inherit;font-size:12.5px;margin:7px 6px 0 0;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
#pgSure #pgSureSave{background:var(--ink);color:var(--onink,#fff);border-color:var(--ink)}
@media (pointer:coarse){#pgStateBtn,#pgStateMenu button,#pgSure button{min-height:44px}}
.pg-clock{margin:0 0 10px}
.pg-clock .clk-row{display:flex;align-items:center;gap:9px}
.pg-clock .clk-row+.clk-row{margin-top:2px}
.pg-hid{display:none}
#pgNote{margin-top:8px}
/* the seg's visual grammar, scoped to this module's own markup (260905):
 * the shell defines these rules in its STRIPS chrome block, which this
 * door's lock never mounts — so the .on state was applied and invisible.
 * Same facts, this module's own selectors (the minis' idiom); the shell
 * stays untouched. */
#pgSrcSeg{display:flex;flex-wrap:wrap;gap:6px}
#pgSrcSeg button{font:inherit;font-size:12.5px;padding:5px 9px;
  border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink)}
#pgSrcSeg button.on{background:var(--ink);color:var(--onink,#fff);border-color:var(--ink)}
#pgNote.pg-err{color:#B82929;font-weight:bold}
#pgCycle,#pgForm,#pgStart,#pgCustom,#hcObj,#hcTones{width:100%}
#pgObjNote{margin:6px 0 10px}
#pgChartBtn{font:inherit;font-size:12px;margin-top:6px;padding:4px 10px;
  border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink)}
#pgChartBtn:hover:not(:disabled){border-color:var(--ink)}
#pgChartBtn:disabled{color:var(--gray);cursor:default}
#pgModesRow{margin-top:8px}
.pg-modes{font-size:12.5px;font-weight:bold;cursor:pointer}
#pgModesNote{margin-top:4px}`,

  mount(ctx) {
    mountClock(ctx, ctx.byId("pgClock"));   // night 69: a view of the one clock
    const d = ctx.doc, byId = ctx.byId;
    /* PRIVATE — the progression half. key/scale are MIRRORS (harmony owns
     * them) held only to validate and to phrase the note. */
    let cfg = { object: "tetrad", tones: [1, 3, 5, 7],   // night 64: the object (a derived label — only tones is stored) and its tones
      source: "cycle", cycle: "fourths", form: "ii-V-I", custom: "", start: 0,
      chartModes: false, chartKeys: null };   // 2026-12-21: modes from the chart — each chord's key, as the file gave it (progression.mjs keyAt)
    let key = "Bb", scale = "major", gamut = null;
    /* WHAT AN IMPORT DID, SAID WHERE THE IMPORT IS (2026-12-21 — Daniel imported Substitute Teacher's NOTEPAD export, a
     * file with an empty chart, and read "imported 0 new entries" as nothing happening). The notepad's own line counts
     * notes; once it is written, this replaces it for a chart file: a file with no chords says so and names the button
     * that writes a chart (Substitute Teacher's Save the chart); a chart with keys says it is now the progression. Read
     * from the file the player chose, beside the notepad (which opens it: notepad-card), never instead of it. The
     * notepad prints Import's line under the practice log, a screen below the button here, so this door seats it on
     * the line under the Notepad's own buttons, beside Save's and Export's (the shared markup stays verbatim: four
     * other pages carry it, host-conformance §4.3). */
    { const im = d.getElementById("importMsg"), row = d.querySelector("#noteCol .padmsgs");
      if (im && row) { im.style.margin = "0"; row.appendChild(im); } }
    /* THE GREETING (v1.2.3, 2026-12-22 — Daniel's go on the Substitute Teacher review, item 6): Substitute Teacher's Open in
     * Multetudes saves the chart and opens this page on #open-chart. The word carries nothing of the chart: the file is the
     * one way across (charter §8). One large button opens it, through the notepad's own Import; Not now, or a file
     * chosen, puts the greeting away, and a reload does not bring it back. */
    if (d.defaultView.location.hash === "#open-chart") {
      const win = d.defaultView, seat = d.querySelector(".cardrow");
      try { win.history.replaceState(null, "", win.location.pathname + win.location.search); } catch { /* a page opened from a file keeps its address */ }
      const box = d.createElement("section"); box.id = "openChart"; box.setAttribute("aria-label", "Open your chart");
      box.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:0 0 14px;padding:16px 18px;border:1px solid var(--ink);border-radius:12px;background:var(--card);color:var(--ink)";
      const say = d.createElement("div"); say.style.cssText = "flex:1 1 260px;font-size:14px;line-height:1.45";
      const hd = d.createElement("b"); hd.textContent = "Your chart from Substitute Teacher is saved.";
      say.append(hd, d.createElement("br"), d.createTextNode("Open it here: it is the newest file in your downloads, and its name ends in .atchart.md. It becomes the progression."));
      const btn = (t, css) => { const b = d.createElement("button"); b.type = "button"; b.textContent = t; b.style.cssText = `font:inherit;cursor:pointer;border-radius:9px;min-height:44px;${css}`; return b; };
      const go = btn("Open your chart", "font-size:17px;font-weight:bold;padding:12px 24px;border:1px solid var(--ink);background:var(--ink);color:var(--onink,#fff)");
      const no = btn("Not now", "font-size:14px;padding:8px 14px;border:1px solid var(--line);background:transparent;color:var(--ink)");
      const file = () => d.getElementById("importFile");
      go.addEventListener("click", () => file().click());
      no.addEventListener("click", () => box.remove());
      d.addEventListener("change", (e) => { if (e.target === file() && e.target.files && e.target.files[0]) box.remove(); }, true);
      box.append(say, go, no);
      if (seat) { seat.parentNode.insertBefore(box, seat); go.focus({ preventScroll: true }); }
    }
    d.addEventListener("change", async (e) => {
      if (!e.target || e.target.id !== "importFile") return;
      const f = e.target.files && e.target.files[0];
      const m = d.getElementById("importMsg");
      if (!f || !m) return;
      let at;
      try { at = parseAtchart(await f.text()); } catch { return; }   // not a chart file: the notepad says why
      const chords = at.sections.flatMap((sec) => sec.bars).reduce((n, b) => n + b.chords.length, 0);
      const keys = (readApp(at, "multetudes") || {}).chartKeys;
      const said = !chords
        ? "This file has no chords in it. To bring a chart from Substitute Teacher, save it there with Save the chart, then import that file."
        : Array.isArray(keys) && keys.length
          ? `Opened the chart: ${chords} chord${chords === 1 ? "" : "s"}, now the progression, each in the key the chart gave it (Modes from the chart).`
          : null;
      if (Array.isArray(keys) && keys.length && chords) opened(f.name);   // NOT SAVED: the file holds this chart as it opens
      if (!said) return;
      /* the notepad's own words go; anything it OFFERS on the line (a button: the file's tuning) stays after ours */
      const put = () => {
        obs.disconnect();
        for (const n of [...m.childNodes]) if (n.nodeType === 3) n.remove();
        const t = d.createTextNode(said); m.insertBefore(t, m.firstChild);
        d.defaultView.setTimeout(() => { if (t.parentNode === m && m.childNodes.length === 1) m.textContent = ""; }, 12000);
      };
      const obs = new d.defaultView.MutationObserver(() => { if (m.textContent && !m.textContent.startsWith(said)) put(); });
      obs.observe(m, { childList: true, characterData: true, subtree: true });
      d.defaultView.setTimeout(() => { if (!m.textContent.startsWith(said)) put(); }, 1500);
    }, true);   // key/scale/gamut are MIRRORS (Centricity owns them) — the tones' letters under a scale
    let migrated = null;   // night 59: { saved, derived } when a restored entry's stored object is not what its tones make
    let tonesErr = null;   // the tones field's standing refusal, by name
    let padChart = null;                  // the note's chart body, announced by the notepad

    const fill = (sel, items, cur) => {
      sel.textContent = "";
      for (const [v, l] of items) {
        const o = d.createElement("option"); o.value = v; o.textContent = l; sel.appendChild(o);
      }
      sel.value = cur;
    };
    fill(byId("pgCycle"), Object.entries(CYCLES).map(([id, c]) => [id, c.name]), cfg.cycle);
    fill(byId("pgForm"), STRUCTURES.map((s) => [s.id, s.name]), cfg.form);
    fill(byId("pgStart"), ORD.map((o, i) => [String(i), `${o} — ${ROMAN[i]}`]), String(cfg.start));
    {
      const sel = byId("hcObj");
      for (const [v, l, live] of OBJECTS) { const o = d.createElement("option"); o.value = v; o.textContent = l; if (!live) { o.disabled = true; o.title = "arrives with child 4 (dyads, and the chord vocabulary)"; } sel.appendChild(o); }
    }

    const render = () => {
      /* THE OBJECT AND ITS TONES (night 64 — from the harmony card, night 59's rules): a chord object's tones
       * speak ROLES against the chord root and the object is the name the tones make; under a scale the field
       * READS the field's notes (the gamut's letters, the whole field when none is set) and is TYPED in roles —
       * the first control where read and write differ (§3b, Daniel: "a reasonable trade") — said on the face. */
      byId("hcObj").value = cfg.object;
      const isScale = cfg.object === "scale";
      {
        const f = byId("hcTones"), lab = byId("hcTonesLab");
        if (!isScale) {
          const pick = pickOf(cfg);
          const says = parseTones(f.value);
          const saysPick = says.tones ? renderPick(says.tones.map(degreeOfTone)) : null;
          if (!tonesErr && saysPick !== renderPick(pick)) f.value = renderPick(pick);
          lab.textContent = "Tones \u2014 the material, by role against the chord root: R, 3, 5, 7, 9, 11, 13";
          f.placeholder = renderPick(defaultPick(cfg.object));
        } else {
          const fld = field({ key, scale });
          const degs = gamut || [1, 2, 3, 4, 5, 6, 7];
          const letters = degs.map((dg) => fld.notes[dg - 1].name).join(" ");
          if (!tonesErr) f.value = letters;   // a READOUT of the field: repainted from the model, never edited into the gamut
          lab.textContent = `Tones \u2014 the material, by note in ${key} ${SHARED.scale.values[scale] || scale}; typed by role`;
          f.placeholder = "R,3,5";
        }
      }
      {
        const note = byId("pgObjNote");
        if (tonesErr) { note.style.color = "#B82929"; note.textContent = "tones: " + tonesErr; }
        else if (isScale) {
          note.style.color = "";
          note.textContent = `Under a scale the tones read as notes of ${key} ${SHARED.scale.values[scale] || scale} and are typed as roles \u2014 type R, 3, 5 and the tones make a triad and leave the scale; the field is narrowed from its own notes, where the field is.`;
        } else {
          note.style.color = "";
          const pick = pickOf(cfg);
          const whole = renderPick(pick) === renderPick(objectDegrees(cfg.object));
          note.textContent = (cfg.object === "shell"
            ? "A shell is the root under the guide tones — R,3,7, the tones above; edit them and the object is re-named to what the tones make. "
            : cfg.object === "dyad" ? "A dyad is the guide tones — 3,7; edit them and the object is re-named to what the tones make. "
            : whole ? `The whole ${cfg.object}. Narrow it above — fewer tones is the point — or add a tone and the object is re-named to what the tones make. `
            : `The ${cfg.object} narrowed to ${renderPick(pick).split(",").join(" ")}. `)
            + (migrated ? `This étude was saved as a ${migrated.saved}; its tones make a ${migrated.derived} — the tones are the truth.` : "");
        }
      }
      for (const b of byId("pgSrcSeg").querySelectorAll("button"))
        b.classList.toggle("on", b.dataset.src === cfg.source);
      const show = (cls, on) => {
        for (const el of d.querySelectorAll("." + cls)) el.classList.toggle("pg-hid", !on);
      };
      show("pg-cyc", cfg.source === "cycle");
      show("pg-frm", cfg.source === "form");
      show("pg-cus", cfg.source === "custom");
      byId("pgCycle").value = cfg.cycle; byId("pgForm").value = cfg.form;
      if (byId("pgCustom").value !== cfg.custom) byId("pgCustom").value = cfg.custom;
      byId("pgStart").value = String(cfg.start);
      const cb = byId("pgChartBtn");
      cb.disabled = !padChart;
      cb.title = padChart ? "copy the pad's chart block into the line" : "the pad holds no chart block yet";

      /* MODES FROM THE CHART: what the chart's keys do, derived chord by chord through keyAt — never a count kept */
      {
        const row = byId("pgModesRow"), has = cfg.source === "custom" && Array.isArray(cfg.chartKeys) && cfg.chartKeys.length > 0;
        row.classList.toggle("pg-hid", !has);
        byId("pgModes").checked = !!cfg.chartModes;
        const mn = byId("pgModesNote");
        if (has) {
          const probe = { ...cfg, key, scale, chartModes: true }, pp = progressionOf(probe, key, scale);
          const ks = pp.chords.map((_, i) => keyAt(probe, i, pp)), got = ks.filter((k) => k.chart).length;
          const home = `${key} ${SHARED.scale.values[scale] || scale}`;
          const misses = ks.map((k) => k.why).filter(Boolean);
          mn.textContent = cfg.chartModes
            ? `Each chord plays in the key the chart gave it: ${got} of ${pp.chords.length}.`
              + (misses.length ? ` In ${home}: ${misses.slice(0, 3).join("; ")}${misses.length > 3 ? `; and ${misses.length - 3} more` : ""}.` : "")
            : `The chart gave ${got} of its ${pp.chords.length} chords a key; off, every chord plays in ${home}.`;
        } else mn.textContent = "";
      }

      /* the note: the DERIVED truth about what the boards will walk */
      const note = byId("pgNote");
      const p = progressionOf(cfg, key, scale);
      if (p.err) { note.classList.add("pg-err"); note.textContent = p.err; return; }
      note.classList.remove("pg-err");
      if (cfg.source === "custom" && !cfg.custom.trim()) {
        note.textContent = "Type changes — romans (ii7 V7 Imaj7), symbols (Cm7 F7), " +
          "or a chart line with | bars — or take the note's chart. Until then the étude holds the tonic bar.";
        return;
      }
      if (cfg.source === "cycle")
        note.textContent = `${CYCLES[cfg.cycle].name} — ${CYCLES[cfg.cycle].rule}. ` +
          `${p.bars.length} bars, derived: the walk comes home.`;
      else
        note.textContent = `${p.bars.length} bar${p.bars.length === 1 ? "" : "s"} in ${key}: ` +
          chartBodyOf(p.chords, p.bars);
    };

    /* MODES FROM THE CHART (2026-12-21) are said only once a chart has brought keys: an étude without them announces
     * exactly what it did before (an old entry opens as it did — the bench gate), and saves no switch it never had */
    const push = () => {
      render();
      const out = { ...cfg };
      if (!Array.isArray(cfg.chartKeys)) { delete out.chartModes; delete out.chartKeys; }
      announce(d, CONFIG_CHANGED, out);
    };

    const MINE = ["object", "tones", "source", "cycle", "form", "custom", "start", "chartModes", "chartKeys"];   // object, tones: night 64; chartModes, chartKeys: 2026-12-21
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m !== "object") return;
      let changed = false;
      for (const k of MINE) if (k in m && !same(m[k], cfg[k])) { cfg = { ...cfg, [k]: Array.isArray(m[k]) ? [...m[k]] : m[k] }; changed = true; }
      /* the field's mirrors — and a standing refusal in the Tones field is stale once the field it was typed against
       * moves (a key, scale or gamut change repaints the readout; the refused text must not outlive the model) */
      if ("key" in m && m.key !== key) { key = m.key; tonesErr = null; changed = true; }
      if ("scale" in m && m.scale !== scale) { scale = m.scale; tonesErr = null; changed = true; }
      if ("gamut" in m && !same(m.gamut || null, gamut)) { gamut = m.gamut ? [...m.gamut] : null; tonesErr = null; changed = true; }
      if ("chart" in m && m.chart !== padChart) { padChart = m.chart; changed = true; }
      /* a saved étude's `dyad` arrives as the pick (tonePick is the one alias site); an OBJECT arriving without a
       * pick (a preset) takes its default — a triad preset must not inherit a dyad's [3,7] */
      if (!("tones" in m) && Array.isArray(m.dyad) && !same(m.dyad, cfg.tones)) {
        cfg = { ...cfg, tones: [...m.dyad] }; changed = true;
      } else if ("object" in m && !("tones" in m) && !("dyad" in m) && changed) {
        cfg = { ...cfg, tones: defaultPick(cfg.object) }; tonesErr = null;
        announceAfter(d, CONFIG_CHANGED, () => ({ tones: cfg.tones }));   // the owner SAYS the pick it derived — after the message, not inside it
      }
      /* TONES IS THE TRUTH (night 59): tones that arrive NAME the object; a v1 entry's stored object is a label to
       * compare — where it is not what the tones make, the tones win and the face says so once. NULL INCLUDED
       * (night 60): a saved scale étude carries tones: null, and objectOf(null) is the scale. */
      if ("tones" in m || "dyad" in m) {
        const derived = objectOf(tonePick(cfg));
        if (derived !== cfg.object) {
          if ("object" in m && m.object !== derived && m.object !== "scale") migrated = { saved: m.object, derived };
          cfg = { ...cfg, object: derived }; changed = true;
          announceAfter(d, CONFIG_CHANGED, () => ({ object: cfg.object }));   // as it stands when it lands, never as it stood here
        }
      }
      if (changed) render();
    });

    /* choosing an object FILLS its tones (night 59: a shortcut, not a cage) — a refused edit is forgotten with the object */
    byId("hcObj").addEventListener("change", (e) => {
      tonesErr = null; migrated = null;
      cfg = { ...cfg, object: e.target.value, tones: defaultPick(e.target.value) }; push();
    });
    /* THE TONES FIELD: typed in ROLES in every state (night 64, one editor per card); parsed by the figure's parser,
     * named by the one derivation — a refusal is a value on the face and the last lawful pick stands. Under a scale
     * the refusal says the read/write difference: the field reads notes, is typed in roles, and the gamut is set
     * where the field is. */
    byId("hcTones").addEventListener("input", (e) => {
      migrated = null;
      const r = parseTones(e.target.value);
      if (r.err) {
        tonesErr = cfg.object === "scale"
          ? `${r.err} \u2014 under a scale the tones read as notes and are typed as roles (R, 3, 5); the field is narrowed from its own notes, where the field is`
          : r.err;
        render(); return;
      }
      const pick = r.tones.map(degreeOfTone);
      let derived;
      try { derived = objectOf(pick); }
      catch (err) { tonesErr = String(err.message || err).replace(/^objectOf: /, ""); render(); return; }
      tonesErr = null;
      cfg = { ...cfg, tones: pick, object: derived }; push();   // the object is the name the tones make
    });

    byId("pgSrcSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-src]");
      if (!b) return;
      cfg = { ...cfg, source: b.dataset.src }; push();
    });
    byId("pgCycle").addEventListener("change", (e) => { cfg = { ...cfg, cycle: e.target.value }; push(); });
    byId("pgForm").addEventListener("change", (e) => { cfg = { ...cfg, form: e.target.value }; push(); });
    byId("pgStart").addEventListener("change", (e) => { cfg = { ...cfg, start: +e.target.value }; push(); });
    byId("pgCustom").addEventListener("input", (e) => { cfg = { ...cfg, custom: e.target.value }; push(); });
    byId("pgModes").addEventListener("change", (e) => { cfg = { ...cfg, chartModes: e.target.checked }; push(); });
    byId("pgChartBtn").addEventListener("click", () => {
      if (!padChart) return;
      cfg = { ...cfg, source: "custom", custom: padChart }; push();
    });

    /* NOT SAVED, AND THE CHART'S MENU (2026-12-23 — Daniel: "Can we somehow indicate that there are changes in memory and
     * offer a new, save, clear menu?"; he picked the mockup "Build it in both apps"). THE CHART is what plays: each chord's
     * name (a cycle's or a form's as the tetrad the key builds there), each chord's key (keyAt: the chart's, or the home
     * key), the home key and the tempo — derived from the model every time, never a flag kept beside it. It is NOT SAVED
     * while it differs from the last chart a file held: one opened, or one this menu saved. As the app opens there is
     * nothing to save. THE CHART STAYS: the chart (where the chords come from, their keys, the home key and the tempo) is
     * kept in this browser as it changes and comes back when the page opens again, as Substitute Teacher's does; the rest
     * of the étude (the figure, the mix, the click) is the practice log's to keep. Nothing leaves the computer (charter §6). A guest of the Focus journal or of a user guide, and an étude opened from a link, neither read nor
     * write it. New puts back the étude the page opened as; Clear takes the chords out and keeps the rest. Both, and
     * Open, ask first while the chart is not saved — in the page, never a browser dialog. */
    const view = d.defaultView, record = etudeRecord(d);
    const KEEP = "multetudes.v1.chart", CHART = ["source", "cycle", "form", "custom", "start", "chartKeys", "chartModes"];
    /* nor does the bench under a journal opened over another page (?focus=1): what plays there is the journal's étude */
    const keeping = !d.getElementById("focusGuest") && !/^#etude=/.test(view.location.hash || "") && !/^#etude=/.test(OPENED_AT) && !(view.parent !== view && /[?&]focus=1\b/.test(view.location.search || ""));
    let bpm = null, ready = false, base = "null", kind = "opens", fileName = "", at = null, since = null;
    let bootSnap = null, bootBase = "null", sure = null, menuOpen = false, kept = "";
    const chartNow = () => {
      const p = progressionOf(cfg, key, scale);
      if (p.err || (cfg.source === "custom" && !cfg.custom.trim())) return null;   // no chords: the étude holds the tonic bar
      let fld; try { fld = field({ key, scale }); } catch { return null; }
      const syms = p.chords.map((c, i) => (c.kind === "abs" ? c.symbol : chordAt(p, i, fld, "tetrad", null).symbol));
      const probe = { ...cfg, key, scale };
      const keys = p.chords.map((_, i) => { const k = keyAt(probe, i, p); return { tonic: k.key, scale: k.scale }; });
      return { syms, bars: p.bars, keys, key, scale, bpm };
    };
    const identity = () => JSON.stringify(chartNow());
    const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const stamp = () => { const t = new Date(), z = (n) => String(n).padStart(2, "0");
      return `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}-${z(t.getHours())}${z(t.getMinutes())}`; };
    const fileOf = (ch) => {
      const bars = ch.bars.map((b) => b.map((i) => ch.syms[i]).join(" ")), rows = [];
      for (let i = 0; i < bars.length; i += 4) rows.push("| " + bars.slice(i, i + 4).join(" | ") + " |");
      const keyLine = ["major", "harm", "mel"].includes(ch.scale) ? `key: ${ch.key}${ch.scale === "major" ? "" : "m"}\n` : "";
      const doc = parseAtchart(`---\natchart: 1\ntitle: Multetudes chart\n${keyLine}---\n\n\`\`\`chart\n${rows.join("\n")}\n\`\`\`\n`);
      if (typeof ch.bpm === "number") doc.meta = { ...doc.meta, tempo: ch.bpm };
      /* this door's own entry: each chord's key (the reader's half is the notepad's import, through keyAt) and what this
       * door says a silent file opens as (door.opensAs), so the file opens here as it was saved */
      const snap = record.snapshot(), block = { v: 1, chartKeys: chartKeysFrom(ch.syms, ch.keys) };
      for (const k of ["notesPer", "movement"]) if (k in snap) block[k] = snap[k];
      if (typeof ch.bpm === "number") block.bpm = ch.bpm;
      return serializeAtchart(writeApp(doc, "multetudes", block));
    };
    const download = (name, text) => {
      const blob = new view.Blob([text], { type: "text/markdown" }), a = d.createElement("a");
      a.href = view.URL.createObjectURL(blob); a.download = name;
      d.body.appendChild(a); a.click(); a.remove();
      view.setTimeout(() => view.URL.revokeObjectURL(a.href), 1000);
    };
    const keepNow = () => {
      if (!ready || !keeping) return;
      /* the chart as the app opens is no chart to keep: nothing is written, and a reload opens as it always did */
      if (kind === "opens" && identity() === bootBase) {
        if (kept !== "") { kept = ""; try { view.localStorage.removeItem(KEEP); } catch { /* no storage */ } }
        return;
      }
      /* the chart's keys and their switch only once a chart has brought keys, as push() announces them */
      const chart = {}; for (const k of CHART) if (k in cfg && (Array.isArray(cfg.chartKeys) || !["chartKeys", "chartModes"].includes(k))) chart[k] = cfg[k];
      const str = JSON.stringify({ v: 1, chart: { ...chart, key, scale }, bpm, base, kind, file: fileName, at, since });
      if (str === kept) return;
      kept = str; try { view.localStorage.setItem(KEEP, str); } catch { /* no storage: the chart lives as long as the page */ }
    };
    const showState = () => {
      if (!ready) return;
      const ch = chartNow(), now = JSON.stringify(ch), unsaved = ch !== null && now !== base;
      if (unsaved && since == null) since = Date.now();
      if (!unsaved) since = null;
      const btn = byId("pgStateBtn"), word = unsaved ? "Not saved" : ch === null || kind === "opens" ? "Nothing to save" : "Saved";
      byId("pgStateWord").textContent = word;
      byId("pgStateDot").style.display = unsaved ? "" : "none";
      btn.dataset.unsaved = String(unsaved);
      btn.setAttribute("aria-expanded", String(menuOpen));
      btn.title = unsaved ? "This chart has changes no file holds yet: the menu saves it, opens another, or starts over" : "The chart's menu: save it, open another, or start over";
      byId("pgStateMenu").style.display = menuOpen ? "" : "none";
      byId("pgStateSay").textContent = ch === null ? "No chords in the chart yet: type them under Source, or open a chart file."
        : unsaved ? `Not saved to a file since ${clock(since)}. This browser keeps it, so a reload brings it back.`
        : kind === "saved" ? `Saved at ${clock(at)} as ${fileName}.`
        : kind === "opened" ? `Opened from ${fileName}${at ? ` at ${clock(at)}` : ""}, with no changes since.`
        : "The chart as the app opens: nothing to save yet.";
      btn.style.borderColor = unsaved ? "var(--ink)" : "";
      const sv = byId("pgStSave"); sv.disabled = ch === null; sv.dataset.hot = String(unsaved);   // the next step, white (inline: the rule would match nothing at load)
      sv.style.background = unsaved ? "var(--ink)" : ""; sv.style.color = unsaved ? "var(--onink,#fff)" : "";
      sv.querySelector("small").style.color = unsaved ? "var(--onink,#fff)" : ""; sv.querySelector("small").style.opacity = unsaved ? ".75" : "";
      keepNow();
    };
    let queued = false;
    const soon = () => { if (queued) return; queued = true; view.queueMicrotask(() => { queued = false; showState(); }); };
    listen(d, CONFIG_CHANGED, soon);
    listen(d, CLOCK_STATE, (m) => { if (m && typeof m.bpm === "number" && m.bpm !== bpm) { bpm = m.bpm; soon(); } });
    function opened(name) {   // a file made this chart the progression: once the owners have it, the file holds it
      view.setTimeout(() => { base = identity(); kind = "opened"; fileName = name; at = Date.now(); since = null; showState(); }, 250);
    }
    const save = () => {
      const ch = chartNow(); if (!ch) return;
      const name = `${ch.syms.slice(0, 4).join("-").replace(/[^A-Za-z0-9#-]+/g, "_")}-${stamp()}.atchart.md`;
      download(name, fileOf(ch));
      base = JSON.stringify(ch); kind = "saved"; fileName = name; at = Date.now(); since = null; showState();
    };
    const doIt = (k) => {
      sure = null; showSure();
      if (k === "open") { const f = d.getElementById("importFile"); if (f) f.click(); return; }
      if (k === "new") { record.restore(bootSnap); base = bootBase; kind = "opens"; fileName = ""; at = null; since = null; }
      else { cfg = { ...cfg, source: "custom", custom: "", chartKeys: [], chartModes: false }; push(); }
      showState();
    };
    const showSure = () => {
      const box = byId("pgSure"); box.style.display = sure ? "" : "none"; if (!sure) return;
      byId("pgSureSay").textContent = `${sure === "new" ? "Start a new chart?" : sure === "clear" ? "Clear the chart?" : "Open another chart?"} This one has changes no file holds yet, and they go.`;
      byId("pgSureGo").textContent = sure === "new" ? "New chart without saving" : sure === "clear" ? "Clear without saving" : "Open without saving";
    };
    const ask = (k) => {
      menuOpen = false;
      const ch = chartNow();
      if (ch === null || JSON.stringify(ch) === base) { doIt(k); return; }
      sure = k; showSure(); showState(); byId("pgSureSave").focus();
    };
    byId("pgStateBtn").addEventListener("click", () => { menuOpen = !menuOpen; showState(); });
    byId("pgStSave").addEventListener("click", () => { menuOpen = false; save(); });
    byId("pgStOpen").addEventListener("click", () => ask("open"));
    byId("pgStNew").addEventListener("click", () => ask("new"));
    byId("pgStClear").addEventListener("click", () => ask("clear"));
    byId("pgSureNo").addEventListener("click", () => { sure = null; showSure(); });
    byId("pgSureGo").addEventListener("click", () => doIt(sure));
    byId("pgSureSave").addEventListener("click", () => { const k = sure; save(); doIt(k); });
    byId("pgSure").addEventListener("keydown", (ev) => { if (ev.key === "Escape") { sure = null; showSure(); } });
    byId("pgState").addEventListener("keydown", (ev) => { if (ev.key === "Escape" && menuOpen) { menuOpen = false; showState(); byId("pgStateBtn").focus(); } });
    d.addEventListener("click", (ev) => { if (menuOpen && !byId("pgState").contains(ev.target)) { menuOpen = false; showState(); } });

    push();
    /* once every owner has said its opening state: what New goes back to, then the chart kept from last time */
    view.setTimeout(() => {
      bootSnap = record.snapshot(); bootBase = identity(); base = bootBase;
      let back = null;
      if (keeping) { try { const raw = view.localStorage.getItem(KEEP); back = raw ? JSON.parse(raw) : null; } catch { back = null; } }
      if (back && back.v === 1 && back.chart && typeof back.chart === "object") {
        const c = {}; for (const k of [...CHART, "key", "scale"]) if (k in back.chart) c[k] = back.chart[k];
        announce(d, CONFIG_CHANGED, c);
        if (typeof back.bpm === "number") announce(d, CLOCK, { bpm: back.bpm });
        base = typeof back.base === "string" ? back.base : bootBase;
        kind = ["opens", "opened", "saved"].includes(back.kind) ? back.kind : "opens";
        fileName = typeof back.file === "string" ? back.file : ""; at = typeof back.at === "number" ? back.at : null;
        since = typeof back.since === "number" ? back.since : null;
      }
      ready = true; showState();
    }, 0);
  },
};
