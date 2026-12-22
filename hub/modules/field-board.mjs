/* field-board.mjs — ON THE NECK: Multetudes' neck, v0.9's card (children 0,
 * 2, 3a; the surface rework of 2026-08-29 under the identical-to-v0.9
 * ruling).
 *
 * THIS BOARD IS MULTETUDES' ON THE NECK. The two-necks question was resolved
 * by the 2026-08-28 afternoon ruling: v0.9 has one neck, the kill-condition
 * measurement is finished, so the door stops mounting the tetrad board and
 * this board carries the component's name. fretboard-stage.mjs is untouched —
 * the family component was not modified to fit; a different neck for a
 * different app is the register's business, and the entry exists.
 *
 * WHAT IT RENDERS (v0.9's card, structurally verbatim): the neck with the
 * field ghosted; the window (the ratified rigid rectangle) with its MOVE GRIP
 * and two EDGE HANDLES; the string-set squares and the pattern-bracket gutter
 * right of fret 15 (the bracket itself is 3b's and stays empty until then);
 * the right rail — Placement, the figure address and input (inert, 3b), and
 * the box-gesture prose behind the ⓘ; the transport rail (metronome check,
 * bar split, voice) and the mixer (harmony · bass) beneath; the legend.
 *
 * WHAT IT OWNS vs HEARS (§4.2.3): owns the run (`strings`), the window's
 * design (`startDeg`, `nearFret`) and the ceiling (`notesPer`); hears key,
 * scale, object, take and the reference from the Harmony card and derives
 * everything it draws. The mixer and voice announce MIXER; the metronome
 * check is a second view of CLOCK_STATE.click (one state, two views — the
 * family's own rule); the pulse dot renders BEAT.
 *
 * WHAT IS DERIVED, AND FROM WHERE (golden rule 1):
 *   the field                engine/field.mjs      field() / notesOn()
 *   the window               engine/position.mjs   positionOf/step/reanchor/regionOf
 *   the run and its label    engine/string-run.mjs makeRun / fromSetIndex
 *   the selection            engine/selection.mjs  oneOfEach/everyOccurrence/scaleTake
 * Nothing musical is restated here; deriveField asserts the walk against a
 * closed-form count before anything draws.
 *
 * The setIndex migration, the coexistence rule for live shape-half messages,
 * and the design-translating set change are unchanged from children 2–3a and
 * keep their mutation proofs (bite 10–15).
 */
import { field, notesOn, OPEN_MIDI, STRINGS } from "../../engine/field.mjs";
import { NAMED_TUNINGS, nameOf, readTuning, describeTuning, openLabel, canStep, stepped, canStepAll, steppedAll, totalOffsets, STANDARD_NAME } from "../../engine/tunings.mjs";
import { pentatonicBreak, describeGamut } from "../../engine/gamut.mjs";
import { inGamut } from "../../engine/position.mjs";
import { SHARED } from "../../engine/shared-config.mjs";
import { alteredDegree } from "../../engine/chord.mjs";
import { positionOf, step, reanchor, regionOf, materialIn, windowLo } from "../../engine/position.mjs";
import { makeRun, fromSetIndex } from "../../engine/string-run.mjs";
import { diatonicTones, objectOffsets, oneOfEach, everyOccurrence, scaleTake, orderBy, bracketOf, offersOn, gripFit, materialFor, chordSuppliedSentence, capOf, extensionSentence } from "../../engine/selection.mjs";
import { placeReference, referenceChoicesFor, centreDegreeOf, centreMaterialRef, reRead, soundedBass, soundedChoicesFor, compositeOver } from "../../engine/reference.mjs";
// 260917 item 5: the mode names, the one table
import { MODES } from "../../engine/field.mjs";
import { progressionOf, chordAt, movementWord, keyAt } from "../../engine/progression.mjs";
import { STRING_SETS } from "../../engine/tetrad-sequence.mjs";
import { NOTE_VOICE_NAMES } from "../../engine/voices.mjs";
import { SPLITS } from "../../engine/drill.mjs";
import { CONFIG_CHANGED, STEP_CHANGED, NOTE, MIXER, CLOCK, CLOCK_STATE, BEAT, listen, announce } from "../bus.mjs";
import { fieldDimmer } from "../field-dimmer.mjs";
import { mountMini } from "../mini.mjs";
import { clockMarkup, mountClock } from "../clock.mjs";
import { legendHTML } from "../legend.mjs";
import { motifOf, motifNamer } from "../motif.mjs";
import { mountReadout, seatReadout } from "../readout.mjs";
import { BRAND_AT } from "../brand.mjs";
// 260917 item 1: the pick, and the ONE alias site for saved études' `dyad`
import { tonePick, pickOf } from "../../engine/selection.mjs";
// the degree palette, stated once (260918, item 2a — was a hand-copied literal here)
import { FAM_COLOR, FAM_TEXT, FAM, ANNOTATION_GRAY } from "../palette.mjs";
import { starburst } from "../marks.mjs";
import { objectFollowsTones } from "../object-of-tones.mjs";
import { stageSvg, STAGE } from "../stage.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
/* the reference's neck geometry, verbatim; the viewBox is 120 wider to seat
 * the set squares AND the pattern-bracket gutter, as v0.9 draws them */
const NFRETS = 15, FX0 = 46, FW = 71, SY0 = 34, SGAP = 34;
/* the loss message's role word (260923): "root", else the ordinal of the role token */
const roleWord = (r) => (r === "R" ? "root" : /^\d+$/.test(r) ? r + ({ 1: "st", 2: "nd", 3: "rd" }[r % 10 === 1 && r !== "11" ? 1 : r % 10 === 2 && r !== "12" ? 2 : r % 10 === 3 && r !== "13" ? 3 : 0] || "th") : r);
const STR_X = FX0 + NFRETS * FW + 42;
const BRK_X = FX0 + NFRETS * FW + 76;
const fx = (f) => (f === 0 ? FX0 - 22 : FX0 + (f - 0.5) * FW);
const fy = (str) => SY0 + (str - 1) * SGAP;


const SCALE_WORD = { major: "major", harm: "harmonic minor", mel: "melodic minor" };
const ORD = ["root", "2nd", "3rd", "4th", "5th", "6th", "7th"];
/* THE REFUSAL'S RED — ONE SITE, two renderings (night 85): the absence drawn inside the window (260908) and the refusal
 * said under the neck (Daniel, 2026-10-02). Spec v1.6 §7 rule 8, borrowing 3 — the places the app says no. */
const REFUSAL_RED = "#B82929";

/** the field's dots, derived then asserted — never drawn before both. The
 * walk is engine/field.mjs's notesOn; the assertion is a CLOSED FORM computed
 * with different arithmetic (a pc's first fret on the string, plus its +12
 * recurrence when that first fret is ≤ 3), so the check cannot be the
 * derivation grading itself. */
export function deriveField(fld) {
  const dots = [];
  for (let s = 1; s <= 6; s++) {
    const ns = notesOn(s, fld, NFRETS);
    const open = ns.length && ns[0].fret === 0 ? ns[0].midi : null;
    const predicted = fld.pcs.reduce((a, pc) => {
      const base = (open !== null ? open : ns[0].midi - ns[0].fret);
      const f0 = (((pc - base) % 12) + 12) % 12;
      return a + (f0 <= NFRETS - 12 ? 2 : 1);
    }, 0);
    if (ns.length !== predicted)
      throw new Error(`field-board: string ${s} carries ${ns.length} field notes, arithmetic says ${predicted}`);
    dots.push(...ns);
  }
  for (const d of dots)
    if (fld.degOf(d.midi) < 0 || d.fret < 0 || d.fret > NFRETS)
      throw new Error("field-board: a derived dot is off the field or off the neck — the field's " +
        "dots are members; an off-field dot is drawn only as a role-carrying approach from the " +
        "figure's order (CR-1 §3), and this one carries " + (d.role ? `the role "${d.role}"` : "no role"));
  return dots;
}

