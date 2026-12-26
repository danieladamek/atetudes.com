/* riff-roll.mjs — THE ROLL: the riff's notes on a time-by-pitch grid, and where they are changed by hand (RiffRaft Too,
 * step 1 drawn, step 2 edited, Daniel 261217/261225 — docs/riffraft-door.md §5).
 *
 * A VIEW OF THE RIFF (rule 10): everything drawn is derived from the riff last said (hub/riff-bus.mjs) — the bars and
 * beats from its time signature and loop length, the pitch range from its notes, each note's box from its bar, beat and
 * duration. Nothing is kept here that the riff does not say, except which notes are picked.
 *
 * EDITING, by pointer and by key. On an empty spot: a note is drawn there, in the track chosen in Into, on the quantize
 * grid; drag right before letting go to make it longer. On a note: it is picked (Shift adds to the pick); drag it to
 * move every picked note in time and pitch; drag its right edge to change its length. Delete or Backspace removes the
 * pick, the arrow keys nudge it (up and down a semitone, left and right a grid step), Escape lets it go. Each gesture is
 * one change to the riff and one undo. Every change is a function of engine/riff-edit.mjs.
 *
 * LOOK (Spec §2.1; the family's key-center rule, 2026-12-18): the furniture — rows, the black-key bands, beat and bar
 * lines — is in the grays. A note's COLOR is its degree in the riff's key when the riff states one (a note the key
 * lacks wears the color of the degree it alters); without a key the notes are ink. The label is the pitch as written.
 * On the stage the 5's black box wears the white ring, as every black mark does there. Tracks are told apart by name
 * and by which one is chosen (the others are drawn as thin bars), never by a hue or a fade.
 */
import { notesOf, fracValue, frac } from "../../engine/midi-loop.mjs";
import { startFrac, snap, gridOf, addNote, moveNotes, resizeNotes, removeNotes, quantizeNotes, fsub, fcmp, GRIDS,
  pickedNotes, addTrack, removeTrack, moveTrack, setTrackInst, setMix, mixOf, trackName, fadd } from "../../engine/riff-edit.mjs";
import { INSTRUMENTS, MAX_TRACKS } from "../../engine/midi-loop.mjs";
import { drumName, DRUM_ROWS, drumRowOf } from "../../engine/riff-voices.mjs";
import { barsOf, setBarChords, compRiff } from "../../engine/riff-comp.mjs";
import { alteredDegree } from "../../engine/chord.mjs";
import { FAM, FAM_COLOR } from "../../engine/degree-palette.mjs";
import { listen } from "../bus.mjs";
import { setRiff, listenRiff, riffUi, setRiffUi, listenRiffUi, RIFF_HEAD } from "../riff-bus.mjs";

const SVG = "http://www.w3.org/2000/svg";
const BLACK = new Set([1, 3, 6, 8, 10]);
const ROW = 14, GUTTER = 42, LANE = 22, MIN_BAR_W = 150, EDGE = 6, GAP = 12, DROW = 16;
const DRUM_LABEL = { cymbal: "cymbal", "open hat": "open hat", "closed hat": "hat", tom: "tom", snare: "snare", stick: "stick", kick: "kick", perc: "perc" };
const DARK_LABEL = new Set(["4", "6", "7"]);   // dark text on the light marks (silver, cyan, amber)

/** the rows to draw: the pitched notes' span plus a margin, never less than two octaves, centred on middle C when empty
 * (the drums have their own strip, so their numbers never stretch the keyboard) */
export function rollRange(riff) {
  const all = riff.tracks.filter((t) => t.inst !== "drums").flatMap(notesOf).map((n) => n.midi);
  let lo = all.length ? Math.min(...all) - 3 : 48, hi = all.length ? Math.max(...all) + 3 : 72;
  while (hi - lo < 24) { lo -= 1; hi += 1; }
  return { lo: Math.max(0, lo), hi: Math.min(127, hi) };
}

