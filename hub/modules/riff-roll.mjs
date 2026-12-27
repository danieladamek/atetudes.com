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
  pickedNotes, addTrack, removeTrack, moveTrack, setTrackInst, setMix, mixOf, trackName, fadd, setKey, setVelocity } from "../../engine/riff-edit.mjs";
import { INSTRUMENTS, MAX_TRACKS } from "../../engine/midi-loop.mjs";
import { drumName, DRUM_ROWS, drumRowOf } from "../../engine/riff-voices.mjs";
import { barsOf, setBarChords, compRiff, suggestKey, KEY_CHOICES } from "../../engine/riff-comp.mjs";
import { FAM_COLOR } from "../../engine/degree-palette.mjs";
import { keyReadOf, keyLabel } from "../riff-colors.mjs";
import { listen } from "../bus.mjs";
import { setRiff, listenRiff, riffUi, setRiffUi, listenRiffUi, RIFF_HEAD } from "../riff-bus.mjs";

const SVG = "http://www.w3.org/2000/svg";
const BLACK = new Set([1, 3, 6, 8, 10]);
const ROW = 14, GUTTER = 42, LANE = 22, MIN_BAR_W = 150, EDGE = 6, GAP = 12, DROW = 16, VEL_H = 54;
const DRUM_LABEL = { cymbal: "cymbal", "open hat": "open hat", "closed hat": "hat", tom: "tom", snare: "snare", stick: "stick", kick: "kick", perc: "perc" };
const DARK_LABEL = new Set(["4", "6", "7"]);
/* WHAT PLAYS A TRACK, drawn small in ink beside its name (the mockup's row icon; never a hue): keys, a synth's wave, a bass's
 * neck, a drum */