export const fieldBoard = {
  id: "field-board",
  layer: "surface",
  requires: { field: true },
  mount_point: "boards",
  order: 18,
  controls: ["fieldSvg", "fdNSeg", "fdMoveSeg", "fdAddrSeg", "fdFigIn", "fdMetChk", "fdSplit",
    "fdRailBtn",
    "fdAllTones", "fdBpm", "fdMini", "fdMode"],
  /* the tuning rows' four ids (fdTuning · fdTuneNames · fdTuneName · fdTuneAll) are tuning-strip.mjs's markup since
   * 261012b; this board still paints and wires them by id, as it reads the mixer strip's */

  markup: `
  <!-- THE HEADER (260919, night 25 item 1 — ruled): the harmonic readout is
       the neck's LABEL, so it sits in the board header immediately after the
       title span, before a flex spacer; the shell appends ⓘ and ▾ to the
       panel afterwards and keeps the right edge — no shell change. Daniel's
       reason for the LEFT seat: the window sits in the low frets for most
       exercises, so a box after the title sits over its subject. Placed
       AFTER the title span so nothing about the collapsed summary changes.
       Content unchanged: the dot, the chord, its mode — the strip is
       scanned, the box is read. -->
  <!-- THE TRANSPORT COMES UP (night 62, 261014b — Daniel: "buried down there under … very hard to find";
       "right there in the header … right next to where the chord and the mode are displayed"): #fdMini,
       the neck's OWN mini (the 260919 clock row's, a view of the one clock through the bus — hub/mini.mjs,
       mounted here as in five other hosts), moves within this board from the under-neck row to this header,
       in flow after the readout — and since night 64 (injection 261015) AFTER THE SPACER, at the header's right: seated
       right after the readout it slid with the readout's text (15 px between C and F♯ — a control's position must
       not be a function of a neighbouring string's length, rule 12). Measured before the move: 785.6 px free beside the readout at 1280, 13 px
       at 390 — so at phone width the mini STACKS on its own row under the title-and-readout row (night 51's
       answer: stack, do not shrink); the readout keeps its ruled one row beside its title and gives up
       nothing. The shell's readhead grammar would seat a header mini beside a shrinking readout at ≤480 px
       (the keys board's layout); this board's own id-scoped rules below out-rank it for the neck. -->
  <div class="bh readhead" id="fdHead"><span>On the neck</span><div class="readbox" id="fdMode" data-control="fdMode"
        title="this bar's chord, and the mode it is in the context of the chosen scale"></div><span class="headspace"></span><!-- THE CLOCK CLOSES RANKS (260919, item 2 — ruled): transport, repeat,
             bar split, bpm, metronome — one functional family, contiguous, in
             that order. Layout only: the checkbox and bpm stay SECOND VIEWS of
             the Metronome card's state, the mini stays a view that asks.
             NIGHT 62 (261014b): the transport went UP to the header (above) —
             the row became repeat · bar split · bpm · metronome, closed up behind
             it. NIGHT 64 (ruling 261015): REPEAT LEFT TOO — night 63 made it the
             transport's state on the bus, shown in every mini including the
             header's above, and a view is PER SURFACE: a second copy on this board
             was a duplicate (not night 55's fork — the two agreed), and as a lone
             glyph among worded controls it had stopped reading as a control at
             all. The row is now bar split · bpm · metronome, in that order; the
             clock still closes ranks, with its transport in the header. The
             injection-261014c button (the glyph with its name) went with it.
             NIGHT 67 (261024b — Daniel, 261023: "up to the left of the transport in the neck view"): the row
             LEFT THIS BAND for the neck's header, seated just left of the mini — the clock and its transport
             one idea again (night 58's constant: a Transport card IS the clock). Same controls, same ids, same
             messages; only the seat moved. The under-neck band now opens with the tuning rows. --><span class="fd-headclock" id="fdClock">${clockMarkup({ ids: { split: "fdSplit", bpm: "fdBpm", click: "fdMetChk", pulse: "fdPulse" } })}</span><span class="mini fd-headmini" id="fdMini" data-control="fdMini"></span></div>
  <div class="fd-wrap">
    <div class="fd-neckcol">
    <svg id="fieldSvg" data-control="fieldSvg" viewBox="0 0 1280 260" tabindex="0"
      aria-label="the neck — the field, the window, the string set, and the selection"></svg>
    <!-- THE REFUSAL, UNDER THE NECK (night 85 — Daniel, 2026-10-02: "Under the neck for sure."). It amends his 260922b
         "a red message above the view": measured, both of that night's seats crossed marks — "below" three dots and the
         bottom handle, "above" two dots and the top handle. One line, the same words, beside nothing it describes. -->
    <div class="fd-refusal" id="fdRefusal"></div>
    </div>
    <div class="fd-rail" id="fdRail">
      <!-- THE RAIL IS NAMED FOR WHAT IT IS (261023, night 65 — motif approved by Daniel 261022, recorded by PO
           ruling 261023): it holds the motif's parts — placement, the take, movement, the figure. The name is
           the rail's, not the button's (rule 12); the button keeps its own title. -->
      <div class="fd-railtop"><span class="fd-railname" id="fdRailName">Motif</span><button id="fdRailBtn" data-control="fdRailBtn"
        title="collapse this rail">›</button></div>
      <div class="fd-cap">Placement</div>
      <!-- TAKE LIVES HERE NOW (260913, item 1 — D8): "every occurrence in
           the box" is unstatable without the neck, so the control sits
           beside the box's other two deciders. Unchecked = take "one",
           checked = take "all"; the VALUE is unchanged, only the seat and
           the label moved. -->
      <div class="fd-placerow">
        <div class="seg" id="fdNSeg" data-control="fdNSeg">
          <button data-nps="1" title="one note per string — only what can sound together">Grip</button>
          <button data-nps="3" class="on" title="a line along the set — every tone the chord has on a string, one after another; no hand holds them together, so nothing caps a string">Line</button>
        </div>
        <label class="chk fd-alltones" id="fdAllTonesLab"
          title="every occurrence in the box — off, one of each tone"><input
          type="checkbox" id="fdAllTones" data-control="fdAllTones"> all tones</label>
      </div>
      <div class="fd-cap">Movement</div>
      <div class="seg" id="fdMoveSeg" data-control="fdMoveSeg">
        <!-- strum / arpeggiate (260913, the PO's ruling): a block IS a
             strum (note-events has always staggered it), so the movement
             wears the truer word; the old engine strum flag (the harmony
             bed) was renamed bed in the same pass -->
        <button data-move="strum"
          title="the notes sound together — a chord">strum</button>
        <button data-move="arpeggiate" class="on"
          title="the notes sound in sequence, low to high across the bar">arpeggiate</button>
      </div>
      <div class="fd-cap">The figure is</div>
      <div class="seg" id="fdAddrSeg" data-control="fdAddrSeg">
        <button data-addr="pattern" class="on"
          title="a sequence of STRING numbers — 4,3,4,3,2,1; a repeat is the ordinal">pattern</button>
        <button data-addr="tones" title="roles — R, 3, 5, 7, 9, 11, 13">tones</button>
      </div>
      <div class="fd-cap">Figure</div>
      <input type="text" id="fdFigIn" data-control="fdFigIn" placeholder="4,3,4,3,2,1"
        autocomplete="off">
      <div class="hint fd-fignote" id="fdFigNote"></div>
      <div class="hint info"><b>Moving the box.</b> Drag the ■ grip to move it — across frets,
      and across strings with it. Drag the ● handles on its top and bottom edges to choose which
      strings it spans. With the neck focused, ← → step the frame one scale note and
      ↑ ↓ slide the whole set across the strings. Clicking any note on the anchor string
      seats the frame there. The numbered squares choose the strings one by one — skips are
      how you ask for a spread.</div>
    </div>
  </div>
  <!-- THE CONTROLS UNDER THE NECK (260913, item 3 — the wireframe's block):
       rows left, mixer right. bpm is the clock's SECOND VIEW (the metronome
       checkbox's own idiom — the Metronome card stays the owner); the bass /
       reference select is Harmony's second view, seated by the mixer it
       drives. The ⏮ ▶ ⏹ ⏭ cluster is the family mini — a view that asks,
       never a timer. -->
  <!-- EACH SLIDER BESIDE THE THING IT GOVERNS (260913 finding — the
       dispatch had drawn a floating right column; the PO's words were an
       ASSOCIATION: harmony tracks voice/tone, bass tracks the reference.
       Row 2 pairs voice with the harmony slider; row 3 pairs the
       reference with the bass slider. Layout only — the tracking
       semantics are the 260906 pins', untouched. -->
  <!-- THE TUNING ROWS LEFT THE NECK (261012b — Daniel: "peel off the guitar tuning into its own collapsable item";
       "default the tuning to its collapsed form"): tuning-strip.mjs, the board directly below this one, above the
       Mixer — night 58's move made again. Every moved control kept its id, its message and its state; this board
       still paints the steppers and the names and owns the tuning (the field's fact). The under-neck band went
       with them: it held nothing else. -->
  <div class="hint info">The neck draws the key's notes faintly and this bar's notes in full color, by their function (the line under the neck says against what); click any note to hear it. The rail beside it shapes the motif: one note per string or a line of three, one of each tone or every one in the box, strummed or arpeggiated, and an optional figure — string numbers as a pattern, or roles like R-3-7-5 as tones. The bar split, tempo and metronome checkbox in the header are the same clock the Metronome card owns. Click a string number (right of the neck) to add or drop it; click the neck, then ← → slide the window.</div>
  <div class="hint" id="fdHint"></div>
  <!-- THE MOTIF LINE (261014 — Daniel: "expose in larger type font the note sequence over the string sequence"):
       beside the legend, what this bar's motif sounds — the names in sounding order, each string number under its
       name, then "over Eb — s5, f6". A strum, or one group, reads low to high under a thin together-bracket. Plain
       text, not degree colours; it changes with the bar and stays still while it plays. hub/motif.mjs is the order,
       the same file the readout reads. -->
  <!-- THE SEQUENCE ABOVE THE LEGEND (261120 — Daniel, 15:17): the motif is its own line, the legend always the last; beside
       it, the motif's chord-by-chord width made it jump between the legend's row and the next. Here, so every door that
       draws this neck inherits it. -->
  <div class="fd-foot"><div class="fd-motif" id="fdMotif" aria-label="this bar's motif: the notes in sounding order, each string beneath"></div><div class="legend" id="fdLegend"></div></div>`,

  styles: `${stageSvg("#fieldSvg", ["inkLine", "paleLine", "paleText", "inlay", "midLine", "midText", "fiveDot"])}
#fieldSvg{width:100%;height:auto;display:block;outline:none;min-width:0}
.fd-wrap{display:flex;gap:12px;align-items:flex-start}
.fd-neckcol{flex:1 1 auto;min-width:0;width:100%}
.fd-refusal{font-size:12.5px;font-weight:bold;line-height:1.4;margin:6px 2px 0}
.fd-refusal:empty{display:none}
.fd-rail{flex:0 0 170px}
/* THE NECK AT 390 (night 51, 261011 — measured: in a 332 px wrap the rail's 170 px left the SVG
 * 150 px wide, scale 0.117, a 4.7 px hit target). Under 600 px the rail stacks beneath the neck so
 * the board's whole width is the neck's, and the SVG shows a fret WINDOW at full size (below). */
@media (max-width:600px){.fd-wrap{flex-direction:column}.fd-rail{flex:0 0 auto;width:100%}.fd-rail.fd-shut{flex:0 0 30px;width:100%}}
.fd-rail.fd-shut{flex:0 0 30px;overflow:hidden}
.fd-rail.fd-shut>*{display:none}
.fd-rail.fd-shut>.fd-railtop{display:flex}
/* the segs are scoped by id (the shell's .seg chrome is unreachable), and an id
   out-ranks the class-only shut rule — the fold must out-rank the ids in turn,
   or the buttons paint on, clipped mid-glyph in the 30px strip (260909, item 1) */
#fdRail.fd-shut>.fd-cap,#fdRail.fd-shut>.seg,#fdRail.fd-shut>.hint,
#fdRail.fd-shut>#fdFigIn{display:none}
.fd-railtop{display:flex;justify-content:space-between;align-items:center;margin-bottom:2px}
.fd-railname{font-size:11px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:var(--gray)}
/* THE WORD SURVIVES THE FOLD (261024, night 66 item 0 — Daniel: "an indicator next to the side collapse"). Night 65 hid
 * it here — "a 30 px shut column has no room for a word" — which defeated the label's only job: saying something is
 * THERE when the rail is shut. The column has no width and plenty of height, so the word runs down it; at phone width
 * the shut rail is a full-width 30 px bar and the word reads across (the existing 600 px breakpoint). */
.fd-rail.fd-shut>.fd-railtop{flex-direction:column;align-items:center;gap:8px}
.fd-rail.fd-shut>.fd-railtop>.fd-railname{writing-mode:vertical-rl;order:2}
@media (max-width:600px){.fd-rail.fd-shut>.fd-railtop{flex-direction:row;justify-content:space-between}.fd-rail.fd-shut>.fd-railtop>.fd-railname{writing-mode:horizontal-tb;order:0}}
#fdRailBtn{font:inherit;font-size:11px;line-height:1;padding:3px 7px;border:1px solid var(--line);
  background:var(--field,#fff);border-radius:5px;cursor:pointer;color:var(--gray)}
.fd-placerow{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.fd-alltones{font-size:12.5px;color:var(--ink);white-space:nowrap;cursor:pointer}
.fd-alltones input{vertical-align:-1px}
/* the caption ink is the ramp's annotation gray since 260923 (night 30 item 3): #B9B9BF
 * was 1.87:1 on the card ground; --gray is 4.51:1 there and 4.71:1 on white — AA for
 * small text, from the existing neutral ramp, no new grey */
.fd-cap{font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--gray);
  font-weight:bold;margin:9px 0 5px}
.fd-fignote{margin-top:6px}
#fdFigIn{width:100%;font:inherit;font-size:13px;padding:5px 7px;border:1px solid var(--line);
  border-radius:6px;color:var(--ink)}
/* #fdBpm's box and the pulse's dot moved to the clock grammar (night 69, hub/tools/build.mjs CLOCK_GRAMMAR) */
/* THE HEADER MINI (night 62; was .fd-undermini in the under-neck row): the same buttons, in the header
 * beside the readout. At phone width the mini is on a row of its OWN below the title-and-readout row
 * (stack, do not shrink — measured: 13 px beside the readout at 390); since night 63 that is the shell's
 * readhead grammar for every board with a mini, not this board's own rule. */
/* THE CLOCK IN THE HEADER (night 67): bar split · bpm · metronome, left of the transport. At 1280 it takes 283 px of
 * a 615 px seat; at phone width the header already stacks the mini (the shell's readhead grammar), and the clock
 * takes a row of its OWN between the readout and the mini — three rows, stack, do not shrink (night 51). */
.fd-headclock{display:inline-flex;gap:9px;align-items:center;flex:0 0 auto;margin-right:14px;font-size:12px;
  color:var(--gray);font-weight:normal;letter-spacing:0;text-transform:none}
.fd-headclock select{width:auto;font:inherit;font-size:12px;padding:3px 6px;border:1px solid var(--line);border-radius:6px;color:var(--ink)}
@media (max-width:480px){.fd-headclock{flex:1 1 100%;min-width:0;flex-wrap:wrap;row-gap:6px;margin:6px 0 0}}
.fd-headmini{display:inline-flex;gap:4px;flex:0 0 auto}
.fd-headmini button{font:inherit;font-size:11px;padding:2px 8px;border:1px solid var(--line);
  border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink);line-height:1.5}
.fd-headmini button:hover{border-color:var(--ink)}
/* the neck's own 390 stack rules (night 62) RETIRED night 63: the shell's readhead grammar stacks every board's mini
 * the same way now (hub/tools/build.mjs READOUT_GRAMMAR — one site, rule 6); the claim is pinned on this board still. */
/* the rail row's select RETIRED night 67: the under-neck band's only select (bar split) moved to the header with the
 * clock; its look travelled with it as .fd-headclock select. A rule that matches nothing fails the door's CSS check. */
/* the tuning editor's look moved with its rows to tuning-strip.mjs (261012b) */
/* THE HARMONIC READOUT (260918, item 2): boxed, larger, bold — right of
 * Repeat, sharing the mixer's column (margin-left:auto, the same 380px
 * basis) so it sits ABOVE the harmony and bass sliders. Card edge, not
 * control edge (--edge for boxes, v0.9's own distinction). */
/* the header row (260919, item 1): a flex row with a gap and a spacer; the
 * readout keeps ONE LINE at every width — flex:0 1 auto and min-width:0 let it
 * shrink, and the ellipsis lives on an INNER span so the border never clips.
 * The mixer-column basis (380px, margin-left:auto) is gone with the seat. */
/* the readout's seat and box are the SHELL's grammar since 260920 (night 26 item 3):
 * three boards render it through hub/readout.mjs — see .readhead / .readbox there */
/* the legend's rules moved to the build's LEGEND_GRAMMAR (night 85): three faces render it through hub/legend.mjs */
#fdHint{margin:8px 2px 0}
#fdHint:empty{display:none}
/* the motif line (261014): its own line ABOVE the legend at every width since 261120 (it may wrap onto more lines for a
 * long figure, never beside the legend); a name and its string never part */
.fd-foot{display:flex;flex-direction:column;align-items:flex-start}
.fd-motif{display:flex;flex-wrap:wrap;align-items:flex-end;gap:6px 10px;margin-top:8px}
.fd-motif:empty{display:none}
.fd-mp{display:inline-flex;flex-direction:column;align-items:center;line-height:1.15}
.fd-mp b{font-size:16px;color:var(--ink)}
.fd-mp i{font-style:normal;font-size:10.5px;color:var(--gray)}   /* empty in the ordinary case (261012b) — no blank band under the neck */
/* the seg's visual grammar, scoped to this module's own markup (260905):
 * the shell defines these rules in its STRIPS chrome block, which this
 * door's lock never mounts — so the .on state was applied and invisible.
 * Same facts, this module's own selectors (the minis' idiom); the shell
 * stays untouched. */
/* the named-tunings row (night 47) shared these grouped rules until 261012b; it moved to tuning-strip.mjs with its
 * own copy of the seg's look (a module styles only its own markup) */
#fdNSeg,#fdMoveSeg,#fdAddrSeg{display:flex;flex-wrap:wrap;gap:6px}
#fdNSeg button,#fdMoveSeg button,#fdAddrSeg button{font:inherit;font-size:12.5px;padding:5px 9px;
  border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink)}
#fdNSeg button.on,#fdMoveSeg button.on,#fdAddrSeg button.on{background:var(--ink);color:var(--onink,#fff);border-color:var(--ink)}
#fdNSeg button:disabled,#fdMoveSeg button:disabled,#fdAddrSeg button:disabled{opacity:.45;cursor:not-allowed}
.fd-dot{cursor:pointer}
.fd-sel{cursor:pointer}
.fd-lab{font-weight:bold;pointer-events:none;user-select:none}
.fd-frame{fill:none;stroke:#73737A;stroke-width:1.6;stroke-dasharray:6 4;pointer-events:none}
.fd-brk{pointer-events:none;user-select:none}
.fd-grip{fill:var(--ink);cursor:move}
.fd-gripv{fill:#fff;stroke:var(--ink);stroke-width:1.6;cursor:ns-resize}
.fd-hit{fill:transparent}
.fd-str{cursor:pointer;outline:none}
/* the square invites the click before it is clicked (260923): under the pointer
 * or with focus the border takes ink and weight — neutral ink, never a degree
 * colour (golden rule 8); an included square (ink fill) grows its weight only */
.fd-str:hover .fd-sq,.fd-str:focus-visible .fd-sq{stroke:#212126;stroke-width:2.2}
.fd-str:focus-visible .fd-sq{stroke-dasharray:3 2}
/* the string-set squares on the stage: in the set = a white square, its number ink; out = the card, a gray edge */
${STAGE} .fd-str[aria-pressed="true"] .fd-sq{fill:#FFFFFF;stroke:#FFFFFF}
${STAGE} .fd-str[aria-pressed="true"] text{fill:#0B0B0E}
${STAGE} .fd-str[aria-pressed="false"] .fd-sq{fill:var(--card);stroke:#55555F}
${STAGE} .fd-str[aria-pressed="false"] text{fill:#9A9AA3}
${STAGE} .fd-str:hover .fd-sq,${STAGE} .fd-str:focus-visible .fd-sq{stroke:#FFFFFF}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    fieldDimmer(ctx.doc, ctx.byId("fieldSvg"));
    let cfg = { key: "Bb", scale: "major", ref: 0, gamut: null,   // the gamut: degrees 1..7 or null, the whole field (night 48)
      /* the boot state is v0.9's (register 11): the B♭ tetrad block on
       * 4-3-2-1. The WINDOW moved 260904: the 5th (F) at the third
       * position, frets 3-7 — the only window family on this string set that
       * keeps the ruled B-flat block (register 11 — the same four notes) AND
       * places every bar of the boot cycle; the old 6th-at-the-fifth window
       * refused E-flat maj7 at bar 2, teaching refusal first. Chosen by the
       * boot-placement pin's search, not by taste. */
      strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
      /* THE TUNING (night 47): offsets from standard by string, null = standard — the field's
       * fact, owned here because the neck is where the instrument is; every other board
       * builds its field with it. Item 1 made it state; tonight it gets a face. */
      tuning: null,
      object: "tetrad", take: "one", notesPer: 3, tones: [1, 3, 5, 7], bass: "root", sounded: "none", pad: false,   /* 261031 (night 72 — Daniel, 2026-09-27): the neck opens on LINE, ARPEGGIATED (was Grip + strum); register 11 amended */
        // night 57: the sounded bass and the pad, absent by default
      /* THE MOVEMENT (260905, Daniel's model correction: "The Take field in
       * Harmony is doing movement (partial) duty here which it shouldn't
       * be."). Take is MATERIAL — which notes exist (one of each · every
       * occurrence) — and lives in Harmony. Movement — together or in
       * sequence — lives HERE with Placement and The Figure, where the
       * motion lives: block · arpeggio, his two words. A typed figure still
       * sequences regardless (the night-7 ruling, now in its proper home). */
      movement: "arpeggiate", repeat: false, centreSrc: "fixed",   // night 72: arpeggiate (a line is not held together)
      chartModes: false, chartKeys: null,   // 2026-12-21: modes from the chart (progression.mjs keyAt)
      /* the figure (child 3b): the address vocabulary and the user's text,
       * verbatim — every consumer parses through selection.mjs's orderBy,
       * nothing pre-digested */
      address: "pattern", figure: "",
      source: "cycle", cycle: "fourths", form: "ii-V-I", custom: "", start: 0 };
    let index = 0;                 // the étude's place — the chart line owns it
    let curB = null;            // { fld, run, pos, region, aNotes } of the last build
    let dragging = null;
    let pulseTimers = [];       // the sounding-note pulse (260905, item 5)
    /* livePulses — the keys' 260911 idiom, copied here 260913b (the ruled
     * latent twin): a ring's LIFETIME BELONGS TO THE NOTE, not to the DOM
     * that displays it. Every sounded note keeps { midi, until }; build()
     * re-rings survivors on the fresh dots for their REMAINING life. This
     * subsumes the 260909 pending case (a pulse with no dot yet is a
     * survivor that finds one at the next build) and closes the wipe race
     * (a ring born just before a shared-pitch rebuild died young). */
    let livePulses = [];        // { midi, until }

    const el = (t, a, p) => {
      const e = d.createElementNS(SVGNS, t);
      for (const k in a) e.setAttribute(k, a[k]);
      if (p) p.appendChild(e);
      return e;
    };

    /* THE EDITOR (night 47). Six cells, one per string 6 → 1: a down step, the open
     * string's name (spelled by the direction of its move — item 1's rule), an up step;
     * a moved string wears ONE cue, the underline, and its offset beside the string number.
     * A step that would cross a neighbour or leave the window is inert (aria-disabled, the
     * reason in its title) and, when attempted, says why under the cell — there, not in a
     * toast. The named row is tunings.mjs's table, read forward by a click and backward by
     * nameOf, which also lights the matching name. `standard` is one click from anywhere.
     * THE 261009 INJECTION: a GLOBAL pair after the name moves all six from where they are
     * (canStepAll — refused whole, naming the string that ran out); the name field reads
     * exact-first then by shape ("drop D, a whole step down" — describeTuning, the one wording;
     * the shape-matched name's button wears data-shifted and the same words in its title);
     * a label prefers the name's own spelling on an exact match (openLabel — open D's F♯). */
    let tuneWhy = {};   // string → the reason shown under its cell after an attempt
    const he = (t, a, parent) => { const e = d.createElement(t); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };   // an HTML element (the board's `el` is SVG)
    const setTuning = (next) => {
      const t = next && !STRINGS.every((s) => totalOffsets(next)[s] === 0) ? totalOffsets(next) : null;
      if (JSON.stringify(totalOffsets(t)) === JSON.stringify(totalOffsets(cfg.tuning))) return;
      cfg = { ...cfg, tuning: t }; tuneWhy = {};
      push();
    };
    const paintTuning = () => {
      const host = byId("fdTuning"), names = byId("fdTuneNames"), nameEl = byId("fdTuneName");
      if (!host) return;
      host.textContent = ""; names.textContent = "";
      const t = totalOffsets(cfg.tuning), opens = curB.fld.opens;
      for (const s of STRINGS) {
        const cell = he("span", { class: "fd-tune", "data-string": s }, host);
        const ctl = he("span", { class: "fd-tunectl" }, cell);
        for (const dir of [-1, 1]) {
          const r = canStep(cfg.tuning, s, dir);
          const b = he("button", { type: "button", "data-string": s, "data-step": dir > 0 ? "up" : "down",
            "aria-label": `string ${s} ${dir > 0 ? "up" : "down"} a semitone`, "aria-disabled": r.ok ? "false" : "true",
            title: r.ok ? `string ${s} ${dir > 0 ? "up" : "down"} a semitone` : r.reason }, ctl);
          b.textContent = dir > 0 ? "+" : "−";
          b.addEventListener("click", () => {
            const rr = canStep(cfg.tuning, s, dir);
            if (!rr.ok) { tuneWhy = { [s]: rr.reason }; paintTuning(); return; }   // inert, and says why, there
            setTuning(stepped(cfg.tuning, s, dir));
          });
          if (dir < 0) {
            const name = he("span", { class: "fd-open", "data-string": s, "data-moved": t[s] !== 0 ? "true" : "false",
              "data-offset": t[s] }, ctl);
            name.textContent = openLabel(cfg.tuning, s);   // the name's own spelling on an exact match, else the direction rule
          }
        }
        const under = he("span", { class: "fd-tunestr" }, cell);
        under.textContent = `string ${s}` + (t[s] ? ` ${t[s] > 0 ? "+" : ""}${t[s]}` : "");
        if (tuneWhy[s]) { const why = he("span", { class: "fd-tunewhy", "data-role": "refusal", "data-string": s }, cell); why.textContent = tuneWhy[s]; }
      }
      const current = nameOf(cfg.tuning), reading = readTuning(cfg.tuning), said = describeTuning(cfg.tuning);
      nameEl.textContent = said;
      nameEl.setAttribute("data-named", reading ? "true" : "false");
      nameEl.setAttribute("data-shift", reading ? String(reading.shift) : "");
      const shiftedFrom = reading && reading.shift !== 0 ? reading.name : null;
      const nameBtn = (name, offsets, title) => {
        const b = he("button", { type: "button", "data-tuning": name, class: current === name ? "on" : "",
          "data-shifted": shiftedFrom === name ? "true" : "false",
          title: shiftedFrom === name ? `${said} — back to ${name}` : title }, names);
        b.textContent = name;
        b.addEventListener("click", () => setTuning(offsets));
      };
      nameBtn(STANDARD_NAME, null, "every string back to standard");
      for (const n of NAMED_TUNINGS)
        nameBtn(n.name, n.offsets, `retune to ${n.name}: ${STRINGS.map((s) => openLabel(n.offsets, s)).join(" ")}`);
      // THE GLOBAL PAIR: all six together, from where they are
      const all = byId("fdTuneAll"); all.textContent = "";
      const actl = he("span", { class: "fd-tunectl" }, all);
      for (const dir of [-1, 1]) {
        const r = canStepAll(cfg.tuning, dir);
        const b = he("button", { type: "button", "data-string": "all", "data-step": dir > 0 ? "up" : "down",
          "aria-label": `all strings ${dir > 0 ? "up" : "down"} a semitone`, "aria-disabled": r.ok ? "false" : "true",
          title: r.ok ? `all strings ${dir > 0 ? "up" : "down"} a semitone` : r.reason }, actl);
        b.textContent = dir > 0 ? "+" : "−";
        b.addEventListener("click", () => {
          const rr = canStepAll(cfg.tuning, dir);
          if (!rr.ok) { tuneWhy = { all: rr.reason }; paintTuning(); return; }   // refused whole, and says which string
          setTuning(steppedAll(cfg.tuning, dir));
        });
        if (dir < 0) { const mark = he("span", { class: "fd-open", "data-string": "all", "data-moved": "false" }, actl); mark.textContent = "all"; }
      }
      const under = he("span", { class: "fd-tunestr" }, all); under.textContent = "all strings";
      if (tuneWhy.all) { const why = he("span", { class: "fd-tunewhy", "data-role": "refusal", "data-string": "all" }, all); why.textContent = tuneWhy.all; }
    };

    const build = () => {
      /* the centre's SOURCE (260914): material on centreMaterialRef — the
       * window never jumps per bar; the reading shifts per bar */
      const fRef = cfg.object === "scale" ? centreMaterialRef(cfg.centreSrc, cfg.ref) : cfg.ref;
      const home = field({ key: cfg.key, scale: cfg.scale, tuning: cfg.tuning, ref: fRef });   // the tuning is the field's fact (night 47)
      /* MODES FROM THE CHART (2026-12-21): the bar's own key, when the chart gives it one (keyAt). The WINDOW stays
       * the home key's position — it never jumps per bar (the window law) — and only the notes in it change. */
      const prog = progressionOf(cfg, cfg.key, cfg.scale);
      if (index >= prog.chords.length) index = 0;
      const kb = keyAt(cfg, index, prog);
      const fld = kb.chart ? field({ key: kb.key, scale: kb.scale, tuning: cfg.tuning, ref: fRef }) : home;
      const dots = deriveField(fld);
      const run = makeRun(cfg.strings, fld.opens);   // the field's opens (night 44)
      const anchor = Math.max(...run.strings);
      const pos = positionOf({ field: home, anchorString: anchor,
        startDegree: cfg.startDeg, nearFret: cfg.nearFret, strings: run.strings });
      const region = regionOf(pos, run.strings);
      const aNotes = notesOn(anchor, home);
      curB = { fld: home, run, pos, region, aNotes };   // the window's own field: drag, step and re-anchor read the home key

      const svg = byId("fieldSvg");
      svg.textContent = "";

      /* the neck — the reference's rendering */
      for (let f = 0; f <= NFRETS; f++)
        el("line", { x1: FX0 + f * FW, y1: fy(1) - 14, x2: FX0 + f * FW, y2: fy(6) + 14,
          stroke: f === 0 ? "#212126" : "#D8D8DC", "stroke-width": f === 0 ? 4 : 1.2 }, svg);
      for (const mf of [3, 5, 7, 9, 12]) {
        el("circle", { cx: FX0 + (mf - 0.5) * FW, cy: fy(6) + 26, r: 3.4, fill: "#D8D8DC" }, svg);
        if (mf === 12) el("circle", { cx: FX0 + (mf - 0.5) * FW + 10, cy: fy(6) + 26, r: 3.4, fill: "#D8D8DC" }, svg);
      }
      for (let f = 1; f <= NFRETS; f++) {           // v0.9 numbers every fret
        const tx = el("text", { x: fx(f), y: fy(1) - 22, "text-anchor": "middle",
          "font-size": "9.5", fill: "#B9B9BF" }, svg);
        tx.textContent = f;
      }
      for (let s = 1; s <= 6; s++)
        el("line", { x1: FX0 - 30, y1: fy(s), x2: FX0 + NFRETS * FW, y2: fy(s),
          stroke: "#B9B9BF", "stroke-width": s >= 4 ? 1.8 : 1.1 }, svg);

      /* the field, subdued — and honesty for a skip: an excluded string's
       * dots dim further inside the frame */
      const inRun = new Set(run.strings);
      const faint = el("g", { "data-nct": "", style: "opacity:var(--nct,1);transition:opacity .15s" }, svg);   // the faint notes' dimmer reads this group (hub/field-dimmer.mjs)
      for (const dot of dots) {
        const fam = FAM[dot.deg];
        const excludedInFrame = !inRun.has(dot.string)
          && dot.string >= region.strHi && dot.string <= region.strLo
          && dot.fret >= windowLo(pos) && dot.fret <= pos.fHi;   // the drawn window, reach included (261010)
        const g = el("g", { class: "fd-dot", opacity: excludedInFrame ? 0.1 : 0.28,
          "data-midi": dot.midi, "data-str": dot.string, "data-fret": dot.fret }, faint);
        el("circle", { cx: fx(dot.fret), cy: fy(dot.string), r: 10.5, fill: FAM_COLOR[fam] }, g);
        const t = el("text", { x: fx(dot.fret), y: fy(dot.string) + 3.4, "text-anchor": "middle",
          "font-size": "9.5", fill: FAM_TEXT[fam], class: "fd-lab" }, g);
        t.textContent = fam;
      }

      /* THE SELECTION — what the controls narrowed the field to */
      const pool = materialIn(pos, run.strings, fld, cfg.gamut);   // the gamut narrows the offer (night 48)
      /* THE CURRENT BAR'S CHORD (child 7): the timeline owns the place, the
       * progression owns the bars, chordAt is the ONE derivation — the
       * night-6 successor to the night-5 tonic rule, which the timeline now
       * owns as promised. THREE ABSENCES, each by name: the chord's own
       * missing slot, the key's missing tone, and the frame's. */
      const cur = chordAt(prog, index, fld, cfg.object, pickOf(cfg));
      let sel = [], selMsg = "", lossMsg = "";   // lossMsg: the sentence that goes ON THE WINDOW when something is wrong with what was placed (260923)
      let absent = null;   // what the placement dropped, for the figure's refusal (injection 261011c)
      if (prog.err) selMsg = prog.err;
      const fdRefDeg = cfg.object === "scale"
        ? centreDegreeOf(cfg.centreSrc, cfg.ref, cur.degree)
        : cur.degree;
      if (cfg.object === "scale") {
        sel = scaleTake(pool).notes;
        if (cfg.centreSrc === "follows") {
          if (fdRefDeg != null) sel = reRead(sel, fdRefDeg);
          else selMsg = `the centre cannot follow ${cur.symbol} — its root is not in the key`;
        }
      } else {
        /* the named drop (260914, item 3): the kept stack sounds and draws;
         * the dropped roles are SAID two lines below */
        const fdFit = cfg.take === "all" ? { tones: cur.tones, dropped: [] }
          : gripFit(cur.tones, run.strings.length * capOf(cfg.notesPer));   // night 56: a line is uncapped — Infinity slots pass the stack through
        /* ROLE A (night 46): the chord is placed from the field's pool AND the chord's own supply —
         * its offKey tones on the run's strings in the window, role-carrying (§2.6's material clause) */
        const mat = materialFor(cur.tones, pool, fld, run.strings, pos);
        const r = cfg.take === "all"
          ? everyOccurrence(cur.tones, mat, { n: capOf(cfg.notesPer) })
          : oneOfEach(fdFit.tones, mat, { n: capOf(cfg.notesPer), centre: pos.centre });
        sel = r.notes || r.partial || [];   // 260923: the PARTIAL draws beside the refusal (ruling 3)
        absent = { dropped: [...fdFit.dropped, ...(r.dropped || []), ...(r.capped || [])], kept: sel.map((x) => x.role),
          strings: run.strings.length, notesPer: capOf(cfg.notesPer), resolvesAt: r.resolvesAt };   // the sentence says the CAP, not the stored value
        const parts = [];
        if (fdFit.dropped.length)
          parts.push(`the ${fdFit.dropped.join(", ")} dropped by the grip rule — `
            + `${run.strings.length * capOf(cfg.notesPer)} slots carry `
            + fdFit.tones.map((t) => t.role).join(" "));
        if (fdFit.refuse) parts.push(fdFit.refuse);
        if (cur.unnamed) parts.push(cur.unnamed);
        if (cur.absent.length) parts.push(`${cur.symbol} has no ${cur.absent.join(" or ")}`);
        if (r.capped && r.capped.length) {
          /* THE CAPPED LOSS, LOUD (260922b ruling 1, built 260923): Daniel's own words
           * for the shape — "missing 7th — both R and 7 on string 2 — Line takes both".
           * The collide is DERIVED by asking one-of-each about the same tones and
           * pool (the engine names it; nothing here tables it); the escape is
           * resolvesAt, worded by this module's own control. */
          const lineWord = byId("fdNSeg").querySelector('button[data-nps="3"]').textContent.trim();
          const clash = oneOfEach(cur.tones, mat, { n: capOf(cfg.notesPer), centre: pos.centre }).collide;
          lossMsg = `missing ${r.capped.map(roleWord).join(" and ")}`
            + (clash ? ` — both ${clash.roles.join(" and ")} on string ${clash.string}` : " — the grip cannot carry it")
            + (r.resolvesAt != null ? ` — ${lineWord} takes ${clash ? "both" : "it"}` : "");   // night 56: the line is uncapped, so any derived resolution is the line's
          parts.push(lossMsg);
        }
        /* THE CHORD'S OWN TONE (night 46, role A — CR-1 §5: the readout owes two different sentences):
         * the field does not supply it, the chord does; said once in the engine, with the altered
         * degree the speller derives (♭7, ♯4). "Not in the key — the field cannot carry it" was true
         * until tonight and is half-false now: the chord carries it. */
        if (cur.offKey.length) {
          const alt = alteredDegree(fld.key, fld.scale);
          const labels = cur.tones.filter((t) => t.offKey).map((t) => alt(t.pc + 60, t.name).label);
          parts.push(chordSuppliedSentence(labels, cur.symbol));
        }
        /* THE GAMUT'S ABSENCE (night 48) — a fourth absence, its own sentence: a role the gamut
         * omits is refused BY NAME (the reference's precedent: "the R has one occurrence here —
         * the choice is inert"); the partial still draws beside it, never quietly called whole */
        const outsideGamut = cur.tones.filter((t) => fld.pcs.indexOf(t.pc) >= 0 && !inGamut(cfg.gamut, fld.pcs.indexOf(t.pc))).map((t) => t.role);
        if (outsideGamut.length) parts.push(`the ${outsideGamut.join(" and ")} of ${cur.symbol} is outside the gamut — a ${cfg.object} cannot be filled from it`);
        /* the frame's absence names only what the gamut did not already withhold — one fact, one sentence */
        const frameMissing = (r.missing || []).filter((x) => !outsideGamut.includes(x));
        if (frameMissing.length) parts.push(`no ${frameMissing.join(" or ")} in this frame`);
        if (r.unplaceable) {
          /* THE ESCAPE (260908): derived by the engine (resolvesAt — the
           * smallest cap that places), worded by this module's own control:
           * the label on the raised-cap button IS the app's word for it. */
          const lineWord = byId("fdNSeg").querySelector('button[data-nps="3"]').textContent.trim();
          const esc = r.resolvesAt != null   // night 56: a line is uncapped — whatever the engine found resolves under it
            ? ` — ${lineWord} takes ${r.collide ? "both" : "them"}`
            : " — and no per-string ceiling resolves it";
          /* the refusal sentence stays VERBATIM (ruling 3: it is the best prose on the
           * board and it says the true thing); what changed is that the partial is drawn
           * beside it — sel above — and the loss goes on the window whether or not
           * anything was placed */
          lossMsg = (r.collide
            ? `no placement fits — the ${r.collide.roles.join(" and ")} occur only on string ${r.collide.string}`
            : "no placement fits") + esc;
          parts.push(lossMsg);
        }
        if (parts.length) selMsg = (selMsg ? selMsg + " " : "") + parts.join(". ");
      }
      /* THE GAMUT'S OWN REFUSALS on the face (night 48), in both modes: a window it empties says
       * so rather than drawing nothing; a scale change its rule no longer yields is refused BY
       * NAME (the degrees stay in force — any degree subset is legal; the pentatonic's name is
       * what the scale withdrew), never silently dropped */
      if (cfg.gamut) {
        const gm = [];
        if (!pool.length) gm.push("the gamut leaves nothing in this window");
        const brk = pentatonicBreak(cfg.gamut, cfg.scale);
        if (brk) gm.push(`${cfg.gamut.join(" ")} of ${cfg.key} ${SHARED.scale.values[cfg.scale] || cfg.scale} is not semitone-free — ${fld.notes[brk[0]].name} and ${fld.notes[brk[1]].name} sit a semitone apart`);
        if (gm.length) selMsg = (selMsg ? selMsg + ". " : "") + gm.join(". ");
      }
      /* THE REFUSAL ON THE NECK (260908, 2b — Daniel's finding about his own
       * finding: the reason printed in the readout and he still reported
       * "no chords displayed", because he was looking at the NECK. An
       * absence about the neck belongs on the neck, where the dots would
       * have been.) Drawn inside the window's own box, split at the em-dash
       * so the collide and the escape read as two lines. */
      /* THE GATE (260922b ruling 1, built 260923): "something is wrong with what was
       * placed" — a capped loss or a partial — with nothing-placed as its extreme
       * case, so the existing overlay is not lost (rule 7). The window carries the
       * LOSS's own sentence; the hint beneath keeps everything. Status, in the one
       * existing treatment — never a second one, never a degree colour. */
      const wrong = !sel.length || !!lossMsg;
      const refusalLine = byId("fdRefusal");
      refusalLine.textContent = "";
      if (cfg.object !== "scale" && selMsg && wrong && sel.length) {
        /* WHERE THE REFUSAL SITS (night 85 — Daniel, 2026-10-02, amending 260922b): notes ARE drawn, so the message
         * must not sit on them, and neither in-SVG seat managed that (both crossed marks). One HTML line directly under
         * the neck: the LOSS's own sentence, the words unchanged, the family's bold at 12.5 px. */
        refusalLine.textContent = lossMsg || selMsg;
        refusalLine.style.color = REFUSAL_RED;
      } else if (cfg.object !== "scale" && selMsg && wrong) {
        /* NOTHING PLACED (260908 — untouched by night 85, which moves the refusal, not the absence): "an absence about
         * the neck belongs on the neck, where the dots would have been" — drawn inside the window's own box, split at
         * the em-dash so the collide and the escape read as two lines; x clamped so the longest line stays on the neck. */
        const linesTxt = selMsg.split(" — ");
        const half = Math.max(...linesTxt.map((l) => l.length + 2)) * 12.5 * 0.29 + 6;
        const rx = Math.min(Math.max((fx(windowLo(pos)) + fx(pos.fHi)) / 2, half), 1280 - half);
        const sTop = Math.min(...run.strings), sBot = Math.max(...run.strings);
        const ry = (fy(sTop) + fy(sBot)) / 2 - (linesTxt.length - 1) * 8;
        const rt = el("text", { class: "fd-refusal", x: rx, y: ry, "data-seat": "in",
          "text-anchor": "middle", "font-size": "12.5", "font-weight": "bold",
          fill: REFUSAL_RED }, svg);
        linesTxt.forEach((ln, li) => {
          const ts = el("tspan", { x: rx, dy: li === 0 ? 0 : 16 }, rt);
          ts.textContent = li === 0 ? ln : "— " + ln;
        });
      }

      /* THE REFERENCE (child 5): a real fretted note on string 5 or 6,
       * outside the isolation — v0.9's hollow dashed circle (line 919). A
       * stretch keeps full colour, unmarked (the ruling); the flag feeds the
       * hint's prose. A refusal is a reason, said in the hint BY NAME. */
      let refP = { note: null, stretch: false, reason: null };
      /* the centre's reference draws exactly as the chord's does (4a) */
      if (cfg.object !== "scale" && cfg.bass !== "none" && cur.degree < 0) {
        refP = { note: null, stretch: false,
          reason: `the reference is relative to the chord's degree, and ${cur.symbol}'s root is not in the key` };
      } else if (cfg.bass !== "none" && fdRefDeg != null) {
        refP = placeReference(cfg.bass, fdRefDeg, fld, run.strings, pos, pickOf(cfg));
        if (refP.note) {
          const rf = FAM[refP.note.deg];
          const g = el("g", { class: "fd-ref", "data-refstr": refP.note.string,
            "data-reffret": refP.note.fret, "data-refmidi": refP.note.midi,
            "data-refstretch": String(refP.stretch) }, svg);
          el("circle", { cx: fx(refP.note.fret), cy: fy(refP.note.string), r: 12, fill: "none",
            stroke: FAM_COLOR[rf], "stroke-width": 2.4, "stroke-dasharray": "3 2.5" }, g);
          const t = el("text", { x: fx(refP.note.fret), y: fy(refP.note.string) + 3.4,
            "text-anchor": "middle", "font-size": "9", fill: "#73737A", class: "fd-lab" }, g);
          t.textContent = rf;
        } else if (refP.offer) {
          /* THE UNFRETTED OFFER (261001, night 37 — ruled by Daniel on night 36's
           * render): both reference strings in the set, so the reference is
           * offered unfretted. THE MARK IS THE REFERENCE'S OWN, UNCHANGED —
           * r 12, hollow, dashed 3 2.5, its degree colour, the degree inside —
           * only its PLACE changes: the gutter BELOW the strings, LEFT OF THE
           * NUT, clear of both (string 6's row at fy(6), the nut's foot at
           * fy(6) + 14; the mark's top sits 18 below the row). Above the nut it
           * would read as §2.3's open-string glyph. It claims no string and so
           * asserts no fret; the word beside it says what it is. */
          const rf = FAM[refP.offer.deg];
          const ux = fx(0), uy = fy(6) + 30;
          const g = el("g", { class: "fd-ref fd-ref-unfretted", "data-refunfretted": "true",
            "data-refkeydeg": refP.offer.keyDeg, "data-refname": refP.offer.name }, svg);
          el("circle", { cx: ux, cy: uy, r: 12, fill: "none",
            stroke: FAM_COLOR[rf], "stroke-width": 2.4, "stroke-dasharray": "3 2.5" }, g);
          const t = el("text", { x: ux, y: uy + 3.4, "text-anchor": "middle", "font-size": "9", fill: "#73737A", class: "fd-lab" }, g);
          t.textContent = rf;
          const w = el("text", { x: ux + 17, y: uy + 3.4, "font-size": "9", fill: "#73737A", class: "fd-lab" }, g);
          w.textContent = "unfretted";
        }
      }
      /* THE FIGURE, resolved here — before the selection dots — because §2.6's
       * slur is drawn UNDER the dots (the under-draw convention) */
      const fig = orderBy(cfg.address, cfg.figure, sel, { fld, strings: run.strings, pos, absent, tones: cfg.object === "scale" ? null : cur.tones, chord: cfg.object === "scale" ? null : cur, gamut: cfg.gamut });   // 261010: the chord's tones, so the window can be named as a cause   // 260923: the window, for the approach reach; 261011c: what the placement dropped
      const approaches = (fig.order || []).filter((n) => n.role === "approach");
      /* §2.6 "Connection. An approach figure joins its target with a slur in
       * annotation gray (0.45, 0.45, 0.48), line 1.2, drawn UNDER the dots" */
      for (const ap of approaches) {
        const x1 = fx(ap.fret), y1 = fy(ap.string), x2 = fx(ap.target.fret), y2 = fy(ap.target.string);
        const bulge = Math.max(10, Math.abs(x2 - x1) * 0.25);
        el("path", { class: "fd-slur", "data-role": "slur",
          d: `M${x1},${y1} Q${(x1 + x2) / 2},${Math.min(y1, y2) - bulge} ${x2},${y2}`,
          fill: "none", stroke: ANNOTATION_GRAY, "stroke-width": 1.2, "pointer-events": "none" }, svg);
      }
      const alteredSel = alteredDegree(fld.key, fld.scale);
      for (const x of sel) {
        /* CR-1 §3, THE GUARD GETS STRONGER (night 46): an off-field note reaches the neck only
         * wearing a role — a chord-supplied MEMBER (role A) or an approach (drawn below); one that
         * carries neither is still impossible, and says which role it lacks */
        if (fld.degOf(x.midi) < 0 && !x.member)
          throw new Error("field-board: an off-field note reached the neck without a role — CR-1 §3: legal only as a chord-supplied member (role A) or an approach in the figure's order, and this one carries " + (x.role ? `the role "${x.role}" without membership` : "no role"));
        const g = el("g", { class: "fd-sel", "data-selmidi": x.midi,
          "data-selstr": x.string, "data-selfret": x.fret }, svg);
        if (x.member && x.chromatic) {
          /* ROLE A'S MARK (§2.6 as it stands): role = chord tone, so full radius, solid; non-diatonic, so
           * a starburst; colour = the §2.1 colour of the degree it alters, from the LETTER of the spelling
           * (alteredDegree — the speller's answer, never a table); interior = the altered degree with its
           * accidental. The same silhouette night 37 built for approaches at 0.6 and hollow. */
          const a = alteredSel(x.midi, x.name); const famA = FAM[a.deg];   // the chord's spelling: the 7th of C7 is B♭, so ♭7, amber
          g.setAttribute("data-role", "member"); g.setAttribute("data-chromatic", "true"); g.setAttribute("data-alters", a.label); g.setAttribute("data-deg", famA);
          el("polygon", { points: starburst(fx(x.fret), fy(x.string), 13), fill: FAM_COLOR[famA],
            stroke: "#fff", "stroke-width": 2, "stroke-linejoin": "round", "data-cx": fx(x.fret), "data-cy": fy(x.string) }, g);
          const t = el("text", { x: fx(x.fret), y: fy(x.string) + 3.6, "text-anchor": "middle",
            "font-size": "9.5", "font-weight": "bold", fill: FAM_TEXT[famA], class: "fd-lab" }, g);
          t.textContent = a.label;
          continue;
        }
        const fam = FAM[x.deg];
        el("circle", { cx: fx(x.fret), cy: fy(x.string), r: 13, fill: FAM_COLOR[fam],
          stroke: "#fff", "stroke-width": 2 }, g);
        const t = el("text", { x: fx(x.fret), y: fy(x.string) + 3.6, "text-anchor": "middle",
          "font-size": "10", fill: FAM_TEXT[fam], class: "fd-lab" }, g);
        t.textContent = x.role || fam;
      }

      /* THE APPROACH MARK (260918, night 24 — CR-1 ruled it; Design Spec §2.6
       * specifies it, every clause quoted here so the mark is the Spec's and
       * not a design):
       *   "Role is weight, never color. … Approach tones draw at 0.6 of the
       *    host marker's radius, hollow — the color becomes the stroke on an
       *    unfilled mark, with stroke weight scaling from the marker."
       *      → r 13 × 0.6 = 7.8, fill none, the colour as the stroke; the host
       *        dot's stroke is 2, scaled 0.6 → 1.2 … tuned to 1.6 at render
       *        inspection ("the ratio is law; the exact value may be tuned").
       *   "Function is still color — and chromaticity is SHAPE (v1.4). A
       *    diatonic note is a scale degree and keeps its §2.1 color, drawn as
       *    a circle. A non-diatonic note … draws as a starburst … and wears the
       *    §2.1 color of the degree it alters: the degree named by the LETTER
       *    of its spelled name."
       *      → the starburst (marks.mjs) in the ALTERED degree's colour when
       *        chromatic (chord.mjs alteredDegree), the circle in its own degree
       *        colour when diatonic — from the one palette. The v1.3 violet
       *        clause is struck (260930); nothing here spends it.
       *   "No new ring." → none; the sounding pulse is not a role mark.
       *   "No interval label." → no text on the mark.
       *   "Role marks derive from the note event's role" → from the order's
       *    entries, which carry role/target/chromatic — never assigned here.
       * WHEN (CR-1 §2): persistently while the figure is live; data-selmidi
       * lets the ordinary sounding pulse ring it when it sounds. */
      /* v1.4 (260930, night 36): SHAPE carries chromaticity — a chromatic approach
       * is a STARBURST (marks.mjs, the one shape) and wears the §2.1 colour of
       * the degree it ALTERS, named by the letter of its spelling (chord.mjs
       * alteredDegree — the speller's answer, never a table); a diatonic one
       * stays a circle in its own degree colour. Weight is unchanged: 0.6 of
       * the host, hollow, no label. Violet is retired. */
      const altered = alteredDegree(fld.key, fld.scale);
      for (const ap of approaches) {
        const famOfAp = ap.chromatic ? FAM[altered(ap.midi).deg] : FAM[ap.deg];
        const stroke = FAM_COLOR[famOfAp];
        const g = el("g", { class: "fd-sel fd-appr", "data-selmidi": ap.midi, "data-role": "approach",
          "data-selstr": ap.string, "data-selfret": ap.fret,
          "data-chromatic": String(ap.chromatic), "data-deg": famOfAp, "data-alters": ap.chromatic ? altered(ap.midi).label : "" }, svg);
        if (ap.chromatic)
          el("polygon", { points: starburst(fx(ap.fret), fy(ap.string), 13 * 0.6), fill: "none",
            stroke, "stroke-width": 1.6, "stroke-linejoin": "round",
            // the mark's centre, stated on the mark: the ordinary sounding pulse (ringFor)
            // rings a mark by its centre, and a polygon has no cx/cy of its own
            "data-cx": fx(ap.fret), "data-cy": fy(ap.string) }, g);
        else
          el("circle", { cx: fx(ap.fret), cy: fy(ap.string), r: 13 * 0.6, fill: "none",
            stroke, "stroke-width": 1.6 }, g);
      }
      /* THE FIGURE'S ORDER (child 3b): parsed against the selection itself,
       * drawn as v0.9 draws it — a dashed line through the ordered notes —
       * and exposed on the artifact as data-figorder for the gate */
      if (fig.order && fig.order.length > 1)
        el("polyline", { points: fig.order.map((n) => fx(n.fret) + "," + fy(n.string)).join(" "),   // a group's notes are adjacent in the flat order (261009)
          fill: "none", stroke: "#212126", style: "stroke:var(--mark,#212126)", "stroke-width": 1.3,
          "stroke-dasharray": "4 3", opacity: 0.45, "pointer-events": "none" }, svg);
      /* THE SOUNDING-NOTE PULSE LAYER (260905, item 5 — the family idiom
       * from fretboard-stage: "what you see pulsing is what you hear").
       * Inherited by listening to NOTE — the walk times its announcements,
       * so arrival IS sounding time; the stage schedules its own because it
       * hears ATTACK instead. Same ring: r 19, ink, 2.4, gone in 320ms. */
      el("g", { class: "fd-pulselayer" }, svg);
      svg.setAttribute("data-figorder",   // a group's notes joined by "+" — one step (261009)
        fig.steps ? fig.steps.map((st) => st.map((n) => n.string + "/" + n.fret).join("+")).join(",") : "");

      /* THE WINDOW — one rigid dashed rectangle, with v0.9's gesture surfaces:
       * the ■ move grip at bottom-left, and the two ● edge handles */
      const ys = [fy(region.strHi) - 17, fy(region.strLo) + 17];
      const wLo0 = windowLo(pos);   // the drawn edge: the reach down when the top ran out (261010); the anchor stays pos.fLo
      const xLo = wLo0 === 0 ? FX0 - 34 : FX0 + (wLo0 - 1) * FW + FW * 0.28;
      const xHi = Math.min(FX0 + pos.fHi * FW - FW * 0.22, FX0 + NFRETS * FW + 9);
      el("rect", { class: "fd-frame", x: xLo, y: ys[0], width: xHi - xLo,
        height: ys[1] - ys[0], rx: 12 }, svg);
      const grip = el("rect", { class: "fd-grip", x: xLo - 7, y: ys[1] - 7, width: 14, height: 14, rx: 3 }, svg);
      const gt = el("title", {}, grip); gt.textContent = "drag: move the box, across frets and strings";
      const gripHit = el("rect", { class: "fd-hit", x: xLo - 20, y: ys[1] - 20, width: 40, height: 40 }, svg);
      const edge = (y, which) => {
        const cx = (xLo + xHi) / 2;
        const h = el("circle", { class: "fd-gripv", cx, cy: y, r: 5.5 }, svg);
        const tt = el("title", {}, h); tt.textContent = "drag: how many strings tall, from this edge";
        const hit = el("circle", { class: "fd-hit", cx, cy: y, r: 16 }, svg);
        for (const n of [h, hit]) n.addEventListener("pointerdown", (e) => startDrag(e, which));
      };
      edge(ys[0], "size-top"); edge(ys[1], "size-bottom");
      for (const n of [grip, gripHit]) n.addEventListener("pointerdown", (e) => startDrag(e, "move"));

      /* THE FRET WINDOW AT NARROW WIDTHS (night 51): fewer frets, full size — the position's
       * frets and whatever the selection reaches, never fewer than five, drawn at the 1280
       * geometry; the squares' and bracket's column moves to the window's right edge so the set
       * stays a control a finger can hit. Nothing about what the neck teaches changes: degrees,
       * colours, the position, the isolation box and the marks are the same nodes at the same
       * coordinates — only the viewBox and the gutter's x move, and only under 600 px. */
      const narrow = d.defaultView.matchMedia && d.defaultView.matchMedia("(max-width: 600px)").matches;
      const drawnFrets = sel.map((n) => n.fret);
      let wLo = Math.max(0, Math.min(windowLo(pos), ...drawnFrets)), wHi = Math.min(NFRETS, Math.max(pos.fHi, ...drawnFrets));
      while (wHi - wLo + 1 < 5) { if (wHi < NFRETS) wHi++; else if (wLo > 0) wLo--; else break; }
      const sideX = narrow ? fx(wHi) + FW / 2 + 42 : STR_X;   // the gutter follows the window
      const brkX = sideX + (BRK_X - STR_X);
      if (narrow) {
        const x0 = wLo <= 1 ? FX0 - 44 : fx(wLo) - FW / 2 - 8;   // measured 261011: 487 units gave scale 0.68 and a 23 px hit; 467 gives 0.71 and 24
        const x1 = brkX + 24;
        svg.setAttribute("viewBox", `${x0} 0 ${x1 - x0} 260`);
        svg.setAttribute("data-window", `${wLo}-${wHi}`);
      } else if (svg.getAttribute("viewBox") !== "0 0 1280 260") {
        svg.setAttribute("viewBox", "0 0 1280 260"); svg.removeAttribute("data-window");
      }

      /* the gutter: the set squares, then the pattern-bracket column (3b's) */
      const capT = el("text", { x: sideX, y: fy(1) - 22, "text-anchor": "middle",
        "font-size": "8.5", fill: "#B9B9BF" }, svg);
      capT.textContent = "set";
      const capB = el("text", { x: brkX + 10, y: fy(1) - 22, "text-anchor": "middle",
        "font-size": "8.5", fill: "#B9B9BF" }, svg);
      capB.textContent = "pattern";
      const brSteps = bracketOf(fig.steps);   // a group's notes share one step number (261009)
      const offers = offersOn(sel);
      for (let s = 1; s <= 6; s++) {
        const on = inRun.has(s);
        /* THE SET SQUARES ARE CONTROLS (260923, night 29 item 2 — Daniel: "it's not
         * made obvious that the strings are selectable"). Until tonight the whole
         * affordance was `.fd-str{cursor:pointer}` — a signal that arrives only once
         * the player is already hovering, nothing on touch, no keyboard reach, no
         * role — while the grip and the edge handles each had an `.fd-hit` target.
         * Now: the module's own hit idiom (an invisible 40×34 target, sized like
         * the handles' r-16), a role, a name, the pressed state, keyboard reach
         * (Enter/Space on the square; the neck's arrow keys stay the svg's), a
         * <title>, and a hover/focus state in WEIGHT AND NEUTRAL INK ONLY — golden
         * rule 8: the palette is function, never status. The bracket gutter beside
         * the squares (BRK_X) is prose, not a control, and gains none of this. */
        const g = el("g", { class: "fd-str", "data-fdstr": s, role: "button", tabindex: "0",
          "aria-pressed": on ? "true" : "false",
          "aria-label": `string ${s}` + (on ? " — in the set" : " — not in the set") }, svg);
        const ttl = el("title", {}, g);
        ttl.textContent = on ? `string ${s} is in the set — click to leave it out` : `string ${s} is out of the set — click to include it`;
        el("rect", { class: "fd-hit", x: sideX - 20, y: fy(s) - 17, width: 40, height: 34 }, g);
        el("rect", { class: "fd-sq", x: sideX - 12, y: fy(s) - 11, width: 24, height: 22, rx: 6,
          fill: on ? "#212126" : "#fff", stroke: on ? "#212126" : "#B9B9BF",
          "stroke-width": 1.3 }, g);
        const t = el("text", { x: sideX, y: fy(s) + 4, "text-anchor": "middle",
          "font-size": "11.5", "font-weight": on ? "bold" : "normal",
          fill: on ? "#fff" : "#73737A", class: "fd-lab" }, g);
        t.textContent = s;
        /* THE ORDER BRACKET — always on. Faint before anything is typed,
         * showing the ordinals the string offers; full ink under a typed
         * pattern; greyed under tones, because there it is derived. { }
         * deliberately: [ ] is a target and ( ) an approach in the ratified
         * motion grammar. */
        if (!on) continue;
        let text2 = null, fill2 = "#D8D8DC";
        if (fig.order && brSteps[s]) {
          text2 = "{" + brSteps[s].join(",") + "}";
          fill2 = cfg.address === "pattern" ? "#212126" : "#B9B9BF";
        } else if (!fig.order && offers[s]) {
          text2 = "{" + Array.from({ length: offers[s] }, (x, i) => i + 1).join(",") + "}";
        }
        if (text2) {
          const bt = el("text", { x: brkX, y: fy(s) + 4, "font-size": "11.5",
            fill: fill2, "font-weight": cfg.address === "pattern" && fig.order ? "600" : "400",
            "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
            class: "fd-brk", "data-fdbrk": s }, svg);
          bt.textContent = text2;
        }
      }

      paintTuning();
      /* the rail paints from the same build */
      for (const b of byId("fdNSeg").querySelectorAll("button")) {
        b.classList.toggle("on", +b.dataset.nps === cfg.notesPer);
        b.disabled = cfg.object === "scale";
      }
      /* the all-tones checkbox: the same scale coupling as Placement, the
       * same precedent — disabled with the reason ON ITS OWN LABEL */
      {
        const at = byId("fdAllTones"), atLab = byId("fdAllTonesLab");
        at.checked = cfg.take === "all";
        at.disabled = cfg.object === "scale";
        /* state styling inline (the fignote idiom) — a state class here
         * would orphan the lock's CSS check in the states it never visits */
        atLab.style.opacity = cfg.object === "scale" ? "0.45" : "";
        atLab.style.cursor = cfg.object === "scale" ? "not-allowed" : "";
        atLab.lastChild.textContent = cfg.object === "scale"
          ? " all tones — a scale takes the whole box" : " all tones";
      }
      /* the repeat toggle's paint left with the clock-row button (night 64, ruling 261015): repeat is painted by
       * every mini from the bus; cfg.repeat stays a MIRROR here so this board's own announce carries the current value */
      /* THE MODE LINE (260917, item 5): under a scale, this bar's chord
       * degree names its mode from the one table; a root off the key says so;
       * a chord object leaves the line empty (the display is the scale's) */
      /* the readout box (#fdMode) paints ITSELF — hub/readout.mjs's instance,
       * mounted below, derives this bar's chord and mode from the bus through
       * the same chordAt and MODES this render uses; nothing is handed to it
       * (260920, night 26 item 3 — one component for three boards, §4.2.3) */
      /* the bass view paints from the same build — Harmony's state, echoed.
       * ITS OPTIONS DERIVE FROM THE PICK (260917, item 3): the root, then
       * the tones the object actually holds, then the two relative options
       * (kept, explained in the popout); refilled only when the offered set
       * changes. A standing bass the pick no longer holds is kept VISIBLE as
       * a disabled option (CC-1: never switched under the player) and the
       * neck says why it is silent (placeReference's own refusal). */
      /* the reference's, the sounded bass's and the pad's controls paint in mixer-strip.mjs (night 58) */
      /* THE OVERRIDE IS LOUD (260909, item 3; register 20): "a typed figure
       * sequences, whatever the Take" (260901) stands — but it must not stand
       * SILENTLY over a raised `block`. While a figure rules, block is
       * disabled with the reason on its label; clearing the figure restores
       * it. Movement is never auto-switched — the player's setting waits.
       * The scale-disables-Placement precedent, applied to the third
       * coupling class Daniel caught. */
      /* 4b (260913b): a figure rules under a SCALE too — the tones now
       * address degrees from the centre, so the override law applies
       * unchanged wherever an order resolves */
      const figRules = !fig.err && !!(fig.order && fig.order.length);
      for (const b of byId("fdMoveSeg").querySelectorAll("button")) {
        b.classList.toggle("on", b.dataset.move === cfg.movement);
        if (!b.dataset.title0) b.dataset.title0 = b.title;
        const overridden = figRules && b.dataset.move === "strum";
        /* 4c: movement comes back once a figure resolves — a scale with no
         * figure is a run (nothing to move); with one, the override law
         * governs exactly as under a chord */
        b.disabled = (cfg.object === "scale" && !figRules) || overridden;
        b.title = overridden
          ? "the typed figure sequences — clear the Figure to sound the chord as one"
          : b.dataset.title0;
      }
      const moveCap = byId("fdMoveSeg").previousElementSibling;
      if (moveCap) moveCap.textContent = figRules
        ? "Movement — the figure sequences"
        : (cfg.object === "scale" ? "Movement — a scale is a run until a figure says otherwise"
                                  : "Movement");
      /* 4e: Placement's reason moves ON TO ITS OWN CAP — the all-tones
       * precedent; it was only in the hint's prose before */
      const placeCap = byId("fdNSeg").parentElement.previousElementSibling;
      if (placeCap) placeCap.textContent = cfg.object === "scale"
        ? "Placement — a scale is not a chord" : "Placement";
      for (const b of byId("fdAddrSeg").querySelectorAll("button"))
        b.classList.toggle("on", b.dataset.addr === cfg.address);
      byId("fdFigIn").placeholder = cfg.address === "pattern" ? "4,3,4,3,2,1" : "R-3-7-5";
      if (byId("fdFigIn").value !== cfg.figure) byId("fdFigIn").value = cfg.figure;
      const noteEl = byId("fdFigNote");
      if (fig.err) {
        noteEl.textContent = "figure: " + fig.err;
        noteEl.style.color = "#B82929"; noteEl.style.fontStyle = "normal";
      } else if (fig.open) {
        noteEl.textContent = fig.open;   // an open group is incomplete, not invalid (261009)
        noteEl.style.color = ""; noteEl.style.fontStyle = "";
      } else if (extensionSentence(fig, cur.symbol)) {
        /* THE FIGURE GOES BEYOND THE CHORD (Daniel, 261119, rulings 2 and C): information, not a refusal — PLAIN INK,
         * never the refusal's red (golden rule 8). The tones it lists are derived from the resolved order, spelled by
         * stackRole, so it cannot name one the figure does not play. */
        noteEl.textContent = extensionSentence(fig, cur.symbol);
        noteEl.style.color = "var(--ink)"; noteEl.style.fontStyle = "";
      } else {
        noteEl.style.color = ""; noteEl.style.fontStyle = "";
        /* WHICH CENTRE THE DEGREE SPEAKS FROM (260919, item 4): motion's grammar
         * resolves an absolute-degree approach against the TONIC — on a Dm7 bar
         * in B♭, "♭3" is D♭, the key's flattened third, and a player reads the
         * chord's. The grammar is ratified and untouched; the READOUT names the
         * origin: a bare degree item ("the ♭3", "the 2" — never an ordinal
         * target like "the 3rd") becomes "the key's ♭3", or "the centre's ♭3"
         * when the field is re-rooted, because motion's tonicPc IS the field's
         * root. Rule 12: the sentence addressed a role by its appearance. */
        const origin = cfg.ref ? "the centre's" : "the key's";
        const named = fig.describe ? fig.describe.replace(/\bthe ([♭♯]?\d+)(?![a-z0-9])/g, `${origin} $1`) : null;
        noteEl.textContent = named
          ? named + (approaches.some((a2) => a2.chromatic) ? " A chromatic approach is a starburst in the color of the degree it alters; a diatonic one keeps its degree color." : "")
          : cfg.address === "pattern"
          ? "A pattern is a sequence of string numbers: 4,3,4,3,2,1. Repeats walk that string's notes low → high; the bracket shows where each step lands."
          : "Tones name roles — R, 3, 5, 7, 9, 11, 13; a 9, 11 or 13 the chord does not hold, or a 7 over a chord with no seventh, sounds from the field under Line, greyed on the neck and ringed as it passes; under a scale they are degrees from the CENTRE. The bracket still shows the order, greyed, because it is derived rather than typed.";
      }

      const isScale = cfg.object === "scale";
      /* THE PROSE SPLIT (260919, night 25 item 3 — ruled): THE READOUT SAYS WHAT
       * IS; THE HINT SAYS WHY NOT, AND WHAT YOU CAN DO. The same configuration
       * was narrated twice, in two voices — here and in neck-readout, which
       * RE-DERIVES it from the bus on purpose (§4.2.3) — about seventy words for
       * one state. The state clauses are DROPPED here (the key and field, the
       * strings, the window, the take and shape, the reference's seat: the
       * readout carries every one); the FIGURE clause, which the readout never
       * had, MOVED there (a gap, not a duplication — a fact must not be lost);
       * Placement's reason, already on its own cap since 260918 (4e), is no
       * longer repeated here. What stays is reason and affordance: a selection
       * refusal, a forced follow, a silent or refused reference, and how to
       * choose strings and step the window. In the ordinary case this line is
       * nearly empty, and that is correct — CC-1: it earns its space when
       * something is off, refused or silent. */
      /* THE SOUNDED BASS AND THE PAD, said (night 57 — rule 10, CC-1: distinguishable on the face). The
       * sounded bass is a pitch, not a place: its name, and that it has no string. Silent where the
       * reference is silent (a refused bar has no harmony to be under — Daniel, 260904). */
      let soundedMsg = "", padMsg = "";
      if (cfg.sounded && cfg.sounded !== "none" && cfg.object !== "scale") {
        if (cur.degree < 0) soundedMsg = `Sounded bass silent: it is relative to the chord's degree, and ${cur.symbol}'s root is not in the key. `;
        else if (fdRefDeg != null) {
          const sb = soundedBass(cfg.sounded, fdRefDeg, fld, pickOf(cfg));
          soundedMsg = sb.reason ? `Sounded bass silent: ${sb.reason}. `
            : sel.length ? `A sounded bass on ${sb.name} — no string, never drawn, under the material on any set. `
            : `The sounded bass stays silent — nothing sits on top of it. `;
        }
      } else if (cfg.sounded && cfg.sounded !== "none" && cfg.object === "scale" && fdRefDeg != null) {
        const sb = soundedBass(cfg.sounded, fdRefDeg, fld, null);
        soundedMsg = `A sounded bass on ${sb.name} under the centre — no string, never drawn. `;
      }
      if (cfg.pad) padMsg = cfg.object === "scale" ? "The pad has no chord to sound under a scale. "
        : sel.length ? `The pad sounds ${cur.symbol} above the strings' register. ` : "The pad stays silent — nothing sits on top of it. ";
      byId("fdHint").textContent = (
        (selMsg ? `${selMsg}. ` : "") +
        (followMsg && followMsg.sd === cfg.startDeg && followMsg.nf === cfg.nearFret
          ? `${followMsg.text}. ` : "") +
        (refP.note
          ? (!isScale && !sel.length ? "The reference is drawn but stays silent — nothing sits on top of it. " : "")
          : refP.offer ? `Reference offered unfretted: ${refP.reason} — drawn below the strings, sounding nothing. `
          : (refP.reason ? `Reference refused: ${refP.reason}. ` : "")) +
        soundedMsg + padMsg +
        /* THE WINDOW'S WIDTH, TAUGHT WHERE THE CONTROL IS (night 85, item 7 C): a narrow set widens the window until it
         * holds the whole scale — and where the neck ends first, the way to what is missing is a step toward the nut */
        (!pos.covered
          ? `The neck ends at fret ${pos.fHi} — step ← toward the nut to reach ${pos.uncovered.map((pc) => (fld.notes.find((n) => ((n.pc % 12) + 12) % 12 === pc) || { name: "?" }).name).join(" and ")}. `
          : windowLo(pos) < pos.fLo ? `The neck ends at fret ${pos.fHi}, so the window reaches down to fret ${windowLo(pos)} for what the set lacks above; step ← to bring it under the hand. `   // 261010
          : pos.fHi > pos.frets[2] ? "Fewer strings widen the window until the set holds the whole scale; more strings narrow it. " : "")
        /* the standing "click the numbers…" clause LEFT the hint (261012b, ruled): a sentence that never changes is
         * reference, so it is the ⓘ's now, reworded; in the ordinary case this line is empty (the 260919 split) */
        ).trim();
      /* THE LEGEND SAYS WHICH CENTRE (night 85, item 2 C — PO ruling 261053 §2): under "follows" this line said
       * "against the key" while the bold selection was re-read against the bar's centre — FALSE on the live page. It
       * now names the centre the selection speaks from, and the marks that stay in key space. */
      /* THE MOTIF LINE (261014): the same order and names as the readout (hub/motif.mjs), from this board's own
       * resolved figure and selection — never read back off the drawn neck. No line under a scale, with nothing
       * selected, or when the typed figure is refused (the readout carries those sentences). */
      {
        const host = byId("fdMotif");
        const motif = cfg.object === "scale" || (String(cfg.figure || "").trim() && fig.err) ? null
          : motifOf({ fig, sel, movement: cfg.movement });
        let html = "";
        if (motif) {
          const nameOf = motifNamer(fld.key, fld.scale);
          const pair = (n) => `<span class="fd-mp" data-midi="${n.midi}" data-str="${n.string}"${n.role === "approach" ? ' data-approach="true"' : ""}>`
            + `<b${n.role === "approach" ? ' style="color:#73737A;font-weight:600"' : ""}>${nameOf(n)}</b><i>${n.string}</i></span>`;
          /* ONE together-mark, the same everywhere (Daniel's pick, 261014): a thin bracket over the names. Inline, because
           * a rule for a state the boot never shows would orphan in the door's CSS check */
          const together = (st) => `<span data-together="true" title="these sound together" style="display:inline-flex;flex-direction:column">`
            + `<span aria-hidden="true" style="height:5px;margin:0 1px 3px;border:1.5px solid #73737A;border-bottom:none;border-radius:2px 2px 0 0"></span>`
            + `<span style="display:inline-flex;gap:10px">${st.map(pair).join("")}</span></span>`;
          html = motif.steps.map((st) => (st.length > 1 ? together(st) : pair(st[0]))).join("");
          /* the reference, abbreviated HERE only (s = string, f = fret); unfretted said so; refused, nothing */
          const over = refP.note ? `over ${compositeOver(fld, refP.note.keyDeg, cur.tones.map((t) => t.pc)).bassName} — s${refP.note.string}, f${refP.note.fret}`
            : refP.offer ? `over ${refP.offer.name} — unfretted` : "";
          if (over) html += `<span data-role="over" style="font-size:16px;font-weight:bold;color:var(--ink);padding-bottom:14px;margin-left:8px">${over}</span>`;
        }
        host.innerHTML = html;
      }
      byId("fdLegend").innerHTML = legendHTML({
        follows: cfg.object === "scale" && cfg.centreSrc === "follows" && fdRefDeg != null,
        centreName: fdRefDeg != null ? fld.notes[fdRefDeg].name : null,
        keepsKey: "the readout's dot, the faint field and the bass", ref: !!cfg.ref });
      /* every living pulse re-rings on the fresh dots, for what is left
       * of its 320ms — survivors of the wipe and first-notes alike */
      const now = d.defaultView.performance.now();
      livePulses = livePulses.filter((p2) => p2.until > now);
      for (const p2 of livePulses) p2.at ? ringAt(p2.at, p2.until - now) : ringFor(p2.midi, p2.until - now);
    };

    const push = () => {
      build();
      announce(d, CONFIG_CHANGED, { strings: [...cfg.strings],
        startDeg: cfg.startDeg, nearFret: cfg.nearFret, notesPer: cfg.notesPer,
        address: cfg.address, figure: cfg.figure, movement: cfg.movement,
        take: cfg.take, repeat: cfg.repeat, tuning: cfg.tuning ? { ...cfg.tuning } : null });
    };

    let followMsg = null;   // the named forced follow (260911, item 6) — one build's worth
    const setStrings = (next) => {
      const fld = curB.fld;
      const before = curB.pos;
      const moved = reanchor(before, next, fld);
      /* A FORCED RE-DERIVATION IS NAMED (260911, item 6): the translation
       * law keeps the DEGREE (ratified 260828 #4) — and when that degree's
       * nearest home on the new anchor is far from where the box sat, the
       * window follows it. Lawful, but it reads as a wormhole unless the
       * face says what happened. Named when the window moves further than
       * its own span. */
      /* keyed to the state it produced — the sentence stands exactly as
       * long as the followed window does, and clears itself with it */
      followMsg = Math.abs(moved.fLo - before.fLo) > (before.fHi - before.fLo)
        ? { text: `the window followed the ${ORD[moved.startDeg]} to fret ${moved.frets[1]} on string ${Math.max(...next)}`,
            sd: moved.startDeg, nf: moved.fLo }
        : null;
      cfg = { ...cfg, strings: next, startDeg: moved.startDeg, nearFret: moved.fLo };
      push();
    };

    /* ---- v0.9's box gestures: move (frets AND strings) and edge-resize ---- */
    const svgPt = (e) => {
      const svg = byId("fieldSvg");
      const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      return { x: vb.x + (e.clientX - r.left) / r.width * vb.width,
        y: vb.y + (e.clientY - r.top) / r.height * vb.height };
    };
    const stringAt = (y) => Math.max(1, Math.min(6, Math.round((y - SY0) / SGAP) + 1));
    const startDrag = (e, kind) => {
      e.preventDefault(); e.stopPropagation();
      const p0 = svgPt(e);
      dragging = { kind, p0, strings0: [...cfg.strings],
        i0: curB.aNotes.findIndex((n) => n.fret === curB.pos.fLo), moved: false };
    };
    d.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const p = svgPt(e);
      if (dragging.kind === "move") {
        const di = Math.round((p.x - dragging.p0.x) / FW);
        const ds = stringAt(p.y) - stringAt(dragging.p0.y);
        const aN = curB.aNotes;
        /* the clamp keeps the anchor triple on the string — ITS OWN length,
         * never a hand-held 3 (260911, item 6; the twelfth-plus instance) */
        const ni = Math.max(0, Math.min(aN.length - curB.pos.frets.length, dragging.i0 + di));
        let next = { ...cfg };
        if (aN[ni].fret !== curB.pos.fLo)
          next = { ...next, startDeg: aN[ni].deg, nearFret: aN[ni].fret };
        const cand = dragging.strings0.map((s) => s + ds);
        const okStrings = ds !== 0 && !cand.some((s) => s < 1 || s > 6);
        if (next.startDeg !== cfg.startDeg || next.nearFret !== cfg.nearFret || okStrings) {
          dragging.moved = true;
          cfg = next;
          if (okStrings) {
            setStrings(cand);
            /* RE-BASE THE WHOLE DRAG (260911, item 6 — measured: the stale
             * index landed a repeated gesture in a THIRD place): a commit
             * rebuilt the box, so i0, p0 AND strings0 all restart against
             * the rebuilt state — the old asymmetry (strings0 frozen, i0
             * live against a moved basis) is resolved the deliberate way:
             * everything re-bases together, and each later move is measured
             * from the last committed box. */
            dragging.i0 = curB.aNotes.findIndex((n) => n.fret === curB.pos.fLo);
            dragging.p0 = p;
            dragging.strings0 = [...cfg.strings];
            return;
          }
          push();
        }
      } else {
        const at = stringAt(p.y);
        const lo = Math.min(...dragging.strings0), hi = Math.max(...dragging.strings0);
        let a = lo, b = hi;
        if (dragging.kind === "size-top") a = Math.min(at, hi); else b = Math.max(at, lo);
        const run = [];
        for (let s = a; s <= b; s++) run.push(s);
        if (run.join() !== [...cfg.strings].sort((x, y) => x - y).join()) {
          dragging.moved = true;
          setStrings(run);
        }
      }
    });
    d.addEventListener("pointerup", () => { dragging = null; });

    listen(d, STEP_CHANGED, (m) => {
      if (!m || m.request === true || typeof m.index !== "number") return;
      if (m.index !== index) { index = m.index; build(); }
    });

    /* what you see pulsing is what you hear (fretboard-stage's own words) —
     * the ring drawn AT THE DRAWN DOT's own coordinates, never recomputed */
    const ringFor = (midi, ttl = 320) => {
      const svg = byId("fieldSvg");
      const layer = svg && svg.querySelector(".fd-pulselayer");
      if (!layer) return 0;
      const hits = [
        ...svg.querySelectorAll(`.fd-sel[data-selmidi="${midi}"] circle, .fd-sel[data-selmidi="${midi}"] polygon`),
        ...[...svg.querySelectorAll(`.fd-ref[data-refmidi="${midi}"] circle`)],
      ];
      for (const c of hits) {
        // a circle carries its centre; a starburst (v1.4's chromatic mark) states it in data-cx/cy
        const ring = el("circle", { class: "fd-pulse", cx: c.getAttribute("cx") ?? c.dataset.cx,
          cy: c.getAttribute("cy") ?? c.dataset.cy, r: 19, fill: "none", stroke: "#212126", style: "stroke:var(--mark,#212126)",
          "stroke-width": 2.4, opacity: 0.9, "pointer-events": "none" }, layer);
        pulseTimers.push(d.defaultView.setTimeout(() => ring.remove(), ttl));
      }
      return hits.length;
    };
    /* THE EXTENSION'S RING (Daniel, 261119, ruling 3): an extension stays a faded background dot — never promoted to a
     * chord marker — and when it sounds the SAME ring outlines it, drawn at the string and fret the NOTE carries, on
     * that one dot. Never a pitch match over the background: the same A3 sits at s3f2 and s4f7, and only one sounds. */
    const ringAt = (at, ttl = 320) => {
      const svg = byId("fieldSvg");
      const layer = svg && svg.querySelector(".fd-pulselayer");
      const c = svg && svg.querySelector(`.fd-dot[data-str="${at.string}"][data-fret="${at.fret}"] circle`);
      if (!layer || !c) return 0;
      const ring = el("circle", { class: "fd-pulse", "data-ext": "true", cx: c.getAttribute("cx"), cy: c.getAttribute("cy"),
        r: 19, fill: "none", stroke: "#212126", style: "stroke:var(--mark,#212126)", "stroke-width": 2.4, opacity: 0.9, "pointer-events": "none" }, layer);
      pulseTimers.push(d.defaultView.setTimeout(() => ring.remove(), ttl));
      return 1;
    };
    /* THE FIRST NOTE'S RING (260909, item 2, measured): on an advance the
     * walk's STEP listener runs before this board's — the new chord's first
     * NOTE arrives while the OLD bar's dots are still drawn (no matching
     * data-selmidi, no ring), and the rebuild lands ~10ms later. The walk's
     * ordering is load-bearing (260902) and stays; the pulse is THIS board's,
     * so a miss is held briefly and flushed against the fresh dots when
     * build() finishes. A miss that never finds a dot simply expires. */
    listen(d, NOTE, (m) => {
      if (!m || typeof m.midi !== "number") return;
      const now = d.defaultView.performance.now();
      livePulses = livePulses.filter((p2) => p2.until > now);
      const at = m.extension && Number.isInteger(m.string) && Number.isInteger(m.fret) ? { string: m.string, fret: m.fret } : null;
      livePulses.push({ midi: m.midi, at, until: now + 320 });
      if (at) ringAt(at); else ringFor(m.midi);
    });

    const toggleSquare = (sq) => {
      const s = +sq.dataset.fdstr;
      const has = cfg.strings.includes(s);
      if (has && cfg.strings.length === 1) return;   // a run is never empty
      setStrings(has ? cfg.strings.filter((x) => x !== s) : [...cfg.strings, s]);
    };
    /* crossing 600 px re-lays the neck (night 51): the window and the gutter are build-time facts */
    if (d.defaultView.matchMedia) d.defaultView.matchMedia("(max-width: 600px)").addEventListener("change", () => build());
    byId("fieldSvg").addEventListener("click", (e) => {
      const sq = e.target.closest("[data-fdstr]");
      if (sq) { toggleSquare(sq); return; }
      const selHit = e.target.closest("[data-selmidi]");
      const hit = selHit || e.target.closest("[data-midi]");
      if (!hit) return;
      const midi = +(selHit ? hit.dataset.selmidi : hit.dataset.midi);
      const str = +(selHit ? hit.dataset.selstr : hit.dataset.str);
      const fret = +(selHit ? hit.dataset.selfret : hit.dataset.fret);
      announce(d, NOTE, { midi });
      if (curB && str === Math.max(...curB.run.strings)) {
        cfg = { ...cfg, startDeg: curB.fld.degOf(midi), nearFret: fret };
        push();
      }
    });

    byId("fdMoveSeg").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-move]");
      if (!b || b.disabled) return;
      cfg = { ...cfg, movement: b.dataset.move };
      push();
    });

    byId("fieldSvg").addEventListener("keydown", (e) => {
      // a focused set square toggles on Enter or Space (260923) — its own key, the click's path
      const sq = e.target.closest && e.target.closest("[data-fdstr]");
      if (sq && (e.key === "Enter" || e.key === " ")) { toggleSquare(sq); e.preventDefault(); return; }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const next = step(curB.pos, e.key === "ArrowRight" ? 1 : -1, curB.fld, cfg.strings);
        cfg = { ...cfg, startDeg: next.startDeg, nearFret: next.fLo };
        push();
        e.preventDefault();
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const dstr = e.key === "ArrowUp" ? -1 : 1;
        const cand = cfg.strings.map((s) => s + dstr);
        if (!cand.some((s) => s < 1 || s > 6)) setStrings(cand);
        e.preventDefault();
      }
    });

    for (const b of byId("fdNSeg").querySelectorAll("button"))
      b.addEventListener("click", () => { cfg = { ...cfg, notesPer: +b.dataset.nps }; push(); });
    for (const b of byId("fdAddrSeg").querySelectorAll("button"))
      b.addEventListener("click", () => { cfg = { ...cfg, address: b.dataset.addr }; push(); });
    byId("fdFigIn").addEventListener("input", (e) => { cfg = { ...cfg, figure: e.target.value }; push(); });
    byId("fdAllTones").addEventListener("change", (e) => {
      cfg = { ...cfg, take: e.target.checked ? "all" : "one" }; push();
    });

    byId("fdRailBtn").addEventListener("click", () => {
      const r = byId("fdRail");
      r.classList.toggle("fd-shut");
      byId("fdRailBtn").textContent = r.classList.contains("fd-shut") ? "‹" : "›";
    });

    /* ---- the transport rail and the mixer: bus views, never owners ---- */
    /* ---- the clock: ONE view, mounted (night 69, hub/clock.mjs) — its wiring moved there verbatim; this board
     * keeps its four ids, passed to the markup, so every gate and the control census still reach them (rule 10) ---- */
    mountClock(ctx, byId("fdClock"));
    /* the bass / reference — Harmony's second view (260913, item 3b), the
     * same shape: announce the change, paint from the announced state. The
     * choices fill from the engine's own list, stated once. */
    /* the reference / sounded bass / pad announce from mixer-strip.mjs (night 58); this board adopts them from the bus */
    mountMini(ctx, byId("fdMini"));
    mountReadout(ctx, byId("fdMode"));   // 260920: the shared readout, its own derivation
    /* THE PLAYER DOOR (261120 — Daniel's ruling 1: the player's neck is THIS board, drawn once). A door that declares
     * `player` shows the neck, its chord readout, the transport and the bpm, and nothing that changes the étude: the
     * motif rail and the bar split are not shown, nor the metronome checkbox (the card it is a second view of is not
     * shown either — ruling 2). Inline display, not a rule: a rule naming these tokens would be dead CSS in every other
     * door (the door gate's every-selector-matches check). The controls still mount; nothing reaches them. */
    if (ctx.door.player) {
      const off = (el) => { if (el) el.style.display = "none"; };
      off(byId("fdRail"));
      const split = byId("fdSplit");
      off(split); off(split && split.previousElementSibling);
      off(byId("fdMetChk") && byId("fdMetChk").closest("label"));
      /* the neck itself is shown, not handled: its window handles and string badges move the placement, which changes
       * the étude — so it takes no pointer and no focus (its keys only act while it is focused) */
      const svg = byId("fieldSvg");
      svg.style.pointerEvents = "none";
      svg.removeAttribute("tabindex");
      /* THE CHORD NAME IS NEVER CUT (261120 — Daniel saw "Bbmaj7…" live): the readout's one-line ellipsis is the
       * shell's grammar for three boards and stays theirs; in the player the header GIVES WAY instead — it wraps, and
       * the box keeps its natural width, so the clock and the transport take the next row before a letter goes.
       * Inline, as above: a rule here would name the shell's tokens for one door. */
      const head = byId("fdHead");
      head.style.flexWrap = "wrap"; head.style.rowGap = "6px";
      byId("fdMode").style.flex = "0 0 auto";
      /* THE @ IS THE TITLE (261120 — Daniel: "Can we replace On the Neck with a small red @?" … "in the type font of
       * the logo of course"): a reader of a blog post has no other card to tell this one from, and the mark says where
       * the player comes from. The logo's glyph, typeface and root red, from hub/brand.mjs (held to the logo file by
       * hub/tests/brand.test.mjs); it opens atetudes.com — the origin of the door's own Open address, not retyped — in
       * a new tab (ruling 3), a quiet link. It sits INSIDE the title span, so the shell's header grammar (the collapse
       * summary, the chevron's seat) still finds its title where it looks. Multetudes keeps "On the neck". */
      const title = head.firstElementChild, at = d.createElement("a");
      at.textContent = BRAND_AT.glyph;
      at.href = new URL("/", ctx.door.player.open).href;
      at.target = "_blank"; at.rel = "noopener";
      at.setAttribute("aria-label", BRAND_AT.label); at.title = BRAND_AT.label;
      at.setAttribute("data-role", "brand-at");
      Object.assign(at.style, { fontFamily: BRAND_AT.font, color: BRAND_AT.colour, fontSize: "20px", lineHeight: "1",
        letterSpacing: "0", textTransform: "none", textDecoration: "none", display: "inline-block" });
      title.textContent = ""; title.appendChild(at);
      /* THE HEADER HOLDS ITS SHAPE (same item, decision 4): the box is seated at the étude's LONGEST readout, so where
       * the header wraps is a function of the width alone — no chord moves the transport or the neck */
      seatReadout(ctx, byId("fdMode"), { home: head, room: () => {
        /* the row's content width, less the title (the @) and the gap after it: the box's seat beside its title */
        const cs = d.defaultView.getComputedStyle(head);
        return head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
          - title.getBoundingClientRect().width - (parseFloat(cs.columnGap) || 0);
      } });
    }
    /* the pulse and the bar split moved with the clock view (night 69, hub/clock.mjs) */
    /* the voice and the three levels are mixer-strip.mjs's (night 58) */

    objectFollowsTones(d);   // the object is the name the tones make, whatever this door mounts (261121)
    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m !== "object") return;
      let changed = false;
      for (const k of ["key", "scale", "ref", "startDeg", "nearFret", "object", "take", "notesPer", "address", "figure", "movement", "bass", "sounded", "pad", "source", "cycle", "form", "custom", "start", "repeat", "centreSrc", "chartModes"])   // night 57: sounded, pad
        if (k in m && m[k] !== cfg[k]) {
          /* a restored v0.1.0 étude says movement "block"/"arpeggio" — the
           * alias map is the one place the old words are known (260913) */
          const v = k === "movement" ? movementWord(m[k]) : m[k];
          if (v !== cfg[k]) { cfg = { ...cfg, [k]: v }; changed = true; }
        }
      /* the pick (260917, item 1): `tones` is the word; a saved étude's
       * `dyad` is read through tonePick — the one alias site */
      {
        const pk = tonePick(m);
        if (pk && pk.join() !== (cfg.tones || []).join()) { cfg = { ...cfg, tones: [...pk] }; changed = true; }
      }
      if ("tuning" in m && JSON.stringify(totalOffsets(m.tuning)) !== JSON.stringify(totalOffsets(cfg.tuning))) {
        cfg = { ...cfg, tuning: m.tuning ? totalOffsets(m.tuning) : null }; changed = true;
      }
      if ("chartKeys" in m && JSON.stringify(m.chartKeys || null) !== JSON.stringify(cfg.chartKeys || null)) {
        cfg = { ...cfg, chartKeys: Array.isArray(m.chartKeys) ? m.chartKeys.map((e) => (Array.isArray(e) ? [...e] : e)) : null }; changed = true;
      }
      if ("gamut" in m && JSON.stringify(m.gamut || null) !== JSON.stringify(cfg.gamut || null)) {
        cfg = { ...cfg, gamut: m.gamut ? [...m.gamut] : null }; changed = true;   // degrees, or null = the whole field (night 48)
      }
      if ("strings" in m && Array.isArray(m.strings)
          && m.strings.join() !== cfg.strings.join()) {
        cfg = { ...cfg, strings: [...m.strings] };
        /* a run arriving WITHOUT its own window (a preset) RESEEDS the
         * window to v0.9's default — the first anchor-string note at or
         * above the fifth fret (v0.9 line 840's rule, re-derived) — because
         * carrying the old anchor's degree to a new anchor is a different
         * window than v0.9 frames. A run WITH startDeg (a restored étude)
         * keeps the window it was saved with. Corrected 260831 (child 4):
         * R17 kept the 6th's window on the new anchor and starved the
         * shell's 3rd where v0.9 re-frames to hold all three tones. */
        if (!("startDeg" in m) && curB) {
          const an = notesOn(Math.max(...cfg.strings), curB.fld);
          const seed = an.find((n) => n.fret >= 5) || an[an.length - 1];
          cfg = { ...cfg, startDeg: seed.deg, nearFret: seed.fret };
          push();                    // adopt-and-announce: the mirrors need the window too
          return;
        }
        changed = true;
      } else if ("setIndex" in m && !("strings" in m) && "key" in m
          && Number.isInteger(m.setIndex) && curB) {
        /* THE ALIAS: a restored pre-run identity (setIndex + key, no run),
         * translated against the enumeration it indexed. Adopt-and-announce;
         * never write setIndex back. A live shape-half message (setIndex
         * without key) deliberately does not migrate — the guard's history
         * is bite mutation 13. */
        const run = fromSetIndex(m.setIndex, STRING_SETS, curB.fld.opens);
        if (run.strings.join() !== cfg.strings.join()) {
          const moved = reanchor(curB.pos, run.strings, curB.fld);
          cfg = { ...cfg, strings: run.strings, startDeg: moved.startDeg, nearFret: moved.fLo };
          push();
          return;
        }
      }
      if (changed) build();
    });

    push();
  },
};