/** a note's family in the riff's key ("R".."7"), or null when the riff states no key the speller can take */
export function keyFamilyOf(riff) {
  const k = riff && riff.key ? String(riff.key).trim() : "";
  const m = /^([A-G](?:#|b)?)(m|min|-)?$/.exec(k);
  if (!m) return null;
  let alt;
  try { alt = alteredDegree(m[1], m[2] ? "harm" : "major"); } catch { return null; }
  return (n) => {
    const spelled = String(n.pitch).replace(/-?\d+$/, "");
    try { return FAM[alt(n.midi, spelled).deg]; } catch { return FAM[alt(n.midi).deg]; }
  };
}

export const riffRoll = {
  id: "riff-roll",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-roll-card",
  order: 2,
  controls: ["rfRoll", "rfTracks", "rfAddTrack", "rfUpTrack", "rfDownTrack", "rfDropTrack", "rfDelBtn", "rfQuantBtn",
    "rfLaneIn", "rfCompBtn", "rfStepBtn", "rfStepKeys", "rfRestBtn", "rfBackBtn", "rfPickSay"],

  markup: `
  <h2>Roll</h2>
  <div class="rf-work">
    <div class="rf-side">
      <div class="rf-tracks" id="rfTracks" data-control="rfTracks" role="group" aria-label="the tracks: pick the one new notes go into; each has its instrument, mute, solo, level and pan"></div>
      <div class="rf-tkops">
        <button id="rfAddTrack" data-control="rfAddTrack" title="add a track (a riff holds four)">+ Track</button>
        <button id="rfUpTrack" data-control="rfUpTrack" title="move the picked track up" aria-label="move the picked track up">↑</button>
        <button id="rfDownTrack" data-control="rfDownTrack" title="move the picked track down" aria-label="move the picked track down">↓</button>
        <button id="rfDropTrack" data-control="rfDropTrack" title="remove the picked track and its notes (Undo brings it back)">Remove</button>
      </div>
      <div class="rf-edit">
        <button id="rfQuantBtn" data-control="rfQuantBtn" title="put the picked notes (or every note) on the quantize grid">Quantize</button>
        <button id="rfDelBtn" data-control="rfDelBtn" title="delete the picked notes (Delete)" disabled>Delete</button>
      </div>
      <div class="rf-edit">
        <button id="rfCompBtn" data-control="rfCompBtn" title="write a backing from the chords: voiced chords in a Comp track, the roots in a Comp bass track (again rewrites them)">Comp from chords</button>
      </div>
      <div class="rf-edit">
        <button id="rfStepBtn" data-control="rfStepBtn" aria-pressed="false" title="step input: play a note or a chord and it lands at the cursor, one step long; the cursor moves on">Step input</button>
      </div>
      <div class="rf-edit" id="rfStepKeys" data-control="rfStepKeys">
        <button id="rfBackBtn" data-control="rfBackBtn" title="take back the step before the cursor (Backspace)" disabled>← Back</button>
        <button id="rfRestBtn" data-control="rfRestBtn" title="leave a step empty (→)" disabled>Rest →</button>
      </div>
      <div class="rf-pick" id="rfPickSay" data-control="rfPickSay" role="status"></div>
    </div>
    <div class="rf-rollwrap" tabindex="0" role="region" aria-label="the roll: click to draw a note, drag a note to move it, drag its right edge to stretch it; arrow keys nudge, Delete removes"><svg id="rfRoll" data-control="rfRoll" role="img" aria-label="the riff's notes"></svg><input type="text" id="rfLaneIn" data-control="rfLaneIn" spellcheck="false" autocomplete="off" hidden aria-label="this bar's chords, space between them (Enter keeps them, Tab goes to the next bar, Escape leaves them)"></div>
  </div>
  <div class="hint info">Time runs left to right, bar by bar under the riff's chords; pitch runs low to high beside a keyboard. Click an empty spot to draw a note in the picked track, on the quantize grid; drag right before letting go to make it longer. Click a note to pick it (Shift adds more), drag it to move, drag its right edge to stretch. The arrow keys nudge what is picked (Shift moves an octave), Delete removes it, and Undo takes back any change. With a key in the riff, each note wears the color of its degree in that key (a drum hit has no degree: it is ink, named by its sound); the other tracks show as thin bars. Each track has its instrument, M (mute), S (solo: only soloed tracks sound), a level and a pan; the tracks you aren't editing are faded. A drum track's hits sit in their own strip under the keyboard, one row a sound: click a row to add a hit, and with the drum track picked the keys play drums (A kick, S snare, D hat, F open hat, G tom, H cymbal, W stick). Click the strip above the roll to type a bar's chords (space between two in a bar; Enter keeps them, Tab goes to the next bar). Comp from chords writes a backing from them: the chords voiced to move as little as possible, in a Comp track, and their roots in a Comp bass track; press it again after changing the chords. Step input places notes without the clock: play a note or a chord and it lands at the dashed cursor, one quantize step long, and the cursor moves on; → leaves a rest, Backspace takes a step back, and a click on the bar numbers moves the cursor.</div>`,

  styles: `
.rf-work{display:grid;grid-template-columns:236px minmax(0,1fr);gap:12px;align-items:start}
.rf-side{display:flex;flex-direction:column;gap:8px}
.rf-tracks{display:flex;flex-direction:column;gap:6px}
.rf-trk{border:1px solid var(--line);border-radius:9px;padding:6px 7px;display:grid;gap:5px;background:var(--field,#fff);min-width:0}
.rf-trk-top{display:flex;gap:5px;align-items:center}
.rf-trk-top input{font:inherit;font-size:13px;min-width:0;width:0;flex:1;border:1px solid transparent;border-radius:6px;padding:3px 5px;background:transparent;color:var(--ink)}
.rf-trk-top input:focus{border-color:var(--line)}
.rf-trk button,.rf-tkops button,.rf-edit button{font:inherit;font-size:12.5px;padding:4px 8px;border:1px solid var(--line);border-radius:7px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
.rf-trk-num{min-width:30px}
.rf-trk-ms{width:28px;padding:4px 0!important;text-align:center}
.rf-trk-mix{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 6px;align-items:center;font-size:11.5px;color:var(--gray)}
.rf-trk-mix select{min-width:0;width:100%;font:inherit;font-size:12px;color:var(--ink);background:var(--field,#fff);border:1px solid var(--line);border-radius:6px;padding:2px 4px}
.rf-trk-mix input{width:100%;min-width:0;margin:0;accent-color:var(--ink)}
.rf-tkops,.rf-edit{display:flex;gap:6px}
.rf-tkops button:first-child,.rf-edit button{flex:1;text-align:center}
.rf-tkops button:disabled,.rf-edit button:disabled{opacity:.45;cursor:default}
.rf-pick{font-size:12px;color:var(--gray);min-height:16px}
.rf-rollwrap{position:relative;overflow-x:auto;border:1px solid var(--edge);border-radius:8px;background:var(--card);outline-offset:2px}
#rfLaneIn{position:absolute;top:1px;height:20px;box-sizing:border-box;font:inherit;font-size:12.5px;font-weight:700;padding:0 6px;border:1.5px solid var(--ink);border-radius:5px;background:var(--card);color:var(--ink)}
#rfRoll{display:block;touch-action:none;user-select:none;-webkit-user-select:none}
#rfRoll .rf-k{fill:var(--edge);opacity:.55}
#rfRoll .rf-beat{stroke:var(--edge);stroke-width:1}
#rfRoll .rf-barl{stroke:var(--line);stroke-width:1.5}
#rfRoll .rf-key{stroke:var(--card);stroke-width:1}
#rfRoll .rf-lab{font-size:9px}
#rfRoll .rf-num{font-size:10px;fill:var(--gray)}
@media (max-width:600px){
  .rf-work{grid-template-columns:minmax(0,1fr)}
  .rf-trk-mix{grid-template-columns:auto minmax(0,1fr) auto minmax(0,1fr)}
}
`,

  mount(ctx) {
    const d = ctx.doc, w = d.defaultView, byId = ctx.byId;
    const svg = byId("rfRoll"), tracks = byId("rfTracks"), wrap = svg.parentNode;
    const el = (tag, attrs, parent) => {
      const e = d.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      parent.appendChild(e);
      return e;
    };

    let riff = null, picks = [], ours = false;
    let geo = null;                         // the last drawing's geometry, for turning a pointer into a time and a pitch
    let head = null, headLine = null, raf = null;
    let frozen = null;                      // the rows' range, held during a drag

    const draw = () => {
      if (!riff) return;
      const avail = (wrap.clientWidth || 0) - 2;
      const BAR_W = Math.max(MIN_BAR_W, (avail - GUTTER) / riff.bars);
      /* while a drag is on, the rows hold still under the pointer: the range may grow to keep a note in view, never shift */
      let { lo, hi } = rollRange(riff);
      if (frozen) { lo = Math.min(frozen.lo, Math.max(lo + 3, 0)); hi = Math.max(frozen.hi, Math.min(hi - 3, 127)); frozen = { lo, hi }; }
      const rows = hi - lo + 1, barWhole = riff.sig.n / riff.sig.d;
      /* THE DRUM STRIP (Daniel 261226): with a drum track, its hits get rows of their own under the keyboard, one a sound */
      const hasDrums = riff.tracks.some((t) => t.inst === "drums");
      const perc = hasDrums && riff.tracks.some((t) => t.inst === "drums" && notesOf(t).some((n) => drumRowOf(n.midi) >= DRUM_ROWS.length));
      const drumN = hasDrums ? DRUM_ROWS.length + (perc ? 1 : 0) : 0;
      const pitchH = LANE + rows * ROW, drumTop = pitchH + (hasDrums ? GAP : 0);
      const W = GUTTER + riff.bars * BAR_W, H = drumTop + drumN * DROW;
      const x = (whole) => GUTTER + (whole / barWhole) * BAR_W;
      const y = (midi) => LANE + (hi - midi) * ROW;
      const dy = (midi) => drumTop + drumRowOf(midi) * DROW;
      geo = { lo, hi, W, H, BAR_W, barWhole, x, y, pitchH, drumTop, drumN };
      svg.textContent = "";
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      /* THE LANE: each bar's number, then its chords as the riff's changes write them */
      const lane = barsOf(riff).map((b) => b.join("  "));
      for (let b = 0; b < riff.bars; b++) {
        el("text", { class: "rf-num", x: x(b * barWhole) + 4, y: 15 }, svg).textContent = String(b + 1);
        if (lane[b]) el("text", { class: "rf-chd", x: x(b * barWhole) + 18, y: 15, style: "font-size:12.5px;font-weight:700;fill:var(--ink)" }, svg).textContent = lane[b];
      }
      /* an empty lane says how to fill it (step input uses the lane for its cursor, so it says nothing then) */
      if (!lane.length && !riffUi(d).step) {   // within the first bar, so it never runs over the next bar's number (a phone's bars are narrow)
        const room = x(barWhole) - x(0) - 24, say = room >= 175 ? "click here to type the chords" : room >= 70 ? "type chords" : "";
        if (say) el("text", { class: "rf-num", x: x(0) + 18, y: 15, style: "font-style:italic" }, svg).textContent = say;
      }
      /* THE KEYBOARD down the side: the white keys light, the black keys dark, each C named (the keys are furniture: grays) */
      for (let m = lo; m <= hi; m++) {
        const blk = BLACK.has(m % 12);
        if (blk) el("rect", { class: "rf-k", x: GUTTER, y: y(m), width: W - GUTTER, height: ROW }, svg);
        el("rect", { class: "rf-key", x: 0, y: y(m), width: GUTTER - 4, height: ROW, style: `fill:${blk ? "#3A3A42" : "#D9D9DE"}` }, svg);
        if (m % 12 === 0) el("text", { class: "rf-lab", x: 3, y: y(m) + ROW - 3, style: "fill:#212126" }, svg).textContent = `C${m / 12 - 1}`;
      }
      /* the strip's rows: alternate bands in the grays, each sound named in the gutter */
      for (let i = 0; i < drumN; i++) {
        const name = i < DRUM_ROWS.length ? DRUM_ROWS[i].name : "perc";
        if (i % 2 === 0) el("rect", { class: "rf-k", x: GUTTER, y: drumTop + i * DROW, width: W - GUTTER, height: DROW }, svg);
        el("text", { class: "rf-num", x: 2, y: drumTop + i * DROW + DROW - 4, style: "font-size:9px" }, svg).textContent = DRUM_LABEL[name];
      }
      if (hasDrums) el("line", { class: "rf-barl", x1: 0, x2: W, y1: pitchH + GAP / 2, y2: pitchH + GAP / 2 }, svg);
      for (let b = 0; b < riff.bars; b++)
        for (let k = 0; k < riff.sig.n; k++)
          el("line", { class: k === 0 ? "rf-barl" : "rf-beat", x1: x(b * barWhole + k / riff.sig.d), x2: x(b * barWhole + k / riff.sig.d), y1: k === 0 ? 0 : LANE, y2: H }, svg);
      el("line", { class: "rf-barl", x1: W - 0.75, x2: W - 0.75, y1: 0, y2: H }, svg);
      const fam = keyFamilyOf(riff), chosen = riffUi(d).track;
      const picked = new Set(picks.map((p) => `${p.track}:${p.index}`));
      riff.tracks.forEach((t, ti) => {
        notesOf(t).forEach((n, ni) => {
          const s = fracValue(startFrac(n, riff.sig));
          const x0 = x(s), wd = Math.max(3, x(s + fracValue(n.dur)) - x0 - 1);
          /* a drum hit has no degree: it is ink, in its sound's row of the strip (golden rule 8: degree colors mean function only) */
          const drums = t.inst === "drums";
          const f = fam && !drums ? fam(n) : null;
          const fill = f ? FAM_COLOR[f] : "var(--ink)";
          const ink = f ? (DARK_LABEL.has(f) ? "#212126" : "#FFFFFF") : "var(--onink,#fff)";
          const isPick = picked.has(`${ti}:${ni}`);
          /* a note's look is written on the note (the door gate holds every CSS rule to something on the page, and an
           * empty riff has no notes) */
          const mine = ti === chosen;
          let style = `fill:${fill}`;
          if (isPick) style += ";stroke:var(--mark,#212126);stroke-width:2px;stroke-dasharray:3 2";
          else if (f === "5") style += ";stroke:var(--ring5,none);stroke-width:1.5px";
          /* THE TRACKS YOU AREN'T EDITING step back (Daniel 261226): a thinner bar, faded; the picked track is drawn whole */
          if (!mine) style += ";opacity:.38";
          const top = drums ? dy(n.midi) : y(n.midi), h = drums ? DROW : ROW;
          el("rect", { class: "rf-n", style, x: x0, y: top + (mine ? 1 : 4), width: wd, height: mine ? h - 2 : h - 8, rx: mine ? 2 : 1.5,
            "data-track": ti, "data-index": ni, "data-pitch": n.pitch }, svg);
          if (mine && wd > 22) el("text", { class: "rf-nl", style: `font-size:8.5px;fill:${ink};pointer-events:none`,
            x: x0 + 3, y: top + h - (drums ? 4 : 3) }, svg).textContent = drums ? drumName(n.midi) : n.pitch;
        });
      });
      /* the step cursor: a dashed ink line, with a mark in the lane (step input only) */
      const ui = riffUi(d);
      if (ui.step) {
        const X = x(fracValue(ui.stepAt));
        el("line", { class: "rf-cur", style: "stroke:var(--ink);stroke-width:1.5px;stroke-dasharray:4 3;pointer-events:none", x1: X, x2: X, y1: LANE - 4, y2: H }, svg);
        el("path", { class: "rf-cur", style: "fill:var(--ink);pointer-events:none", d: `M${X - 5} ${LANE - 9}h10l-5 6z` }, svg);
      }
      headLine = el("line", { class: "rf-head", style: "stroke:var(--mark,#212126);stroke-width:1.5px;pointer-events:none;display:none",
        x1: 0, x2: 0, y1: 0, y2: H }, svg);
      paintBar();
    };

    /* THE TRACK LIST (step 3): a row a track — pick it, name it, its instrument, M and S, level and pan. The rows are
     * built once for a number of tracks and painted in place after, so a level being dragged is never rebuilt under the
     * pointer; a box being typed in keeps what is typed. */
    let rows = [];
    let note = "";                          // the last thing said here (a refusal, what Comp wrote), until the next press
    const tell = (msg) => { note = msg; byId("rfPickSay").textContent = msg; };
    const toggleLook = (b, on) => {   // a pressed M or S inverts in ink, never a hue
      b.setAttribute("aria-pressed", String(on));
      b.style.background = on ? "var(--ink)" : ""; b.style.color = on ? "var(--onink,#fff)" : ""; b.style.borderColor = on ? "var(--ink)" : "";
    };
    const mixChange = (i, patch, undo) => { apply(setMix(riff, i, patch), undo); };
    const buildRows = () => {
      tracks.textContent = "";
      rows = riff.tracks.map((_, i) => {
        const row = d.createElement("div");
        row.className = "rf-trk";
        row.innerHTML = `<div class="rf-trk-top"><button type="button" class="rf-trk-num"></button><input type="text" maxlength="24" spellcheck="false" aria-label="track ${i + 1}'s name"><button type="button" class="rf-trk-ms" title="mute this track">M</button><button type="button" class="rf-trk-ms" title="solo: only soloed tracks sound">S</button></div>` +
          `<div class="rf-trk-mix"><span>Sound</span><select aria-label="track ${i + 1}'s instrument">${INSTRUMENTS.map((x) => `<option value="${x}">${x}</option>`).join("")}</select>` +
          `<span>Level</span><input type="range" min="0" max="100" step="1" aria-label="track ${i + 1}'s level"><span>Pan</span><input type="range" min="-50" max="50" step="1" aria-label="track ${i + 1}'s pan"></div>`;
        const [pick, name, mute, solo] = row.querySelectorAll(".rf-trk-top > *");
        const [inst, level, pan] = row.querySelectorAll(".rf-trk-mix select, .rf-trk-mix input");
        pick.addEventListener("click", () => setRiffUi(d, { track: i }));
        row.addEventListener("pointerdown", (ev) => { if (!ev.target.closest("input,select,button")) setRiffUi(d, { track: i }); });
        name.addEventListener("change", () => mixChange(i, { name: name.value }, true));
        name.addEventListener("keydown", (ev) => { if (ev.key === "Enter") name.blur(); });
        mute.addEventListener("click", () => mixChange(i, { mute: !mixOf(riff.tracks[i]).mute }, true));
        solo.addEventListener("click", () => mixChange(i, { solo: !mixOf(riff.tracks[i]).solo }, true));
        inst.addEventListener("change", () => apply(setTrackInst(riff, i, inst.value)));
        for (const [el, key] of [[level, "level"], [pan, "pan"]]) {
          let sliding = false;
          el.addEventListener("input", () => { mixChange(i, { [key]: +el.value }, !sliding); sliding = true; });
          el.addEventListener("change", () => { sliding = false; });
          el.addEventListener("dblclick", () => mixChange(i, { [key]: key === "level" ? 80 : 0 }, true));   // back to the middle
        }
        tracks.appendChild(row);
        return { row, pick, name, mute, solo, inst, level, pan, mix: row.querySelector(".rf-trk-mix") };
      });
    };
    const paintBar = () => {
      if (rows.length !== riff.tracks.length) buildRows();
      const chosen = riffUi(d).track, act = d.activeElement;
      const phone = !!(w.matchMedia && w.matchMedia("(max-width:600px)").matches);
      riff.tracks.forEach((t, i) => {
        const r = rows[i], m = mixOf(t), n = notesOf(t).length;
        r.pick.textContent = String(i + 1);
        r.pick.title = `put new notes in track ${i + 1} (${n} note${n === 1 ? "" : "s"})`;
        r.pick.setAttribute("aria-pressed", String(i === chosen));
        r.pick.style.fontWeight = i === chosen ? "bold" : "";
        r.row.style.borderColor = i === chosen ? "var(--ink)" : "";   // the picked track: an ink edge and weight, never a hue
        r.row.style.boxShadow = i === chosen ? "inset 0 0 0 1px var(--ink)" : "";
        r.name.placeholder = t.inst;
        if (act !== r.name) r.name.value = m.name;
        toggleLook(r.mute, m.mute); toggleLook(r.solo, m.solo);
        if (act !== r.inst) r.inst.value = t.inst;
        if (act !== r.level) r.level.value = String(m.level);
        if (act !== r.pan) r.pan.value = String(m.pan);
        r.mix.style.display = phone && i !== chosen ? "none" : "";   // on a phone, only the picked track opens its mix
        r.level.title = `level ${m.level}`;
        r.pan.title = m.pan === 0 ? "pan: centre" : `pan: ${m.pan < 0 ? "left" : "right"} ${Math.abs(m.pan)}`;
      });
      byId("rfAddTrack").disabled = riff.tracks.length >= MAX_TRACKS;
      byId("rfUpTrack").disabled = chosen <= 0;
      byId("rfDownTrack").disabled = chosen >= riff.tracks.length - 1;
      byId("rfDropTrack").disabled = riff.tracks.length <= 1;
      byId("rfDelBtn").disabled = !picks.length;
      const ui = riffUi(d);
      toggleLook(byId("rfStepBtn"), !!ui.step);
      byId("rfBackBtn").disabled = byId("rfRestBtn").disabled = !ui.step;
      byId("rfStepKeys").style.display = ui.step ? "" : "none";   // Back and Rest belong to step input: shown only while it is on
      byId("rfPickSay").textContent = note || (picks.length ? `${picks.length} picked` : ui.step ? stepSay() : "");
    };
    const stepSay = () => {
      const at = riffUi(d).stepAt, bl = riff.sig.n / riff.sig.d, v = fracValue(at);
      const bar = Math.floor(v / bl + 1e-9) + 1, beat = (v - (bar - 1) * bl) * riff.sig.d + 1;
      return `Step input: bar ${bar}, beat ${Math.round(beat * 100) / 100}. Play a note or a chord.`;
    };
    byId("rfAddTrack").addEventListener("click", () => {
      const res = addTrack(riff);
      if (res.refused) { tell(res.refused); return; }
      apply(res); setRiffUi(d, { track: res.track });
    });
    byId("rfDropTrack").addEventListener("click", () => {
      const i = riffUi(d).track, res = removeTrack(riff, i);
      if (res.refused) { tell(res.refused); return; }
      apply(res); setRiffUi(d, { track: Math.max(0, Math.min(i, res.riff.tracks.length - 1)) });
    });
    for (const [id, dir] of [["rfUpTrack", -1], ["rfDownTrack", 1]])
      byId(id).addEventListener("click", () => { const res = moveTrack(riff, riffUi(d).track, dir); apply(res); setRiffUi(d, { track: res.track }); });
    byId("rfStepBtn").addEventListener("click", () => {
      const on = !riffUi(d).step;
      setRiffUi(d, on ? { step: true, stepAt: picks.length ? endOfPick() : riffUi(d).stepAt } : { step: false });
      wrap.focus({ preventScroll: true });
    });
    /* the step buttons press the keys step input reads, so a tap and a key do one thing */
    const press = (key) => d.dispatchEvent(new w.KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
    byId("rfRestBtn").addEventListener("click", () => press("ArrowRight"));
    byId("rfBackBtn").addEventListener("click", () => press("Backspace"));
    /** where step input starts when notes are picked: just after the last of them */
    const endOfPick = () => {
      let end = frac(0);
      for (const p of pickedNotes(riff, picks)) { const e = fadd(startFrac(p.note, riff.sig), p.note.dur); if (fcmp(e, end) > 0) end = e; }
      return fcmp(end, loopLengthOf()) >= 0 ? frac(0) : end;
    };
    const loopLengthOf = () => frac(riff.bars * riff.sig.n, riff.sig.d);

    listenRiff(d, (r) => {
      riff = r;
      if (!ours) picks = [];                // a change from elsewhere (a file, undo, a take): the pick may name other notes
      ours = false;
      if (riffUi(d).track >= r.tracks.length) { setRiffUi(d, { track: r.tracks.length - 1 }); return; }   // fewer tracks: the last one is picked (that redraws)
      draw();
    });
    listenRiffUi(d, () => { if (riff) draw(); });
    w.addEventListener("resize", draw);

    /** say a change made here: the pick follows the notes it named */
    const apply = (res, undo = true) => {
      ours = true;
      picks = res.picked;
      setRiff(d, res.riff, { undo });
    };

    /* ---------- the pointer ---------- */
    const at = (ev) => {
      const r = svg.getBoundingClientRect();
      const px = (ev.clientX - r.left) * (geo.W / r.width), py = (ev.clientY - r.top) * (geo.H / r.height);
      const whole = ((px - GUTTER) / geo.BAR_W) * geo.barWhole;
      const midi = Math.max(geo.lo, Math.min(geo.hi, geo.hi - Math.floor((py - LANE) / ROW)));
      /* in the drum strip: the row's sound (its General MIDI number), or null in the gap above it */
      const inDrums = geo.drumN > 0 && py >= geo.pitchH + GAP / 2;
      const row = Math.max(0, Math.min(geo.drumN - 1, Math.floor((py - geo.drumTop) / DROW)));
      const drum = inDrums ? (row < DRUM_ROWS.length ? DRUM_ROWS[row].midi : null) : null;
      return { px, py, whole, midi, inDrums, drum };
    };
    const grid = () => gridOf(riffUi(d).grid);
    /* a drawn note's length: the grid's step, or an eighth when quantize is off (a 96th is too small to see or grab) */
    const drawLen = () => (riffUi(d).grid === "off" ? GRIDS["1/8"] : grid());
    const floorTo = (whole, g) => { const k = Math.floor((whole * g.d) / g.n + 1e-9); return frac(Math.max(0, k) * g.n, g.d); };

    let drag = null;
    svg.addEventListener("pointerdown", (ev) => {
      if (!riff || !geo || ev.button !== 0) return;
      note = "";
      const p = at(ev);
      if (p.py < LANE && p.px >= GUTTER && !riffUi(d).step) {   // a click in the lane types that bar's chords
        ev.preventDefault();
        editBar(Math.max(0, Math.min(riff.bars - 1, Math.floor(p.whole / geo.barWhole))));
        return;
      }
      if (p.py < LANE && p.px >= GUTTER && riffUi(d).step) {   // a click on the bar numbers moves the step cursor
        const g = riffUi(d).grid === "off" ? GRIDS["1/16"] : grid();
        const c = floorTo(Math.max(0, p.whole), g);
        setRiffUi(d, { stepAt: fcmp(c, loopLengthOf()) >= 0 ? frac(0) : c });
        return;
      }
      if (p.px < GUTTER || p.py < LANE) return;
      ev.preventDefault();
      wrap.focus({ preventScroll: true });
      frozen = { lo: geo.lo, hi: geo.hi };
      const hit = ev.target.closest && ev.target.closest(".rf-n");
      const base = riff;
      if (hit) {
        const pick = { track: +hit.dataset.track, index: +hit.dataset.index };
        const key = `${pick.track}:${pick.index}`, isPicked = picks.some((q) => `${q.track}:${q.index}` === key);
        if (ev.shiftKey) {
          picks = isPicked ? picks.filter((q) => `${q.track}:${q.index}` !== key) : [...picks, pick];
          draw();
          return;
        }
        if (!isPicked) picks = [pick];
        const r = hit.getBoundingClientRect();
        const nearEdge = ev.clientX > r.right - EDGE && r.width > EDGE * 2;
        drag = { mode: nearEdge ? "size" : "move", base, from: p, pick, picks: [...picks], moved: false };
        if (pick.track !== riffUi(d).track) setRiffUi(d, { track: pick.track });   // a note picked chooses its track
        draw();
      } else {
        /* where a drawn note goes: the strip draws into the drum track, the keyboard into the picked track when it is
         * pitched (else the first pitched one) — and the track drawn into becomes the picked one */
        const kinds = riff.tracks.map((t) => t.inst === "drums");
        const ui = riffUi(d);
        const into = p.inDrums ? (kinds[ui.track] ? ui.track : kinds.indexOf(true))
          : (!kinds[ui.track] ? ui.track : kinds.indexOf(false));
        if (into < 0 || (p.inDrums && p.drum === null) || (p.inDrums && p.py < geo.drumTop)) return;
        if (into !== ui.track) setRiffUi(d, { track: into });
        const g = grid();
        const s = floorTo(p.whole, riffUi(d).grid === "off" ? GRIDS["1/16"] : g);
        const res = addNote(base, into, { midi: p.inDrums ? p.drum : p.midi, start: s, dur: drawLen(), vel: 96 });
        if (!res.picked.length) return;
        apply(res);
        drag = { mode: "size", base: res.riff, from: p, pick: res.picked[0], picks: res.picked, moved: true, drawn: true, start: s };
      }
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener("pointermove", (ev) => {
      if (drag) {
        const p = at(ev), g = grid();
        const dWhole = p.whole - drag.from.whole;
        /* up and down: semitones on the keyboard; in the strip, a drum hit moves to the sound of the row it is dragged to */
        const dragged = pickedNotes(drag.base, [drag.pick])[0];
        const isDrum = dragged && drag.base.tracks[dragged.track].inst === "drums";
        const dMidi = isDrum ? (p.inDrums && p.drum !== null && drag.picks.length === 1 && drumRowOf(p.drum) !== drumRowOf(dragged.note.midi) ? p.drum - dragged.note.midi : 0) : (p.inDrums ? 0 : p.midi - drag.from.midi);
        if (drag.mode === "move") {
          const dt = snap(dWhole, g);
          if (!drag.moved && fcmp(dt, frac(0)) === 0 && dMidi === 0) return;
          const res = moveNotes(drag.base, drag.picks, dt, dMidi);
          apply(res, !drag.moved);
          drag.moved = true;
        } else {
          const n = pickedNotes(drag.base, [drag.pick])[0];
          if (!n) return;
          const s = startFrac(n.note, drag.base.sig);
          const endW = Math.max(fracValue(s) + fracValue(g), p.whole);
          let len = fsub(snap(endW, g), s);
          if (fcmp(len, g) < 0) len = g;
          if (drag.drawn && fcmp(len, n.note.dur) === 0 && !drag.resized) return;
          const res = resizeNotes(drag.base, [drag.pick], len, g);
          apply(res, !drag.moved);
          drag.moved = true; drag.resized = true;
        }
        return;
      }
      /* the cursor says what a press would do */
      const hit = ev.target.closest && ev.target.closest(".rf-n");
      if (!hit) { const q = at(ev); svg.style.cursor = q.py < LANE && q.px >= GUTTER ? (riffUi(d).step ? "pointer" : "text") : "crosshair"; return; }
      const r = hit.getBoundingClientRect();
      svg.style.cursor = ev.clientX > r.right - EDGE && r.width > EDGE * 2 ? "ew-resize" : "grab";
    });
    const end = () => { drag = null; if (frozen) { frozen = null; draw(); } };
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", end);

    /* ---------- THE LANE, typed into (step 4): one bar at a time, over the bar it names ---------- */
    const laneIn = byId("rfLaneIn");
    let laneBar = -1;
    const editBar = (b) => {
      laneBar = b;
      const bars = barsOf(riff);
      laneIn.value = bars[b] ? bars[b].join(" ") : "";
      const k = svg.getBoundingClientRect().width / geo.W;
      laneIn.style.left = `${(geo.x(b * geo.barWhole) + 14) * k}px`;
      laneIn.style.width = `${Math.max(90, geo.BAR_W * k - 20)}px`;
      laneIn.hidden = false;
      laneIn.focus(); laneIn.select();
      tell(`Bar ${b + 1}'s chords: type them with a space between, then Enter.`);
    };
    const keepBar = () => {
      if (laneBar < 0) return true;
      const res = setBarChords(riff, laneBar + 1, laneIn.value);
      if (res.error) { tell(res.error); return false; }
      if (res.riff !== riff && JSON.stringify(res.riff.changes) !== JSON.stringify(riff.changes)) apply({ riff: res.riff, picked: picks });
      return true;
    };
    const closeLane = () => { laneBar = -1; laneIn.hidden = true; };
    laneIn.addEventListener("keydown", (ev) => {
      ev.stopPropagation();   // typing chords never plays the keys or nudges notes
      if (ev.key === "Escape") { closeLane(); tell(""); wrap.focus({ preventScroll: true }); return; }
      if (ev.key === "Enter" || ev.key === "Tab") {
        ev.preventDefault();
        const b = laneBar;
        if (!keepBar()) return;
        closeLane();
        if (ev.key === "Tab" && b + (ev.shiftKey ? -1 : 1) >= 0 && b + (ev.shiftKey ? -1 : 1) < riff.bars) editBar(b + (ev.shiftKey ? -1 : 1));
        else { tell(""); wrap.focus({ preventScroll: true }); }
      }
    });
    laneIn.addEventListener("blur", () => { if (laneBar >= 0 && keepBar()) closeLane(); });
    byId("rfCompBtn").addEventListener("click", () => {
      if (!riff) return;
      const res = compRiff(riff);
      if (res.error) { tell(res.error); return; }
      apply({ riff: res.riff, picked: [] });
      tell(res.said);
    });

    /* ---------- the keys, while the roll has focus ---------- */
    const del = () => { if (picks.length) { apply(removeNotes(riff, picks)); picks = []; draw(); } };
    wrap.addEventListener("keydown", (ev) => {
      if (!riff || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if ((ev.key === "Delete" || ev.key === "Backspace") && picks.length) { ev.preventDefault(); del(); return; }   // with nothing picked, Backspace is step input's
      if (ev.key === "Escape") { picks = []; if (riffUi(d).step) setRiffUi(d, { step: false }); draw(); return; }
      if (!picks.length) return;
      const g = grid() === GRIDS.off ? GRIDS["1/16"] : grid();
      const nudge = { ArrowUp: [frac(0), ev.shiftKey ? 12 : 1], ArrowDown: [frac(0), ev.shiftKey ? -12 : -1],
        ArrowLeft: [frac(-g.n, g.d), 0], ArrowRight: [g, 0] }[ev.key];
      if (!nudge) return;
      ev.preventDefault();
      apply(moveNotes(riff, picks, nudge[0], nudge[1]));
    });
    byId("rfDelBtn").addEventListener("click", del);
    byId("rfQuantBtn").addEventListener("click", () => {
      if (!riff) return;
      const g = grid();
      const res = quantizeNotes(riff, picks.length ? picks : null, g);
      apply(res);
      if (!picks.length) picks = [];
      tell(`${picks.length ? `${picks.length} picked notes` : "Every note"} on the ${riffUi(d).grid === "off" ? "fine" : riffUi(d).grid} grid.`);
    });

    /* ---------- the playhead, carried between beats by the frame clock ---------- */
    listen(d, RIFF_HEAD, (m) => {
      if (!m || !m.playing) {
        head = null;
        if (raf) { w.cancelAnimationFrame(raf); raf = null; }
        if (headLine) headLine.style.display = "none";
        return;
      }
      head = { at: m.at, t: w.performance.now() / 1000 + m.lead, wholeSec: m.wholeSec };
      if (!raf) raf = w.requestAnimationFrame(tick);
    });
    const tick = () => {
      raf = null;
      if (!head || !geo || !riff || !headLine) return;
      const loop = riff.bars * geo.barWhole;
      let pos = head.at + Math.max(0, w.performance.now() / 1000 - head.t) / head.wholeSec;
      pos = ((pos % loop) + loop) % loop;
      const X = geo.x(pos);
      headLine.setAttribute("x1", X); headLine.setAttribute("x2", X);
      headLine.style.display = "";
      raf = w.requestAnimationFrame(tick);
    };
  },
};