const INST_ICON = {
  piano: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 5v14M13 5v14M18 5v14" stroke="currentColor" stroke-width="1.3"/><path d="M6.6 5h2.8v7H6.6zM11.6 5h2.8v7h-2.8zM16.6 5h2.8v7h-2.8z" fill="currentColor"/></svg>',
  synth: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 12.5c1.5-5 3-5 4.5 0s3 5 4.5 0 3-5 4.5 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  bass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 9.5L20 4M18 2.5l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M13.6 8.2c-2.2-.6-4.4.2-5.3 1.8-.5.9-1.6 1.1-2.6 1.4-2.3.7-3.3 3.6-1.6 5.6l1 1c2 1.7 4.9.7 5.6-1.6.3-1 .5-2.1 1.4-2.6 1.6-.9 2.4-3.1 1.8-5.3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 13.5l2.5 2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  drums: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="10" rx="8.5" ry="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 10v6c0 1.8 3.8 3.2 8.5 3.2s8.5-1.4 8.5-3.2v-6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 2.5l4 6M17 2.5l-4 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};   // dark text on the light marks (silver, cyan, amber)

/** the rows to draw: the pitched notes' span plus a margin, never less than two octaves, centred on middle C when empty
 * (the drums have their own strip, so their numbers never stretch the keyboard) */
export function rollRange(riff) {
  const all = riff.tracks.filter((t) => t.inst !== "drums").flatMap(notesOf).map((n) => n.midi);
  let lo = all.length ? Math.min(...all) - 3 : 48, hi = all.length ? Math.max(...all) + 3 : 72;
  while (hi - lo < 24) { lo -= 1; hi += 1; }
  return { lo: Math.max(0, lo), hi: Math.min(127, hi) };
}

for (const inst of INSTRUMENTS) if (!INST_ICON[inst]) throw new Error(`riff-roll: no icon for the ${inst} track`);

export const riffRoll = {
  id: "riff-roll",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-roll-card",
  order: 2,
  controls: ["rfRoll", "rfKeySel", "rfKeyHint", "rfDelBtn", "rfQuantBtn", "rfLaneIn", "rfStepBtn", "rfStepKeys", "rfRestBtn",
    "rfBackBtn", "rfPickSay"],

  /* THE ROLL CARD as the Recorder mockup draws it (Daniel 261226): its title, the riff's KEY (the notes' colors read from
   * it, so a riff recorded from scratch is given one here, or offered the key its notes fit), and at the right the edits —
   * step input, Quantize notes, Delete. The tracks have their own card beside it (riff-tracks.mjs). */
  markup: `
  <h2 class="rf-rollh">Roll</h2>
  <div class="rf-rollbar">
    <label class="rf-keyf" title="the riff's key: each note wears the color of its degree in it">Key <select id="rfKeySel" data-control="rfKeySel"><option value="">none</option>${KEY_CHOICES.map((k) => `<option value="${k}">${keyLabel(k)}</option>`).join("")}</select></label>
    <button id="rfKeyHint" data-control="rfKeyHint" class="rf-keyhint" hidden title="give the riff the key its notes fit best, so each note shows its degree"></button>
    <span class="rf-pick" id="rfPickSay" data-control="rfPickSay" role="status"></span>
    <span class="rf-ops">
      <span class="rf-stepkeys" id="rfStepKeys" data-control="rfStepKeys">
        <button id="rfBackBtn" data-control="rfBackBtn" title="take back the step before the cursor (Backspace)" disabled>← Back</button>
        <button id="rfRestBtn" data-control="rfRestBtn" title="leave a step empty (→)" disabled>Rest →</button>
      </span>
      <button id="rfStepBtn" data-control="rfStepBtn" aria-pressed="false" title="step input: play a note or a chord and it lands at the cursor, one snap step long; the cursor moves on">Step input</button>
      <button id="rfQuantBtn" data-control="rfQuantBtn" class="rf-strong" title="move the picked notes (or every note) onto the Snap grid">Quantize notes</button>
      <button id="rfDelBtn" data-control="rfDelBtn" class="rf-strong" title="delete the picked notes (Delete)" disabled>Delete</button>
    </span>
  </div>
  <div class="rf-rollwrap" tabindex="0" role="region" aria-label="the roll: click to draw a note, drag a note to move it, drag its right edge to stretch it; arrow keys nudge, Delete removes"><svg id="rfRoll" data-control="rfRoll" role="img" aria-label="the riff's notes"></svg><input type="text" id="rfLaneIn" data-control="rfLaneIn" spellcheck="false" autocomplete="off" hidden aria-label="this bar's chords, space between them (Enter keeps them, Tab goes to the next bar, Escape leaves them)"></div>
  <div class="hint info">Time runs left to right, bar by bar under the riff's chords; pitch runs low to high beside a keyboard. Click an empty spot to draw a note in the picked track, on the Snap grid; drag right before letting go to make it longer. Click a note to pick it (Shift adds more), drag it to move, drag its right edge to stretch. The arrow keys nudge what is picked (Shift moves an octave), Delete removes it, and Undo takes back any change. Quantize notes moves the picked notes, or every note when none is picked, onto the Snap grid. Key gives the riff its key: each note then wears the color of its degree in that key, and the notes are spelled in it. A riff with no key is drawn in ink; once it has notes, the button beside Key offers the key they fit best. A drum hit has no degree: it is ink, named by its sound, in its own strip under the keyboard, one row a sound (click a row to add a hit; with the drum track picked the keys play drums: A kick, S snare, D hat, F open hat, G tom, H cymbal, W stick). The tracks you aren't editing show as thin, faded bars. Under the roll, the vel lane shows how hard each note of the picked track is played (a MIDI keyboard or pad records it; a drawn note gets 96 of 127): drag a stalk up or down to change it, and every picked note moves with it. Click the strip above the roll to type a bar's chords (space between two in a bar; Enter keeps them, Tab goes to the next bar). Step input places notes without the clock: play a note or a chord and it lands at the dashed cursor, one snap step long, and the cursor moves on; → leaves a rest, Backspace takes a step back, and a click on the bar numbers moves the cursor.</div>`,

  styles: `
.rf-trk{border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);cursor:pointer;min-width:0}
.rf-trk-top{display:flex;gap:8px;align-items:center;padding:6px 10px 6px 6px}
.rf-trk-num{flex:0 0 auto;display:grid;place-items:center;width:32px;height:30px;padding:0;border:0;background:none;color:var(--ink);cursor:pointer;border-radius:6px}
.rf-trk-num svg{width:22px;height:22px}
.rf-trk-top input{font:inherit;font-size:14.5px;min-width:0;width:0;flex:1;border:1px solid transparent;border-radius:6px;padding:4px 4px;background:transparent;color:var(--ink);cursor:pointer}
.rf-trk-top input::placeholder{color:var(--ink);opacity:1}
.rf-trk-top input:focus{border-color:var(--line);cursor:text}
.rf-trk-n{font-size:12.5px;color:var(--gray);font-variant-numeric:tabular-nums}
.rf-rollh{float:left;margin:10px 18px 0 0!important}
.rf-rollbar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 56px 12px 0;min-height:38px}
.rf-keyf{display:flex;gap:7px;align-items:center;font-size:13px;color:var(--gray)}
.rf-keyf select{font:inherit;font-size:14px;font-weight:bold;color:var(--ink);background:var(--field,#fff);border:1px solid var(--line);border-radius:8px;padding:6px 9px;cursor:pointer}
.rf-keyhint{font:inherit;font-size:13px;padding:6px 11px;border:1px dashed var(--gray);border-radius:8px;background:transparent;color:var(--ink);cursor:pointer}
.rf-pick{font-size:12.5px;color:var(--gray);min-width:0;flex:1 1 120px}
.rf-ops{display:flex;gap:8px;align-items:center;margin-left:auto}
.rf-stepkeys{display:flex;gap:8px}
.rf-ops button{font:inherit;font-size:14px;padding:7px 14px;border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
.rf-ops button.rf-strong{font-weight:bold}
.rf-ops button:disabled{opacity:.45;cursor:default}
.rf-rollwrap{position:relative;overflow-x:auto;border-radius:8px;background:var(--card);outline-offset:2px;clear:both}
#rfLaneIn{position:absolute;top:1px;height:22px;box-sizing:border-box;font:inherit;font-size:13px;font-weight:700;padding:0 6px;border:1.5px solid var(--ink);border-radius:5px;background:var(--card);color:var(--ink)}
#rfRoll{display:block;touch-action:none;user-select:none;-webkit-user-select:none}
#rfRoll .rf-k{fill:var(--edge);opacity:.55}
#rfRoll .rf-beat{stroke:var(--edge);stroke-width:1}
#rfRoll .rf-barl{stroke:var(--line);stroke-width:1.5}
#rfRoll .rf-key{stroke:var(--card);stroke-width:1}
#rfRoll .rf-lab{font-size:9px}
#rfRoll .rf-num{font-size:10.5px;fill:var(--gray)}
@media (max-width:600px){
  .rf-rollbar{margin-right:0}
  .rf-rollh{float:none;margin:0 0 8px!important}
  .rf-ops{margin-left:0}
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
      /* THE VELOCITY LANE (Daniel 261227) at the foot: how hard each note of the picked track is played, a stalk a note */
      const velTop = drumTop + drumN * DROW + GAP;
      const W = GUTTER + riff.bars * BAR_W, H = velTop + VEL_H;
      const x = (whole) => GUTTER + (whole / barWhole) * BAR_W;
      const y = (midi) => LANE + (hi - midi) * ROW;
      const dy = (midi) => drumTop + drumRowOf(midi) * DROW;
      geo = { lo, hi, W, H, BAR_W, barWhole, x, y, pitchH, drumTop, drumN, velTop };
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
      const read = keyReadOf(riff), chosen = riffUi(d).track;
      /* A NOTE OUTSIDE THE KEY (Daniel 261227, option 3 of the outside-notes mockup) is hollow: outlined in the color of the
       * degree it alters, with faint stripes of that color inside, so an outside G♭ (striped) never reads as the key's G (the
       * 5's black bar, white-ringed on the stage). One stripe pattern a family, made when first needed. */
      const outFill = {};
      const lineOf = (f) => (f === "5" ? "var(--ring5,#212126)" : FAM_COLOR[f]);
      const stripes = (f) => {
        if (outFill[f]) return outFill[f];
        const defs = svg.querySelector("defs") || el("defs", {}, svg);
        const pat = el("pattern", { id: "rfOut" + f, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
        el("rect", { width: 6, height: 6, style: "fill:var(--card)" }, pat);
        el("rect", { width: 2.2, height: 6, style: `fill:${lineOf(f)};opacity:.55` }, pat);
        return (outFill[f] = `url(#rfOut${f})`);
      };
      const picked = new Set(picks.map((p) => `${p.track}:${p.index}`));
      riff.tracks.forEach((t, ti) => {
        notesOf(t).forEach((n, ni) => {
          const s = fracValue(startFrac(n, riff.sig));
          const x0 = x(s), wd = Math.max(3, x(s + fracValue(n.dur)) - x0 - 1);
          /* a drum hit has no degree: it is ink, in its sound's row of the strip (golden rule 8: degree colors mean function only) */
          const drums = t.inst === "drums";
          const r = read && !drums ? read(n) : null, f = r ? r.fam : null, out = !!(r && r.out);
          const fill = out ? stripes(f) : f ? FAM_COLOR[f] : "var(--ink)";
          const ink = out ? lineOf(f) : f ? (DARK_LABEL.has(f) ? "#212126" : "#FFFFFF") : "var(--onink,#fff)";
          const isPick = picked.has(`${ti}:${ni}`);
          /* a note's look is written on the note (the door gate holds every CSS rule to something on the page, and an
           * empty riff has no notes) */
          const mine = ti === chosen;
          let style = `fill:${fill}`;
          if (isPick) style += ";stroke:var(--mark,#212126);stroke-width:2px;stroke-dasharray:3 2";
          else if (out) style += `;stroke:${lineOf(f)};stroke-width:2px`;
          else if (f === "5") style += ";stroke:var(--ring5,none);stroke-width:1.5px";
          /* THE TRACKS YOU AREN'T EDITING step back (Daniel 261226): a thinner bar, faded; the picked track is drawn whole */
          if (!mine) style += ";opacity:.38";
          const top = drums ? dy(n.midi) : y(n.midi), h = drums ? DROW : ROW;
          /* an outline sits inside the bar, so a hollow note is no wider than a filled one */
          const inset = out && !isPick ? 1 : 0;
          el("rect", { class: "rf-n", style, x: x0 + inset, y: top + (mine ? 1 : 4) + inset, width: wd - 2 * inset, height: (mine ? h - 2 : h - 8) - 2 * inset,
            rx: mine ? 2 : 1.5, "data-track": ti, "data-index": ni, "data-pitch": n.pitch, ...(out ? { "data-out": "1" } : {}) }, svg);
          const halo = out ? ";font-weight:700;paint-order:stroke;stroke:var(--card);stroke-width:3px" : "";
          if (mine && wd > 22) el("text", { class: "rf-nl", style: `font-size:8.5px;fill:${ink};pointer-events:none${halo}`,
            x: x0 + 3 + 2 * inset, y: top + h - (drums ? 4 : 3) - 1.5 * inset }, svg).textContent = drums ? drumName(n.midi) : n.pitch;
        });
      });
      /* the velocity lane: a band in the grays, "vel" in the gutter, and for each note of the picked track an ink stalk as
       * tall as its velocity (127 the band's height), its cap a dot; a picked note's stalk is drawn heavier */
      el("line", { class: "rf-barl", x1: 0, x2: W, y1: velTop - GAP / 2, y2: velTop - GAP / 2 }, svg);
      el("rect", { class: "rf-k", x: GUTTER, y: velTop, width: W - GUTTER, height: VEL_H }, svg);
      el("text", { class: "rf-num", x: 4, y: velTop + 14, style: "font-size:10px" }, svg).textContent = "vel";
      const vt = riff.tracks[chosen];
      if (vt) notesOf(vt).forEach((n, ni) => {
        const X = x(fracValue(startFrac(n, riff.sig))) + 1.5, top = velTop + VEL_H - 3 - (n.vel / 127) * (VEL_H - 8);
        const pk = picked.has(`${chosen}:${ni}`);
        const g = el("g", { class: "rf-v", "data-track": chosen, "data-index": ni, "data-vel": n.vel, style: "pointer-events:none" }, svg);
        el("line", { x1: X, x2: X, y1: velTop + VEL_H - 1, y2: top, style: `stroke:var(--ink);stroke-width:${pk ? 3 : 1.6}px` }, g);
        el("circle", { cx: X, cy: top, r: pk ? 3.6 : 2.8, style: "fill:var(--ink)" }, g);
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

    /* THE TRACK LIST (step 3; its own card since the mockup was made exact, 261226): a row a track — what plays it, its
     * name, its note count. The rows are built once for a number of tracks and painted in place after, so a name being
     * typed keeps what is typed. The PICKED track's mix sits under the list, one panel (riff-tracks.mjs's markup). */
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
        row.innerHTML = `<div class="rf-trk-top"><button type="button" class="rf-trk-num"></button><input type="text" maxlength="24" spellcheck="false" aria-label="track ${i + 1}'s name"><span class="rf-trk-n"></span></div>`;
        const [pick, name, count] = row.querySelectorAll(".rf-trk-top > *");
        pick.addEventListener("click", () => setRiffUi(d, { track: i }));
        row.addEventListener("pointerdown", (ev) => { if (!ev.target.closest("button")) setRiffUi(d, { track: i }); });
        name.addEventListener("change", () => mixChange(i, { name: name.value }, true));
        name.addEventListener("keydown", (ev) => { if (ev.key === "Enter") name.blur(); });
        tracks.appendChild(row);
        return { row, pick, name, count, inst: null };
      });
    };
    /* the picked track's mix: one panel, bound to whichever track is picked when it is touched */
    const mixEls = { inst: byId("rfTrkInst"), mute: byId("rfTrkMute"), solo: byId("rfTrkSolo"), level: byId("rfTrkLevel"), pan: byId("rfTrkPan") };
    const cur = () => riffUi(d).track;
    mixEls.mute.addEventListener("click", () => mixChange(cur(), { mute: !mixOf(riff.tracks[cur()]).mute }, true));
    mixEls.solo.addEventListener("click", () => mixChange(cur(), { solo: !mixOf(riff.tracks[cur()]).solo }, true));
    mixEls.inst.addEventListener("change", () => apply(setTrackInst(riff, cur(), mixEls.inst.value)));
    for (const key of ["level", "pan"]) {
      const el = mixEls[key];
      let sliding = false;
      el.addEventListener("input", () => { mixChange(cur(), { [key]: +el.value }, !sliding); sliding = true; });
      el.addEventListener("change", () => { sliding = false; });
      el.addEventListener("dblclick", () => mixChange(cur(), { [key]: key === "level" ? 80 : 0 }, true));   // back to the middle
    }
    const paintBar = () => {
      if (rows.length !== riff.tracks.length) buildRows();
      const chosen = riffUi(d).track, act = d.activeElement;
      riff.tracks.forEach((t, i) => {
        const r = rows[i], m = mixOf(t), n = notesOf(t).length;
        if (r.inst !== t.inst) { r.pick.innerHTML = INST_ICON[t.inst] || INST_ICON.piano; r.inst = t.inst; }
        r.pick.title = `put new notes in track ${i + 1}, ${trackName(t)}`;
        r.pick.setAttribute("aria-label", `track ${i + 1}: ${t.inst}`);
        r.pick.setAttribute("aria-pressed", String(i === chosen));
        r.row.style.borderColor = i === chosen ? "var(--ink)" : "";   // the picked track: an ink edge, never a hue
        r.row.style.boxShadow = i === chosen ? "inset 0 0 0 1px var(--ink)" : "";
        r.name.placeholder = t.inst;
        if (act !== r.name) r.name.value = m.name;
        r.count.title = `${n} note${n === 1 ? "" : "s"}${m.mute ? " · muted" : ""}${m.solo ? " · soloed" : ""}`;
        r.count.textContent = String(n) + (m.mute ? " · M" : "") + (m.solo ? " · S" : "");
      });
      const t = riff.tracks[chosen], m = mixOf(t);
      if (act !== mixEls.inst) mixEls.inst.value = t.inst;
      toggleLook(mixEls.mute, m.mute); toggleLook(mixEls.solo, m.solo);
      if (act !== mixEls.level) mixEls.level.value = String(m.level);
      if (act !== mixEls.pan) mixEls.pan.value = String(m.pan);
      mixEls.level.title = `level ${m.level}`;
      mixEls.pan.title = m.pan === 0 ? "pan: centre" : `pan: ${m.pan < 0 ? "left" : "right"} ${Math.abs(m.pan)}`;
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
      paintKey();
    };
    /* THE KEY (261226: "a clear way for a riff recorded from scratch to get its key, so its notes are colored"): the menu
     * states the riff's key; with none, and notes to read, the button beside it offers the key they fit best (the
     * engine's suggestKey, from how long each pitch class sounds). Either way it is one change, and one undo. */
    const keySel = byId("rfKeySel"), keyHint = byId("rfKeyHint");
    let offered = null;
    const paintKey = () => {
      if (d.activeElement !== keySel) keySel.value = riff.key && KEY_CHOICES.includes(riff.key) ? riff.key : "";
      if (riff.key && !KEY_CHOICES.includes(riff.key)) keySel.value = "";
      const s = riff.key ? null : suggestKey(riff);
      offered = s ? s.key : null;
      keyHint.hidden = !offered;
      if (offered) keyHint.textContent = `Color in ${keyLabel(offered)}`;
    };
    const takeKey = (k) => {
      const res = setKey(riff, k || null);
      if (res.refused) { tell(res.refused); return; }
      apply({ riff: res.riff, picked: picks });
      tell(k ? `Colored by degree in ${keyLabel(k)}.` : "No key: the notes are in ink.");
    };
    keySel.addEventListener("change", () => takeKey(keySel.value));
    keyHint.addEventListener("click", () => { if (offered) takeKey(offered); });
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
      if (p.py >= geo.velTop) {   // the velocity lane: press a stalk (the nearest note at or left of the pointer) and drag it
        ev.preventDefault();
        const t = riffUi(d).track, notes = riff.tracks[t] ? notesOf(riff.tracks[t]) : [];
        let best = -1, bx = Infinity;
        notes.forEach((n, i) => { const dx = p.px - geo.x(fracValue(startFrac(n, riff.sig))); if (dx >= -6 && Math.abs(dx) < bx && dx < 40) { bx = Math.abs(dx); best = i; } });
        if (best < 0) return;
        const key = `${t}:${best}`;
        const group = picks.some((q) => `${q.track}:${q.index}` === key) ? picks.filter((q) => q.track === t) : [{ track: t, index: best }];
        drag = { mode: "vel", base: riff, picks: group, moved: false };
        velAt(p);
        svg.setPointerCapture(ev.pointerId);
        return;
      }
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
    const velAt = (p) => {
      const v = Math.max(1, Math.min(127, Math.round(((geo.velTop + VEL_H - 3 - p.py) / (VEL_H - 8)) * 127)));
      apply(setVelocity(drag.base, drag.picks, v), !drag.moved);
      drag.moved = true;
      tell(`Velocity ${v} (of 127)${drag.picks.length > 1 ? ` on ${drag.picks.length} notes` : ""}.`);
    };
    svg.addEventListener("pointermove", (ev) => {
      if (drag && drag.mode === "vel") { velAt(at(ev)); return; }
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
      if (!hit) { const q = at(ev); svg.style.cursor = q.py >= geo.velTop ? "ns-resize" : q.py < LANE && q.px >= GUTTER ? (riffUi(d).step ? "pointer" : "text") : "crosshair"; return; }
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
