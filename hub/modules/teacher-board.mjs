/* teacher-board.mjs — SUBSTITUTE TEACHER'S BOARD: a chord chart, built on the neck one chord at a time
 * (build steps 2–3; plan docs/substitute-teacher.md §1, §2, §4, §4b).
 *
 * ONE CHORD (§1), each step answered on the neck:
 *   1 CHORD   a root and a character; the neck lights every tone of the triad, read against the root (R, 3, 5).
 *   2 PLACE   tap a lit note; the grips through it that a hand can reach (engine/grips.mjs: four frets, a fifth only when
 *             "Allow a stretch" is on — Daniel's "exceptions on request") are offered, each read back: strings, inversion.
 *   3 KEY     every key that holds the chord (engine/key-finder.mjs: major, harmonic and melodic minor, whole tone and
 *             the diminished scales), with its numeral and the mode the chord's root makes there.
 *   4 COLOUR  tap a faint note of the key to bring it in, again to take it out; the chord is renamed by read-back and the
 *             keys narrow. Two notes on one string are allowed: the board says so once, in grey, and Play arpeggiates.
 *
 * THE CHART (§2, §4). Each chord is a card, and the card says how it got there — the link is READ OFF the two chords
 * and their keys every time (engine/chart-link.mjs linkBetween): "ii7 → V7 in F major", "borrowed from F minor", "pivot:
 * …". The next chord comes from the one you are on, voice-led on its strings (grips.mjs voiceLead, inside the reach):
 * the key's own chords, the chords its minor lends, the same chord in another key it lives in (a pivot), or a fresh
 * start. Hovering an option rings the voices that would move (the Spec's neutral ring).
 *
 * THE CHART VIEW (§4b) is a view of its own (Neck | Chart): every chord as a grid diagram, four to a row, the neck
 * vertical (the chord box, Spec §2.3) or horizontal (a slice of this neck). Chart | Library swaps the chart for the
 * chord library — roots × characters, each the open-chord rule's shape (grips.mjs chordShape) — and a tap on a library
 * shape adds it to the chart.
 *
 * COLOUR (Spec v1.8 §2.1; Daniel 2026-12-19, decision card "Key colors once a key is known", which replaces the
 * 261218 ruling that the colour waited for a tap). The number on a dot is always its role in the chord. Its colour is
 * its degree in the chord's KEY as soon as the chord has one; a chord with no key yet reads against its own root, the
 * only centre it has. "The chord" stays a choice: tapped, the colours read against the root and a neutral flag says
 * so. Never a degree colour as a signal: the flag is grey type.
 *
 * WHAT IS STORED (relative-state doctrine, charter §7). The file keeps the CHOICES: root, character, the tapped note and
 * the grip's strings (or, for a voice-led or library chord, its notes), the tones brought in, the key. Names, keys,
 * modes and links are derived again on open, and a choice that no longer derives is dropped and named, never trusted.
 *
 * Nothing here places a note: every note comes from the engine's grips and shapes, the key's pitch classes, or a tap.
 */
import { parseChord, pcOf } from "../../engine/chord.mjs";
import { sixthsFor, sixthIn, scaleOf, walkFrom, headingOf } from "../../engine/sixth-diminished.mjs";
import { opensOf } from "../../engine/field.mjs";
import { totalOffsets, describeTuning } from "../../engine/tunings.mjs";
import { retuneChord, refret } from "../../engine/retune.mjs";
import { tuningEditor } from "../tuning-editor.mjs";
import { gripsThrough, voiceLead, cagedForms, chordShape, shapeText, buildOn, placeChain, placementsOf, neoOf, barreForms, rockChain, campfire, setsFor, SHELL_SETS, SWING_SETS, NEO_SETS, NFRETS, REACH } from "../../engine/grips.mjs";
import { STRINGS } from "../../engine/field.mjs";
import { positionsFor, CATEGORIES } from "../../engine/positions.mjs";
import { keysHolding, readAgainst, readIn, nameStack, nameNotes, scalesHolding } from "../../engine/key-finder.mjs";
import { linkBetween, rootMotion, chordsOfKey, borrowedChords, FORMS, resolvePreset, substitutionsFor, searchBehind, standInKey, guessKeys, asEtude, etudeChords } from "../../engine/chart-link.mjs";
import { SONGS, GROUPS, songChart, formChart, styleChart, STYLES, barsOf as songBars, arityOf, fillsToward, spanSubs, simplifySpan, REHARM_LEVELS, ABOUT } from "../../engine/song-forms.mjs";
import { etudeBlockBody, readEtudeBlock, checkEtude, ETUDE_V, ETUDE_FENCE } from "../../engine/etude-block.mjs";
import { fromFragment } from "../../engine/etude-link.mjs";
import { parseAtchart, serializeAtchart, writeApp, readApp } from "../../engine/atchart.mjs";
import { chartKeysFrom } from "../../engine/progression.mjs";
import { UNNAMED_TUNING } from "./tuning-strip.mjs";
import { NOTE, MIXER, CONFIG_CHANGED, CLOCK, CLOCK_STATE, BEAT, announce, listen } from "../bus.mjs";
import { focusSeam } from "../focus-seam.mjs";
import { TEACHER_VIEW, TEACHER_PICK, TEACHER_TR, spellByRole } from "../teacher-view.mjs";
import { etudeRecord } from "../etude-record.mjs";
import { notesOf as notesRecord } from "../notes-record.mjs";
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { fieldDimmer } from "../field-dimmer.mjs";
import { bpmField } from "../bpm-field.mjs";
import { legendHTML } from "../legend.mjs";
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
/** the seventh and sixth chords the Character menu asks for by name (v1.27, review item 7): their tones are parseChord's */
export const SEVENTHS = [
  { id: "7", label: "dominant 7", suffix: "7" },
  { id: "maj7", label: "major 7", suffix: "maj7" },
  { id: "m7", label: "minor 7", suffix: "m7" },
  { id: "m7b5", label: "minor 7♭5", suffix: "m7b5" },
  { id: "dim7", label: "diminished 7", suffix: "dim7" },
  { id: "6", label: "major 6", suffix: "6" },
  { id: "m6", label: "minor 6", suffix: "m6" },
];
/** the chord library's columns: the qualities a player reaches for first (each has a shape under the rule for every root) */
export const LIBRARY = ["", "m", "7", "maj7", "m7"];
const INV = ["root position", "1st inversion", "2nd inversion", "3rd inversion"];

/** a spelled name in the family's glyphs: Bb → B♭, F# → F♯. A ninth or thirteenth chord without its 5 is written whole, as
 * players write it (the 5 is the first tone a grip leaves out; the neo-soul grips leave it for the 9), and a root and 5 as C5: the name the
 * engine gives (Fmaj9no5, exact to the notes) is what the file keeps */
export const glyph = (name) => name[0] + name.slice(1).replace(/((?<!b)13|9)no5(?=$|\/)/, "$1").replace(/^([A-G][b#]?)no3(?=$|\/)/, "$15").replace(/bb/g, "𝄫").replace(/##/g, "𝄪").replace(/b/g, "♭").replace(/#/g, "♯");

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

const characterOf = (symbol) => { const t = parseChord(symbol).triad; return CHARACTERS.some((c) => c.id === t) ? t : "maj"; };

export const teacherBoard = {
  id: "teacher-board",
  layer: "surface",
  requires: { surface: "substitute-teacher" },
  mount_point: "boards",
  order: 10,
  controls: ["tchView", "tchRoot", "tchChar", "tchStretch", "tchNeck", "tchGrips", "tchKeys", "tchColour", "tchPlay", "tchSave", "tchMulti", "tchOpen",
    "tchReset", "tchCards", "tchRemove", "tchAdd", "tchUndo", "tchRedo", "tchNext", "tchLook", "tchOrient", "tchSheet",
    "tchPresetBtn", "tchBack", "tchForm", "tchPKey", "tchPChords", "tchPPlace", "tchPSet", "tchPUse", "tchRegrip", "tchSelect", "tchSpan", "tchThenScale", "tchPrevC", "tchNextC", "tchStop", "tchChordBtn", "tchDup", "tchEarlier", "tchLater", "tchPanels", "tchChartMini", "tchPxMode", "tchPxClose", "tchPxFind", "tchPxCats", "tchPxList", "tchPxLevel", "tchPxStyle", "tchPxHear", "tchPxReplace", "tchPxEnd", "tchBpm", "tchClick", "tchSubs", "tchSixth", "tchSubOn", "tchBehind", "tchPlayOpts", "tchAsk", "tchAlso", "tchRun", "tchRepeat", "tchNew", "tchClear", "tchState", "tchStSave", "tchStOpen", "tchStNew", "tchStClear", "tchSure", "tchSureSave", "tchSureGo", "tchSureNo", "tchFileBtn", "tchPlayMore", "tchLibDo", "tchCaged", "tchGrow", "tchJoin",
    "tchImportBtn", "tchImpText", "tchImpGo", "tchEtudeBtn", "tchEtudeCopy", "tchEtudeSave",
    "tchPos", "tchPosCats", "tchPosSort", "tchPosList", "tchPosBack", "tchQuick", "tchQPrev", "tchQNext", "tchQClose", "tchQHear", "tchQNeck", "tchQRoot", "tchQChar", "tchQDone"],

  markup: `
  <div class="bh"><span>The chart</span></div>
  <!-- v1.20 (Daniel picked "Tabs atop The Chart", 2026-12-21): the view switch heads the whole card, apart from the
       progression's editing commands -->
  <div id="tchView" data-control="tchView" role="group" aria-label="View"><button type="button" data-view="neck">Neck</button><button type="button" data-view="chart">Chart</button><button type="button" data-view="library">Library</button></div>
  <section class="tchArea" id="tchAreaChart" aria-label="The chart">
  <div class="tchAreaLab"><b>The progression</b><span id="tchFrom">every chord, in order</span></div>
  <!-- THE TOOLBAR (v1.25, Daniel 2026-12-22 on the mockup: "That looks pretty good. Please build."): one row, in the order
       it is used — Presets · New · Open · Save the chart, then Undo · Redo · Select chords · More ▾. One button at most is
       solid white: Presets while the chart is empty, Save the chart while it holds changes not yet saved. More holds the
       rest of the old File menu and Clear chart. -->
  <div id="tchBar" role="toolbar" aria-label="The chart">
    <div class="tchBarG">
      <button id="tchPresetBtn" data-control="tchPresetBtn" type="button" aria-expanded="false">Presets…</button>
      <button id="tchNew" data-control="tchNew" class="tchChip" type="button" title="Start a new chart: the chords go, and the grips and the preset explorer go back to how the app opens">New</button>
      <button id="tchOpen" data-control="tchOpen" class="tchChip" type="button" title="Open a chart file (.atchart.md)">Open…</button>
      <button id="tchSave" data-control="tchSave" class="tchChip" type="button" title="Download the chart as a chart file: the file Multetudes' Import opens, each chord in its key">Save the chart</button><button id="tchMulti" data-control="tchMulti" type="button" title="Save the chart, then open Multetudes in a new tab with one button to open it">Open in Multetudes</button>
      <!-- NOT SAVED (v1.30, 2026-12-23 — Daniel: "indicate that there are changes in memory and offer a new, save, clear
           menu"; he picked the mockup "Build it in both apps", the toolbar kept as it is): one chip says whether the chart
           has changes no file holds yet, and opens the chart's menu, as Multetudes' Progression card does -->
      <span id="tchStateBox"><button id="tchState" data-control="tchState" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="tchStateMenu"><i id="tchStateDot"></i><span id="tchStateWord">Nothing to save</span> ▾</button>
        <span class="tchMenu" id="tchStateMenu" role="group" aria-label="The chart, saved or not"><span id="tchStateSay"></span>
          <button id="tchStSave" data-control="tchStSave" type="button">Save the chart<small>download it as a chart file, named with the date and time</small></button>
          <button id="tchStOpen" data-control="tchStOpen" type="button">Open…<small>a chart file (.atchart.md); asks first while this one isn't saved</small></button>
          <span id="tchStateRule"></span>
          <button id="tchStNew" data-control="tchStNew" type="button">New chart<small>start fresh: no chords, and the grips and presets back to how the app opens</small></button>
          <button id="tchStClear" data-control="tchStClear" type="button">Clear chart<small>take the chords out, keep your key, tempo, tuning and grips</small></button></span></span>
    </div>
    <div class="tchBarG" id="tchBarR">
      <button id="tchUndo" data-control="tchUndo" class="tchChip" type="button" aria-keyshortcuts="Control+Z Meta+Z">Undo</button>
      <button id="tchRedo" data-control="tchRedo" class="tchChip" type="button" aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Redo</button>
      <button id="tchSelect" data-control="tchSelect" class="tchChip" type="button" aria-pressed="false" title="Select a run of chords: tap the first, then the last (with a mouse, Shift+click or drag across)">Select chords</button>
      <button id="tchFileBtn" data-control="tchFileBtn" class="tchChip" type="button" aria-expanded="false" aria-controls="tchFileMenu" aria-haspopup="true">More ▾</button>
      <div class="tchMenu" id="tchFileMenu" role="group" aria-label="More for the chart">
        <button id="tchImportBtn" data-control="tchImportBtn" type="button" aria-expanded="false">Import chords…<small>a chart line, chord names, or a Multetudes étude</small></button>
        <button id="tchEtudeBtn" data-control="tchEtudeBtn" type="button" aria-expanded="false">As an étude…<small>the chart as a Multetudes étude block</small></button>
        <button id="tchClear" data-control="tchClear" type="button" title="Take every chord out of the chart, keeping your choices of grips and preset">Clear chart<small>take every chord out (asks first)</small></button>
        <span id="tchFileSay">Save the chart writes the file Multetudes opens. The Notepad's Export saves your notes, not the chart.</span>
      </div>
    </div>
    <input id="tchFileIn" type="file" hidden>
  </div>
  <!-- NEW AND CLEAR (v1.24, Daniel 2026-12-21: "clear chart and new chart buttons with warning and save options built in"):
       never a browser dialog; this panel says what goes, offers Save first, and Undo still brings the chart back -->
  <div id="tchSure" data-control="tchSure" role="alertdialog" aria-labelledby="tchSureSay" style="display:none"><span id="tchSureSay"></span>
    <button id="tchSureSave" data-control="tchSureSave" class="tchChip" type="button">Save it first</button><button id="tchSureGo" data-control="tchSureGo" class="tchChip" type="button"></button><button id="tchSureNo" data-control="tchSureNo" class="tchChip" type="button">Cancel</button></div>
  <div id="tchRegripBox" class="tchRow"><label for="tchRegrip" id="tchRegripLab" class="tchGripsLab">Grips for the whole chart</label><select id="tchRegrip" data-control="tchRegrip"></select>
    <span id="tchRegripSay" class="tchGripsLab" aria-live="polite"></span></div>
  <!-- THE PRESET EXPLORER (v1.18, the mockup Daniel approved 2026-12-20): Presets… opens it over the page. Search and the
       category chips narrow the list; a pick shows its details (usual key, form, where it comes from) and its chart line;
       Advanced adds the reharmonizing slider (engine/song-forms.mjs reharmBars), every added chord dashed and named. -->
  <div id="tchPreset">
   <div class="tchPxBox" role="dialog" aria-modal="true" aria-labelledby="tchPxTitle">
    <div class="tchPxHd"><b id="tchPxTitle">Preset explorer</b>
      <span id="tchPxMode" data-control="tchPxMode" class="tchPxTog" role="group" aria-label="Mode"><button type="button" data-pxmode="basic">Basic</button><button type="button" data-pxmode="adv">Advanced</button></span>
      <button id="tchPxClose" data-control="tchPxClose" class="tchChip" type="button" aria-label="Close the explorer">✕</button></div>
    <div class="tchPxBody">
     <div class="tchPxLeft">
      <input id="tchPxFind" data-control="tchPxFind" type="search" placeholder="Search the presets" aria-label="Search the presets" autocomplete="off">
      <div id="tchPxCats" data-control="tchPxCats" role="group" aria-label="Category"></div>
      <div id="tchPxList" data-control="tchPxList" role="listbox" aria-label="Presets"></div>
     </div>
     <div class="tchPxRight">
      <div id="tchPxName"></div><div id="tchPxSub"></div>
      <dl id="tchPxFacts"></dl>
      <p id="tchPxAbout"></p>
      <div id="tchPxAdv">
        <div class="tchPxH">Reharmonize it</div>
        <input id="tchPxLevel" data-control="tchPxLevel" type="range" min="0" max="4" step="1" value="0" aria-label="How much to reharmonize">
        <div id="tchPxTicks"></div>
        <div id="tchPxSay"></div>
        <div class="tchPxH tchPxStyleH">In the style of</div>
        <span id="tchPxStyle" data-control="tchPxStyle" class="tchPxTog" role="group" aria-label="In the style of"><button type="button" data-style="none">No one</button>${STYLES.map((x) => `<button type="button" data-style="${x.id}">${x.name}</button>`).join("")}</span>
        <div id="tchPxStyleSay"></div>
        <ol id="tchPxRules"></ol>
      </div>
      <div id="tchPxLine" aria-label="The preset's chords"></div>
      <div class="tchRow">
        <div style="display:none"><label for="tchForm">Form</label><select id="tchForm" data-control="tchForm"></select></div>
        <div><label for="tchPKey">Key</label><select id="tchPKey" data-control="tchPKey"></select></div>
        <div><label for="tchPSet">Strings</label><select id="tchPSet" data-control="tchPSet"></select></div>
      </div>
      <div class="tchRow">
        <div id="tchPChords" data-control="tchPChords" role="group" aria-label="Chords"><button type="button" data-pc="triads">Triads</button><button type="button" data-pc="sevenths">Sevenths</button><button type="button" data-pc="shells">Shells</button></div>
        <div id="tchPPlace" data-control="tchPPlace" role="group" aria-label="Placement"><button type="button" data-pp="led">Voice-led on one string set</button><button type="button" data-pp="swing">Swing grips</button><button type="button" data-pp="neo">Neo-soul grips</button><button type="button" data-pp="rock">Rock and pop barres</button><button type="button" data-pp="fire">Campfire Chords</button><button type="button" data-pp="each">I'll place each one</button></div>
      </div>
      <div id="tchPPrev"></div>
      <div class="tchRow"><button id="tchPxHear" data-control="tchPxHear" class="tchChip" type="button">▶ Hear it</button><span id="tchPxInto" class="tchGripsLab"></span><button id="tchPUse" data-control="tchPUse" class="primary" type="button">Add to the chart</button><button id="tchPxEnd" data-control="tchPxEnd" class="tchChip" type="button">Add at the end</button><button id="tchPxReplace" data-control="tchPxReplace" class="tchChip" type="button">Replace the chart</button></div>
     </div>
    </div>
   </div>
  </div>
  <!-- THE QUICK EDITOR (v1.21, Daniel 2026-12-21: "a quick editor for chords in the chart view"): a chord tapped in the
       Chart view opens here, over the page: its diagram, Hear it, its root and character, and Change position -->
  <div id="tchQuick" data-control="tchQuick" style="display:none">
   <div class="tchQBox" role="dialog" aria-modal="true" aria-labelledby="tchQWhich">
    <div class="tchPxHd"><b id="tchQWhich">Chord 1 of 1</b><span class="tchBox"><i id="tchQDot"></i><span id="tchQName"></span> <span id="tchQMode"></span></span>
      <span class="tchQNav"><button id="tchQPrev" data-control="tchQPrev" class="tchChip" type="button">‹ chord</button><button id="tchQNext" data-control="tchQNext" class="tchChip" type="button">chord ›</button><button id="tchQClose" data-control="tchQClose" class="tchChip" type="button" aria-label="Close">✕</button></span></div>
    <div class="tchQBody">
     <div class="tchQLeft"><div id="tchQDia"></div><div id="tchQTag"></div>
      <span class="transport"><button id="tchQHear" data-control="tchQHear" class="primary" type="button">▶ Hear it</button></span>
      <button id="tchQNeck" data-control="tchQNeck" class="tchChip" type="button">Open on the neck ›</button>
      <div class="tchQPick"><label>Root <select id="tchQRoot" data-control="tchQRoot"></select></label><label>Character <select id="tchQChar" data-control="tchQChar"></select></label></div></div>
     <div class="tchQRight" id="tchQPosHome"></div>
    </div>
    <div class="tchQFoot"><span class="transport"><button id="tchQDone" data-control="tchQDone" class="primary" type="button">Done</button></span></div>
   </div>
  </div>
  <div id="tchImport">
    <label for="tchImpText">A chart line (| Fmaj7 Dm7 | Gm7 C7 |), chord names, an étude link or an étude block</label>
    <textarea id="tchImpText" data-control="tchImpText" rows="3" spellcheck="false"></textarea>
    <button id="tchImpGo" data-control="tchImpGo" class="primary" type="button">Bring in</button>
    <div id="tchImpSays"></div>
  </div>
  <div id="tchEtude">
    <div id="tchEtudeSays"></div>
    <textarea id="tchEtudeText" rows="7" readonly spellcheck="false" aria-label="The étude block"></textarea>
    <div class="tchRow"><button id="tchEtudeCopy" data-control="tchEtudeCopy" type="button">Copy the block</button><button id="tchEtudeSave" data-control="tchEtudeSave" type="button">Save as a note</button></div>
  </div>
  <div id="tchEmpty">Start from a <b>preset</b>, <b>open</b> a chart, or <b>tap a lit note</b> on the neck below.</div>
  <div id="tchCards" data-control="tchCards" role="list" aria-label="The chords of the chart"></div>
  <div id="tchSpan" data-control="tchSpan" class="tchRow" aria-live="polite"><span id="tchSpanLab" class="tchGripsLab"></span>
    <button type="button" class="tchChip" data-span="subs">Substitute…</button><button type="button" class="tchChip" data-span="simp">Simplify…</button>
    <button type="button" class="tchChip" data-span="lead">Voice-lead them</button><button type="button" class="tchChip" data-span="play">▶ Play them</button>
    <button type="button" class="tchChip" data-span="save">Save these… (.atchart)</button><button type="button" class="tchChip" data-span="journal">To the Focus journal</button>
    <button type="button" class="tchChip" data-span="clear">Clear (Esc)</button></div>
  <div id="tchSpanOpts" class="tchRow"></div>
  <div id="tchSpanScales" class="tchRow"></div>
  </section>
  <div id="tchNeckView">
    <section class="tchArea" id="tchAreaBuild" aria-label="Build this chord">
    <!-- THE NECK'S HEADER (v1.17, Daniel 2026-12-20 on the mockup card: "Yes, build it this way" — controls, transport and
         chord view as Multetudes has them): the title, the chord box (the root's dot, the chord, its mode), then the clock's
         second views (bpm, the click) and the family's transport glyphs. ⏮ ⏭ step through the chart, ▶ plays it, ⏹ stops. -->
    <div class="tchAreaLab tchNeckHead"><button id="tchBack" data-control="tchBack" class="tchChip" type="button" style="display:none">‹ Back to the chart</button><i class="tchNum">1</i><b>On the neck</b>
      <span class="tchBox" title="this chord, and the mode it makes in its key"><i id="tchDot"></i><span id="tchName"></span> <span id="tchRoman"></span><span id="tchSep">—</span><span id="tchMode"></span></span>
      <span class="tchClock"><span class="clkLab">bpm</span>${bpmField({ id: "tchBpm" })}<label class="chk" title="the click — one state, two views; the Metronome card's Sound is the other"><input type="checkbox" id="tchClick" data-control="tchClick"> metronome</label><span id="tchPulse" aria-hidden="true"></span></span>
      <span class="tchMini" role="group" aria-label="The chart's transport">
        <button id="tchPrevC" data-control="tchPrevC" type="button" title="previous chord (←)" aria-label="previous chord" aria-keyshortcuts="ArrowLeft">⏮</button>
        <button id="tchRun" data-control="tchRun" type="button" title="play the chart (Space)" aria-label="play the chart" aria-keyshortcuts="Space" aria-pressed="false">▶</button>
        <button id="tchStop" data-control="tchStop" type="button" title="stop" aria-label="stop">⏹</button>
        <button id="tchNextC" data-control="tchNextC" type="button" title="next chord (→)" aria-label="next chord" aria-keyshortcuts="ArrowRight">⏭</button>
        <button id="tchRepeat" data-control="tchRepeat" data-tr="repeat" type="button" title="repeat the current bar" aria-label="repeat the current bar" aria-pressed="false">\u{1F501}</button>
      </span>
    </div>
    <!-- THE SECOND LINE (v1.24, Daniel 2026-12-21: "a stable two lines at the top to keep from adding a new line when longer
         chords or alternatives appear"): where the chord sits in the chart, and its other names, on one line that scrolls
         sideways rather than wrapping; the header above it never wraps on a desktop -->
    <div class="tchNeckSub"><span id="tchSubOn" data-control="tchSubOn" role="group" aria-label="The chart plays"><button type="button" data-subon="false">the original</button><button type="button" data-subon="true">the stand-in</button><span id="tchSubParts"></span></span><span id="tchWhich"></span><span id="tchAlso" data-control="tchAlso" aria-live="polite" title="other names for these notes: tap one to hear them from that root"></span></div>
    <div id="tchNeckWrap"><svg id="tchNeck" data-control="tchNeck" role="group" aria-label="the neck"></svg></div>
    <div class="legend" id="tchLegend"></div>
    <div id="tchFlag"></div>
    <!-- ONE WORKSPACE AROUND THE NECK (v1.27, the usability review Daniel picked 2026-12-22): the neck first, the chord's own
         controls under it, then four tabs (Position, Key, Next chord, Stand-ins), one open at a time, so whatever is tapped
         the neck that answers is just above it. The rarely used buttons sit in Chord ▾ -->
    <div id="tchStep"></div>
    <div class="tchHead">
      <span class="transport tchTr">
        <select id="tchRoot" data-control="tchRoot" aria-label="Root" title="Root"></select>
        <select id="tchChar" data-control="tchChar" aria-label="Character" title="Character"></select>
        <button id="tchPlay" data-control="tchPlay" class="primary" type="button" title="Hear this chord (and its scale, if ticked)">Hear it</button>
        <label class="chk" title="Untick to hear only the chord"><input type="checkbox" id="tchThenScale" data-control="tchThenScale"> then its scale</label>
        <button id="tchPlayMore" data-control="tchPlayMore" class="tchChip" type="button" aria-expanded="false" aria-controls="tchPlayOpts" aria-label="What Hear it plays">▾</button>
      </span>
      <span id="tchChordR"><button id="tchChordBtn" data-control="tchChordBtn" class="tchChip" type="button" aria-expanded="false" aria-controls="tchChordMenu">Chord ▾</button>
        <div id="tchChordMenu" class="tchMenu" role="group" aria-label="This chord" style="display:none">
          <button id="tchReset" data-control="tchReset" type="button">Place again<small>clear it and place it on the neck by hand</small></button>
          <button id="tchDup" data-control="tchDup" type="button">Duplicate<small>a copy right after it</small></button>
          <button id="tchEarlier" data-control="tchEarlier" type="button">Move earlier<small>trade places with the chord before</small></button>
          <button id="tchLater" data-control="tchLater" type="button">Move later<small>trade places with the chord after</small></button>
          <label class="chk tchJoinLab"><input type="checkbox" id="tchJoin" data-control="tchJoin"> In the same bar as the chord before</label>
          <label class="chk tchStretch"><input type="checkbox" id="tchStretch" data-control="tchStretch"> Allow 5-fret grips (default is 4)</label>
          <button id="tchRemove" data-control="tchRemove" type="button" aria-keyshortcuts="Delete">Remove chord<small>Delete; Undo brings it back</small></button>
        </div></span>
    </div>
    <div id="tchPlayOpts" data-control="tchPlayOpts" role="group" aria-label="What Play plays">
      <span>Play</span><button type="button" data-pscale="false">the chord</button><button type="button" data-pscale="true">the chord, then its scale</button>
      <span class="tchFrom">the scale from</span><button type="button" data-pfrom="chord">the chord's root</button><button type="button" data-pfrom="key">the key's root</button>
    </div>
    <div id="tchAsk" data-control="tchAsk" role="group" aria-label="What the change means"><span id="tchAskSay"></span><button type="button" data-ask="just">Just this chord</button><button type="button" data-ask="all">Move the whole chart</button><button type="button" data-ask="sub">Make it a stand-in</button></div>
    <div id="tchPanels" data-control="tchPanels" role="group" aria-label="Choices for this chord"><button type="button" data-panel="pos">Position</button><button type="button" data-panel="key">Key</button><button type="button" data-panel="next">Next chord</button><button type="button" data-panel="subs">Stand-ins</button></div>
    <section id="tchAreaPos" class="tchPane" aria-label="Position">
      <div class="tchGripsBox"><span class="tchGripsLab">Strings</span><div id="tchGrips" data-control="tchGrips"></div></div>
    <div id="tchCagedBox" class="tchRow"><span class="tchGripsLab">CAGED</span><div id="tchCaged" data-control="tchCaged" role="group" aria-label="The chord's CAGED forms"></div>
      <label class="chk tchGrow"><input type="checkbox" id="tchGrow" data-control="tchGrow"> Grow the pentatonic box into the mode</label><span id="tchCagedSay" class="tchGripsLab"></span></div>
  <!-- CHANGE POSITION (v1.21, the mockup Daniel approved 2026-12-21): every other place for this chord, from
       engine/positions.mjs, in four kinds; a tap tries it in the chart (undoable), and the one you had stays marked -->
  <div id="tchPosHome"><div id="tchPos" data-control="tchPos" role="region" aria-label="Change position" style="display:none">
    <div class="tchPosHd"><b id="tchPosTitle">Change position</b>
      <span id="tchPosSort" data-control="tchPosSort" class="tchPxTog" role="group" aria-label="Sort"><button type="button" data-psort="near">nearest</button><button type="button" data-psort="up">up the neck</button></span></div>
    <div id="tchPosCats" data-control="tchPosCats" role="group" aria-label="Kinds of position"><button type="button" data-pcat="all">All<span></span></button><button type="button" data-pcat="Positions">Positions<span></span></button><button type="button" data-pcat="String sets">String sets<span></span></button><button type="button" data-pcat="Voicings">Voicings<span></span></button><button type="button" data-pcat="Fuller">Fuller<span></span></button></div>
    <div id="tchPosList" data-control="tchPosList"></div>
    <div id="tchPosFoot"><span id="tchPosSay">Tap one to hear it and try it in the chart; the one you had stays marked until you leave.</span> <button id="tchPosBack" data-control="tchPosBack" class="tchChip" type="button">↺ Back to the one you had</button></div>
  </div></div>
    </section>
    <section class="tchPane" id="tchAreaKey" aria-label="Key">
    <div class="tchAreaLab"><span id="tchKeySay">every key that holds this chord; ▶ plays the chord, then this scale</span></div>
    <div id="tchKeys" data-control="tchKeys"></div>
    <div id="tchColour" data-control="tchColour" role="group" aria-label="Color reads against">
      <span>Color reads against</span>
      <button type="button" data-colour="chord" id="tchByChord">the chord</button>
      <button type="button" data-colour="key" id="tchByKey">the key</button>
    </div>
    </section>
    <section id="tchNext" data-control="tchNext" class="tchPane" aria-label="What comes next">
      <div class="tchAreaLab"><b>What comes next</b></div>
      <div class="tchRow"><button id="tchAdd" data-control="tchAdd" class="tchChip" type="button">+ Next chord</button><span class="tchGripsLab">a blank chord to place by hand, or choose one from this chord:</span></div>
      <div id="tchTabs" role="group" aria-label="Where the next chord comes from"></div>
      <div id="tchOpts"></div>
      <div id="tchWhy"></div>
    </section>
    <section id="tchSubs" data-control="tchSubs" class="tchPane">
      <div id="tchSixth" data-control="tchSixth" role="group" aria-label="Barry Harris">
        <div class="tchAreaLab"><b>Barry Harris</b><span>play it as a sixth chord, and keep it moving through its diminished</span></div>
        <div class="tchSixthDo"><span>Chords</span><button type="button" data-sixn="1">1</button><button type="button" data-sixn="2">2</button><button type="button" data-sixn="4">4</button><span>going</span><button type="button" data-sixdir="1">up</button><button type="button" data-sixdir="-1">down</button><span>start</span><button type="button" data-sixat="-1">‹ lower</button><button type="button" data-sixat="1">higher ›</button><span>whole chart</span><button type="button" data-sixall="on">on every chord</button><button type="button" data-sixall="off">off</button></div>
        <div id="tchSixthList"></div>
        <div id="tchSixthWhy"></div>
      </div>
      <div class="tchAreaLab"><b>Stand-ins for this chord</b><span>what could play in its place</span></div>
      <div id="tchSubList"></div>
      <div class="tchRow tchBehindRow"><span>Search behind: the chains that land on this chord,</span><div id="tchBehind" data-control="tchBehind" role="group" aria-label="How far back"><button type="button" data-behind="1">1</button><button type="button" data-behind="2">2</button><button type="button" data-behind="3">3</button><button type="button" data-behind="4">4</button></div><span>deep</span></div>
      <div id="tchBehindList"></div>
      <div id="tchSubWhy"></div>
    </section>
    </section>
    <div id="tchSays"></div>
  </div>
  <div id="tchChartView">
    <div class="tchRow">
      <div id="tchLook" data-control="tchLook" role="group" aria-label="Show" style="display:none"><button type="button" data-look="chart">Chart</button><button type="button" data-look="library">Library</button></div>
      <div id="tchOrient" data-control="tchOrient" role="group" aria-label="The neck"><button type="button" data-orient="v">Vertical</button><button type="button" data-orient="h">Horizontal</button></div>
      <span id="tchChartMini" data-control="tchChartMini" class="tchMini" role="group" aria-label="The chart's transport"><button type="button" data-tr="prev" title="previous chord" aria-label="previous chord">⏮</button><button type="button" data-tr="run" title="play the chart" aria-label="play the chart">▶</button><button type="button" data-tr="stop" title="stop" aria-label="stop">⏹</button><button type="button" data-tr="next" title="next chord" aria-label="next chord">⏭</button><button type="button" data-tr="repeat" title="repeat the current bar" aria-label="repeat the current bar" aria-pressed="false">\u{1F501}</button></span>
    </div>
    <div id="tchSheet" data-control="tchSheet"></div>
    <div id="tchLibDo" data-control="tchLibDo" role="group" aria-label="A tap on a chord"><span class="tchGripsLab">A tap on a chord</span><button type="button" class="tchChip" data-libdo="next">adds it after this chord</button><button type="button" class="tchChip" data-libdo="replace">replaces this chord</button><button type="button" class="tchChip" data-libdo="sub">lays it over this chord as a stand-in</button><span id="tchLibSay" class="tchGripsLab"></span></div>
    <div id="tchLib"></div>
  </div>
  <div class="hint info">Build a chord: pick a root and a character, tap any lit note, choose a grip, then a key. A major or minor chord also offers its five CAGED forms: each places that shape with its pentatonic box faint around it, and "Grow the pentatonic box into the mode" fills the box out to the key's scale. Every key that holds the chord is listed with the mode its root makes there; ▶ plays the chord and then that mode (untick "then its scale" beside Play for the chord alone). Tap the key's faint notes to add them, and the chord is renamed from its notes. Each chord stays on its card as you go: + Next chord (at the top of What comes next, or the + card at the end of the chart) adds a blank chord after it, to place by hand, or choose the next chord from the key, borrowed from its minor, the same chord in another key, or built on this one. Fill this bar fills the bar the chord is in with two or four chords leading into the next bar's chord (the last bar leads back to the top): the ii–V, the tritone sub, its own ii–V, the backdoor, the ii–V of ii, ii–Vs falling a half step, or each V as its tritone sub; ▶ plays one into its target before you tap it in. A chord on three or four strings is voice-led into the next; a full shape is followed by the library's shape nearest it. Each card says how its chord follows the one before. Chart shows every chord as a diagram (the neck vertical or horizontal); Library shows a shape for every root and quality, and a tap adds it. Presets resolve a form in a key and place it: voice-led on one string set for the least movement; as swing grips (the four-note grips of Mickey Baker's jazz guitar book: the root on string 6 as a drop-3, or on string 5 as a drop-2); as neo-soul grips (each seventh takes its 9 in place of its 5); as rock and pop barres (the E-form or A-form barre); as Campfire Chords (open position, where the rule finds a shape); or left for you to place. Grips for the whole chart places every chord on the chart again the same way, as one chain with the least movement, keeping each chord's key and bar. Select a span of chords (click one, then Shift+click another or drag across; click a bar number for its bar; on a phone, Select chords, then tap the first and the last): Substitute… offers runs that start and land where the span does, Simplify… takes it back to the chords it resolves to, Voice-lead them moves it the fewest half steps, and Save these and To the Focus journal take just the span. The scales that hold every note the span sounds are listed; tap one to hear every chord of the span in it. Esc lets the span go. Build on moves one finger to add a color, and the ring marks the finger that moved. Barry Harris, under Stand-ins, plays the chord as a sixth chord and keeps it moving: a minor seventh as the major sixth on its ♭3 (Dm7 as F6), a half-diminished as the minor sixth on its ♭3, a dominant as the minor sixth on its 5th or, altered, a half step above its root (G7 as Dm6 or A♭m6), a major or minor chord as the sixth on its own root. The sixth chord then takes turns with the diminished chord of its eight-note scale, every voice moving one step, up or down the neck, sharing the chord's beats; a walk after a walk goes on from where the last one ended, and turns round when the neck runs out. On every chord does the whole chart in one line, a dominant altered where it resolves to a minor chord; a stand-in you chose yourself stays. Stand-ins lists what could take a chord's place, by family, each with its reason, the tones it shares and the half steps it moves through to the next chord; Search behind finds the chains that land on it. A stand-in is a layer: the original stays, and you choose which one the chart plays. The chart is kept in this browser as you work, so a reload brings it back. The toolbar above the chords holds Presets, New, Open and Save the chart, then Undo, Redo, Select chords and More; the one white button is the next step (Presets on an empty chart, Save the chart while changes are not saved). New, and Clear chart under More, start over, asking first and offering to save. Save the chart writes the chart to a chart file (the family's atchart format); Open reads one back. The Notepad's Export saves your notes, not the chart. Multetudes opens the same file (its notepad's Import) and plays each chord in the key you gave it, in that key's mode. Import chords (under More) brings in a chart line, chord names, or an étude from Multetudes (its link or its block): each chord is placed voice-led on the top strings and arrives with a guessed key, which you confirm by tapping a key. As an étude writes the chart as a Multetudes étude block, to paste into Multetudes' notepad or save as a note RiffRaft plays.</div>`,

  styles: `
.tchRow{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:flex-end;margin-bottom:8px}
.tchArea{border:1px solid var(--line);border-radius:12px;padding:10px 12px 12px;margin:0 0 12px}
.tchAreaLab{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gray);margin:0 0 8px}
.tchAreaLab b{color:var(--ink)}
.tchAreaLab span{letter-spacing:.04em;text-transform:none;font-size:12px}
.tchNum{display:inline-flex;width:18px;height:18px;border-radius:50%;background:var(--ink);color:var(--card);font-style:normal;font-weight:bold;font-size:11px;letter-spacing:0;align-items:center;justify-content:center}
.tchGripsBox{display:flex;flex-direction:column;gap:3px}
.tchGripsLab{font-size:12px;color:var(--gray)}
#tchBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px;margin:2px 0 10px}
.tchBarG{display:flex;flex-wrap:wrap;gap:6px}
#tchBarR{position:relative}
#tchBar button{white-space:nowrap}
#tchFileMenu{right:0}
#tchStateBox{position:relative;display:inline-flex}
#tchState{display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:13px;padding:5px 11px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;white-space:nowrap;min-width:158px;justify-content:center}
#tchStateDot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ink)}
#tchStateMenu{left:0;width:min(310px,88vw)}
#tchBar #tchStateMenu button{white-space:normal;width:100%}
#tchStateSay{padding:6px 10px 5px;color:var(--gray);font-size:12px;line-height:1.4}
#tchStateRule{border-top:1px solid var(--edge);margin:3px 0}

#tchChordR{position:relative}
#tchChordMenu{left:0}
.tchMenu{position:absolute;top:calc(100% + 6px);z-index:30;display:flex;flex-direction:column;gap:2px;min-width:250px;max-width:min(320px,90vw);padding:6px;border:1px solid var(--line);border-radius:9px;background:var(--card);box-shadow:0 8px 24px rgba(0,0,0,.45)}
.tchMenu label{padding:7px 10px;margin:0;font-size:13px;color:var(--ink)}
.tchMenu button:disabled{opacity:.45;cursor:default}
.tchMenu button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;font:inherit;font-size:13px;padding:7px 10px;border:0;border-radius:6px;background:transparent;color:var(--ink);cursor:pointer;white-space:normal}
.tchMenu button:hover,.tchMenu button:focus-visible{background:var(--field,#fff)}
.tchMenu small{color:var(--gray);font-size:11.5px}
#tchFileSay{border-top:1px solid var(--edge);margin-top:4px;padding:7px 10px 3px;font-size:11.5px;color:var(--gray);line-height:1.35}
#tchEmpty{border:1px dashed var(--line);border-radius:8px;padding:18px 16px;color:var(--gray);font-size:14px;text-align:center;margin:4px 0}
#tchEmpty b{color:var(--ink)}
.tchRow>div{flex:0 1 auto}
.tchBarG>button,#tchColour button,#tchGrips button,#tchKeys button,#tchView button,#tchLook button,#tchOrient button,#tchTabs button,#tchOpts button{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
#tchView,#tchPanels,#tchLook,#tchOrient,#tchTabs,#tchPChords,#tchPPlace{display:flex;gap:4px;flex-wrap:wrap}
#tchView,#tchPanels{gap:0;flex-wrap:nowrap;margin:0 0 12px;border:1px solid var(--line);border-radius:10px;overflow:hidden}
#tchView button,#tchPanels button{flex:1;border:0;border-radius:0;padding:10px 0;font-size:15px;letter-spacing:.04em;background:transparent}
#tchView button+button,#tchPanels button+button{border-left:1px solid var(--line)}
#tchPanels{margin:14px 0 12px}
#tchPanels button{font:inherit;font-size:14px;color:var(--ink);cursor:pointer;white-space:nowrap}
#tchPresetBtn,#tchPChords button,#tchPPlace button{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
#tchPresetBtn[aria-expanded="true"],#tchPChords button[aria-pressed="true"],#tchPPlace button[aria-pressed="true"]{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
#tchView button[aria-pressed="true"],#tchPanels button[aria-pressed="true"]{background:var(--ink);color:var(--card);font-weight:bold}
#tchImport,#tchEtude{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 10px}
/* THE PRESET EXPLORER (v1.18): over the page, a scrim behind it */
#tchPos{margin:0}
.tchPosHd{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-bottom:8px}
.tchPosHd b{font-size:12px;letter-spacing:.12em;text-transform:uppercase}
#tchPosSort{margin-left:auto}
#tchPosCats{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 4px}
#tchPosCats button{font:inherit;font-size:13.5px;border:1px solid var(--line);border-radius:999px;padding:5px 12px;background:transparent;color:var(--ink);cursor:pointer}
#tchPosCats button[aria-pressed="true"]{border-color:var(--ink);box-shadow:inset 0 0 0 1.4px var(--ink);font-weight:bold}
#tchPosCats button span{margin-left:5px;color:var(--gray);font-weight:normal}
#tchPosFoot{font-size:12.5px;color:var(--gray);margin-top:10px;line-height:1.5}
#tchQuick{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);overflow:auto;padding:28px 12px;-webkit-overflow-scrolling:touch}
.tchQBox{max-width:1100px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5);color:var(--ink)}
.tchQBox .tchPxHd{flex-wrap:wrap}
.tchQNav{margin-left:auto;display:flex;gap:6px}
.tchQBody{display:grid;grid-template-columns:230px minmax(0,1fr)}
.tchQLeft{padding:14px 12px;border-right:1px solid var(--edge);display:flex;flex-direction:column;align-items:center;gap:9px;text-align:center}
#tchQDia{width:100%;max-width:190px}
#tchQTag{font-size:13px;color:var(--ink)}
.tchQPick{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;font-size:12.5px;color:var(--gray)}
.tchQRight{padding:4px 12px 8px;min-width:0}
#tchQDot{display:inline-block;width:11px;height:11px;border-radius:50%;align-self:center}
#tchQMode{font-weight:normal}
.tchQFoot{display:flex;justify-content:flex-end;padding:10px 14px;border-top:1px solid var(--edge)}
@media (max-width:640px){.tchQBody{grid-template-columns:1fr}.tchQLeft{border-right:0;border-bottom:1px solid var(--edge)}#tchQDia{max-width:150px}#tchQuick{padding:10px 6px}}
#tchPreset{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);overflow:auto;padding:40px 12px;-webkit-overflow-scrolling:touch}
.tchPxBox{max-width:1060px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5);color:var(--ink)}
.tchPxHd{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--edge)}
.tchPxHd b{font-size:12px;letter-spacing:.12em;text-transform:uppercase}
#tchPxClose{margin-left:auto}
.tchPxTog{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.tchPxTog button{font:inherit;font-size:13px;padding:4px 11px;border:0;background:transparent;color:var(--gray);cursor:pointer}
.tchPxTog button[aria-pressed="true"]{background:var(--ink);color:var(--card);font-weight:bold}
.tchPxBody{display:grid;grid-template-columns:290px minmax(0,1fr)}
.tchPxLeft{border-right:1px solid var(--edge);padding:12px}
#tchPxFind{width:100%;box-sizing:border-box;font:inherit;font-size:14px;background:var(--field,#fff);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:7px 10px}
#tchPxCats{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0}
#tchPxCats button{font:inherit;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:3px 9px;background:transparent;color:var(--gray);cursor:pointer}
#tchPxCats button[aria-pressed="true"]{border-color:var(--ink);color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
#tchPxList{max-height:470px;overflow:auto}
#tchPxList button{display:flex;justify-content:space-between;align-items:baseline;gap:8px;width:100%;text-align:left;font:inherit;font-size:13.5px;padding:7px 9px;border:0;border-radius:8px;background:transparent;color:var(--ink);cursor:pointer}
#tchPxList button[aria-selected="true"]{background:var(--field,#fff);box-shadow:inset 0 0 0 1.4px var(--ink)}
#tchPxList small{color:var(--gray);font-size:11.5px;white-space:nowrap}
#tchPxList .tchPxGrp{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--gray);margin:10px 9px 3px}
.tchPxRight{padding:14px 18px;min-width:0}
#tchPxName{font-size:22px;font-weight:bold}
#tchPxSub{color:var(--gray);font-size:13px;margin:2px 0 8px}
#tchPxFacts{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:13px;margin:8px 0}
#tchPxFacts dt{color:var(--gray)}
#tchPxFacts dd{margin:0}
#tchPxAbout{font-size:13.5px;line-height:1.5;max-width:64ch;margin:0 0 10px}
#tchPxAdv{border:1px solid var(--edge);border-radius:10px;padding:10px 12px;margin:6px 0 4px}
.tchPxH{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gray);margin-bottom:4px}
#tchPxLevel{width:100%;accent-color:var(--ink)}
#tchPxTicks{display:flex;justify-content:space-between;gap:6px;font-size:11px;color:var(--gray)}
#tchPxSay{font-size:12.5px;color:var(--gray);margin-top:6px}
.tchPxStyleH{margin-top:12px}
#tchPxStyleSay{font-size:12.5px;color:var(--gray);margin-top:6px}
#tchPxRules{font-size:12.5px;color:var(--ink);margin:6px 0 0;padding-left:18px}
#tchPxLine{display:flex;overflow-x:auto;padding:12px 0 4px;margin:6px 0 10px}
#tchPxLine .tchPxBar{display:flex;flex:1 0 auto;gap:2px;border-left:2px solid var(--line);padding:2px 6px;position:relative;min-width:56px}
#tchPxLine .tchPxBar:last-child{border-right:2px solid var(--line)}
#tchPxLine .tchPxBar>i{position:absolute;top:-11px;left:4px;font-style:normal;font-size:9.5px;color:var(--gray)}
#tchPxLine b{display:inline-flex;flex-direction:column;align-items:center;flex:1;padding:3px 6px;border:1.4px solid transparent;border-radius:999px;font-size:12.5px;font-weight:normal;line-height:1.15;white-space:nowrap}
#tchPxLine b em{font-style:italic;font-size:9.5px;color:var(--gray)}
#tchPxLine .tchDot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-bottom:1px}
#tchPxHear,#tchPxReplace,#tchPxEnd{font-size:13px}
@media (max-width:600px){#tchPreset{padding:8px}.tchPxBody{grid-template-columns:1fr}.tchPxLeft{border-right:0;border-bottom:1px solid var(--edge)}#tchPxList{max-height:210px}}
#tchImportBtn,#tchEtudeBtn,#tchEtudeCopy,#tchEtudeSave{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
#tchImportBtn[aria-expanded="true"],#tchEtudeBtn[aria-expanded="true"]{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
#tchImport label{display:block;font-size:12.5px;color:var(--gray);margin-bottom:4px}
#tchImpText,#tchEtudeText{width:100%;box-sizing:border-box;font:13px/1.45 ui-monospace,Menlo,Consolas,monospace;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:7px;padding:8px}
#tchImpGo{font:inherit;font-size:13px;margin-top:6px;padding:6px 14px;border-radius:7px;border:1px solid var(--ink);background:var(--ink);color:var(--ground);cursor:pointer}
#tchImpSays,#tchEtudeSays{font-size:12.5px;color:var(--gray);margin:6px 0;line-height:1.45}
#tchPPrev{font-size:13px;color:var(--ink);margin:4px 0 8px;line-height:1.5}
#tchPUse{font:inherit;font-size:13px;padding:6px 14px;border-radius:7px;border:1px solid var(--ink);background:var(--ink);color:var(--ground);cursor:pointer}
#tchLook button[aria-pressed="true"],#tchOrient button[aria-pressed="true"],#tchTabs button[aria-pressed="true"],#tchColour button[aria-pressed="true"],#tchGrips button[aria-pressed="true"],#tchKeys>div[data-on="true"]>button:first-child{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
/* THE CHART LINE (v1.17): the cards became Multetudes' chips (engine/chart-line.mjs's look — bars of chips, a barline at
 * each bar's first chord, the current chip ringed and its bar shaded, the root's degree dot, the numeral under the
 * symbol). Each chip stays one button in #tchCards (the selection, the drag, the bar number and the gate address them so);
 * the key, the link and the bar's words ride inside it, read by a screen reader and in its tooltip, not drawn. */
#tchCards{display:flex;align-items:stretch;overflow-x:auto;position:relative;margin:4px 0 10px;padding:12px 0 4px;-webkit-overflow-scrolling:touch}
#tchCards>button{font:inherit;position:relative;flex:1 0 auto;min-width:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:3px 3px;border:0;border-radius:2px;background:transparent;color:var(--ink);cursor:pointer}
#tchCards b{display:inline-flex;flex-direction:column;align-items:center;line-height:1.15;padding:3px 10px;border:1.4px solid transparent;border-radius:999px;white-space:nowrap;font-size:13px;font-weight:normal}
#tchCards>button:hover b{border-color:var(--line)}
#tchCards>button[data-on="true"] b{border-color:var(--ink);background:var(--field,#fff);-webkit-text-stroke:.45px currentColor}
#tchCards .tchDot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-bottom:1px}
#tchCards .tchRn{-webkit-text-stroke:0;font-size:9.5px;color:var(--gray);font-style:italic;font-weight:normal}
#tchCards .tchBarNo{position:absolute;top:-11px;left:5px;font-size:9.5px;color:var(--gray);cursor:pointer}
#tchCards .tchSr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#tchCards #tchMore{flex:0 0 auto;min-width:0;margin-left:10px;align-self:center;border:1.4px dashed var(--line);border-radius:999px;padding:6px 12px;color:var(--gray);flex-direction:row;gap:6px}
#tchCards #tchMore b{font-size:13px}
#tchCards #tchMore small{font-size:12px}
/* the neck's header: the title, the chord box, the clock's second views and the transport, as Multetudes' neck */
.tchNeckHead{gap:10px;flex-wrap:nowrap;min-width:0;margin-bottom:4px}
.tchNeckHead .tchBox{flex:0 1 auto;min-width:0;text-overflow:ellipsis}
.tchNeckHead .tchClock,.tchNeckHead .tchMini{flex:none}
.tchNeckSub{display:flex;align-items:center;gap:6px 14px;min-height:28px;margin:0 0 6px;white-space:nowrap;overflow-x:auto;font-size:12px;color:var(--gray)}
.tchBox{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;border:1px solid var(--edge);border-radius:8px;background:var(--field,#fff);padding:3px 12px;font-size:15px;font-weight:bold;color:var(--ink);letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden;line-height:1.3}
#tchDot{display:inline-block;width:11px;height:11px;border-radius:50%;align-self:center}
.tchClock{margin-left:auto;display:inline-flex;align-items:center;gap:9px;letter-spacing:0;text-transform:none;font-size:12px;color:var(--gray)}
.clkLab{font-size:12px;color:var(--gray)}
#tchPulse{display:inline-block;width:11px;height:11px;border-radius:50%;background:var(--line)}
.tchMini{display:inline-flex;gap:4px}
.tchMini button{font:inherit;font-size:11px;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink);line-height:1.5;letter-spacing:0}
.tchMini button:hover{border-color:var(--ink)}
.tchMini button:disabled{opacity:.45;cursor:default}
#tchChartMini{margin-left:auto}
@media (max-width:760px){.tchNeckHead{flex-wrap:wrap}.tchNeckHead .tchBox{flex:1 1 100%;order:5}.tchClock{margin-left:0}.tchMini{margin-left:auto}}
.tchHead{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 2px}
#tchName{color:var(--ink)}
#tchName.tchPulse{animation:tchPulse .6s ease-out}
@keyframes tchPulse{0%{opacity:.3}100%{opacity:1}}
@media (prefers-reduced-motion: reduce){#tchName.tchPulse{animation:none}}
.tchChip{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.tchChip:disabled{opacity:.45;cursor:default}
#tchCagedBox{align-items:center;gap:6px;margin:4px 0 2px}#tchCaged{display:flex;gap:4px;flex-wrap:wrap}
#tchLibDo{display:flex;gap:6px;align-items:center;margin:0 0 10px;overflow-x:auto;white-space:nowrap}
.tchChip[aria-pressed="true"]{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
#tchAlso{display:inline-flex;flex-wrap:nowrap;align-items:center;gap:6px;font-size:12.5px;font-weight:normal;letter-spacing:normal;text-transform:none;color:var(--gray)}
#tchRoman{font-weight:600;color:var(--ink)}
#tchMode{font-weight:600;color:var(--ink);overflow:hidden;text-overflow:ellipsis}
.tchTr{display:contents}
#tchStep{font-size:13px;color:var(--gray);margin:2px 0 6px;line-height:1.45;min-height:1.45em}
#tchNeckWrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
#tchNeck{width:100%;min-width:720px;height:auto;display:block}
#tchNeck [data-tap]{cursor:pointer}
#tchFlag{font-size:12.5px;color:var(--gray);line-height:1.45;min-height:1.45em;margin:4px 0}
/* THE PAGE HOLDS STILL (v1.27.2, Daniel 2026-12-22: "I don't like the shifting of the screen when playing different chords. in
 * any view"): what a chord has to say differs in length, so each pane under the neck keeps one height for every chord, a
 * little over the longest a preset needs, and anything longer scrolls inside it; nothing below it moves */
.tchPane{height:398px;overflow-y:auto;margin:0 -4px;padding:0 4px;box-sizing:border-box}
#tchAreaPos{height:1158px}
#tchPosSort button{min-width:138px}
#tchRoot{width:66px}
#tchChar{width:146px}
#tchPlay{min-width:104px}
#tchColour{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--gray);margin:2px 0 8px}
#tchGrips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
#tchGrips button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}
#tchGrips small{color:var(--gray);font-size:11.5px}
#tchKeys{display:flex;flex-direction:column;gap:2px;margin:6px 0}
#tchKeys>div{display:grid;grid-template-columns:minmax(150px,1.3fr) 54px minmax(150px,1.4fr) auto 40px;gap:4px 10px;align-items:center;padding:3px 0;border-top:1px solid var(--edge)}
#tchKeys>div>button:first-child{text-align:left;font-weight:bold;border-color:transparent;background:transparent}
#tchKeys>div>span:nth-child(3){color:var(--gray);font-size:13px}
#tchKeys svg{display:block;max-width:100%;height:auto}
#tchOpts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
#tchOpts button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-width:112px}
#tchOpts small{color:var(--gray);font-size:11.5px}
#tchWhy{font-size:12.5px;color:var(--gray);margin-top:6px}
#tchSure{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:4px 0 10px;padding:8px 12px;border:1px solid var(--ink);border-radius:8px;font-size:13px;color:var(--ink)}
#tchSays{font-size:12.5px;color:var(--gray);margin-top:6px;line-height:1.45;min-height:2.9em}
#tchSubOn,#tchBehind,#tchPlayOpts,#tchAsk{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
#tchPlayOpts,#tchAsk{font-size:12.5px;color:var(--gray);margin:0 0 6px;gap:6px}
#tchSubOn{flex-wrap:nowrap}
#tchPlayOpts{margin:8px 0}#tchPlayOpts .tchFrom{margin-left:10px}
#tchSubOn button,#tchPlayOpts button,#tchAsk button,#tchBehind button,.tchSixthDo button,#tchSixthList button,#tchSubList button,#tchBehindList button{font:inherit;font-size:13px;padding:5px 10px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
#tchSubOn button{padding:2px 9px;font-size:12.5px;white-space:nowrap}
#tchSubOn button[aria-pressed="true"],#tchPlayOpts button[aria-pressed="true"],#tchBehind button[aria-pressed="true"],.tchSixthDo button[aria-pressed="true"],#tchSubList>div>button[aria-pressed="true"],#tchBehindList>div>button[aria-pressed="true"]{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink) inset}
.tchSixthDo{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12.5px;color:var(--gray)}
#tchSixth{margin:0 0 14px}
#tchSixthWhy{font-size:12.5px;color:var(--gray)}
#tchSixthList,#tchSubList,#tchBehindList{display:flex;flex-direction:column;gap:6px;margin:4px 0 8px}
#tchSixthList>div,#tchSubList>div,#tchBehindList>div{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:8px;align-items:stretch}
#tchSixthList>div>button:first-child,#tchSubList>div>button:first-child,#tchBehindList>div>button:first-child{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}
#tchSixthList small,#tchSubList small,#tchBehindList small{color:var(--gray);font-size:11.5px;line-height:1.35}
#tchSixthList i,#tchSubList i,#tchBehindList i{font-style:normal;font-size:11.5px;color:var(--gray)}
.tchBehindRow{align-items:center;font-size:12.5px;color:var(--gray);margin:8px 0 0}
#tchSubWhy{font-size:12.5px;color:var(--gray);margin-top:6px}
#tchCards i{font-style:normal;font-size:11.5px;color:var(--gray)}
#tchSheet,#tchLib{display:grid;gap:14px 10px;margin-top:6px}
#tchSheet{gap:18px 0}
#tchLib{grid-template-columns:repeat(5,minmax(0,1fr))}
#tchSheet>button,#tchLib>button{font:inherit;background:none;border:1px solid transparent;border-radius:9px;padding:6px 4px;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}
#tchSheet>button:hover,#tchSheet>button:focus-visible,#tchLib>button:hover,#tchLib>button:focus-visible{border-color:var(--line)}
#tchSheet>button>i{font-style:normal;font-size:11px;color:var(--gray);align-self:flex-start;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tchSheet>button>b,#tchLib>button>b{font-size:16px}
#tchSheet>button>small,#tchLib>button>small{font-size:11px;color:var(--gray);text-align:center}
#tchSheet>button em{font-style:normal;color:var(--ink)}
#tchSheet svg,#tchLib svg{width:100%;max-width:170px;height:auto;display:block}
#tchLib>h3{grid-column:1/-1;margin:8px 0 0;font-size:13px;color:var(--gray);font-weight:bold}
/* ON A TOUCH SCREEN (v1.27, review item 13): the transport and every main button is at least 44 px, a fingertip */
@media (pointer:coarse){.tchNeckSub{min-height:44px}.tchMini button,#tchBar button,.tchMenu button,.tchMenu label,#tchView button,#tchPanels button,.tchTr select,.tchTr button,.tchChip,#tchKeys button,#tchTabs button,#tchOpts button,#tchColour button,#tchGrips button,#tchPosCats button,.tchPxTog button,#tchBehind button,.tchSixthDo button,#tchSixthList button,#tchSubList button,#tchOrient button,#tchPUse,#tchPxList button,#tchPxCats button,#tchRegrip,#tchBpm{min-height:44px}.tchMini button{min-width:44px;font-size:14px}.tchTr button{min-width:44px}.tchMenu label{display:flex;align-items:center}#tchSubOn button{min-height:36px}}
@media (max-width:900px){#tchSays{height:5.8em;overflow-y:auto}}
@media (max-width:600px){#tchRoot{width:62px}#tchChar{width:122px}#tchAreaPos{height:1448px}#tchAreaKey{height:968px}#tchNext{height:576px}#tchSubs{height:424px}#tchPosSort button{min-width:0}#tchPosSort{width:100%}#tchPosSort button{flex:1 1 50%}#tchPanels button{flex:1 1 auto;font-size:13px;letter-spacing:0;padding:10px 4px}#tchKeys>div{grid-template-columns:1fr auto 44px}#tchKeys>div>span:nth-child(3),#tchKeys svg{grid-column:1/-1}#tchKeys>div>button:last-child{grid-column:3;grid-row:1}#tchBar{gap:6px}.tchBarG>button{padding:5px 9px}#tchFileMenu{right:auto;left:0}#tchLib{grid-template-columns:repeat(3,minmax(0,1fr))}}
${STAGE} #tchKeys rect[data-fam="5"]{stroke:#FFFFFF;stroke-width:1.5px}
${STAGE} #tchNeck rect[stroke-dasharray]{stroke:#C6C6CD}
${STAGE} #tchNeck circle[data-back]{fill:#0B0B0E}
${STAGE} #tchChartView circle[data-hollow]{fill:#17171C}
${STAGE} #tchChartView circle[data-hollow][data-fam="5"]{stroke:#FFFFFF}
${stageSvg("#tchNeck", ["inkLine", "grayLine", "grayText", "midLine", "inlay", "fiveDot"])}${stageSvg("#tchChartView", ["inkLine", "grayLine", "grayText", "midLine", "fiveDot"])}${stageSvg("#tchPos", ["inkLine", "grayLine", "grayText", "midLine", "fiveDot"])}${stageSvg("#tchQDia", ["grayLine", "grayText", "midLine", "fiveDot"])}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId, view = d.defaultView;
    fieldDimmer(d, byId("tchNeckWrap"));
    /* ON A PHONE THE CHART COMES FIRST (Daniel 2026-12-20, this app only for now): the metronome and notepad row opens
     * shut, its one-line summary showing, so the chart is on the first screen; its ▸ opens it.
     * WHAT YOU FOLD STAYS FOLDED (v1.26, this app only: the shell itself remembers nothing): each card's fold is kept in this
     * browser by the card's name and set again when the page opens. A guest (a journal, a guide) and an étude opened from
     * a link open as they were written, neither reading nor writing it. */
    const FOLDS = "atetudes:substitute-teacher:folded", foldsKept = !d.getElementById("focusGuest") && !/^#etude=/.test(view.location.hash || "");
    const foldCards = () => [...d.querySelectorAll(".card, .board")].filter((p) => p.querySelector(":scope > .clpsBtn")).map((p) => {
      const hd = p.querySelector("h2, .bh span"); return { p, name: hd ? hd.textContent.replace(/\s+/g, " ").replace(/ — .*$/, "").trim() : "" }; });
    if (foldsKept) d.addEventListener("click", (ev) => {
      if (!(ev.target.closest && ev.target.closest(".clpsBtn"))) return;
      view.setTimeout(() => { try { view.localStorage.setItem(FOLDS, JSON.stringify(Object.fromEntries(foldCards().map((x) => [x.name, x.p.classList.contains("clpsd")])))); } catch (err) { /* no storage: folds last as long as the page */ } }, 0);
    });
    view.setTimeout(() => {
      let folds = null;
      if (foldsKept) try { folds = JSON.parse(view.localStorage.getItem(FOLDS)); } catch (err) { folds = null; }
      if (folds && typeof folds === "object") {
        for (const { p, name } of foldCards()) if (typeof folds[name] === "boolean" && folds[name] !== p.classList.contains("clpsd")) p.querySelector(":scope > .clpsBtn").click();
        return;
      }
      if (!(view.matchMedia && view.matchMedia("(max-width: 600px)").matches)) return;
      const m = byId("metroBtn"), card = m && m.closest(".card, .board"), b = card && card.querySelector(":scope > .clpsBtn");
      if (b && !card.classList.contains("clpsd")) b.click();
    }, 0);
    byId("tchFileIn").setAttribute("accept", ".md,.atchart.md,text/markdown,text/plain");
    /* THE TUNING (v1.28, Daniel 2026-12-22: "add the alternate tuning controls just like they are in multitudes"): offsets from
     * standard by string, null = standard, as Multetudes' field keeps it; `opens` is what every note, grip and shape reads.
     * The card and its editor are Multetudes' own (tuning-strip.mjs, hub/tuning-editor.mjs); the chart follows by retune() */
    let tuning = null, opens = opensOf({});
    const setOpens = (t) => { const o = totalOffsets(t); tuning = Object.values(o).some((x) => x) ? o : null; opens = opensOf(o); };
    /** the file's shape of a tuning (atchart-format §2.1): the moved strings only; null for standard */
    const sparse = () => (tuning ? Object.fromEntries(Object.entries(tuning).filter(([, x]) => x)) : null);
    const tuningName = () => describeTuning(tuning) || `${UNNAMED_TUNING} tuning`;
    const readTuningIn = (t) => { try { opensOf(t || {}); return t && typeof t === "object" ? t : null; } catch (err) { return undefined; } };   // undefined: not a tuning this neck takes

    /* THE CHOICES — the whole of the state; everything shown is derived from these.
     * A chord: { root, character, anchor, set, notes, added, key, colour }. A placed chord has EITHER a grip (anchor + set:
     * the tapped note and the strings) OR notes (a voice-led or library chord: [{string, fret}]). */
    const isBlank = () => chart.length === 1 && !placed(chart[0]) && !chart[0].anchor;
    const fresh = (root = "Bb", colour = "key") => ({ root, character: "maj", anchor: null, set: null, notes: null, added: [], key: null, colour, aim: null, built: false, sub: null, subOn: true, guess: false });
    let chart = [fresh()], cur = 0, stretch = false, grow = false;
    /* WHAT PLAY PLAYS (Daniel 2026-12-20): the chord alone, or the chord then its scale; the scale from the chord's root
     * (its mode: D Dorian on Dm7 in C) or from the key's root (the key's own scale, tonic to tonic, over the chord) */
    let playScale = true, scaleFrom = "chord";
    let panel = "pos", chordOpen = false;   // the open tab under the neck, and Chord ▾ (v1.27)
    let stateOpen = false, stKind = null, stFile = "", stAt = null, stSince = null;   // v1.30: the Not saved chip — its menu, and what the last file was (saved here or opened), when, and since when the chart differs
    let playOpen = false, fileOpen = false, savedKey = null;   // savedKey: the chart as it was last saved or opened (v1.25)   // the ▾ beside Play and the File menu (2026-12-20 layout: grouped, labeled areas)
    let ask = null;   // the quiet bar after a root or character change: { i, field, was, d, fresh }
    const YOURS = "Your stand-in";   // the family name of a stand-in the player made by changing a chord
    let page = "neck", look = "chart", orient = "v", tab = "key", preview = null;
    /** the view a chord was opened from (Daniel 2026-12-21: "you click on a chord and go to neck view with no easy way to
     *  return"): ‹ Back in the neck's header returns there, to the same chord */
    let backTo = null;
    const toNeck = () => { backTo = look; page = "neck"; update(); view.requestAnimationFrame(() => { const hd = d.querySelector(".tchNeckHead"); if (hd && hd.scrollIntoView) hd.scrollIntoView({ block: "start", behavior: "smooth" }); }); };
    let pre = { open: false, form: "I-vi-ii-V", tonic: "F", chords: "sevenths", place: "led", set: null, regrip: "swing", adv: false, level: 0, style: "none", cat: "all", find: "" };   // the preset panel's choices; set null = the top strings
    let note = "";   // a line about the last open, when something in a file was not applied
    const HARRIS = "Barry Harris";   // the family name of a chord played as its sixth chord, moving (engine/sixth-diminished.mjs)
    let sixth = { n: 4, dir: 1, at: -1 };    // how the next one moves: how many chords, up or down the neck, and the chord that was asked of (`at`)
    let meter = 4;    // beats in a bar, as the metronome says
    let behind = 2;   // search behind: how many chords (or ii–V pairs) back
    let impOpen = false, impSays = "", etOpen = false, etSays = "";   // the import and étude panels
    const C = () => chart[cur];

    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const opt = (sel, value, text, on) => { const o = d.createElement("option"); o.value = value; o.textContent = text; if (on) o.selected = true; sel.appendChild(o); };
    const h = (tag, cls, text) => { const e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const button = (text, on) => { const b = h("button", null, text); b.type = "button"; if (on) b.addEventListener("click", on); return b; };

    /* ---------------- derivations, per chord ---------------- */
    const triad = (c) => parseChord(c.root + CHARACTERS.find((x) => x.id === c.character).suffix);
    const grips = (c) => (c.anchor ? gripsThrough(triad(c), c.anchor, { stretch, opens }) : []);
    const grip = (c) => (c.set ? grips(c).find((g) => g.set.join() === c.set.join()) || null : null);
    const at = (s, f, from) => ({ string: s, fret: f, midi: opens[s] + f, from });
    const baseOf = (c) => (c.notes ? c.notes.map((n) => at(n.string, n.fret, "base")) : (grip(c) || { notes: [] }).notes.map((n) => at(n.string, n.fret, "grip")));
    const placed = (c) => baseOf(c).length > 0;
    /** the notes taken out of the chord (Daniel 2026-12-20): they stay faint where they were, to tap back in */
    const outOf = (c) => c.out || [];
    /** the box around a placed chord: every note it sounds and every note taken out of it, a fret either side */
    const spanOf = (c) => { const fr = [...notesOf(c), ...outOf(c)].map((n) => n.fret);
      return { lo: Math.max(0, Math.min(...fr) - 1), hi: Math.min(NFRETS, Math.max(...fr) + 1) }; };
    /** THE CAGED LESSON (Daniel 2026-12-20): a major or minor chord's five forms (engine/grips.mjs cagedForms), each with its
     *  pentatonic box under it: the triad and its 2 and 6 (major), or its 4 and ♭7 (minor). "Grow into the mode" fills the box
     *  out to the key's scale, the mode the chord's root makes there. A form is read from the notes, never stored. */
    const formsOf = (c) => {   // a plain major or minor triad (or one not placed yet): a seventh or a colour is not a CAGED form
      if (c.character !== "maj" && c.character !== "min") return [];
      const t = triad(c), tp = [...new Set(t.pcs.map(mod12))].sort().join(), cp = [...new Set([...(placed(c) ? baseOf(c) : []), ...outOf(c).map((n) => at(n.string, n.fret, "out"))].map((n) => mod12(n.midi)))].sort().join();   // the placed shape, before notes tapped in or out (v1.24)
      return placed(c) && cp !== tp ? [] : cagedForms(t, { opens });
    };
    /* the CAGED form the chord was placed as. Notes tapped in from its box, or taken out and kept faint, leave the form
     * (and so its box) where it is (Daniel 2026-12-21: picking notes inside the scale made the scale disappear) */
    const formOf = (c) => {
      if (!placed(c) || (c.character !== "maj" && c.character !== "min")) return null;
      const here = [...baseOf(c), ...outOf(c)].map((n) => `${n.string}/${n.fret}`).sort().join();
      const f = cagedForms(triad(c), { opens }).find((x) => x.notes.map((n) => `${n.string}/${n.fret}`).sort().join() === here);
      return f ? f.form : null;
    };
    const pentOf = (c) => { const r = pcOf(c.root); return (c.character === "maj" ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10]).map((x) => mod12(r + x)); };
    const notesOf = (c) => (placed(c) ? [...baseOf(c), ...c.added.map((a) => at(a.string, a.fret, "added"))].sort((a, b) => a.midi - b.midi) : []);
    const pcsOf = (c) => { const ns = notesOf(c); return ns.length ? [...new Set(ns.map((n) => mod12(n.midi)))] : [...new Set(triad(c).pcs.map(mod12))]; };
    /* THE NAME IS WHAT THE NOTES SAY (Daniel 2026-12-22: it "stayed the same despite my changing the chords"): every edited
     * chord is named from its notes, so the triad it was chosen as is only ever the name of a chord still being placed */
    const readName = (c, bass = true) => { const ns = notesOf(c); try { return nameNotes(c.root, pcsOf(c), bass ? mod12(ns[0].midi) : null); } catch (err) { return null; } };
    const nameOf = (c) => { if (!placed(c)) return triad(c).symbol; const n = readName(c); return n && n.symbol; };
    /** the name as the engines and the file take it: they respell a chord in chord.mjs's canonical form, which has no spelling
     *  for a major triad with only an alteration on it (C(♭9)), so for those few they are given the triad */
    const plainly = (sym) => { try { const a = parseChord(sym), b = parseChord(a.symbol); return a.pcs.join() === b.pcs.join() ? sym : a.root.name + (a.bass ? "/" + a.bass.name : ""); } catch (err) { return parseChord(sym).root.name; } };
    const spell = (pc) => ROOTS.find((r) => pcOf(r) === mod12(pc));
    const bare = (name) => name.split("/")[0];
    /** THE OTHER NAMES (Daniel 2026-12-20): every reading of the chord's notes besides its own, each named by the engine's
     *  read-back (nameStack) and checked against the notes before it is shown. `roots`: the notes heard from another root
     *  (a tap re-centres the chord there); `over`: a simple chord on the notes above the root, written over it (Am/F). */
    const readingsOf = (c) => {
      const ns = notesOf(c), out = { roots: [], over: [] };
      if (ns.length < 3) return out;
      const pcs = pcsOf(c), bass = mod12(ns[0].midi), here = pcOf(c.root), mine = nameOf(c);
      const holds = (nm, set) => { try { return parseChord(bare(nm)).pcs.every((p) => set.includes(mod12(p))); } catch (err) { return false; } };
      for (const p of pcs) {
        if (p === here) continue;
        let nm = null; try { nm = nameStack(spell(p), pcs, bass); } catch (err) { nm = null; }
        // a plain name only, with the bass spelled as the board spells it (a C triad is not "Em♯5/B♯")
        const plain = nm && /^[A-G][b#]?(m|7|m7|maj7|6|m6|m7b5|dim7|sus2|sus4)?$/.test(bare(nm)) && (!nm.includes("/") || nm.endsWith("/" + spell(bass)));
        if (plain && nm !== mine && holds(nm, pcs)) out.roots.push({ root: spell(p), name: nm });
      }
      const upper = pcs.filter((p) => p !== here);
      if (upper.length >= 3) for (const p of upper) {
        let nm = null; try { nm = nameStack(spell(p), upper); } catch (err) { nm = null; }
        if (nm && /^[A-G][b#]?(m|7|m7|maj7)?$/.test(nm) && holds(nm, upper)) out.over.push(`${nm}/${spell(here)}`);
      }
      out.roots.sort((a, b) => bare(a.name).length - bare(b.name).length);
      out.roots = out.roots.slice(0, 4); out.over = [...new Set(out.over)].slice(0, 3);
      return out;
    };
    const symbolOf = (c) => nameOf(c) || triad(c).symbol;
    /** WHAT THE CHORD IS (v1.27): the Character menu's entry for it, read from its name; null for a chord the menu has no
     *  name for (an F9, a cluster), which the menu then shows as built */
    const suffixOf = (c) => { const n = placed(c) ? asOf(c) || nameOf(c) : c.aim || triad(c).symbol; return n ? bare(n).replace(/^[A-G](b|#)?/, "").replace(/no5$/, "") : null; };
    const qualityOf = (c) => { const x = suffixOf(c); return [...CHARACTERS, ...SEVENTHS].find((q) => q.suffix === x) || null; };
    const fillChars = (sel, c) => {
      sel.textContent = "";
      const q = qualityOf(c), x = suffixOf(c);
      if (!q) { opt(sel, "", x ? `${glyph("C" + x).slice(1)} (as built)` : "as built", true); sel.firstChild.disabled = true; }
      for (const [label, list] of [["Triads", CHARACTERS], ["Sevenths and sixths", SEVENTHS]]) {
        const g = d.createElement("optgroup"); g.label = label; sel.appendChild(g);
        for (const y of list) opt(g, y.id, y.label, !!q && y.id === q.id);
      }
    };
    /** the stack as the key finder reads a chord: its root, its pitch classes, its intervals */
    const stackOf = (c) => { const pcs = pcsOf(c), r = triad(c).root; return { root: r, pcs, intervals: pcs.map((p) => mod12(p - r.pc)), symbol: symbolOf(c) }; };
    const heldBy = new Map();   // the keys a chord's notes lie in, worked out once for each chord (asked many times a drawing)
    const keysOf = (c) => {
      const s = stackOf(c), k = `${s.root.name}|${s.pcs.join()}|${s.symbol}`;
      if (!heldBy.has(k)) heldBy.set(k, Object.freeze(keysHolding(s)));
      return heldBy.get(k);
    };
    const entryOf = (c) => (c.key ? keysOf(c).find((k) => k.tonic === c.key.tonic && k.scale === c.key.scale) || null : null);
    const twoOnAString = (c) => { const ns = notesOf(c); return ns.some((n, i) => ns.findIndex((m) => m.string === n.string) !== i); };
    /** the dot's colour family: its degree in the chord's key, or against the chord root when there is no key or "the chord" is chosen */
    const famIn = (c, pc) => {
      const e = entryOf(c);
      if (c.home && c.colour === "key") return readAgainst(pcOf(c.home), pc).fam;   // a chord passing through: the key of the chord it plays for
      if (e && c.colour === "key") return readIn(e, pc, "key").fam;
      return (e ? readIn(e, pc, "chord") : readAgainst(pcOf(c.root), pc)).fam;
    };
    const labelIn = (c, pc) => roleLabel(pcOf(c.root), pc, pcsOf(c), entryOf(c));
    const numeral = (e) => (e ? e.roman || e.degreeName || "" : "");
    /* THE ROOT'S DOT (v1.17, the chart line's and the chord box's): the root's degree in the chord's key, read as the neck
     * reads it (readIn, "key"); a chord with no key yet wears no dot — no gray, no nearest color (chart-line.mjs's rule) */
    const dotOf = (c) => { const e = entryOf(c); if (c.home) return readAgainst(pcOf(c.home), pcOf(c.root)).fam; return e ? readIn(e, e.pcs[e.degree], "key").fam : null; };

    /* ---------------- the neck ---------------- */
    const G = { X0: 40, FW: 46, Y0: 22, SG: 26, R: 11.5, r: 9 };
    const fx = (f) => (f === 0 ? G.X0 - 16 : G.X0 + (f - 0.5) * G.FW);
    const sy = (s) => G.Y0 + (s - 1) * G.SG;

    const dot = (svg, c, n, { faint = false, tap = null, ring = false } = {}) => {
      const pc = mod12(opens[n.string] + n.fret), fam = famIn(c, pc), lab = labelIn(c, pc);
      const g = el("g", { "data-str": String(n.string), "data-fret": String(n.fret), "data-fam": fam, "data-lab": lab }, svg);
      if (tap) { g.setAttribute("data-tap", tap); g.setAttribute("role", "button"); g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", `${lab} on string ${n.string}, fret ${n.fret}`); }
      const r = faint ? G.r : G.R;
      if (faint) el("circle", { cx: fx(n.fret), cy: sy(n.string), r, fill: "#FFFFFF", "data-back": "" }, g);   // opaque under the faint dot
      const dc = el("circle", { cx: fx(n.fret), cy: sy(n.string), r, fill: FAM_COLOR[fam] }, g);
      if (faint) dc.setAttribute("fill-opacity", "0.4");
      const t = el("text", { x: fx(n.fret), y: sy(n.string) + (faint ? 3.2 : 3.8), "text-anchor": "middle", "font-size": faint ? "8.5" : lab.length > 2 ? "9" : "10.5",
        "font-weight": "bold", fill: FAM_TEXT[fam], class: "dot-lab" }, g);
      if (faint) t.setAttribute("fill-opacity", "0.75");
      t.textContent = lab;
      if (ring) el("circle", { cx: fx(n.fret), cy: sy(n.string), r: G.R + 4, fill: "none", "stroke-width": "2", style: "stroke:var(--ink)", "data-ring": "" }, g);   // the neutral ring (Spec §2.3)
      return g;
    };

    const drawNeck = () => {
      const { c, L } = onNeck(), taps = !L, svg = byId("tchNeck"); svg.textContent = "";
      const W = G.X0 + G.FW * NFRETS + 12, H = sy(6) + 34;
      // at a phone's width, once the chord is placed, the neck is a window of six frets around it (as Chromatetudes' is);
      // before that the whole neck scrolls sideways, so any note can be tapped
      const base = baseOf(c), narrow = !!(view.matchMedia && view.matchMedia("(max-width: 600px)").matches), SPAN = 6 * G.FW + 12;
      // the window is always SPAN wide, and the whole neck is drawn at the window's scale: one height for every chord (v1.27.2)
      if (narrow && base.length) {
        const lo = Math.max(0, Math.min(NFRETS - 5, spanOf(c).lo));
        const x1 = G.X0 + (lo + 5) * G.FW + 6;
        svg.setAttribute("viewBox", `${x1 - SPAN} 0 ${SPAN} ${H}`);
        svg.style.minWidth = "0";
      } else { svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.minWidth = narrow ? `${(100 * W / SPAN).toFixed(2)}%` : ""; }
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
      if (!base.length) {
        // steps 1–2: every tone of the triad, everywhere; the tapped one (if any) ringed while its grips are chosen
        const tones = new Set((c.pick && c.aim ? parseChord(c.aim) : triad(c)).pcs.map(mod12));
        for (let s = 1; s <= 6; s++) for (let f = 0; f <= NFRETS; f++)
          if (tones.has(mod12(opens[s] + f)))
            dot(svg, c, { string: s, fret: f }, { tap: "anchor", ring: !!(c.anchor && c.anchor.string === s && c.anchor.fret === f) });
        return;
      }
      // steps 3–4: the chord; with a key, its scale faint in a box around the chord's own notes
      const ns = notesOf(c), here = new Set([...ns, ...outOf(c)].map((n) => `${n.string}/${n.fret}`));
      const e = entryOf(c), form = formOf(c);
      if (e || form || c.eight) {
        const { lo, hi } = spanOf(c);
        const x0 = lo === 0 ? fx(0) - 14 : G.X0 + (lo - 1) * G.FW + 2, x1 = G.X0 + hi * G.FW - 2;
        el("rect", { x: x0, y: sy(1) - 16, width: x1 - x0, height: sy(6) - sy(1) + 32, rx: 9, fill: "none", stroke: "#73737A", "stroke-width": "1.6", "stroke-dasharray": "7 5" }, svg);
        const inKey = new Set(c.eight ? c.eight : form && !(grow && e) ? pentOf(c) : e.pcs);   // under a CAGED form: its pentatonic, grown into the mode on request
        const faint = el("g", { "data-nct": "", style: "opacity:var(--nct,1);transition:opacity .15s" }, svg);
        for (let s = 1; s <= 6; s++) for (let f = lo; f <= hi; f++)
          if (inKey.has(mod12(opens[s] + f)) && !here.has(`${s}/${f}`)) dot(faint, c, { string: s, fret: f }, { faint: true, tap: taps ? "add" : null });
      }
      const prevNotes = cur > 0 ? new Set(notesOf(chart[cur - 1]).map((n) => `${n.string}/${n.fret}`)) : null;
      const moved = c.built && prevNotes ? ns.filter((n) => !prevNotes.has(`${n.string}/${n.fret}`)) : [];
      const moving = new Set((!taps ? [] : preview || moved).map((m) => `${m.string}/${m.fret}`));
      for (const n of outOf(c)) dot(svg, c, n, { faint: true, tap: taps ? "back" : null });   // taken out: faint, a tap brings it back
      for (const n of ns) dot(svg, c, n, { tap: !taps ? null : n.from === "added" ? "remove" : "drop", ring: moving.has(`${n.string}/${n.fret}`) });
    };

    /* ---------------- the next chord (§2) ---------------- */
    /** the options under one tab: { label, sub, make() → the new chord, movers } */
    const nextOptions = () => {
      const c = C(), e = entryOf(c), from = notesOf(c), out = [];
      if (tab === "fresh") return [{ label: "Start fresh", sub: "a new chord, placed by hand", make: () => fresh(c.root, "key") }];
      if (tab === "build") return buildOptions(c);
      if (tab === "fill") return fillOptions();
      if (!e) return { why: "Choose a key for this chord first: the next chord is found in it." };
      if (tab === "pivot") {
        for (const k of keysOf(c)) {
          if (k.tonic === e.tonic && k.scale === e.scale) continue;
          out.push({ label: glyph(k.keyName), sub: `the same chord, ${numeral(k)} there · ${glyph(k.mode)}`,
            make: () => ({ ...c, added: c.added.map((a) => ({ ...a })), key: { tonic: k.tonic, scale: k.scale }, built: false, sub: null, subOn: true }) });
        }
        return out;
      }
      const n = from.length, distinct = new Set(from.map((x) => mod12(x.midi))).size;
      const leads = !twoOnAString(c) && [3, 4].includes(n) && distinct === n;
      const size = leads ? n : distinct === 3 ? 3 : 4;   // a full shape (five or six strings) is offered the key's chords of its own size
      if (tab === "borrowed" && !(e.kind === "seven" && e.scale === "major")) return { why: "Borrowing reads a major key's parallel minor; this chord's key is not a major key." };
      const list = tab === "key" ? chordsOfKey(e, size).map((x) => ({ symbol: x.symbol, key: x.key, sub: numeral(x.key) }))
        : borrowedChords(e, size).map((x) => ({ symbol: x.symbol, key: x.key, sub: `from ${glyph(x.from)}` }));
      if (!leads) {   // voice leading moves one voice a string, three or four of them: anything else takes the library's shape nearest this one
        if (twoOnAString(c)) return { why: "Two notes on one string make an arpeggio; take one out to choose the next chord from here, or press + Next chord." };
        const here = Math.min(...from.filter((x) => x.fret > 0).map((x) => x.fret).concat([99]));
        for (const x of list) {
          const at = here === 99 ? 0 : here;   // an all-open chord sits at the nut
          const best = chordShape(x.symbol, { minLo: Math.max(0, at - 2), maxLo: at + 1, opens }) || chordShape(x.symbol, { opens });
          if (!best) continue;
          const ch = parseChord(x.symbol);
          out.push({ label: glyph(x.symbol), sub: `${x.sub} · a full shape, ${best.lo ? `fret ${best.lo}` : "open position"}`,
            make: () => ({ ...fresh(ch.root.name, "key"), character: characterOf(x.symbol), notes: best.notes.map((m) => ({ string: m.string, fret: m.fret })), key: { tonic: x.key.tonic, scale: x.key.scale } }) });
        }
        return out;
      }
      for (const x of list) {
        let vl;
        try { vl = voiceLead(from, x.symbol, { stretch, opens }); } catch (err) { continue; }   // no grip in reach on these strings: not offered
        const ch = parseChord(x.symbol);
        out.push({ label: glyph(x.symbol), sub: `${x.sub} · ${vl.moving} voice${vl.moving === 1 ? "" : "s"} move, ${vl.cost} half step${vl.cost === 1 ? "" : "s"}`,
          movers: vl.movers,
          make: () => ({ root: ch.root.name, character: characterOf(x.symbol), anchor: null, set: null,
            notes: vl.notes.map((m) => ({ string: m.string, fret: m.fret })), added: [], key: { tonic: x.key.tonic, scale: x.key.scale }, colour: "key", aim: null, built: false, sub: null, subOn: true }) });
      }
      return out;
    };
    /* FILL THIS BAR (v1.14, plan "Fill this bar"): the bar this chord is in, filled with two or four chords leading into
     * its target, the first chord of the next bar (the last bar leads back to the top). The fills are the engine's named
     * cadences (song-forms fillsToward), each heard in its key; they are voice-led backward from the target's grip when it
     * is a four-note grip (each chord the nearest grip on the same strings to the one after it), else placed as one chain
     * on the top strings. ▶ plays the fill into the target first; a tap puts it in the bar, one Undo step. */
    const fillTarget = () => {
      const bs = barsOf(), bar = bs.findIndex((b) => b.includes(cur)), wrap = bar + 1 >= bs.length, t = wrap ? 0 : bs[bar + 1][0];
      return { bars: bs, bar, wrap, t, own: bs[bar].includes(t) };
    };
    const placeFill = (chords, T) => {
      const tn = notesOf(T), four = tn.length === 4 && new Set(tn.map((n) => mod12(n.midi))).size === 4 && !twoOnAString(T);
      let notes = [];
      if (four) { let nx = tn; for (let i = chords.length - 1; i >= 0; i--) { const vl = voiceLead(nx, chords[i].symbol, { stretch, opens }); notes[i] = vl.notes; nx = vl.notes; } }
      else notes = placeChain(chords.map((x) => x.symbol), { sets: [[4, 3, 2, 1]], stretch, opens }).map((p) => p.notes);
      return chords.map((x, i) => {
        const ch = parseChord(x.symbol);
        return { ...fresh(ch.root.name), character: characterOf(x.symbol), notes: notes[i].map((m) => ({ string: m.string, fret: m.fret })), key: x.key ? { tonic: x.key.tonic, scale: x.key.scale } : null };
      });
    };
    const fillOptions = () => {
      const { bars, bar, wrap, t, own } = fillTarget(), T = chart[t];
      if (own) return { why: "A bar is filled toward the chord after it: add the chord this bar leads to first." };
      if (!placed(T)) return { why: `Place chord ${t + 1}, the chord this bar leads to, first.` };
      const sym = symbolAt(T).replace(/\/.*$/, "").replace(/no5$/, ""), out = [];
      for (const n of [2, 4]) for (const f of fillsToward({ symbol: sym, key: T.key ? { tonic: T.key.tonic, scale: T.key.scale } : null }, n)) {
        let made;
        try { made = placeFill(f.chords, T); } catch (err) { continue; }   // no grip in reach on these strings: not offered
        out.push({ label: f.chords.map((x) => glyph(x.symbol)).join(" "), sub: `${f.name} · into ${glyph(sym)}${wrap ? ", back at the top" : ""}`,
          play: () => playChain([...made, T]), act: () => {
            made.forEach((m, i) => { if (i) m.join = true; });
            chart.splice(bars[bar][0], bars[bar].length, ...made); cur = bars[bar][0];
            preview = null; note = `Bar ${bar + 1} is ${f.chords.map((x) => glyph(x.symbol)).join(" ")} now, ${f.name} into ${glyph(sym)}. Undo takes it back.`;
            update(); playChain(made);
          } });
      }
      return out;
    };
    const insert = (chord) => { delete chord.join; chart.splice(cur + 1, 0, chord); cur += 1; preview = null; note = ""; update(); soundChord(); };
    /* BARS (Daniel 2026-12-20, the song-forms plan): a chord either starts a bar or shares the bar of the chord before
     * (c.join); a bar holds up to four. The file writes them as .atchart bars (several chords to a bar, the beats split
     * evenly, §2.2); playing counts each chord's share of the bar's beats, the longer share first (two then one then one). */
    const PER_BAR = 4;
    const barsOf = () => {
      const out = [];
      chart.forEach((c, i) => { const b = out[out.length - 1];
        if (i > 0 && c.join && b.length < PER_BAR) b.push(i); else out.push([i]); });
      return out;
    };
    const posOf = (i) => { const bs = barsOf(), bar = bs.findIndex((b) => b.includes(i)); return { bar, k: bs[bar].indexOf(i), n: bs[bar].length }; };
    const share = (k, n, m) => Math.ceil(((k + 1) * m) / n) - Math.ceil((k * m) / n);   // chord k of n in an m-beat bar
    const barText = (i) => { const { bar, k, n } = posOf(i); return n === 1 ? `bar ${bar + 1}` : `bar ${bar + 1}, beat ${Math.ceil((k * 4) / n) + 1}`; };
    /** + Next chord: this chord stays on its card; a blank one follows it, its root this chord's, to be placed by hand */
    const addNext = () => { if (!placed(C())) return; insert(fresh(C().root, "key")); };

    /* ---------------- build on (Campfire Chords, §6): one finger moves to bring in a colour ---------------- */
    const COLOURS = ["", "m", "sus2", "sus4", "add9", "madd9", "6", "m6", "7", "maj7", "m7", "7sus4"];
    /** the chord's notes as a shape buildOn reads: six strings low → high, its window at the nut when it fits there */
    const shapeOf = (ns) => {
      const frets = STRINGS.map((st) => { const n = ns.find((x) => x.string === st); return n ? n.fret : null; });
      const fr = ns.map((n) => n.fret).filter((f) => f > 0);
      return { frets, lo: !fr.length || Math.max(...fr) <= 3 ? 0 : Math.min(...fr), opens };
    };
    const buildOptions = (c) => {
      const ns = notesOf(c), e = entryOf(c), out = [], have = [...new Set(ns.map((n) => mod12(n.midi)))].sort().join();
      if (!ns.length || twoOnAString(c)) return { why: "Building on moves one finger of a chord with one note to a string." };
      for (const q of COLOURS) {
        let ch; try { ch = parseChord(c.root + q); } catch (err) { continue; }
        if ([...new Set(ch.pcs.map(mod12))].sort().join() === have) continue;
        if (e && !ch.pcs.every((x) => e.pcs.includes(mod12(x)))) continue;   // the colour comes from the chord's key (plan §7 rule 4)
        const b = buildOn(shapeOf(ns), ch);
        if (!b) continue;
        const moved = b.moved;
        out.push({ label: glyph(ch.symbol), sub: `string ${moved.string}: fret ${moved.from} → ${moved.to}`, movers: [{ string: moved.string, fret: moved.from }],
          make: () => ({ root: c.root, character: characterOf(ch.symbol), anchor: null, set: null, notes: b.notes.map((n) => ({ string: n.string, fret: n.fret })),
            added: [], key: e && keysHolding(ch).some((k) => k.tonic === e.tonic && k.scale === e.scale) ? { ...c.key } : null, colour: c.colour, aim: null, built: true, sub: null, subOn: true }) });
      }
      return out.length ? out : { why: "No color is one finger away from this shape inside its window." };
    };

    /* ---------------- stand-ins (§5): a layer over a chord, never an edit ---------------- */
    /** the chord's name without its bass: what the catalog reads */
    const plainOf = (c) => (c.sym ? c.sym : (placed(c) && readName(c, false) || {}).symbol || triad(c).symbol);
    const neighbour = (i) => (i >= 0 && i < chart.length && placed(chart[i]) ? plainly(plainOf(chart[i])) : null);
    /** a sentence of the engine's, its chord names in the page's glyphs */
    const glyphText = (t) => t.replace(/\b[A-G](?:bb|##|b|#)?[0-9a-z°ø+#]*/g, (m) => glyph(m));
    /** one family made whole: each chord voice-led on the chord's own strings. Forwards from the chord when the family
     *  replaces it; backwards from it when the family ends on it (its ii in front, the chains behind), so the chord you
     *  placed stays as you placed it. Throws when a chord of the family has no grip in reach there. */
    const realise = (c, x) => {
      const ns = notesOf(c), e = entryOf(c), plain = plainly(plainOf(c)), ends = x.chords[x.chords.length - 1] === plain;
      const syms = ends ? x.chords.slice(0, -1) : x.chords, made = [];
      let from = ns, cost = 0;
      for (const sy of ends ? [...syms].reverse() : syms) {
        const vl = voiceLead(from, sy, { stretch, opens });
        cost += vl.cost; from = vl.notes; made.push({ sym: sy, notes: vl.notes });
      }
      if (ends) made.reverse();
      const chords = made.map((m) => {
        const ch = parseChord(m.sym), k = standInKey(m.sym, e);
        return { ...fresh(ch.root.name, c.colour), character: characterOf(m.sym), sym: m.sym, notes: m.notes.map((n) => ({ string: n.string, fret: n.fret })), key: k ? { tonic: k.tonic, scale: k.scale } : null };
      });
      if (ends) chords.push(c);
      return { ...x, chords, cost, last: ends ? ns : from };
    };
    /** the half steps from a chain's last notes into the chord after it, when there is one in reach */
    /** a stand-in that is only the chord itself or a chord beside it is no stand-in: it plays that neighbour early or
     *  twice (Daniel 2026-12-20, "Dm7 shares the same 3 tones as Dm7" on F maj7 before Dm7). Dropped from the catalog. */
    const fresher = (i, x) => !(x.chords.length === 1 && [plainOf(chart[i]), neighbour(i - 1), neighbour(i + 1)].includes(plainOf(x.chords[0])));
    const intoNext = (i, notes) => { const nx = neighbour(i + 1); if (!nx) return null; try { return voiceLead(notes, nx, { stretch, opens }).cost; } catch (err) { return null; } };
    /** every stand-in on offer for chord i, realised: the catalog, and search behind at the chosen depth — or { why } */
    const standIns = (i) => {
      const c = chart[i], ns = notesOf(c);
      if (!ns.length) return { why: "Place the chord first: its stand-ins are voice-led from its notes." };
      if (twoOnAString(c) || ![3, 4].includes(ns.length) || new Set(ns.map((x) => mod12(x.midi))).size !== ns.length)
        return { why: "Stand-ins are voice-led from the chord, one voice to a string: it needs three or four different notes, one to a string." };
      const plain = plainly(plainOf(c)), keep = (list) => list.flatMap((x) => { try { return [realise(c, x)]; } catch (err) { return []; } });
      const chains = keep(searchBehind(plain, behind)), same = new Set(chains.map((x) => x.chords.map(plainOf).join(" ")));
      // a catalog family that is one of the chains on offer (back-cycling, two deep) is listed once, under search behind
      return { catalog: keep(substitutionsFor(plain, { key: entryOf(c), next: neighbour(i + 1), prev: neighbour(i - 1) })).filter((x) => fresher(i, x) && !same.has(x.chords.map(plainOf).join(" "))), chains };
    };
    /* BARRY HARRIS (Daniel 2026-12-22): the chord played as its sixth chord, moving through the sixth-diminished scale
     * (engine/sixth-diminished.mjs). It starts from the chord's own place on the neck, or goes on from the end of the walk
     * before it, and it shares the chord's own beats: never more chords than beats. Its colors read in the chord's key. */
    const walks = [];   // each chord's walk as last worked out (layerOf)
    const sixthStart = (i, want) => {
      const p = i > 0 ? chart[i - 1] : null, before = p && p.sub && p.sub.family === HARRIS && p.subOn ? layerOf(i - 1) : null, { k, n } = posOf(i);
      return { before, from: before ? before.last : notesOf(chart[i]), n: Math.min(want, share(k, n, meter)) };
    };
    /** the way a walk put on chord i would go: as the walk before it is going, else as the buttons say, turning round where
     *  the neck has no room for it (headingOf). A way asked for on this very chord is taken as asked */
    const sixthWay = (i, six, want) => {
      if (sixth.at === i) return sixth.dir;
      const { before, from, n } = sixthStart(i, want);
      return headingOf(six, from, before ? before.heading : sixth.dir, { n, stretch, opens });
    };
    /** Barry Harris on the whole chart, as one line: each chord by sixthIn's choice, from the first on. A stand-in you chose
     *  yourself stays; the chart repeats, so the last chord resolves to the first */
    const harrisAll = (n) => {
      let on = 0; const kept = [], none = []; sixth.at = -1;
      chart.forEach((c) => { if (c.sub && c.sub.family === HARRIS) { c.sub = null; c.subOn = true; } });
      chart.forEach((c, i) => {
        if (c.sub) { kept.push(i + 1); return; }
        const six = placed(c) ? sixthIn(plainly(plainOf(c)), neighbour(i + 1) || neighbour(0)) : null;
        if (six) { c.sub = { family: HARRIS, as: six.id, n, dir: sixthWay(i, six, n) }; c.subOn = true; if (layerOf(i)) { on++; return; } c.sub = null; }
        none.push(i + 1);
      });
      const some = (l, one, many) => (l.length ? ` Chord${l.length > 1 ? "s" : ""} ${l.join(", ")} ${l.length > 1 ? many : one}.` : "");
      note = `Barry Harris plays on ${on} of ${chart.length} chords.${some(kept, "keeps the stand-in you chose", "keep the stand-ins you chose")}${some(none, "has no sixth chord and plays as it is", "have no sixth chord and play as they are")}`;
    };
    const harris = (i, sub) => {
      const c = chart[i], six = placed(c) ? sixthsFor(plainly(plainOf(c))).find((x) => x.id === sub.as) : null;
      if (!six) return null;
      const { from, n } = sixthStart(i, sub.n), w = walkFrom(six, from, { n, dir: sub.dir, shift: sub.shift || 0, stretch, opens });
      if (!w) return null;
      const e = entryOf(c), eight = scaleOf(six), scale = `${glyph(six.root)} ${six.minor ? "minor " : ""}sixth-diminished`;
      const chords = w.chords.map((x) => {
        const m = { ...fresh(parseChord(x.symbol).root.name, c.colour), character: characterOf(x.symbol), sym: x.symbol, scale, of: `${glyph(six.as)}/dim`, eight, home: e ? e.tonic : null,
          notes: x.notes.map((y) => ({ string: y.string, fret: y.fret })), key: e ? { tonic: e.tonic, scale: e.scale } : null };
        if (!entryOf(m)) m.key = null;
        return m;
      });
      return { family: HARRIS, as: six.as, why: six.why, short: `${glyph(six.as)}${chords.length > 1 ? (sub.dir > 0 ? " ↗" : " ↘") : ""}`, scale, chords, cost: w.cost, last: chords[chords.length - 1].notes.map((x) => at(x.string, x.fret, "base")), low: w.low, high: w.high, shift: w.shift, heading: w.turned ? -sub.dir : sub.dir };
    };
    /** a stand-in's name where there is one line for it: its chords, or for a walk its sixth chord and the way it goes */
    const layerName = (L) => L.short || L.chords.map((x) => glyph(plainOf(x))).join(" ");
    /** the layer chord i carries, realised now — null when it no longer derives from the chord and its neighbours */
    const layerOf = (i) => {
      const c = chart[i];
      if (!c.sub || !placed(c)) return null;
      if (c.sub.family === HARRIS) {   // kept until the chord, its walk or the walk before it changes: a drawing asks for each many times
        const p = i > 0 ? chart[i - 1] : null, before = p && p.sub && p.sub.family === HARRIS && p.subOn ? layerOf(i - 1) : null, { k, n } = posOf(i);
        const says = JSON.stringify([c.root, c.character, c.anchor, c.set, c.notes, c.added, c.out, c.sym, c.key, c.colour, c.sub, share(k, n, meter), stretch, opens]);
        const was = walks[i];
        if (was && was.says === says && was.before === before) return was.L;
        const L = harris(i, c.sub); walks[i] = { says, before, L }; return L;
      }
      if (c.sub.chord) { try { return realise(c, { family: YOURS, chords: [c.sub.chord] }); } catch (err) { return null; } }
      try {
        const plain = plainly(plainOf(c)), list = c.sub.depth ? searchBehind(plain, c.sub.depth)
          : substitutionsFor(plain, { key: entryOf(c), next: neighbour(i + 1), prev: neighbour(i - 1) });
        const x = list.find((y) => y.family === c.sub.family);
        if (!x) return null;
        const r = realise(c, x);
        return c.sub.depth || fresher(i, r) ? r : null;
      } catch (err) { return null; }
    };
    /** what chart position i presents: the stand-in's chords while its layer is on, else the chord itself */
    const shownAt = (i) => { const c = chart[i], L = c.sub && c.subOn ? layerOf(i) : null; return { L, list: L ? L.chords : [c] }; };
    /* THE NECK SHOWS THE CHORD THAT PLAYS (v1.27, review item 4): while a stand-in is on, its chord is drawn and named (the
     * one sounding while the chart runs, else the one chosen beside the switch); its notes are read, not tapped */
    let part = { i: -1, j: 0 };
    const onNeck = () => {
      const { L, list } = shownAt(cur);
      if (!L) return { L: null, c: C(), j: 0 };
      const S = running ? runList() : [], now = S.length ? S[step % S.length] : null;
      const j = now && now.i === cur ? now.j : part.i === cur ? Math.min(part.j, list.length - 1) : 0;
      return { L, c: list[j], j };
    };
    /** a layer that no longer derives (a neighbour changed, the chord was re-placed) is dropped, and the page says so */
    const settle = () => {
      chart.forEach((c, i) => { if (c.sub && !layerOf(i)) { note = `Chord ${i + 1}'s stand-in (${c.sub.family}) no longer follows from the chord and its neighbours, so it was taken off.`; c.sub = null; c.subOn = true; } });
    };

    /* ---------------- presets (§3): a form, a key, the chords, and how they are placed ---------------- */
    /* THE SONG-FORM CATALOG (engine/song-forms.mjs, Daniel 2026-12-20): a catalog entry is offered beside the short forms;
     * it comes in bar by bar (several chords to a bar) and, written in triads, places as triads whatever is chosen */
    const songOf = () => SONGS.find((x) => x.id === pre.form) || null;
    /** the explorer's reharmonizing level, in Advanced only (Basic is the form as written) */
    const preLevel = () => (pre.adv ? pre.level : 0);
    /** a player's style (Advanced only) reads four-bar phrases: catalog entries of eight bars or more, in fours */
    const styleFits = () => { const sg = songOf(); if (!sg) return false; const n = songBars(sg).length; return n >= 8 && n % 4 === 0; };
    const preStyle = () => (pre.adv && pre.style !== "none" && styleFits() ? pre.style : null);
    const presetList = () => (preStyle() ? styleChart(pre.form, preStyle(), pre.tonic, pre.chords)
      : songOf() ? songChart(pre.form, pre.tonic, pre.chords, preLevel())
      : preLevel() ? formChart(FORMS.find((f) => f.id === pre.form), pre.tonic, pre.chords, preLevel())
      : resolvePreset(pre.form, pre.tonic, pre.chords).map((x) => ({ ...x, join: false })));
    const sizes = new Map(), sizeOf = (id) => { if (!sizes.has(id)) sizes.set(id, arityOf(id)); return sizes.get(id); };   // read off the whole form once, not at every drawing
    const presetArity = () => (pre.chords === "triads" || (songOf() && sizeOf(pre.form) === 3) ? 3 : 4);
    const presetSets = () => (pre.chords === "shells" ? [SHELL_SETS] : setsFor(presetArity()).map((x) => [x]));
    /** the set the preset places on: the one chosen, else the top strings (4-3-2-1 for sevenths, 3-2-1 for triads) */
    const presetSet = () => { const ss = presetSets(); return pre.set != null && pre.set < ss.length ? pre.set : Math.max(0, ss.findIndex((x) => x[0][x[0].length - 1] === 1 && x[0][0] - 1 === x[0].length - 1)); };
    const presetForm = () => FORMS.find((f) => f.id === pre.form) || songOf();
    /** the preset made whole: its chords, each with notes (voice-led or Campfire Chords) or left to be placed by hand */
    /** where a preset's chords came from, kept on each chord (Daniel 2026-12-21: "I can't tell if there's any indication that
     *  I started with a preset much less what it was"): the form, its key, and the style or level it was dressed in */
    const presetLabel = (list) => {
      const e = ENTRIES.find((x) => x.id === pre.form), home = list.length && list[list.length - 1].key, st = STYLES.find((x) => x.id === preStyle());
      return `${e ? e.name : pre.form}${home && home.keyName ? ` in ${glyph(home.keyName)}` : ""}${st ? `, ${st.name}'s style` : preLevel() ? `, ${REHARM_LEVELS[preLevel()].name}` : ""}`;
    };
    const presetChords = () => {
      const list = presetList(), from = presetLabel(list);
      return presetMade(list).map((c, i) => { if (list[i].join) c.join = true; c.from = from; return c; });
    };
    const presetMade = (list) => {
      const keyOf = (x) => (x.key ? { tonic: x.key.tonic, scale: x.key.scale } : null);
      if (pre.place === "each") return list.map((x) => {
        const ch = parseChord(x.symbol), c = fresh(ch.root.name);
        return { ...c, character: characterOf(x.symbol), key: keyOf(x), aim: x.symbol };
      });
      if (pre.place === "fire") return list.map((x) => {
        const f = campfire(x.symbol, { opens }), ch = parseChord(x.symbol);
        if (!f) throw new Error(`${x.symbol} has no shape`);
        return { ...fresh(ch.root.name), character: characterOf(x.symbol), notes: f.shape.notes.map((n) => ({ string: n.string, fret: n.fret })), key: keyOf(x) };
      });
      if (pre.place === "rock") return rockChain(list.map((x) => x.symbol), { opens }).map((p, i) => {
        const ch = parseChord(p.symbol);
        return { ...fresh(ch.root.name), character: characterOf(p.symbol), notes: p.notes.map((n) => ({ string: n.string, fret: n.fret })), key: keyOf(list[i]) };
      });
      const genre = pre.place === "swing" || pre.place === "neo";
      const sets = pre.place === "swing" ? SWING_SETS : pre.place === "neo" ? NEO_SETS : presetSets()[presetSet()];
      return placeChain(list.map((x) => x.symbol), { sets, kind: genre ? pre.place : pre.chords === "shells" && presetArity() === 4 ? "shell" : "grip", stretch, opens }).map((p, i) => {
        const ch = parseChord(p.symbol);
        return { ...fresh(ch.root.name), character: characterOf(p.symbol), notes: p.notes.map((n) => ({ string: n.string, fret: n.fret })), key: keyOf(list[i]) };
      });
    };
    /* SELECT A SPAN (v1.15, the mockup Daniel approved 2026-12-20): a click makes a chord the one you build, as before;
     * Shift+click another, or press and drag across, selects every chord between; a click on a card's bar number takes that
     * whole bar; on a phone "Select chords" turns taps into first-then-last. The span is always one unbroken run. Esc, a
     * plain click or Clear lets it go. Its tools: substitute, simplify, voice-lead, play, save, the Focus journal, the grips
     * row, and the scales that hold every note it sounds. */
    let sel = null, selMode = false, selPending = false, dragFrom = null, dragged = false, spanPanel = null;
    const selRange = () => (sel && sel.a < chart.length && sel.b < chart.length ? [Math.min(sel.a, sel.b), Math.max(sel.a, sel.b)] : null);
    const inSel = (i) => { const r = selRange(); return !!r && i >= r[0] && i <= r[1]; };
    const spanIdx = () => { const r = selRange(); return r ? Array.from({ length: r[1] - r[0] + 1 }, (_, k) => r[0] + k) : chart.map((_, i) => i); };
    const bareSym = (c) => { const x = symbolAt(c); return x && plainly(x).replace(/\/.*$/, "").replace(/no5$/, ""); };
    const cardTap = (i, ev) => {
      if (dragged) { dragged = false; return; }
      spanPanel = null; preview = null;
      if (!selMode && ev && ev.target && ev.target.closest && ev.target.closest(".tchBarN, .tchBarNo")) {   // a bar number: the whole bar
        const b = barsOf().find((x) => x.includes(i)); sel = { a: b[0], b: b[b.length - 1] }; cur = b[0]; update(); return;
      }
      if (!selMode && ev && ev.shiftKey) { sel = { a: selRange() ? sel.a : cur, b: i }; update(); return; }
      if (selMode) {
        const r = selRange();
        if (!r) { sel = { a: i, b: i }; selPending = true; cur = i; }
        else if (selPending) { sel = { a: r[0], b: i }; selPending = false; }
        else sel = i < r[0] ? { a: i, b: r[1] } : { a: r[0], b: i };   // outside stretches it; inside ends it there
        update(); return;
      }
      sel = null;
      jumpTo(i);   // a tap sounds the chord, as Multetudes' chord chips do (Daniel 2026-12-21); while the chart plays it jumps there
    };
    /** a run of chords put in place of chords lo…hi: over whole bars, the new chords are laid evenly over the same bars (a
     * bar left empty holds the chord before it); inside a bar, they share it */
    const replaceSpan = (lo, hi, list, say) => {
      const bs = barsOf(), whole = bs.some((b) => b[0] === lo) && bs.some((b) => b[b.length - 1] === hi);
      let out = [];
      if (whole) {
        const nb = bs.filter((b) => b[0] >= lo && b[b.length - 1] <= hi).length, m = list.length;
        for (let k = 0; k < nb; k++) {
          const chunk = list.slice(Math.floor((k * m) / nb), Math.floor(((k + 1) * m) / nb));
          const take = chunk.length ? chunk : [JSON.parse(JSON.stringify(out[out.length - 1] || list[0]))];
          take.forEach((c, j) => { if (j) c.join = true; else delete c.join; out.push(c); });
        }
      } else out = list.map((c, j) => { if (j) c.join = true; else if (chart[lo].join) c.join = true; else delete c.join; return c; });
      chart.splice(lo, hi - lo + 1, ...out);
      sel = { a: lo, b: lo + out.length - 1 }; selPending = false; cur = lo; spanPanel = null; note = say; update();
    };
    const spanTarget = () => { const r = selRange(); const t = r[1] + 1 < chart.length ? r[1] + 1 : 0; return { t, T: chart[t], wrap: r[1] + 1 >= chart.length }; };
    const spanOptions = () => {
      const r = selRange(), idx = spanIdx(), syms = idx.map((i) => bareSym(chart[i])), { T, wrap } = spanTarget();
      if (syms.some((x) => !x) || !placed(T)) return { why: "Place every chord of the span, and the chord it leads to, first." };
      const tsym = bareSym(T), into = `into ${glyph(tsym)}${wrap ? ", back at the top" : ""}`;
      if (spanPanel === "subs") {
        const out = [];
        for (const o of spanSubs(syms, { symbol: tsym, key: T.key ? { tonic: T.key.tonic, scale: T.key.scale } : null })) {
          let made; try { made = placeFill(o.chords, T); } catch (err) { continue; }
          const kept = idx.slice(0, o.keep).map((i) => JSON.parse(JSON.stringify(chart[i]))), list = [...kept, ...made];
          const label = list.map((c) => glyph(bareSym(c) || "")).join(" ");
          out.push({ label, sub: `${o.keep ? `keeps ${kept.map((c) => glyph(bareSym(c))).join(" ")}, then ` : ""}${o.name} · ${into}`,
            play: () => playChain([...list, T]), act: () => replaceSpan(r[0], r[1], list, `The span is ${label} now: ${o.name}. Undo takes it back.`) });
        }
        return out.length ? out : { why: "No substitute here lands in reach on these strings." };
      }
      const out = simplifySpan(syms, tsym).map((o) => {
        const list = o.keep.map((k) => JSON.parse(JSON.stringify(chart[idx[k]]))), label = list.map((c) => glyph(bareSym(c))).join(" ");
        return { label, sub: `${o.name} · ${into}`, play: () => playChain([...list, T]), act: () => replaceSpan(r[0], r[1], list, `The span is ${label} now, ${o.name}. Undo takes it back.`) };
      });
      return out.length ? out : { why: "Nothing here simplifies: no ii goes to its V, and no V resolves inside the span." };
    };
    /** Voice-lead them: the span as one chain of the least movement — on from the chord before it, voice for voice, when
     * that chord is a grip of the same count; else one chain on the top strings */
    const leadSpan = () => {
      const idx = spanIdx(), lo = idx[0], syms = idx.map((i) => bareSym(chart[i]));
      if (syms.some((x) => !x)) { note = "Place every chord of the span first."; update(); return; }
      const n = new Set(syms.map((x) => new Set(parseChord(x).pcs.map(mod12)).size));
      if (n.size > 1) { note = "The span mixes triads and four-note chords; voice for voice needs one count."; update(); return; }
      const size = [...n][0], B = lo > 0 ? chart[lo - 1] : null, bn = B ? notesOf(B) : [];
      let notes = null;
      if (B && bn.length === size && new Set(bn.map((x) => mod12(x.midi))).size === size && !twoOnAString(B)) {
        try { let from = bn; notes = syms.map((x) => { const vl = voiceLead(from, x, { stretch, opens }); from = vl.notes; return vl.notes; }); } catch (err) { notes = null; }
      }
      if (!notes) {
        try { notes = placeChain(syms, { sets: [size === 3 ? [3, 2, 1] : [4, 3, 2, 1]], stretch, opens }).map((p) => p.notes); }
        catch (err) { note = `Not voice-led: ${err.message.replace(/^grips: /, "")}.`; update(); return; }
      }
      idx.forEach((i, k) => { const c = chart[i], ch = parseChord(syms[k]);
        Object.assign(c, { root: ch.root.name, character: characterOf(syms[k]), notes: notes[k].map((m) => ({ string: m.string, fret: m.fret })), anchor: null, set: null, added: [], out: [], built: false, aim: null }); });
      note = `The span is voice-led${B && notes ? " on from the chord before it" : ""}, the fewest half steps moved. Undo takes it back.`;
      update(); playChain(idx.map((i) => chart[i]));
    };
    /** a scale that holds the span: every chord of the span takes it as its key */
    const spanKey = (k) => {
      const set = [...k.pcs].sort((a, b) => a - b).join();
      for (const i of spanIdx()) {
        const e = keysOf(chart[i]).find((x) => [...x.pcs].sort((a, b) => a - b).join() === set);
        if (e) { chart[i].key = { tonic: e.tonic, scale: e.scale }; chart[i].guess = false; }
      }
      note = `Every chord of the span is heard in ${glyph(k.keyName)} now. Undo takes it back.`; update();
    };
    const renderSpan = () => {
      const r = selRange(), box = byId("tchSpan");
      if (!r && sel) sel = null;
      box.style.display = r || selMode ? "" : "none";
      const n = r ? r[1] - r[0] + 1 : 0, bars = r ? [posOf(r[0]).bar + 1, posOf(r[1]).bar + 1] : null;
      byId("tchSpanLab").textContent = !r ? "Tap the first chord of the span." : selPending ? "Tap the last chord of the span." :
        `${n} chord${n === 1 ? "" : "s"}, ${bars[0] === bars[1] ? `bar ${bars[0]}` : `bars ${bars[0]}–${bars[1]}`}:`;
      for (const b of box.querySelectorAll("button")) { b.style.display = r && !selPending ? "" : "none"; b.setAttribute("aria-pressed", String(b.dataset.span === spanPanel)); }
      byId("tchRegripLab").textContent = r ? "Grips for these chords" : "Grips for the whole chart";
      byId("tchSelect").setAttribute("aria-pressed", String(selMode));
      byId("tchSelect").textContent = selMode ? "Done" : "Select chords";
      const ob = byId("tchSpanOpts"); ob.textContent = ""; ob.style.display = r && spanPanel ? "" : "none";
      if (r && spanPanel) {
        const opts = spanOptions();
        if (!Array.isArray(opts)) ob.appendChild(h("span", "tchGripsLab", opts.why));
        else for (const o of opts) {
          const b = button("", o.act); b.className = "tchChip"; b.style.cssText = "display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left";
          b.appendChild(h("b", null, o.label)); b.appendChild(h("small", "tchGripsLab", o.sub)); b.style.flex = "1 1 auto"; b.style.minWidth = "0";
          const pb = button("▶", o.play); pb.className = "tchChip"; pb.dataset.spanplay = "1"; pb.setAttribute("aria-label", `Play ${o.label} into the next chord`);
          const row = h("div"); row.style.cssText = "display:flex;gap:4px;align-items:center;max-width:100%"; row.appendChild(b); row.appendChild(pb); ob.appendChild(row);
        }
      }
      const sb = byId("tchSpanScales"); sb.textContent = ""; sb.style.display = r && !selPending && n > 1 ? "" : "none";
      if (r && !selPending && n > 1) {
        const pcs = [...new Set(spanIdx().flatMap((i) => notesOf(chart[i]).map((x) => mod12(x.midi))))], ks = scalesHolding(pcs);
        sb.appendChild(h("span", "tchGripsLab", !ks.length ? "No one scale holds every note of the span: each chord keeps its own key." :
          `${ks.length === 1 ? "One scale holds" : `${ks.length} scales hold`} every note the span sounds (tap one to hear every chord of the span in it):`));
        for (const k of ks) { const b = button(glyph(k.keyName), () => spanKey(k)); b.className = "tchChip"; b.dataset.scale = k.keyName; sb.appendChild(b); }
      }
    };
    /* GRIPS FOR THE WHOLE CHART (v1.13, plan "Grips by genre"): every chord of the chart placed again on one kind of grip,
     * as one chain (the least travel over the whole chart, placeChain / rockChain), keeping each chord's key, bar and
     * stand-in; neo-soul renames a seventh by its rule (maj7 → maj9). One Undo step. */
    const REGRIPS = [
      { id: "swing", label: "Swing grips (root on string 6 or 5)" },
      { id: "shells", label: "Shells (R-3-7 on 6-4-3 or 5-4-3)" },
      { id: "neo", label: "Neo-soul grips (the 9 for the 5)" },
      { id: "top", label: "Voice-led on the top strings" },
      { id: "rock", label: "Rock and pop barres" },
      { id: "fire", label: "Campfire Chords" },
    ];
    let regripSay = "", regripAt = null;
    /* a grip that leaves the 5 out can't be read back whole (a shell of B°7 is B, D, A♭; of Bm7♭5 it reads Bm7): the chord it
     * was placed as stays with it, for as long as its notes are the ones it was placed with (v1.26) */
    const asOf = (c) => (c.as && c.as.at === gripKey(notesOf(c)) ? c.as.sym : null);
    const symbolAt = (c) => (placed(c) ? asOf(c) || nameOf(c) : c.aim || triad(c).symbol);
    /** WHAT THE CHART IS ON NOW (v1.26): the kind of grip every placed chord (of the span, when there is one) is one of, read
     *  from its notes and never stored; the last one chosen wins a tie. null: more than one kind, or a grip moved by hand */
    const kindCache = new Map();
    const kindHas = (kind, sym, notes) => {
      const id = `${kind}|${sym}|${stretch}|${Object.values(opens).join()}`;
      if (!kindCache.has(id)) {
        let list = [];
        try {
          const n = new Set(parseChord(sym).pcs.map(mod12)).size;
          if (kind === "rock") list = barreForms(parseChord(sym), { opens });
          else if (kind === "fire") { const f = campfire(sym, { opens }); list = f ? [f.shape] : []; }
          else if (kind === "top") list = placementsOf(sym, { sets: [n === 3 ? [3, 2, 1] : [4, 3, 2, 1]], stretch, opens });
          else if (n >= 4) list = placementsOf(kind === "neo" ? neoOf(sym) : sym, { sets: kind === "swing" ? SWING_SETS : kind === "neo" ? NEO_SETS : SHELL_SETS, kind: kind === "shells" ? "shell" : kind, stretch, opens });
        } catch (err) { list = []; }
        kindCache.set(id, new Set(list.map((p) => gripKey(p.notes))));
      }
      return kindCache.get(id).has(gripKey(notes));
    };
    const gripKey = (ns) => ns.map((n) => `${n.string}/${n.fret}`).sort().join();
    const gripsNow = () => {
      const cs = spanIdx().map((i) => chart[i]).filter(placed);
      if (!cs.length) return null;
      const ids = [pre.regrip, ...REGRIPS.map((x) => x.id)];
      return ids.find((k) => cs.every((c) => { const s = bareSym(c); return s && kindHas(k, s, notesOf(c)); })) || null;
    };
    const regrip = () => {
      // each chord placed as itself: its inversion (the bass after the slash) and a left-out 5 (a shell's) belong to the
      // grip it had, and the new grip decides them again
      const idx = spanIdx(), kind = pre.regrip, named = idx.map((i) => bareSym(chart[i]));
      // the neo-soul rule run backward for every other grip: a maj9, m9 or 9 is played as its seventh
      const syms = named.map((x) => (kind === "neo" || !x ? x : x.replace(/^([A-G](?:b|#)?)(maj9|m9|9)(?:no5)?$/, (m, r, q) => r + { maj9: "maj7", m9: "m7", "9": "7" }[q])));
      const back = named.filter((x, i) => x !== syms[i]).length;
      if (syms.some((x) => !x)) { regripSay = "A chord on the chart has no name yet; finish placing it first."; regripAt = stateKey(); update(); return; }
      let made;
      try {
        if (kind === "rock") made = rockChain(syms, { opens });
        else if (kind === "fire") made = syms.map((x) => { const f = campfire(x, { opens }); if (!f) throw new Error(`${x} has no shape`); return { symbol: x, notes: f.shape.notes }; });
        else {
          const n = new Set(syms.map((x) => new Set(parseChord(x).pcs.map(mod12)).size));
          if (kind === "top" && n.size > 1) throw new Error("the chart mixes triads and four-note chords; voice-for-voice needs one count");
          const top = [...n][0] === 3 ? [[3, 2, 1]] : [[4, 3, 2, 1]];
          made = placeChain(syms, { sets: kind === "swing" ? SWING_SETS : kind === "neo" ? NEO_SETS : kind === "shells" ? SHELL_SETS : top, kind: kind === "top" ? "grip" : kind === "shells" ? "shell" : kind, stretch, opens });
        }
      } catch (err) { regripSay = `Not placed: ${err.message.replace(/^grips: /, "")}.`; regripAt = stateKey(); update(); return; }
      made.forEach((p, i) => {
        const c = chart[idx[i]], ch = parseChord(p.symbol);
        Object.assign(c, { root: ch.root.name, character: characterOf(p.symbol), notes: p.notes.map((n) => ({ string: n.string, fret: n.fret })), anchor: null, set: null, added: [], out: [], built: false, aim: null });
        c.as = { sym: p.symbol, at: gripKey(notesOf(c)) };
      });
      const name = REGRIPS.find((x) => x.id === kind).label.replace(/ \(.*$/, "");
      regripSay = `${selRange() ? "These chords are" : "The chart is"} on ${name.toLowerCase().replace("campfire chords", "Campfire Chords")} now${back ? `, each ninth played as its seventh` : ""}. Undo takes it back.`;
      preview = null; update(); regripAt = stateKey(); update(); soundChord();
    };
    const usePreset = (replace = false) => {
      let made;
      try { made = presetChords(); } catch (err) { byId("tchPPrev").textContent = `Not placed: ${err.message.replace(/^grips: /, "")}.`; return; }
      const blank = chart.length === 1 && !placed(chart[0]) && !chart[0].anchor;
      if (blank || replace === true) { chart = made; cur = 0; sel = null; }
      else if (replace === "end") { cur = chart.length; chart.push(...made); }
      else { chart.splice(cur + 1, 0, ...made); cur += 1; }
      pre.open = false; hearStop(); preview = null; note = ""; regripSay = ""; update(); soundChord();
    };
    /* ▶ Hear it in the explorer: the preset's chords as they would be placed, two beats each at the clock's tempo */
    let hearT = null;
    const hearStop = () => { if (hearT) { view.clearTimeout(hearT); hearT = null; } };
    const hearPreset = () => {
      hearStop();
      let made;
      try { made = presetChords(); } catch (err) { byId("tchPPrev").textContent = `Not placed: ${err.message.replace(/^grips: /, "")}.`; return; }
      announce(d, MIXER, { on: true });
      const beat = 60 / bpm, step = (k) => {
        if (k >= made.length || !pre.open) { hearT = null; return; }
        for (const n of notesOf(made[k])) announce(d, NOTE, { midi: n.midi, dur: beat * 2 * 0.95 });
        hearT = view.setTimeout(() => step(k + 1), beat * 2000);
      };
      step(0);
    };
    /* THE EXPLORER'S LIST AND DETAILS (v1.18): every short form and catalog entry, by category, narrowed by the search */
    const ENTRIES = [...FORMS.map((f) => ({ id: f.id, name: f.name, group: "short", n: f.romans.length, unit: "chords", tonic: null, scale: f.scale })),
      ...SONGS.map((x) => ({ id: x.id, name: x.name + (x.year ? ` (${x.year})` : ""), group: x.group, n: x.length, unit: "bars", tonic: x.tonic, scale: x.scale }))];
    const CATS = [{ id: "all", name: "All" }, { id: "short", name: "Short forms" }, ...GROUPS.map((g) => ({ id: g.id, name: g.name.replace(/ \(public domain\)$/, "").replace(/^Cadences and turnarounds$/, "Cadences") }))];
    const catName = (id) => (id === "short" ? "Short forms" : (GROUPS.find((g) => g.id === id) || {}).name || "");
    const keyLabel = (e) => (e.tonic ? glyph(e.tonic) + (e.scale === "major" ? "" : " minor") : "any key");
    const romanText = (r) => (r || "").replace(/^b/, "\u266d").replace(/^#/, "\u266f");
    const pickForm = (id) => {
      pre.form = id; const sg = songOf();
      if (sg) { pre.tonic = sg.tonic; if (arityOf(sg.id) === 3) pre.chords = "triads"; }   // a song opens in its own key
      pre.set = null; update();
    };
    /** the explorer's list as the search and the category narrow it; a pick the list no longer shows gives way to its best
     *  match (v1.26: the button puts in what the search found): a name that holds the words first, then the list's order */
    const shownEntries = () => {
      const q = pre.find.trim().toLowerCase();
      return ["short", ...GROUPS.map((x) => x.id)].flatMap((g) => ENTRIES.filter((e) => e.group === g)).filter((e) => (pre.cat === "all" || e.group === pre.cat) &&
        (!q || [e.name, ABOUT[e.id].from, ABOUT[e.id].text].join(" ").toLowerCase().includes(q)));
    };
    const narrow = () => {
      const q = pre.find.trim().toLowerCase(), es = shownEntries();
      if (es.length && !es.some((e) => e.id === pre.form)) pickForm((es.find((e) => q && e.name.toLowerCase().includes(q)) || es[0]).id);
      else update();
    };
    const renderExplorer = () => {
      pressed("tchPxMode", "pxmode", pre.adv ? "adv" : "basic");
      pressed("tchPxCats", "cat", pre.cat);
      const shownNow = shownEntries();
      const list = byId("tchPxList"); list.textContent = "";
      for (const g of ["short", ...GROUPS.map((x) => x.id)]) {
        const es = shownNow.filter((e) => e.group === g);
        if (!es.length) continue;
        list.appendChild(h("div", "tchPxGrp", `${catName(g)} · ${es.length}`));
        for (const e of es) {
          const b = button("", () => pickForm(e.id));
          b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(e.id === pre.form)); b.dataset.form = e.id;
          b.appendChild(h("span", null, e.name)); b.appendChild(h("small", null, `${e.n} ${e.unit} · ${keyLabel(e)}`));
          list.appendChild(b);
        }
      }
      if (!list.firstChild) list.appendChild(h("div", "tchPxGrp", "Nothing matches"));
      for (const id of ["tchPUse", "tchPxEnd", "tchPxReplace", "tchPxHear"]) byId(id).disabled = !shownNow.length;   // nothing found: nothing to put in
      const e = ENTRIES.find((x) => x.id === pre.form), ab = ABOUT[pre.form], sg = songOf();
      byId("tchPxName").textContent = e.name;
      byId("tchPxSub").textContent = `${catName(e.group)} · ${e.n} ${e.unit}` + (sg && sg.order ? ` · ${sg.order.map((x) => x[0]).join("")}` : "");
      const facts = byId("tchPxFacts"); facts.textContent = "";
      for (const [k, v] of [["Usual key", ab.key], ["Comes from", ab.from], ...(sg && sg.source ? [["Source", sg.source]] : [])]) { facts.appendChild(h("dt", null, k)); facts.appendChild(h("dd", null, v)); }
      byId("tchPxAbout").textContent = ab.text;
      byId("tchPxAdv").style.display = pre.adv ? "" : "none";
      byId("tchPxLevel").value = String(pre.level);
      const tk = byId("tchPxTicks"); tk.textContent = "";
      for (const L of REHARM_LEVELS) { const t = h("span", null, L.name); if (L.level === pre.level) { t.style.color = "var(--ink)"; t.style.fontWeight = "bold"; } tk.appendChild(t); }
      byId("tchKeySay").textContent = `every key that holds this chord; ▶ plays the chord${playScale ? ", then this scale" : ""}`;
      const sty = preStyle(), st = STYLES.find((x) => x.id === pre.style);
      byId("tchPxLevel").disabled = !!sty; byId("tchPxLevel").style.opacity = sty ? "0.4" : "";
      byId("tchPxSay").textContent = sty ? `The slider rests while ${st.name}'s style is on: the style is its own set of rules.`
        : `Level ${pre.level} of ${REHARM_LEVELS.length - 1}: ${REHARM_LEVELS[pre.level].say}.` + (pre.level ? " Dashed chords are the ones it added or changed; hover one for its rule." : "");
      pressed("tchPxStyle", "style", pre.style);
      for (const b of byId("tchPxStyle").querySelectorAll("button")) b.disabled = b.dataset.style !== "none" && !styleFits();
      byId("tchPxStyleSay").textContent = !styleFits() ? "A player's style reads four-bar phrases: pick a form of eight bars or more, in fours (the blues, rhythm changes, a tune)."
        : sty ? `${st.name}: ${st.short}. Dashed chords are the ones the style wrote; hover one for its rule.` : "Pick a player to hear the form the way they reharmonized it.";
      const rl = byId("tchPxRules"); rl.textContent = "";
      if (sty) for (const r of st.rules) { const li = h("li", null, r); li.style.margin = "3px 0"; rl.appendChild(li); }
      // the chart line of the preset: a chip per chord, the root's degree dot in its key, the numeral under it
      const ln = byId("tchPxLine"); ln.textContent = "";
      let L = [];
      try { L = presetList(); } catch (err) { L = []; }
      let bar = null;
      L.forEach((x, i) => {
        if (!x.join || !bar) { bar = h("div", "tchPxBar"); bar.appendChild(h("i", null, String((x.bar ?? i) + 1))); ln.appendChild(bar); }
        const chip = h("b"), k = x.key;
        if (k && k.pcs) { const f = readIn(k, k.pcs[k.degree], "key").fam, dt = h("span", "tchDot"); dt.style.background = FAM_COLOR[f]; if (f === "5") dt.style.boxShadow = "0 0 0 1.5px var(--ink)"; chip.appendChild(dt); }
        chip.appendChild(d.createTextNode(glyph(x.symbol)));
        chip.appendChild(h("em", null, romanText(x.roman)));
        if (x.why) { chip.style.borderColor = "var(--gray)"; chip.style.borderStyle = "dashed"; chip.title = x.why; chip.dataset.why = x.why; }
        bar.appendChild(chip);
      });
    };

    /* ---------------- in (§8): a chart line, chord names, an étude link or block ---------------- */
    /** an étude (Multetudes' settings) → the chords it walks (chart-link etudeChords), and its key */
    const fromEtude = (snap, label, flagged = []) => {
      let syms;
      try { syms = etudeChords(snap).filter(Boolean); } catch (err) { return { why: `${label} was not read: ${err.message}.` }; }
      if (!syms.length) return { why: `${label} names no chord.` };
      const keys = snap && typeof snap.key === "string" ? { tonic: snap.key, scale: typeof snap.scale === "string" ? snap.scale : "major" } : null;
      return { syms, keys, bad: flagged.map((f) => f.key), from: label, tuning: snap && snap.tuning ? snap.tuning : null, etude: true };
    };
    /** a pasted text → { syms, keys, bad, from } or { why } */
    const chordsFromText = (text) => {
      const t = String(text || "").trim();
      if (!t) return { why: "Paste a chart line, chord names, an étude link or an étude block first." };
      if (t.includes("#etude=")) {
        const r = fromFragment(t.slice(t.indexOf("#etude=")));
        return r.reason ? { why: `That link was not read: ${r.reason}.` } : fromEtude(r.snapshot, "the étude link", r.flagged);
      }
      if (/^\s*source\s*:/m.test(t) && /^\s*(app|key)\s*:/m.test(t)) {
        const r = readEtudeBlock(t.replace(/^\s*(```|~~~).*$/gm, ""));
        return fromEtude(r.snapshot, "the étude block", r.flagged);
      }
      const syms = [], bad = [];
      if (t.includes("|")) {
        let doc;
        try { doc = parseAtchart("---\natchart: 1\n---\n```chart\n" + t + "\n```\n"); } catch (err) { return { why: `That chart line was not read: ${err.message}.` }; }
        for (const ch of doc.sections.flatMap((x) => x.bars).flatMap((b) => b.chords)) if (ch.parsed) syms.push(ch.parsed.symbol); else bad.push(ch.symbol);
      } else for (const tok of t.split(/[\s,]+/).filter(Boolean)) { try { syms.push(parseChord(tok).symbol); } catch (err) { bad.push(tok); } }
      if (!syms.length) return { why: `No chord was read${bad.length ? `: ${bad.join(", ")} ${bad.length === 1 ? "is" : "are"} not a chord this board reads` : ""}.` };
      return { syms, keys: null, bad, from: "the chart line" };
    };
    /** imported chords made into the chart's own: voice-led on the top strings where one chain reaches them all, else
     *  each in the library's shape, else left to place; each with a key — the étude's where it holds the chord, else the
     *  run rule's guess (chart-link guessKeys), marked as a guess until you tap a key */
    const importChords = ({ syms, keys }) => {
      const sizes = [...new Set(syms.map((x) => new Set(parseChord(x).pcs.map(mod12)).size))];
      let chain = null;
      if (sizes.length === 1 && [3, 4].includes(sizes[0]))
        try { chain = placeChain(syms, { sets: [sizes[0] === 4 ? [4, 3, 2, 1] : [3, 2, 1]], kind: "grip", stretch, opens }); } catch (err) { chain = null; }
      const guesses = guessKeys(syms);
      return syms.map((sym, i) => {
        const ch = parseChord(sym), c = { ...fresh(ch.root.name), character: characterOf(sym) };
        const notes = chain ? chain[i].notes : (chordShape(ch, { opens }) || { notes: null }).notes;
        if (notes) c.notes = notes.map((n) => ({ string: n.string, fret: n.fret })); else c.aim = sym;
        const own = keys && placed(c) ? keysOf(c).find((k) => k.tonic === keys.tonic && k.scale === keys.scale) : null;
        const g = guesses[i], k = own || (g && placed(c) && keysOf(c).find((x) => x.tonic === g.tonic && x.scale === g.scale));
        if (k) { c.key = { tonic: k.tonic, scale: k.scale }; c.guess = !own; }
        return c;
      });
    };
    const bringIn = () => {
      const got = chordsFromText(byId("tchImpText").value);
      if (got.why) { impSays = got.why; update(); return; }
      const blank = chart.length === 1 && !placed(chart[0]) && !chart[0].anchor;
      // an étude brings its tuning to an empty chart; a chart with chords keeps its own, and says so
      const its = readTuningIn(got.tuning); let kept = "";
      if (got.etude && its !== undefined && JSON.stringify(totalOffsets(its)) !== JSON.stringify(totalOffsets(tuning))) {
        if (blank) setOpens(its); else kept = ` The étude is in ${describeTuning(its) || "its own"} tuning; this chart stays in ${tuningName()}.`;
      }
      const made = importChords(got);
      if (blank) { chart = made; cur = 0; } else { chart.splice(cur + 1, 0, ...made); cur += 1; }
      const nG = made.filter((c) => c.guess).length, nU = made.filter((c) => !placed(c)).length, n = made.length;
      note = `Brought in ${n} chord${n === 1 ? "" : "s"} from ${got.from}` + (got.bad.length ? `; not read: ${got.bad.join(", ")}` : "")
        + (nG ? `; ${nG === n ? "every" : nG} key ${nG === 1 && nG !== n ? "is" : "is"} a guess from the chords around it: tap a key to confirm` : "")
        + (nU ? `; ${nU} to place by hand` : "") + "." + kept;
      impSays = ""; impOpen = false; preview = null; update(); soundChord();
    };

    /* ---------------- out (§8): the chart as a Multetudes étude ---------------- */
    /** the étude block of what the chart plays (stand-ins included), in the first chord's key — read back through the
     *  étude's own reader before it is shown, so a chart it would read differently is never written */
    const etudeOut = () => {
      const syms = [];
      chart.forEach((c, i) => { for (const x of shownAt(i).list) syms.push(parseChord(plainly(plainOf(x))).symbol); });
      const fe = entryOf(shownAt(0).list[0]);
      const key = fe && fe.kind === "seven" ? fe : guessKeys(syms).find((k) => k && k.kind === "seven");
      if (!key) return { why: "An étude is in a seven-note key, and no chord of this chart is in one." };
      const snap = { ...asEtude(syms, key), ...(tuning ? { tuning: sparse() } : {}) }, bad = checkEtude(snap);
      if (bad.length) return { why: `The étude would refuse: ${bad.map((b) => b.reason).join("; ")}.` };
      // read back by Multetudes' own reader (chart-link etudeChords: progression.mjs and chordAt, as the étude plays it)
      let read; try { read = etudeChords({ ...snap, tones: syms.some((x) => parseChord(x).pcs.length > 3) ? [1, 3, 5, 7] : [1, 3, 5] }); } catch (err) { read = [err.message]; }
      if (read.join(" ") !== syms.join(" ")) return { why: `The étude would read this chart as ${read.join(" ")}, so it was not written.` };
      return { snap, syms, key, guessed: !(fe && fe.kind === "seven") || shownAt(0).list[0].guess === true, body: etudeBlockBody(snap, { app: "multetudes", v: ETUDE_V }) };
    };

    /* ---------------- grid diagrams (§4b) ---------------- */
    /** one chord as a diagram: vertical (the chord box, Spec §2.3) or horizontal (a slice of the neck, string 1 on top) */
    const diagram = (notes, famOf, labOf, vertical) => {
      const fr = notes.map((n) => n.fret).filter((f) => f > 0), hiF = Math.max(1, ...fr);
      const lo = hiF <= 4 ? 1 : Math.min(...fr), N = Math.max(4, hiF - lo + 1);
      const S = 20, r = 7.6, played = new Set(notes.map((n) => n.string));
      const svg = el("svg", { role: "img", "font-family": "Helvetica,Arial,sans-serif" });
      // along: the string axis; across: the fret axis. Vertical: strings left → right (6 … 1), frets down.
      const A0 = 30, F0 = 26;
      const pos = vertical ? (s, f) => [A0 + (6 - s) * S, F0 + (f - lo + 0.5) * S] : (s, f) => [F0 + 10 + (f - lo + 0.5) * S, A0 - 8 + (s - 1) * S];
      const W = vertical ? A0 + 5 * S + 22 : F0 + 10 + N * S + 12, H = vertical ? F0 + N * S + 12 : A0 - 8 + 5 * S + 18;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const line = (x1, y1, x2, y2, stroke, w) => el("line", { x1, y1, x2, y2, stroke, "stroke-width": w }, svg);
      for (let k = 0; k <= N; k++) {
        const nut = k === 0 && lo === 1;
        if (vertical) line(A0, F0 + k * S, A0 + 5 * S, F0 + k * S, nut ? "#212126" : "#B9B9BF", nut ? 4 : 1);
        else line(F0 + 10 + k * S, A0 - 8, F0 + 10 + k * S, A0 - 8 + 5 * S, nut ? "#212126" : "#B9B9BF", nut ? 4 : 1);
      }
      for (let s = 1; s <= 6; s++) {
        if (vertical) line(A0 + (6 - s) * S, F0, A0 + (6 - s) * S, F0 + N * S, "#73737A", (0.8 + (s - 1) * 0.15).toFixed(2));
        else line(F0 + 10, A0 - 8 + (s - 1) * S, F0 + 10 + N * S, A0 - 8 + (s - 1) * S, "#73737A", (0.8 + (s - 1) * 0.15).toFixed(2));
      }
      if (lo > 1) {
        const t = vertical ? el("text", { x: A0 - 10.5, y: F0 + S * 0.68, "text-anchor": "end", "font-size": "10", fill: "#73737A" }, svg)
          : el("text", { x: F0 + 10 + S / 2, y: H - 2, "text-anchor": "middle", "font-size": "10", fill: "#73737A" }, svg);
        t.textContent = `${lo}fr`;
      }
      for (let s = 1; s <= 6; s++) if (!played.has(s)) {
        const [x, y] = vertical ? [A0 + (6 - s) * S, F0 - 9] : [F0 - 4, A0 - 8 + (s - 1) * S + 4];
        const t = el("text", { x, y, "text-anchor": "middle", "font-size": "11", fill: "#73737A" }, svg); t.textContent = "×";
      }
      for (const n of notes) {
        const pc = mod12(n.midi), fam = famOf(pc), lab = labOf(pc);
        if (n.fret === 0) {   // an open string: a hollow circle in its degree colour, beyond the nut
          const [x, y] = vertical ? [A0 + (6 - n.string) * S, F0 - 10] : [F0 - 4, A0 - 8 + (n.string - 1) * S];
          el("circle", { cx: x, cy: y, r: 5.4, fill: "#FFFFFF", stroke: FAM_COLOR[fam], "stroke-width": "2.2", "data-hollow": "", "data-fam": fam }, svg);
          continue;
        }
        const [x, y] = pos(n.string, n.fret);
        el("circle", { cx: x, cy: y, r, fill: FAM_COLOR[fam], "data-fam": fam }, svg);
        if (n.added === true) el("circle", { cx: x, cy: y, r: r + 2.6, fill: "none", stroke: "#FFFFFF", "stroke-width": "1.3", "stroke-dasharray": "2.4 1.8", "data-doubled": "" }, svg);   // a doubled note (Change position's Fuller)
        const t = el("text", { x, y: y + 3.1, "text-anchor": "middle", "font-size": lab.length > 2 ? "6.6" : "8", "font-weight": "bold", fill: FAM_TEXT[fam], class: "dot-lab" }, svg);
        t.textContent = lab;
      }
      return svg;
    };

    let libraryCache = null, libDo = "next", libSay = "";   // what a tap on a library chord does to the chord you are on
    const drawSheet = () => {
      const sheet = byId("tchSheet"), lib = byId("tchLib"), vertical = orient === "v";
      sheet.style.display = look === "chart" ? "" : "none";
      lib.style.display = look === "library" ? "" : "none";
      byId("tchLibDo").style.display = look === "library" ? "" : "none";
      for (const b of byId("tchLibDo").querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(b.dataset.libdo === libDo));
        if (b.dataset.libdo !== "next") b.textContent = `${b.dataset.libdo === "replace" ? "replaces" : "lays it over"} ${glyph(symbolOf(C()))} (chord ${cur + 1})${b.dataset.libdo === "sub" ? " as a stand-in" : ""}`;
        else b.textContent = `adds it after ${glyph(symbolOf(C()))}`;
      }
      byId("tchLibSay").textContent = libSay;
      if (look === "chart") {
        /* FOUR BARS A ROW (v1.27, review item 9; Spec §7 rule 4: every row is four bars, justified): a bar's chords share its
         * width, and the numbers are the bars'. On a phone two bars a row, a bar of three chords or more taking the row.
         * 60 columns a bar, so one to six chords divide it evenly */
        sheet.textContent = "";
        const bars = barsOf(), slim = !!(view.matchMedia && view.matchMedia("(max-width: 600px)").matches), across = slim ? 2 : 4, seat = new Map();
        { let row = 1, col = 0;
          bars.forEach((bar) => {
            const all = bar.flatMap((i) => shownAt(i).list.map((x, j) => `${i}/${j}`)), n = all.length, wide = slim && n > 2 ? 2 : 1;
            if (col + wide > across) { row += 1; col = 0; }
            const span = Math.max(1, Math.floor((60 * wide) / n));
            all.forEach((k, m) => seat.set(k, { row, from: col * 60 + 1 + m * span, span: m === n - 1 ? 60 * wide - m * span : span, end: m === n - 1, last: col + wide === across }));
            col += wide;
          }); }
        sheet.style.gridTemplateColumns = `repeat(${across * 60},minmax(0,1fr))`;
        const inSight = (el) => { const q = el.getBoundingClientRect(), y = Math.min(q.bottom, view.innerHeight) - Math.max(q.top, 0); return y >= q.height / 2; };
        let prevShown = null;
        chart.forEach((orig, i) => { const { L, list } = shownAt(i); list.forEach((c, j) => {
          const b = button("", () => quickOpen(i));   // v1.21: a tap opens the quick editor (Open on the neck › is in it)
          const prev = prevShown, e = entryOf(c), pe = prev && entryOf(prev);
          prevShown = c;
          const ps = posOf(i), sit = seat.get(`${i}/${j}`), first = ps.k === 0 && j === 0;
          b.style.gridRow = String(sit.row); b.style.gridColumn = `${sit.from} / span ${sit.span}`;
          b.appendChild(h("i", null, [first ? String(ps.bar + 1) : "", L && j === 0 ? `${L.family} for ${glyph(plainOf(orig))}` : ""].filter(Boolean).join(" · ") || "\u00a0"));
          // one line above the chord for all of it, so the names stand level across the row: the bar, the stand-in, a new key
          if (pe && e && !(pe.tonic === e.tonic && pe.scale === e.scale)) b.lastChild.appendChild(h("em", null, `${first ? " " : ""}→ ${glyph(e.keyName)}`));
          b.lastChild.title = b.lastChild.textContent.trim();
          b.appendChild(h("b", null, glyph(L ? plainOf(c) : symbolOf(c))));
          const ns = notesOf(c);
          if (ns.length) {
            const svg = diagram(ns, (pc) => famIn(c, pc), (pc) => labelIn(c, pc), vertical);
            svg.setAttribute("aria-label", `${symbolOf(c)}: ` + ns.map((n) => `string ${n.string} ${n.fret === 0 ? "open" : "fret " + n.fret}`).join(", "));
            b.appendChild(svg);
          } else b.appendChild(h("small", null, "not placed yet"));
          b.appendChild(h("small", null, c.of || (e ? `${numeral(e)} · ${glyph(e.keyName)}` : "no key yet")));
          if (sit.end && (sit.last || i === chart.length - 1)) { b.style.borderRight = "2px solid var(--gray)"; b.style.borderRadius = "0"; }
          if (first) { b.style.borderLeft = "2px solid var(--gray)"; b.style.borderRadius = "0"; }   // the bar line, before each bar's first chord
          b.setAttribute("aria-label", `Chord ${i + 1}, ${barText(i)}${L ? ` (${L.family}, ${j + 1} of ${list.length})` : ""}, ${symbolOf(c)}: edit it`);
          /* THE CHART VIEW FOLLOWS (Daniel 2026-12-20: "animate the chart view", "open a chord to edit from there"): the chord
           * you are on is ringed and says a tap edits it; while the chart plays, the sounding chord is ringed and a bar under
           * it fills beat by beat, and the view keeps it in sight */
          const snd = running ? runList()[step % Math.max(1, runList().length)] : null, sounding = !!(snd && snd.i === i && snd.j === j);
          if (sounding || (!running && i === cur && j === 0)) { b.style.borderColor = "var(--ink)"; b.dataset.on = "true"; }
          // one line at the foot of every chord, empty but on the one you are on, so no row grows or shrinks as the chart plays
          const foot = h("small"); foot.style.cssText = "display:flex;width:100%;justify-content:center;height:16px;line-height:16px";
          if (sounding) {
            const track = h("span"); track.style.cssText = "display:block;width:100%;height:3px;margin:auto 0;background:var(--line);border-radius:2px;overflow:hidden";
            const fill = h("span"); fill.id = "tchBeatBar"; fill.style.cssText = `display:block;height:100%;background:var(--ink);width:${Math.round((100 * Math.max(1, spent)) / Math.max(1, snd.beats))}%;transition:width .12s linear`;
            track.appendChild(fill); foot.appendChild(track);
            /* the view follows only a player who is watching the chart: when the chord before was in sight and this one is not
             * (the next row of a long chart). A chart scrolled away from is left where it is (v1.27.2) */
            if (lastShown !== `${i}/${j}`) { const from = lastShown; lastShown = `${i}/${j}`;
              view.requestAnimationFrame(() => { const was = sheet.querySelector(`[data-at="${from}"]`); if (was && inSight(was) && !inSight(b)) b.scrollIntoView({ block: "nearest", inline: "nearest" }); }); }
          } else if (!running && i === cur && j === 0) { const ed = h("span", null, "tap to edit ›"); ed.style.color = "var(--ink)"; foot.appendChild(ed); }
          b.appendChild(foot); b.dataset.at = `${i}/${j}`;
          sheet.appendChild(b);
        }); });
        return;
      }
      // the library: every root × the first qualities, each the open-chord rule's shape; a tap adds it to the chart.
      // Drawn when shown, and kept (its shapes are the slow part); redrawn only when the orientation or the tuning changes
      const drawn = `${orient}|${Object.values(opens).join()}`;
      if (lib.dataset.drawn === drawn) return;
      lib.textContent = ""; lib.dataset.drawn = drawn;
      const tuned = Object.values(opens).join();
      if (!libraryCache || libraryCache.tuned !== tuned) libraryCache = ROOTS.map((r) => LIBRARY.map((q) => { const ch = parseChord(r + q); return { ch, shape: chordShape(ch, { opens }) }; }));
      libraryCache.tuned = tuned;
      ROOTS.forEach((r, ri) => {
        lib.appendChild(h("h3", null, glyph(r)));
        for (const { ch, shape } of libraryCache[ri]) {
          const b = button("", () => {
            const made = { ...fresh(ch.root.name), character: characterOf(ch.symbol), notes: shape.notes.map((n) => ({ string: n.string, fret: n.fret })) };
            if (libDo === "replace") { if (C().join) made.join = true; chart[cur] = made; preview = null; note = ""; toNeck(); soundChord(); return; }
            if (libDo === "sub") {   // the library chord voice-led from this chord's own notes, as a layer over it
              const c = C(), keep = c.sub, keepOn = c.subOn;
              c.sub = { family: YOURS, chord: ch.symbol }; c.subOn = true;
              if (!layerOf(cur)) { c.sub = keep; c.subOn = keepOn; libSay = `${glyph(ch.symbol)} does not voice-lead from ${glyph(symbolOf(c))} on its strings: place ${glyph(symbolOf(c))} on three or four strings first.`; render(); return; }
              note = ""; toNeck(); playAll(); return;
            }
            insert(made);
            toNeck();
          });
          b.appendChild(h("b", null, glyph(ch.symbol)));
          if (shape) {
            const notes = shape.notes.map((n) => at(n.string, n.fret));
            const pcs = [...new Set(notes.map((n) => mod12(n.midi)))];
            const svg = diagram(notes, (pc) => readAgainst(ch.root.pc, pc).fam, (pc) => roleLabel(ch.root.pc, pc, pcs), vertical);
            svg.setAttribute("aria-label", `${ch.symbol}, ${shapeText(shape)}`);
            b.appendChild(svg);
            b.appendChild(h("small", null, shapeText(shape)));
          } else { b.disabled = true; b.appendChild(h("small", null, "no shape in four frets")); }
          b.setAttribute("aria-label", `${ch.symbol}${shape ? ", " + shapeText(shape) : ""}: add it to the chart`);
          lib.appendChild(b);
        }
      });
    };

    /* ---------------- the panels ---------------- */
    const pressedSixth = (attr, value) => { for (const b of byId("tchSixth").querySelectorAll(`[data-${attr}]`)) b.setAttribute("aria-pressed", String(b.dataset[attr] === value)); };
    const pressed = (box, attr, value) => { for (const b of byId(box).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset[attr] === value)); };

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

    const drawCards = () => {
      const box = byId("tchCards"); box.textContent = "";
      const curBar = barsOf().find((bb) => bb.includes(cur)) || null;
      chart.forEach((c, i) => {
        const b = button("", (ev) => cardTap(i, ev));
        b.setAttribute("role", "listitem");
        b.addEventListener("pointerdown", (ev) => { if (ev.pointerType === "mouse" && ev.button === 0 && !ev.shiftKey && !selMode) { dragFrom = i; dragged = false; } });
        b.addEventListener("pointerenter", (ev) => { if (dragFrom != null && (ev.buttons & 1) && i !== dragFrom) { sel = { a: dragFrom, b: i }; dragged = true; cur = dragFrom; spanPanel = null; update(); } });
        const rr = selRange();
        if (inSel(i)) {   // the span: a gray ring (gray marks the selection; the notes keep their colors)
          b.dataset.sel = "true"; b.style.outline = "2px solid var(--gray)"; b.style.outlineOffset = "2px";
          if (i === rr[0] || (i === rr[1] && rr[1] > rr[0])) { const tg = h("span", "tchSelTag", i === rr[0] ? "from" : "to"); tg.style.cssText = "align-self:flex-end;font-size:11px;line-height:1.4;padding:0 6px;border-radius:8px;background:var(--gray);color:var(--bg)"; b.appendChild(tg); }
        }
        b.dataset.on = String(i === cur);
        const e = entryOf(c), prev = i > 0 ? chart[i - 1] : null, pe = prev && entryOf(prev);
        const change = !!(pe && e && !(pe.tonic === e.tonic && pe.scale === e.scale));
        b.dataset.change = String(change);
        const { L } = shownAt(i);
        let link = null, linkText = "";
        if (prev) {
          const pl = shownAt(i - 1).list, P = pl[pl.length - 1], F = L ? L.chords[0] : c, PE = entryOf(P), FE = entryOf(F);
          link = PE && FE && placed(F) && placed(P) ? linkBetween({ chord: plainly(symbolOf(P)), key: PE }, { chord: plainly(symbolOf(F)), key: FE }, { sub: L ? L.family : null }) : null;
          linkText = link ? (link.kind === "substitute" ? "" : glyphText(link.text) + " · ") + link.motion.text : rootMotion(symbolOf(P), symbolOf(F)).text;
        }
        // THE CHIP (v1.17): the root's dot, the symbol, the numeral under it — a secondary dominant by its target (V7/ii).
        // The <b> is the pill the ring goes round; its text stays "symbol  numeral", as the card's was
        const pill = h("b"), f = L ? null : dotOf(c);
        if (f) { const dt = h("span", "tchDot"); dt.style.background = FAM_COLOR[f]; if (f === "5") dt.style.boxShadow = "0 0 0 1.5px var(--ink)"; pill.appendChild(dt); }
        if (L) {   // the stand-in plays: its chords, and the chord it stands in for, named
          b.dataset.sub = "true";
          pill.appendChild(d.createTextNode(layerName(L)));
        } else {
          pill.appendChild(d.createTextNode(glyph(symbolOf(c))));
          const sec = link && link.kind === "secondary" ? link.text.split(" in ")[0] : null;
          if (e || sec) pill.appendChild(h("span", "tchRn", "  " + (sec ? glyphText(sec) : numeral(e))));
        }
        b.appendChild(pill);
        if (L) b.appendChild(h("i", null, `${L.family} for ${glyph(plainOf(c))}`));
        // the words a card used to show stay in the chip for a screen reader and the tooltip: the key, the link, the bar
        const keyLine = (e ? glyph(e.keyName) + (c.guess ? " (guessed)" : "") : placed(c) ? "no key yet" : "placing…") + (c.aim && symbolOf(c) !== c.aim ? ` · to be ${glyph(c.aim)}` : "") + (c.built ? " · built on the chord before" : "")
          + (c.sub && !L ? ` · stand-in set aside: ${c.sub.family}` : "");
        if (change) { const em = h("em", "tchSr", `→ ${glyph(e.keyName)}`); b.insertBefore(em, pill); }
        b.appendChild(h("small", "tchSr", keyLine));
        if (prev) b.appendChild(h("small", "tchSr", linkText));
        const sb = h("small", "tchSr", barText(i)); sb.classList.add("tchBarN"); b.appendChild(sb);
        b.title = [keyLine, linkText, barText(i)].filter(Boolean).join("\n");
        const ps = posOf(i);
        if (ps.k === 0) {   // a bar's first chord: the barline, and the bar's number (a tap takes the whole bar)
          b.style.borderLeft = "2px solid var(--line)";
          b.appendChild(h("span", "tchBarNo", String(ps.bar + 1)));
        }
        if (i === chart.length - 1) b.style.borderRight = "2px solid var(--line)";
        if (curBar && curBar.includes(i)) b.style.background = "color-mix(in srgb, var(--ink) 7%, transparent)";
        b.setAttribute("aria-current", String(i === cur));
        box.appendChild(b);
      });
      // the chart's last card adds a chord after the last one (or goes to the last one while it is still blank)
      const last = chart[chart.length - 1], more = button("", () => {
        if (!placed(last)) { cur = chart.length - 1; preview = null; update(); return; }
        cur = chart.length - 1; insert(fresh(last.root, "key"));
      });
      more.id = "tchMore"; more.setAttribute("role", "listitem");
      more.appendChild(h("b", null, "+")); more.appendChild(h("small", null, placed(last) ? "Add a chord" : "Place the blank chord first"));
      box.appendChild(more);
      // the line scrolls sideways to keep the current chip in view (never the page)
      const on = box.children[cur];
      if (on && box.scrollWidth > box.clientWidth) {
        const l = on.offsetLeft, r = l + on.offsetWidth;
        if (l < box.scrollLeft || r > box.scrollLeft + box.clientWidth) box.scrollLeft = Math.max(0, l - (box.clientWidth - on.offsetWidth) / 2);
      }
    };

    const render = () => {
      const c = C(), base = baseOf(c), e = entryOf(c), ns = notesOf(c);
      renderPreset(); renderPos(); sayView(); paintTuning();
      byId("tchNeckView").style.display = page === "neck" ? "" : "none";
      byId("tchChartView").style.display = page === "chart" ? "" : "none";
      pressed("tchView", "view", page === "chart" && look === "library" ? "library" : page); pressed("tchLook", "look", look); pressed("tchOrient", "orient", orient);
      drawCards(); renderSpan();
      byId("tchRun").disabled = !running && !chart.some(placed);
      { const m = byId("tchChartMini"), q = (r) => m.querySelector(`[data-tr="${r}"]`);
        q("run").disabled = byId("tchRun").disabled; q("prev").disabled = chart.length < 2; q("next").disabled = chart.length < 2; }
      byId("tchFileMenu").style.display = fileOpen ? "" : "none";
      byId("tchFileBtn").setAttribute("aria-expanded", String(fileOpen));
      byId("tchFileBtn").textContent = fileOpen ? "More ▴" : "More ▾";
      /* ONE WHITE BUTTON AT MOST (v1.25): Presets on an empty chart, Save the chart while changes are not yet saved */
      { const blank = isBlank(), unsaved = !blank && savedKey !== stateKey();
        const hot = (b, on) => { b.style.background = on ? "var(--ink)" : ""; b.style.color = on ? "var(--ground)" : ""; b.style.borderColor = on ? "var(--ink)" : ""; b.style.fontWeight = on ? "600" : ""; b.dataset.hot = String(on); };
        hot(byId("tchPresetBtn"), blank); hot(byId("tchSave"), unsaved);
        byId("tchSave").title = unsaved ? "Changes not saved yet. Download the chart as a chart file: the file Multetudes' Import opens" : "Download the chart as a chart file: the file Multetudes' Import opens, each chord in its key";
        byId("tchMulti").disabled = blank;
        /* THE NOT SAVED CHIP (v1.30): what the white Save already meant, in words, with the chart's menu under it */
        if (unsaved && stSince == null) stSince = Date.now();
        if (!unsaved) stSince = null;
        const clk = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const chip = byId("tchState");
        byId("tchStateWord").textContent = unsaved ? "Not saved" : blank ? "Nothing to save" : "Saved";
        byId("tchStateDot").style.display = unsaved ? "" : "none";
        chip.dataset.unsaved = String(unsaved); chip.setAttribute("aria-expanded", String(stateOpen));
        chip.title = unsaved ? "This chart has changes no file holds yet: the menu saves it, opens another, or starts over" : "The chart's menu: save it, open another, or start over";
        byId("tchStateMenu").style.display = stateOpen ? "" : "none";
        byId("tchStateSay").textContent = blank ? "No chords in the chart yet: Presets… starts one, or open a chart file."
          : unsaved ? `Not saved to a file since ${clk(stSince)}. This browser keeps it, so a reload brings it back.`
          : stKind === "opened" ? `Opened from ${stFile}${stAt ? ` at ${clk(stAt)}` : ""}, with no changes since.`
          : stKind === "saved" && stAt ? `Saved at ${clk(stAt)} as ${stFile}.` : "Saved to a file, with no changes since.";
        byId("tchStSave").disabled = blank; hot(byId("tchStSave"), unsaved); chip.style.borderColor = unsaved ? "var(--ink)" : "";
        byId("tchStSave").querySelector("small").style.color = unsaved ? "var(--ground)" : "";
        byId("tchEmpty").style.display = blank ? "" : "none"; byId("tchCards").style.display = blank ? "none" : ""; }
      byId("tchWhich").textContent = `chord ${cur + 1} of ${chart.length}` + (c.from ? ` · from ${c.from}` : "") + (tuning ? ` · ${tuningName()}` : "");
      { const bk = byId("tchBack"); bk.style.display = backTo && page === "neck" ? "" : "none"; bk.textContent = backTo === "library" ? "\u2039 Back to the library" : "\u2039 Back to the chart"; }
      { const fr = [...new Set(chart.map((x) => x.from).filter(Boolean))];
        byId("tchFrom").textContent = (fr.length ? `from ${fr.join(" + ")}` : "every chord, in order") + (tuning ? ` · ${tuningName()}` : ""); }
      if (page === "chart") { drawSheet(); return; }
      const sr = byId("tchRoot"); sr.textContent = "";
      for (const r of ROOTS) opt(sr, r, glyph(r), pcOf(r) === pcOf(c.root));
      const sc = byId("tchChar");
      fillChars(sc, c);
      for (const x of [sr, sc]) x.disabled = !!shownAt(cur).L;   // the stand-in shows: the original's root and character wait
      byId("tchStretch").checked = stretch;
      // Chord ▾ and the four tabs (v1.27)
      byId("tchChordMenu").style.display = chordOpen ? "" : "none";
      byId("tchChordBtn").setAttribute("aria-expanded", String(chordOpen)); byId("tchChordBtn").textContent = chordOpen ? "Chord ▴" : "Chord ▾";
      byId("tchDup").disabled = !placed(c); byId("tchEarlier").disabled = cur === 0; byId("tchLater").disabled = cur >= chart.length - 1;
      pressed("tchPanels", "panel", panelNow());
      for (const b of byId("tchPanels").querySelectorAll("button")) b.disabled = !base.length && b.dataset.panel !== "pos";
      { const PANES = { pos: "tchAreaPos", key: "tchAreaKey", next: "tchNext", subs: "tchSubs" };
        for (const k in PANES) byId(PANES[k]).style.display = panelNow() === k ? "" : "none";
        // a blank chord shows its positions whatever tab is open: in that tab's height, so stepping onto it moves nothing
        byId("tchAreaPos").style.height = panelNow() === panel ? "" : view.getComputedStyle(byId(PANES[panel])).height; }
      { const j = byId("tchJoin"), pb = cur > 0 ? barsOf().find((b) => b.includes(cur - 1)) : null;
        j.checked = cur > 0 && posOf(cur).k > 0; j.disabled = cur === 0 || (!j.checked && pb.length >= PER_BAR); }
      const nm = nameOf(c);
      const V = onNeck(), v = V.c, ve = entryOf(v);   // the chord on the neck: this one, or the stand-in playing for it
      byId("tchName").textContent = V.L ? glyph(plainOf(v)) : glyph(c.pick && c.aim ? c.aim : nm || triad(c).symbol);
      if (pulse) { const t = byId("tchName"); t.classList.remove("tchPulse"); void t.offsetWidth; t.classList.add("tchPulse"); pulse = false; }
      const also = byId("tchAlso"); also.textContent = "";
      if (base.length && !V.L) {
        const rd = readingsOf(c);
        if (c.written) also.appendChild(h("b", null, `${glyph(c.written)} without its root`));
        if (rd.roots.length || rd.over.length) also.appendChild(h("span", null, "also"));
        for (const r of rd.roots) {   // a tap hears the notes from that root
          const b = button(glyph(r.name), () => { const before = plainOf(c); c.written = c.written || before; c.root = r.root; c.character = characterOf(bare(r.name)); delete c.sym; c.aim = null; recentre(c, c.written); pulse = true; update(); });
          b.className = "tchChip"; b.style.padding = "1px 8px"; b.style.fontSize = "12.5px"; b.style.minHeight = "0"; b.setAttribute("aria-label", `Hear these notes as ${r.name}`); also.appendChild(b);
        }
        for (const o of rd.over) also.appendChild(h("span", null, glyph(o)));
      }
      also.style.display = also.childNodes.length ? "" : "none";
      byId("tchRoman").textContent = numeral(ve);
      byId("tchMode").textContent = v.scale ? `the ${v.scale} scale, for ${glyph(plainOf(c))}` : ve ? `${glyph(ve.mode)} · in ${glyph(ve.keyName)}` : "";
      byId("tchSep").style.display = ve || v.scale ? "" : "none";
      { const dt = byId("tchDot"), f = dotOf(v); dt.style.background = f ? FAM_COLOR[f] : "transparent"; dt.style.boxShadow = f === "5" ? "0 0 0 1.5px var(--ink)" : ""; }
      // the family's legend under the neck, naming the centre the colors read against now
      { const lg = byId("tchLegend"); lg.innerHTML = legendHTML(); const w = lg.querySelector(".legend-words");
        if (w) w.style.cssText = "height:16px;line-height:16px";   // one height whether or not the key's name has a flat, which some fonts draw taller
        if (w) w.textContent = `color = function against ${ve && v.colour === "key" ? `the key, ${glyph(ve.keyName)}` : v.home && v.colour === "key" ? `the key, ${glyph(e.keyName)}` : `the chord's root, ${glyph(v.root)}`}`; }
      byId("tchPlay").textContent = twoOnAString(v) ? "Arpeggiate" : "Hear it";
      byId("tchPlay").disabled = !base.length;
      byId("tchReset").disabled = !(c.anchor || c.notes);
      byId("tchRemove").disabled = chart.length < 2;
      byId("tchAdd").disabled = !base.length;
      byId("tchUndo").disabled = !past.length;
      byId("tchRedo").disabled = !future.length;
      const chosen = c.anchor && c.set && !c.notes && grips(c).length > 1 ? `Strings ${c.set.join("-")} chosen: tap another set under Position to change. ` : "";
      byId("tchStep").textContent = base.length ? (!e ? `3 · ${chosen}Choose a key: the Key tab lists every key that holds the chord.` : "")
        : !c.anchor ? `1 · Tap any lit note to build ${glyph(c.pick && c.aim ? c.aim : triad(c).symbol)} there${c.pick && c.aim ? ", or choose a place under Position" : ""}.` : `2 · Choose a grip through string ${c.anchor.string}, fret ${c.anchor.fret}.`;
      if (c.aim && nm !== c.aim && !c.pick) byId("tchStep").textContent += `${e && base.length ? "" : " "}The preset asks for ${glyph(c.aim)}: ${base.length ? "bring in the rest from the key" : "place the triad, then bring in the rest from the key"}.`;
      // the line is kept while any chord of the chart still needs it, so going from a finished chord to that one moves nothing
      byId("tchStep").style.display = chart.some((x) => !baseOf(x).length || !entryOf(x) || (x.aim && !x.pick && nameOf(x) !== x.aim)) || byId("tchStep").textContent ? "" : "none";
      // the flag: when "the chord" is chosen over a known key, it says so
      byId("tchFlag").textContent = V.L ? `The neck shows ${glyph(plainOf(v))}, the stand-in that plays. Tap “${glyph(plainOf(c))} (the original)” above to change its notes.` : (e && c.guess ? `${glyph(e.keyName)} is a guess from the chords around this one: tap a key under Key to confirm it. ` : "") + (e && c.colour === "chord"
        ? `Colors read against ${glyph(c.root)} (the chord). Tap “the key” to read them in ${glyph(e.keyName)}.` : "")
        + ((placed(c) && readName(c) || { unsaid: [] }).unsaid.length ? " It holds both the ♭7 and the 7. No chord symbol says both, so its name leaves out the 7." : "");
      // on a phone the line wraps: room for two is kept while any chord of the chart has something to say in it
      byId("tchFlag").style.minHeight = view.innerWidth <= 600 && chart.some((x) => (x.sub && x.subOn) || (entryOf(x) && (x.guess || x.colour === "chord"))) ? "2.9em" : "";
      byId("tchColour").style.display = e ? "" : "none";
      byId("tchByChord").setAttribute("aria-pressed", String(c.colour === "chord"));
      byId("tchByKey").setAttribute("aria-pressed", String(c.colour === "key"));

      // the CAGED forms of a major or minor chord: a tap places that form; the one the chord is now is pressed
      const fl = formsOf(c), fNow = formOf(c), cg = byId("tchCaged"); cg.textContent = "";
      // in a chart that mixes triads and sevenths its row is kept, empty, on the sevenths, so the positions under it stay put
      byId("tchCagedBox").style.display = fl.length || chart.some((x) => formsOf(x).length) ? "" : "none";
      byId("tchCagedBox").style.visibility = fl.length ? "" : "hidden"; byId("tchCagedBox").style.minHeight = "38px";
      for (const x of fl) {
        const b = button(`${x.form} form · ${x.lo ? `fret ${x.lo}` : "open"}`, () => {
          Object.assign(c, { anchor: null, set: null, notes: x.notes.map((n) => ({ string: n.string, fret: n.fret })), added: [], aim: null, sub: null, subOn: true });
          delete c.out; delete c.written; delete c.sym; note = ""; preview = null;
          if (c.key && !entryOf(c)) c.key = null;
          update(); soundChord();
        });
        b.className = "tchChip"; b.dataset.form = x.form; b.setAttribute("aria-pressed", String(fNow === x.form));
        cg.appendChild(b);
      }
      byId("tchGrow").checked = grow; byId("tchGrow").disabled = !fNow || !e;
      byId("tchCagedSay").textContent = !fNow ? "" : !e ? `The ${fNow} form, with ${glyph(c.root)}'s ${c.character === "maj" ? "major" : "minor"} pentatonic around it. Choose a key to grow it into the mode.`
        : grow ? `The ${fNow} form in ${glyph(e.mode)}: the whole mode in the box.` : `The ${fNow} form, with ${glyph(c.root)}'s ${c.character === "maj" ? "major" : "minor"} pentatonic around it.`;
      // grips (step 2, kept in view after so the choice can change) — a voice-led or library chord has no grip to choose
      const gb = byId("tchGrips"); gb.textContent = "";
      gb.parentNode.style.display = c.anchor && !c.notes ? "" : "none";   // a voice-led or library chord has no grip to choose
      if (c.anchor && !c.notes) {
        const list = grips(c);
        if (!list.length) gb.appendChild(h("span", null, `No grip of ${glyph(triad(c).symbol)} through string ${c.anchor.string}, fret ${c.anchor.fret} fits in four frets.` + (stretch ? "" : " Allow a stretch, or tap another note.")));
        for (const gr of list) {
          const b = button("", () => { c.set = [...gr.set]; c.added = []; c.key = null; c.colour = "key"; note = ""; update(); soundChord(); });
          b.setAttribute("aria-pressed", String(!!(c.set && c.set.join() === gr.set.join())));
          b.appendChild(h("b", null, gr.set.join("-")));
          const fr = gr.notes.map((n) => n.fret);
          b.appendChild(h("small", null, `${INV[gr.inv] || ""} · frets ${Math.min(...fr)}–${Math.max(...fr)}${gr.stretch ? " · a stretch" : ""}`));
          gb.appendChild(b);
        }
      }

      // the ask after a change (only while it is the chord being looked at)
      const A = ask && ask.i === cur ? ask : null, std = A ? asStandIn(A) : null;
      byId("tchAsk").style.display = ask ? "" : "none"; byId("tchAsk").style.visibility = A ? "" : "hidden";   // its place is kept while you look at other chords
      if (A) {
        byId("tchAskSay").textContent = A.field === "root" ? `${glyph(plainOf(A.was))} moved to ${glyph(nm || triad(c).symbol)}. Only this chord changed.` : `${glyph(plainOf(A.was))} is now ${glyph(nm || triad(c).symbol)}.`;
        byId("tchAsk").querySelector('[data-ask="all"]').style.display = A.field === "root" && chart.length > 1 ? "" : "none";
        byId("tchAsk").querySelector('[data-ask="sub"]').style.display = std ? "" : "none";
      }

      // what Play plays
      byId("tchPlayOpts").style.display = base.length && playOpen ? "" : "none";
      byId("tchPlayMore").setAttribute("aria-expanded", String(playOpen));
      byId("tchPlayMore").disabled = !base.length;
      for (const b of byId("tchPlayOpts").querySelectorAll("button[data-pscale]")) b.setAttribute("aria-pressed", String(String(playScale) === b.dataset.pscale));
      byId("tchThenScale").checked = playScale;   // in plain sight beside Play (Daniel: "how to play a chord without the scale")
      byId("tchPrevC").disabled = chart.length < 2;   // ⏮ ⏭ wrap round the chart (v1.24, as Multetudes' do)
      byId("tchNextC").disabled = chart.length < 2;
      for (const b of byId("tchPlayOpts").querySelectorAll("button[data-pfrom]")) { b.setAttribute("aria-pressed", String(scaleFrom === b.dataset.pfrom)); b.disabled = !playScale || !e; }
      byId("tchPlayOpts").querySelector('[data-pfrom="key"]').textContent = e ? `the key's root (${glyph(e.tonic)})` : "the key's root";
      byId("tchPlayOpts").querySelector('[data-pfrom="chord"]').textContent = `the chord's root (${glyph(c.root)})`;

      // keys (steps 3–4)
      const kb = byId("tchKeys"); kb.textContent = "";
      if (base.length) for (const k of keysOf(c)) {
        const row = h("div", null);
        row.dataset.on = String(!!(e && e.tonic === k.tonic && e.scale === k.scale));
        const pick = button(glyph(k.keyName), () => chooseKey(k));
        pick.setAttribute("aria-pressed", row.dataset.on);
        row.appendChild(pick);
        row.appendChild(h("span", null, numeral(k)));
        row.appendChild(h("span", null, glyph(k.mode)));
        row.appendChild(chipRow(k));
        const play = button("▶", () => { chooseKey(k); playAll(); });
        play.setAttribute("aria-label", !playScale ? "Play the chord" : scaleFrom === "key" ? `Play the chord, then ${glyph(k.keyName)} from ${glyph(k.tonic)}` : `Play the chord, then ${glyph(k.mode)}`);
        row.appendChild(play);
        kb.appendChild(row);
      }

      // the next chord (§2)
      const tabs = byId("tchTabs"); tabs.textContent = "";
      for (const [id, label] of [["key", "In the key"], ["borrowed", "Borrowed"], ["pivot", "Change key"], ["build", "Build on"], ["fill", "Fill this bar"], ["fresh", "Start fresh"]]) {
        const b = button(label, () => { tab = id; preview = null; update(); });
        b.dataset.tab = id; b.setAttribute("aria-pressed", String(tab === id));
        tabs.appendChild(b);
      }
      const ob = byId("tchOpts"), why = byId("tchWhy"); ob.textContent = ""; why.textContent = "";
      if (base.length) {
        const opts = nextOptions();
        if (!Array.isArray(opts)) why.textContent = opts.why;
        else if (!opts.length) why.textContent = tab === "pivot" ? "This chord lives in no other key." : "Nothing here is in reach on these strings.";
        else for (const o of opts) {
          const b = button("", () => (o.act ? o.act() : insert(o.make())));
          b.appendChild(h("b", null, o.label)); b.appendChild(h("small", null, o.sub));
          if (o.play) {   // a fill is heard before it goes in: ▶ beside it plays it into its target
            const pb = button("▶", o.play); pb.className = "tchChip"; pb.dataset.fillplay = "1"; pb.style.cssText = "min-width:0;width:auto;flex:0 0 auto;padding:5px 12px;align-self:center;margin-left:-4px"; pb.setAttribute("aria-label", `Play ${o.label} into the next chord`);
            ob.appendChild(b); ob.appendChild(pb); continue;
          }
          if (o.movers) {
            const show = () => { preview = o.movers; drawNeck(); }, hide = () => { preview = null; drawNeck(); };
            b.addEventListener("mouseenter", show); b.addEventListener("focus", show);
            b.addEventListener("mouseleave", hide); b.addEventListener("blur", hide);
          }
          ob.appendChild(b);
        }
      }

      // stand-ins (§5): the catalog and search behind, each a layer the chart can play instead of the chord
      const L = c.sub ? layerOf(cur) : null;
      byId("tchSubOn").style.display = L ? "" : "none";
      for (const b of byId("tchSubOn").querySelectorAll("[data-subon]")) b.setAttribute("aria-pressed", String(String(c.subOn) === b.dataset.subon));
      if (L) {   // the switch names both sides (Daniel 2026-12-20: which one plays was not clear)
        byId("tchSubOn").querySelector('[data-subon="false"]').textContent = `${glyph(plainOf(c))} (the original)`;
        byId("tchSubOn").querySelector('[data-subon="true"]').textContent = `${layerName(L)} (the stand-in)`;
        const ps = byId("tchSubParts"); ps.textContent = "";   // a stand-in of several chords: which of them the neck shows
        ps.style.cssText = "display:inline-flex;gap:4px;margin-left:6px";
        if (V.L && V.L.chords.length > 1) V.L.chords.forEach((x, j) => {
          const b = button(glyph(plainOf(x)), () => { part = { i: cur, j }; render(); hush(); soundChord(0, x); });
          b.setAttribute("aria-pressed", String(V.j === j)); b.setAttribute("aria-label", `Show ${plainOf(x)} on the neck`); ps.appendChild(b); });
      }
      pressed("tchBehind", "behind", String(behind));
      const own = c.sub && c.sub.family === HARRIS ? c.sub : null, sixes = base.length ? sixthsFor(plainly(plainOf(c))) : [], beatsHere = share(posOf(cur).k, posOf(cur).n, meter);
      const how = own || { n: sixth.n, dir: sixes.length ? sixthWay(cur, sixes[0], sixth.n) : sixth.dir };
      byId("tchSixth").querySelector('[data-sixall="off"]').disabled = !chart.some((x) => x.sub && x.sub.family === HARRIS);
      pressedSixth("sixn", String(Math.min(how.n, beatsHere))); pressedSixth("sixdir", String(how.dir));
      for (const b of byId("tchSixth").querySelectorAll("[data-sixn]")) b.disabled = Number(b.dataset.sixn) > beatsHere;
      for (const b of byId("tchSixth").querySelectorAll("[data-sixat]")) b.disabled = !own || !L || (b.dataset.sixat === "1" ? L.high : L.low);
      { const box = byId("tchSixthList"), next = cur + 1 < chart.length && placed(chart[cur + 1]) ? shownAt(cur + 1).list.slice(0, 1) : [];
        box.textContent = ""; let shown = 0;
        for (const six of sixes) {
          const on = !!own && own.as === six.id, want = { family: HARRIS, as: six.id, n: how.n, dir: own ? own.dir : sixthWay(cur, six, how.n), ...(on && own.shift ? { shift: own.shift } : {}) }, x = harris(cur, want);
          if (!x) continue;
          shown++;
          const r = h("div"), pick = button("", () => { if (on) c.sub = null; else { c.sub = want; c.subOn = true; } note = ""; update(); });
          pick.setAttribute("aria-pressed", String(on)); pick.dataset.six = six.id; if (on) { pick.style.borderColor = "var(--ink)"; pick.style.boxShadow = "0 0 0 1px var(--ink) inset"; }
          pick.appendChild(h("i", null, x.scale));
          pick.appendChild(h("b", null, `${glyph(plainOf(c))}, played as ${glyph(six.as)}`));
          pick.appendChild(h("small", null, `${six.why} · ${x.chords.map((y) => glyph(plainOf(y))).join(" ")}`));
          const play = button("▶", () => playChain([...x.chords, ...next]));
          play.setAttribute("aria-label", `Play ${[...x.chords, ...next].map(plainOf).join(" ")}`);
          r.appendChild(pick); r.appendChild(play); box.appendChild(r);
        }
        byId("tchSixthWhy").textContent = !base.length ? "Place the chord first." : shown ? "" : sixes.length ? "No sixth chord of it is in reach in this tuning."
          : parseChord(plainly(plainOf(c))).symbol.includes("dim") ? "A diminished chord is already the moving half of a sixth-diminished scale." : "This chord has no sixth chord: it needs a third, and a fifth that is not raised."; }
      const sl = byId("tchSubList"), bl = byId("tchBehindList"), sw = byId("tchSubWhy"); sl.textContent = ""; bl.textContent = ""; sw.textContent = "";
      if (base.length) {
        const si = standIns(cur), nx = neighbour(cur + 1);
        if (si.why) sw.textContent = si.why;
        else {
          const row = (box, x) => {
            const r = h("div", null), on = !!(c.sub && c.sub.family === x.family && (c.sub.depth || null) === (x.depth || null));
            const pick = button("", () => { if (on) c.sub = null; else { c.sub = { family: x.family, ...(x.depth ? { depth: x.depth } : {}) }; c.subOn = true; } note = ""; update(); });
            pick.setAttribute("aria-pressed", String(on));
            pick.appendChild(h("i", null, x.family));
            pick.appendChild(h("b", null, x.chords.map((y) => glyph(plainOf(y))).join(" ") + (nx ? `  →  ${glyph(nx)}` : "")));
            const into = intoNext(cur, x.last), moved = x.cost + (into || 0);
            pick.appendChild(h("small", null, `${glyphText(x.why)} · ${x.depth ? `${x.chords.length - 1} in front` : `${x.shared} shared`} · ${moved} half step${moved === 1 ? "" : "s"} moved${nx && into != null ? ` through to ${glyph(nx)}` : ""}`));
            const after = cur + 1 < chart.length && placed(chart[cur + 1]) ? [chart[cur + 1]] : [];   // heard as it would run: on into the next chord
            const play = button("▶", () => playChain([...x.chords, ...after]));
            play.setAttribute("aria-label", `Play ${[...x.chords, ...after].map(plainOf).join(" ")}`);
            r.appendChild(pick); r.appendChild(play); box.appendChild(r);
          };
          si.catalog.forEach((x) => row(sl, x));
          si.chains.forEach((x) => row(bl, x));
          if (!si.catalog.length) sw.textContent = "No family in the catalog has a stand-in for this chord in reach on these strings.";
        }
      }

      const says = [];
      if (base.length && twoOnAString(c)) says.push("Two notes on one string: this is an arpeggio, not a grip.");
      if (base.length && !nm) says.push("These notes have no chord symbol the family's vocabulary can read back; they are drawn as they are.");
      if (base.length) { const n = keysOf(c).length; says.push(`${n} key${n === 1 ? "" : "s"} hold${n === 1 ? "s" : ""} ${glyph(nm || triad(c).symbol)}: ` +
        ns.map((x) => `${labelIn(c, mod12(x.midi))} on string ${x.string}`).join(" · ") + "."); }
      if (L) { const sn = layerName(L), on = glyph(plainOf(c));
        says.push(c.subOn ? `${sn} plays in place of ${on}, and the neck shows it. Tap “${on} (the original)” to hear and change ${on} again.`
          : `${on} plays; its stand-in ${sn} is set aside. Tap “${sn} (the stand-in)” to hear it.`); }
      if (note) says.push(note);
      byId("tchSays").textContent = says.join(" ");
      { const box = byId("tchSays"); if (box.scrollHeight > box.clientHeight + 1) box.setAttribute("tabindex", "0"); else box.removeAttribute("tabindex"); }   // long words scroll in their own place, by keyboard too
      drawNeck();
    };

    const renderInOut = () => {
      byId("tchImport").style.display = impOpen ? "" : "none";
      byId("tchImportBtn").setAttribute("aria-expanded", String(impOpen));
      byId("tchImpSays").textContent = impSays;
      byId("tchEtude").style.display = etOpen ? "" : "none";
      byId("tchEtudeBtn").setAttribute("aria-expanded", String(etOpen));
      if (!etOpen) return;
      const o = etudeOut();
      byId("tchEtudeText").value = o.why ? "" : o.body;
      byId("tchEtudeCopy").disabled = byId("tchEtudeSave").disabled = !!o.why;
      byId("tchEtudeSays").textContent = o.why ? o.why
        : `The étude walks these ${o.syms.length} chords in ${glyph(o.key.keyName)} (${o.guessed ? "the first chord's key, a guess until you confirm it" : "the first chord's key"}); Multetudes' own settings do the rest. `
          + `Paste the block into Multetudes' notepad, or save it as a note that RiffRaft plays. A typed chart never travels in a link (charter §6), so it goes as a block. ${etSays}`;
    };
    const renderPreset = () => {
      renderInOut();
      /* ADD OR REPLACE, SAID OUT LOUD (v1.24, Daniel 2026-12-21: "User should be offered choice to add or replace"): with
       * chords in the chart, three equal choices under a line that says what the chart holds; with none, one */
      { const blank = chart.length === 1 && !placed(chart[0]) && !chart[0].anchor, n = chart.length;
        byId("tchPxInto").textContent = blank ? "" : `Your chart has ${n === 1 ? "one chord" : `${n} chords`}:`;
        byId("tchPUse").textContent = blank ? "Put it in the chart" : cur === n - 1 ? "Add after the last chord" : `Add after chord ${cur + 1}`;
        byId("tchPxEnd").style.display = blank || cur === n - 1 ? "none" : "";
        byId("tchPxReplace").style.display = blank ? "none" : ""; }
      byId("tchPreset").style.display = pre.open ? "" : "none";
      renderExplorer();
      byId("tchPresetBtn").setAttribute("aria-expanded", String(pre.open));
      const sf = byId("tchForm"); sf.textContent = "";
      { const g0 = d.createElement("optgroup"); g0.label = "Short forms"; sf.appendChild(g0);
        for (const f of FORMS) opt(g0, f.id, f.name, f.id === pre.form);
        for (const g of GROUPS) {
          const og = d.createElement("optgroup"); og.label = g.name; sf.appendChild(og);
          for (const x of SONGS.filter((y) => y.group === g.id)) opt(og, x.id, x.name + (x.year ? ` (${x.year})` : ""), x.id === pre.form);
        } }
      const minor = presetForm().scale !== "major", sk = byId("tchPKey"); sk.textContent = "";
      for (const r of (minor ? ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"] : ROOTS)) opt(sk, r, glyph(r) + (minor ? " minor" : " major"), pcOf(r) === pcOf(pre.tonic));
      if (![...sk.options].some((o) => o.value === pre.tonic)) pre.tonic = sk.value;
      const ss = byId("tchPSet"); ss.textContent = "";
      presetSets().forEach((sets, i) => opt(ss, String(i), sets.map((x) => x.join("-")).join(" or "), i === presetSet()));
      ss.disabled = pre.place !== "led" || pre.chords === "shells";
      for (const b of byId("tchPChords").querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(b.dataset.pc === pre.chords));
        b.disabled = !!songOf() && arityOf(pre.form) === 3 && b.dataset.pc !== "triads";   // a chart of triads places as triads
      }
      const triadsOnly = pre.chords === "triads" || (!!songOf() && arityOf(pre.form) === 3);
      for (const b of byId("tchPPlace").querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(b.dataset.pp === pre.place));
        b.disabled = triadsOnly && (b.dataset.pp === "swing" || b.dataset.pp === "neo");   // four-note grips
      }
      { const rg = byId("tchRegrip"); rg.textContent = "";
        const any = chart.some(placed), on = gripsNow();   // v1.26: the menu says what the chart is on; choosing another places it
        if (!on) { opt(rg, "", any ? "Mixed grips" : "None placed yet", true); rg.firstChild.disabled = true; }
        for (const x of REGRIPS) opt(rg, x.id, x.label, x.id === on);
        rg.disabled = !any;
        byId("tchRegripSay").textContent = regripAt === stateKey() ? regripSay : "";   // said only while the chart is as it left it
      }
      let prev;
      try {
        const L = presetList();
        prev = songOf() ? `${songOf().length} bars: ` + L.map((x) => (x.join ? "" : "| ") + glyph(x.symbol)).join(" ") + " |" + (songOf().source ? ` (${songOf().source})` : "")
          : L.map((x) => `${glyph(x.symbol)} ${x.key ? (x.key.roman || x.key.degreeName) + " in " + glyph(x.key.keyName) : ""}`).join(" · ");
      }
      catch (err) { prev = err.message; }
      byId("tchPPrev").textContent = prev + ({ fire: ". Each in open position where the rule finds one, else up the neck.", each: ". Each one left for you to place.",
        swing: ". Swing grips: the root on string 6 (drop-3) or 5 (drop-2), the hand moving the least.", neo: ". Neo-soul grips: each seventh takes its 9 in place of its 5 (maj7 → maj9).",
        rock: ". Rock and pop barres: the E-form or A-form barre, the hand moving the fewest frets." }[pre.place] || ".");
    };
    /* THE NOTEPAD (2026-12-19, Daniel: "in line with the rest"): the chart is announced as this board's configuration, so a
     * saved note keeps it (hub/etude-record.mjs absorbs CONFIG_CHANGED whole), and Restore étude announces it back. Said
     * only when it changes; a message equal to the last said is this board's own echo. */
    let said = "", saidTuning = "";
    /* the preset panel's choices ride the note too (the whole bench comes back, hub/etude-record.mjs): not the file's */
    const presetOf = () => ({ form: pre.form, tonic: pre.tonic, chords: pre.chords, place: pre.place, set: pre.set, regrip: pre.regrip, adv: pre.adv, level: pre.level, style: pre.style });
    const sayChart = () => {
      const s = JSON.stringify({ ...appBlock(), preset: presetOf() }), t = JSON.stringify(tuning);
      if (s !== said || t !== saidTuning) { said = s; saidTuning = t; announce(d, CONFIG_CHANGED, { teacher: JSON.parse(s), tuning: JSON.parse(t) }); }
    };
    /* UNDO (Daniel 2026-12-20: "a revert everywhere", and Ctrl+Z). Every change to the chart is one step: the whole chart
     * (and the stretch) as it stood is kept, up to fifty steps, while the page is open; a step that only moves between
     * cards is none. Undo takes the chart back, Redo forward; a new change after an Undo drops what Redo held. */
    let past = [], future = [], lastKey = null, lastSnap = null;
    const snap = () => ({ chart: JSON.parse(JSON.stringify(chart)), cur, stretch, grow, tuning });
    const stateKey = () => JSON.stringify({ chart, stretch, grow, tuning });
    /* ---------------- CHANGE POSITION and THE QUICK EDITOR (v1.21, the mockups Daniel approved 2026-12-21) ----------------
     * The list is the engine's (engine/positions.mjs positionsFor): every other place for this chord, in four kinds, each
     * with its distance from the chord before. A tap tries one in the chart (an ordinary change: Undo takes it back) and
     * sounds it; the chord as it was when you started stays marked "you had", with Back to the one you had, until you leave
     * the chord. The same panel sits under the neck's Hear it, or in the quick editor a chord tap opens in the Chart view. */
    let posState = { quick: false, cat: "all", sort: "near", had: null };
    /** an option's words in the family's glyphs: only the tone names take them (b7 → ♭7), never the words (bass, barre) */
    const posText = (t) => t.replace(/(^|[\s(,])(bb|b|#)(\d{1,2})(?=[\s,)]|$)/g, (m, a, acc, n) => a + { bb: "𝄫", b: "♭", "#": "♯" }[acc] + n);
    const posKey = (ns) => ns.map((n) => `${n.string}/${n.fret}`).sort().join();
    const posList = (c = C(), i = cur) => {
      // the chord as named when you started trying (a shell tried is still that chord); a shell's "no5" is the grip's, not the chord's
      const named = posState.had && posState.had.i === i ? posState.had.chord : c;
      const prev = i > 0 ? chart[i - 1] : null, sym = bare(!placed(named) && named.aim ? named.aim : symbolOf(named)).replace(/no5$/, "");
      // THE GRID STAYS STILL WHILE YOU TRY (Daniel 2026-12-22: "I wouldn't think the whole order would change when you select a
      // chord from the grid"): it is worked out from the chord as you found it, and a pick only moves the "now" mark
      const now = placed(named) && !twoOnAString(named) ? notesOf(named).map((n) => ({ string: n.string, fret: n.fret })) : null;
      const before = prev && placed(prev) && !twoOnAString(prev) ? notesOf(prev).map((n) => ({ string: n.string, fret: n.fret })) : null;
      const keep = now;   // listed from the start, so a grip of your own does not join the grid only once you leave it
      try { return positionsFor(sym, { now, before, keep, stretch, opens }); }
      catch (err) { try { return positionsFor(sym, { now, before, stretch, opens }); } catch (err2) { try { return positionsFor(sym, { before, stretch, opens }); } catch (err3) { return null; } } }
    };
    const posApply = (o) => {
      const c = C();
      if (!posState.had || posState.had.i !== cur) posState.had = { i: cur, chord: JSON.parse(JSON.stringify(c)) };
      Object.assign(c, { anchor: null, set: null, notes: o.notes.map((n) => ({ string: n.string, fret: n.fret })), added: [], aim: null }); delete c.out;
      if (c.key && !keysOf(c).some((k) => k.tonic === c.key.tonic && k.scale === c.key.scale)) c.key = null;
      note = ""; preview = null;
      update(); hush(); soundChord();
    };
    const posBack = () => {
      const w = posState.had; if (!w) return;
      chart[w.i] = JSON.parse(JSON.stringify(w.chord)); cur = w.i; posState.had = null;
      update(); hush(); soundChord();
    };
    const POS_SAY = { Positions: "same voicing, up and down the neck", "String sets": "the same voicing on other strings",
      Voicings: "other ways to stack it", Fuller: "notes doubled on free strings" };
    /** the stage's re-pointing for the panel's diagrams, inline (an open string or the nut may not be there when the page's
     *  rules are checked): a hollow note on the card's own ground, the black 5th's ring and the nut in the stage's ink */
    const onStage = (svg) => {
      for (const o of svg.querySelectorAll("circle[data-hollow]")) { o.style.fill = "var(--card)"; if (o.getAttribute("data-fam") === "5") o.style.stroke = "var(--ink)"; }
      for (const l of svg.querySelectorAll('line[stroke="#212126"]')) l.style.stroke = "var(--ink)";
      return svg;
    };
    const posCard = (o, c, p, prevName, nowKey, hadKey) => {
      const b = h("button"); b.type = "button";
      b.style.cssText = "font:inherit;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 6px 9px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--ink);cursor:pointer;text-align:center;min-width:0;min-height:206px";
      const k = posKey(o.notes), now = k === nowKey, had = hadKey && k === hadKey && !now;
      if (now) { b.style.borderColor = "var(--ink)"; b.style.boxShadow = "inset 0 0 0 1.4px var(--ink)"; b.dataset.now = "true"; }
      const badge = now ? "now" : had ? "you had" : o.smoothest ? "smoothest" : "";
      const bd = h("small", null, badge || "\u00a0");
      bd.style.cssText = "font-size:11px;line-height:1;padding:2px 7px;border-radius:999px;" + (badge ? "border:1px solid var(--ink);color:var(--ink)" : "border:1px solid transparent");
      b.appendChild(bd);
      const svg = onStage(diagram(o.notes, (pc) => famIn(c, pc), (pc) => labelIn(c, pc), true));
      svg.removeAttribute("role"); svg.setAttribute("aria-hidden", "true");   // the button's own label says it all
      svg.style.cssText = "width:100%;max-width:150px;height:auto;display:block";
      b.appendChild(svg);
      const words = posState.had ? o.tag.replace(/^this one/, "the one you had") : o.tag, tag = h("span", null, posText(words));
      tag.style.cssText = "font-size:12.5px;line-height:1.3";
      if (o.also.length) { const al = h("span", null, ` (also ${o.also.join(", ")})`); al.style.color = "var(--gray)"; tag.appendChild(al); }
      b.appendChild(tag);
      const far = p.from === "before" ? (o.moves === 0 ? `stays where ${prevName} is` : `${o.moves} fret${o.moves === 1 ? "" : "s"} from ${prevName}`)
        : p.from === "now" && !o.now ? (o.moves === 0 ? (posState.had ? "where the one you had is" : "where it is now") : `${o.moves} fret${o.moves === 1 ? "" : "s"} from ${posState.had ? "the one you had" : "here"}`) : "";
      if (far) { const f = h("small", null, far); f.style.cssText = "font-size:11.5px;color:var(--gray)"; b.appendChild(f); }
      b.dataset.pos = o.cat; b.dataset.key = k;
      b.setAttribute("aria-label", `${o.cat}: ${words}${o.also.length ? `, also ${o.also.join(", ")}` : ""}. ${far}${now ? ". This is the chord now" : had ? ". The one you had" : ""}`);
      b.addEventListener("click", () => posApply(o));
      return b;
    };
    const panelNow = () => (baseOf(C()).length ? panel : "pos");   // a chord not placed yet has only its positions to choose from
    const renderPos = () => {
      const box = byId("tchPos"), home = byId(posState.quick ? "tchQPosHome" : "tchPosHome");
      if (box.parentNode !== home) home.appendChild(box);
      const show = posState.quick || (page === "neck" && panelNow() === "pos");
      box.style.display = show ? "" : "none";
      byId("tchQuick").style.display = posState.quick ? "" : "none";
      if (posState.had && (posState.had.i !== cur || posState.had.i >= chart.length)) posState.had = null;
      if (!show) return;
      const c = C(), nowKey = placed(c) && !twoOnAString(c) ? posKey(notesOf(c)) : null;
      let p = posList();
      // changed some other way since (a note tapped, a new root): the chord is a new one to find a place for
      if (posState.had && (c.root !== posState.had.chord.root || !p || !p.options.some((o) => posKey(o.notes) === nowKey))) { posState.had = null; p = posList(); }
      const prev = cur > 0 ? chart[cur - 1] : null, prevName = prev ? glyph(symbolOf(prev)) : "";
      byId("tchPosTitle").textContent = `Change position · ${glyph(symbolOf(c))}${!posState.quick && shownAt(cur).L ? ", the original" : ""}`;
      const near = byId("tchPosSort").querySelector('[data-psort="near"]');
      near.textContent = p && p.from === "before" ? `nearest to ${prevName}` : "nearest";
      pressed("tchPosSort", "psort", posState.sort);
      const opts = p ? p.options : [];
      for (const b of byId("tchPosCats").querySelectorAll("button")) {
        const k = b.dataset.pcat, n = k === "all" ? opts.length : opts.filter((o) => o.cat === k).length;
        b.querySelector("span").textContent = String(n);
        b.setAttribute("aria-pressed", String(posState.cat === k)); b.disabled = !n && k !== "all";
      }
      if (posState.cat !== "all" && !opts.some((o) => o.cat === posState.cat)) posState.cat = "all";
      const list = byId("tchPosList"), focused = list.contains(d.activeElement) ? d.activeElement.dataset.key : null;
      const at = {}, whose = `${cur}`, same = list.dataset.for === whose;   // a row keeps its place while you try its positions
      for (const g of list.querySelectorAll("[data-cat]")) at[g.dataset.cat] = g.scrollLeft;
      list.dataset.for = whose; list.textContent = "";
      const hadKey = posState.had ? posKey(notesOf(posState.had.chord)) : null;
      if (!opts.length) { const e = h("p", null, `No other place for ${glyph(symbolOf(c))} inside the reach.`); e.style.cssText = "color:var(--gray);font-size:13px"; list.appendChild(e); }
      for (const cat of CATEGORIES) {
        if (posState.cat !== "all" && posState.cat !== cat) continue;
        const here = opts.filter((o) => o.cat === cat);
        if (!here.length) continue;
        here.sort(posState.sort === "up" ? (a, b) => a.mean - b.mean : (a, b) => a.moves - b.moves || a.mean - b.mean);
        const hd = h("div", null, cat); hd.style.cssText = "font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gray);margin:12px 0 6px";
        const say = h("span", null, ` · ${POS_SAY[cat]}`); say.style.cssText = "text-transform:none;letter-spacing:0"; hd.appendChild(say);
        list.appendChild(hd);
        /* ONE ROW A KIND (v1.27, review item 1): each kind scrolls sideways, so all four are in reach under the neck; a kind
         * chosen by itself lays all of its positions out */
        const row = posState.cat === "all", grid = h("div");
        grid.style.cssText = row ? "display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;-webkit-overflow-scrolling:touch" : "display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px";
        grid.dataset.cat = cat;
        for (const o of here) { const k = posCard(o, c, p, prevName, nowKey, hadKey); if (row) k.style.flex = "0 0 136px"; grid.appendChild(k); }
        list.appendChild(grid);
        if (row && same && at[cat]) grid.scrollLeft = at[cat];
      }
      if (focused) { const f = [...list.querySelectorAll("button")].find((b) => b.dataset.key === focused); if (f) f.focus({ preventScroll: true }); }
      byId("tchPosBack").style.display = posState.had ? "" : "none";
      if (!posState.quick) return;
      // the quick editor's own column: the chord, its diagram, Hear it, its root and character
      const e = entryOf(c), ns = notesOf(c);
      byId("tchQWhich").textContent = `Chord ${cur + 1} of ${chart.length}`;
      byId("tchQName").textContent = glyph(nameOf(c) || triad(c).symbol);
      byId("tchQMode").textContent = e ? `${numeral(e)} — ${glyph(e.mode)} · in ${glyph(e.keyName)}` : "no key yet";
      { const dt = byId("tchQDot"), f = dotOf(c); dt.style.background = f ? FAM_COLOR[f] : "transparent"; dt.style.boxShadow = f === "5" ? "0 0 0 1.5px var(--ink)" : ""; }
      const qp = byId("tchQPrev"), qn = byId("tchQNext");
      qp.textContent = cur > 0 ? `‹ chord ${cur}` : "‹ chord"; qp.disabled = cur === 0;
      qn.textContent = cur < chart.length - 1 ? `chord ${cur + 2} ›` : "chord ›"; qn.disabled = cur >= chart.length - 1;
      const dia = byId("tchQDia"); dia.textContent = "";
      if (ns.length) { const svg = onStage(diagram(ns, (pc) => famIn(c, pc), (pc) => labelIn(c, pc), true)); svg.style.cssText = "width:100%;height:auto;display:block"; svg.setAttribute("aria-label", `${symbolOf(c)}: ` + ns.map((n) => `string ${n.string} ${n.fret === 0 ? "open" : "fret " + n.fret}`).join(", ")); dia.appendChild(svg); }
      else { const m = h("small", null, "not placed yet: pick a position"); m.style.color = "var(--gray)"; dia.appendChild(m); }
      const mine = opts.find((o) => o.now);
      byId("tchQTag").textContent = mine ? posText(mine.tag) : ns.length ? "as you placed it" : "";
      byId("tchQHear").disabled = !ns.length;
      const sr = byId("tchQRoot"); sr.textContent = ""; for (const r of ROOTS) opt(sr, r, glyph(r), pcOf(r) === pcOf(c.root));
      const sc = byId("tchQChar"); fillChars(sc, c);
    };
    const quickOpen = (i) => { cur = i; posState.quick = true; posState.had = null; update(); view.requestAnimationFrame(() => { const q = byId("tchQClose"); if (q && q.focus) q.focus(); }); };
    const quickShut = () => { posState.quick = false; posState.had = null; hush(); update();
      view.requestAnimationFrame(() => { const on = d.querySelector('#tchSheet [data-on="true"]'); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", behavior: "smooth" }); }); };

    /* THE STAFF AND KEYS CARDS (v1.23, Daniel 2026-12-21): after each render the chart is told to them (hub/teacher-view.mjs),
     * every note with the color and role the neck gives it and its name spelled by that role; said only when it changed */
    let saidView = "";
    const sayView = () => {
      const L = running ? runList() : null, snd = L && L.length ? L[step % L.length] : null;
      const chords = chart.map((orig, i) => {
        const { L: lay, list } = shownAt(i);
        return { i, items: list.map((c) => {
          const e = entryOf(c);
          return { name: glyph(lay ? plainOf(c) : symbolOf(c)), key: c.home ? glyph(entryOf(orig).keyName) : e ? glyph(e.keyName) : null, mode: c.scale || (e ? `${glyph(e.mode)} · in ${glyph(e.keyName)}` : null), dot: dotOf(c),
            notes: notesOf(c).map((n) => {
              const pc = mod12(n.midi), label = labelIn(c, pc);
              let spelled; try { spelled = spellByRole(c.root, label, n.midi); } catch (err) { spelled = spellByRole(spell(pc), "R", n.midi); }   // past two accidentals: the note's own plain name
              return { midi: n.midi, fam: famIn(c, pc), label, spelled };
            }) };
        }) };
      });
      const msg = { cur, running, repeat, sounding: snd ? { i: snd.i, j: snd.j } : null, bars: barsOf(), chords };
      const k = JSON.stringify(msg);
      if (k !== saidView) { saidView = k; announce(d, TEACHER_VIEW, msg); }
    };
    listen(d, TEACHER_PICK, (m) => {
      if (!m || !Number.isInteger(m.i) || m.i < 0 || m.i >= chart.length) return;
      sel = null; jumpTo(m.i);
    });
    view.queueMicrotask(() => { saidView = ""; sayView(); });   // the cards mount after this board: tell them the chart once they listen
    const update = () => {
      if (ask) { if (ask.fresh) ask.fresh = false; else ask = null; }
      settle();
      const k = stateKey();
      if (lastKey !== null && k !== lastKey) { past.push(lastSnap); if (past.length > 50) past.shift(); future = []; }
      lastKey = k; lastSnap = snap();
      render(); sayChart(); keepChart();
    };
    /* RETUNE (v1.28): the music stays and the frets follow, as in Multetudes. Every chord keeps its notes on their strings
     * where the hand still holds them, else takes the nearest grip of the same tones (engine/retune.mjs); one that has none
     * is left to place by hand, and the line under the neck says which moved. The tuning is one Undo step. A run of steps
     * (six to DADGAD) starts each time from the chart as you last had it, so stepping back brings that very chart back. */
    let tuneFrom = null;   // { tuning, chart, now }: the chart before the last run of steps, and what the run made of it
    const chartNow = () => JSON.stringify({ chart, tuning });
    const retune = (next) => {
      if (!tuneFrom || tuneFrom.now !== chartNow()) tuneFrom = { tuning, chart: JSON.stringify(chart), now: null };
      const was = tuneFrom; setOpens(was.tuning); chart = JSON.parse(was.chart);
      const from = opens, to = opensOf(next || {}), moved = [], lost = [];
      // each chord's grip, tones and name are read in the tuning it was placed in, before any of them is written again
      const read = chart.map((c) => ({ notes: baseOf(c).map((n) => ({ string: n.string, fret: n.fret })), sym: placed(c) ? bareSym(c) : null, name: placed(c) ? asOf(c) || nameOf(c) : null }));
      setOpens(next);
      chart.forEach((c, i) => {
        const { notes, sym, name } = read[i];
        if (!notes.length) {   // only a tapped note so far: it stays at its pitch, or the tap is taken again
          if (c.anchor) { const a = refret(c.anchor, from, to); if (a) c.anchor = a; else Object.assign(c, { anchor: null, set: null }); }
          return;
        }
        const r = retuneChord({ notes, added: c.added }, from, to, { stretch });
        if (r && r.how === "same") {   // its own strings did not move; a faint note taken out of it may sit on one that did
          if (outOf(c).length) c.out = outOf(c).map((n) => refret(n, from, to)).filter(Boolean);
          return;
        }
        if (!r) { Object.assign(c, { anchor: null, set: null, notes: null, added: [], aim: sym || null, ...(sym ? { pick: true } : {}), sub: null, subOn: true, built: false }); delete c.out; delete c.as; lost.push(i + 1); return; }
        const outs = r.how === "kept" ? outOf(c).map((n) => refret(n, from, to)).filter(Boolean) : [];
        Object.assign(c, { anchor: null, set: null, notes: r.notes, added: r.added });
        if (outs.length) c.out = outs; else delete c.out;
        delete c.as;
        if (name && nameOf(c) !== name && bare(name) === name) c.as = { sym: name, at: gripKey(notesOf(c)) };   // a grip that leaves its 5 out keeps the chord it is
        if (c.key && !entryOf(c)) c.key = null;
        if (r.how === "moved") { c.built = false; moved.push(i + 1); }
      });
      const which = (l) => `Chord${l.length > 1 ? "s" : ""} ${l.length > 6 ? `${l.slice(0, 5).join(", ")} and ${l.length - 5} more` : l.join(", ").replace(/, (\d+)$/, " and $1")}`;
      note = [moved.length ? `${which(moved)} moved to the nearest grip of the same notes: the old one is out of the hand's reach in this tuning.` : "",
        lost.length ? `${which(lost)} ${lost.length > 1 ? "have" : "has"} no grip in reach here: place ${lost.length > 1 ? "them" : "it"} by hand, or Undo.` : ""].filter(Boolean).join(" ");
      preview = null; ask = null; posState.had = null; hush(); update();
      was.now = chartNow();
    };
    const paintTuning = tuningEditor(d, byId, { get: () => tuning, set: retune });
    const restoreSnap = (x) => {
      chart = x.chart; cur = Math.min(x.cur, chart.length - 1); stretch = x.stretch; grow = !!x.grow; setOpens(x.tuning);
      lastKey = stateKey(); lastSnap = snap(); preview = null; note = ""; ask = null;
      hush(); render(); sayChart(); keepChart();
    };
    const undo = () => { if (!past.length) return; future.push(lastSnap); restoreSnap(past.pop()); };
    const redo = () => { if (!future.length) return; past.push(lastSnap); restoreSnap(future.pop()); };
    const chooseKey = (k) => { C().key = { tonic: k.tonic, scale: k.scale }; C().guess = false; update(); };

    /* ---------------- sound ---------------- */
    let timers = [];
    const hush = () => { timers.forEach((t) => view.clearTimeout(t)); timers = []; };
    const later = (ms, fn) => timers.push(view.setTimeout(fn, ms));
    const soundChord = (t0 = 0, c = C()) => {
      const ns = notesOf(c); if (!ns.length) return 0;
      announce(d, MIXER, { on: true });
      const arp = twoOnAString(c), gap = arp ? 260 : 28;
      ns.forEach((n, i) => later(t0 + i * gap, () => announce(d, NOTE, { midi: n.midi, dur: arp ? 0.9 : 1.6 })));
      return t0 + (ns.length - 1) * gap + (arp ? 700 : 1100);
    };
    /** chords one after another, each strummed */
    const playChain = (list) => { hush(); let t = 0; for (const x of list) t = soundChord(t, x) + 250; };
    /** the chord, then its mode from the chord's root, up an octave — or, while a stand-in is on, the stand-in's chords */
    const playAll = () => {
      const { L } = shownAt(cur);
      if (L) { playChain(L.chords); return; }
      hush();
      const c = C(), t = soundChord(0), e = entryOf(c), ns = notesOf(c);
      if (!e || !ns.length) return;
      if (!playScale) return;
      const from = scaleFrom === "key" ? e.pcs[0] : pcOf(c.root), low = ns[0].midi, r0 = low - mod12(low - from);
      const ivs = scaleFrom === "key" ? e.keyIvs : e.modeIvs;   // the key-finder's own steps, from the tonic or from the chord root
      [...ivs, 12].forEach((iv, i) => later(t + i * 230, () => announce(d, NOTE, { midi: r0 + iv, dur: 0.5 })));
    };

    /* PLAY THE CHART (Daniel 2026-12-20: "Do we have a way to play the chart"): every chord in order, a bar each, on the
     * family's clock — Play asks the metronome to run (CLOCK, owner "transport") and each bar of BEATs moves one chord,
     * as Collections' walk does. A stand-in that is on plays in place of its chord, a bar for each of its chords. The card
     * and the neck follow; the chart loops until Stop, and a stop from the metronome stops it too. */
    let running = false, spent = 0, step = 0, bpm = 120, lastShown = null;
    const runList = () => chart.flatMap((c, i) => {
      if (!placed(c)) return [];
      const { k, n } = posOf(i), mine = share(k, n, meter), list = shownAt(i).list;
      // a stand-in shares its chord's beats among its own chords (a whole bar each when its chord has the bar alone)
      return list.map((x, j) => ({ i, j, x, beats: n === 1 && !x.scale ? meter : Math.max(1, share(j, list.length, mine)) }));
    });
    const soundBar = () => {
      const L = runList(); if (!L.length) { stopRun(); return; }
      step = step % L.length;
      const { i, x } = L[step];
      // the chord sounds first, then the page is drawn: drawing takes a tenth of a second and would drag behind the click
      for (const n of notesOf(x)) announce(d, NOTE, { midi: n.midi, dur: L[step].beats * 60 / bpm * 0.95 });
      if (cur !== i) { cur = i; preview = null; update(); } else render();   // the neck, the sheet, the staff and the keys follow a stand-in's chords too
    };
    /* ▶ grays while the chart runs, as the family's mini does; ⏹ stops it (v1.17) */
    const showRun = () => {
      for (const b of [byId("tchRun"), byId("tchChartMini").querySelector('[data-tr="run"]')]) { b.setAttribute("aria-pressed", String(running)); b.style.color = running ? "var(--gray)" : ""; }
    };
    const startRun = () => {
      if (!runList().length) return;
      // from the chord you are on, as the family's ▶ plays from the chord you stepped to while stopped
      hush(); running = true; spent = 0; step = Math.max(0, runList().findIndex((r) => r.i >= cur)); lastShown = null; showRun();
      announce(d, MIXER, { on: true });
      soundBar();   // the first chord sounds NOW, seated before the clock (the family's 260902 lesson)
      announce(d, CLOCK, { run: true, owner: "transport" });
    };
    /** THE ONE WAY TO GO TO A CHORD (v1.24, Daniel 2026-12-21: "In Multi clicking a chord even when playing the loop moves to
     *  that chord and sound that chord"): stopped, it shows and sounds the chord; running, the chart jumps there and plays on */
    const jumpTo = (i) => {
      preview = null;
      const L = running ? runList() : [], at = L.findIndex((r) => r.i === i);
      if (running && at >= 0) { hush(); step = at; spent = 0; cur = i; soundBar(); update(); return; }
      cur = i; update(); soundChord();
    };
    /* 🔁 REPEAT THE CURRENT BAR (v1.24, as Multetudes' transport has it): the run goes back to the bar's first chord */
    let repeat = false;
    const showRepeat = () => { for (const b of d.querySelectorAll('[data-tr="repeat"]')) { b.setAttribute("aria-pressed", String(repeat)); b.style.background = repeat ? "var(--ink)" : ""; b.style.color = repeat ? "var(--card)" : ""; b.style.borderColor = repeat ? "var(--ink)" : ""; } };
    const toggleRepeat = () => { repeat = !repeat; showRepeat(); sayView(); };
    const stopRun = () => { if (!running) return; running = false; lastShown = null; showRun(); render(); announce(d, CLOCK, { run: false, owner: "transport" }); };
    let pulseT = null;
    listen(d, BEAT, (ev) => {
      if (ev && !ev.sub) {   // the click's pulse beside "metronome", as Multetudes' clock view flashes it (ink, never a degree color)
        const p = byId("tchPulse"); p.style.background = "var(--ink)";
        if (pulseT) view.clearTimeout(pulseT); pulseT = view.setTimeout(() => { p.style.background = ""; }, 70);
      }
      if (!running || !ev || ev.sub) return;
      spent += 1;
      const L = runList(), now = L.length ? L[step % L.length].beats : meter;
      if (spent <= now) { const bb = byId("tchBeatBar"); if (bb) bb.style.width = `${Math.round((100 * spent) / now)}%`; return; }
      spent = 1;
      if (repeat && L.length) {
        const { bar } = posOf(L[step % L.length].i), nx = L[(step + 1) % L.length];
        if (posOf(nx.i).bar !== bar || (step + 1) % L.length === 0) { step = L.findIndex((r) => posOf(r.i).bar === bar); soundBar(); return; }
      }
      step += 1; soundBar();
    });
    listen(d, CLOCK_STATE, (m) => {
      if (!m) return;
      if (typeof m.meter === "number") meter = m.meter;
      if (typeof m.bpm === "number") { bpm = m.bpm; byId("tchBpm").value = m.bpm; }
      if (typeof m.click === "boolean") byId("tchClick").checked = m.click;   // the header's two second views paint what the clock echoes
      if (m.running === false && running) { running = false; lastShown = null; showRun(); render(); }
    });

    /* ---------------- taps ---------------- */
    byId("tchNeck").addEventListener("click", (ev) => {
      const gEl = ev.target.closest && ev.target.closest("[data-tap]");
      if (!gEl) return;
      const c = C(), s = Number(gEl.dataset.str), f = Number(gEl.dataset.fret), kind = gEl.dataset.tap;
      if (kind === "anchor" && c.pick && c.aim) {   // a seventh asked for by name (v1.27): its most compact grip through that note
        const list = (posList() || { options: [] }).options.filter((o) => o.cat !== "Fuller" && o.notes.some((n) => n.string === s && n.fret === f));
        const span = (o) => { const fr = o.notes.map((n) => n.fret); return Math.max(...fr) - Math.min(...fr); };
        const g0 = list.sort((a, b) => b.notes.length - a.notes.length || span(a) - span(b))[0];
        if (!g0) { note = `No grip of ${glyph(c.aim)} within reach through string ${s}, fret ${f}. Tap another lit note, or choose one under Position.`; render(); return; }
        place(c, c.aim, g0.notes); note = "";
      } else if (kind === "anchor") {
        Object.assign(c, { anchor: { string: s, fret: f }, set: null, notes: null, added: [], key: null, colour: "key", sub: null, subOn: true }); delete c.written; delete c.out; note = "";
        const g0 = compact(grips(c));
        if (g0) c.set = [...g0.set];   // the most compact grip at once (Daniel 2026-12-20: a tap that waits feels dead); the others stay listed to switch
      } else if (kind === "add") c.added.push({ string: s, fret: f });
      else if (kind === "remove") c.added = c.added.filter((a) => !(a.string === s && a.fret === f));
      else if (kind === "drop") dropNote(c, s, f);
      else if (kind === "back") backNote(c, s, f);
      if (kind === "add" || kind === "remove") { const before = plainOf(c); delete c.sym; if (c.written) recentre(c, c.written); if (plainOf(c) !== before) pulse = true; }
      announce(d, MIXER, { on: true });
      announce(d, NOTE, { midi: opens[s] + f });
      update();
    });
    byId("tchNeck").addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("[data-tap]")) { ev.preventDefault(); ev.target.closest("[data-tap]").dispatchEvent(new view.MouseEvent("click", { bubbles: true })); }
    });
    /** the grip with the smallest span of frets (the engine's order breaks a tie) */
    const compact = (list) => list.reduce((best, g) => {
      const sp = (x) => { const fr = x.notes.map((n) => n.fret); return Math.max(...fr) - Math.min(...fr); };
      return !best || sp(g) < sp(best) ? g : best;
    }, null);
    /** A ROOT OR CHARACTER CHANGE KEEPS THE CHORD'S DESIGN (Daniel 2026-12-20: F to G♭ "should just replace the tonal
     *  center"). The design is the strings and each note's degree (the relative-state rule); the frets are derived again.
     *  A new root moves every note by the interval, nearest way (an octave over when that leaves the neck), so the grip,
     *  its strings and each added note's degree are kept. A new character voice-leads the chord's own notes on the same
     *  strings to the nearest notes of the new triad. The key is kept while it still holds the chord, else it moves
     *  with the root (the numeral stays). Nothing that derives: the chord is placed again by hand, and the page says why. */
    let shifted = 0;   // the half steps the last root change moved the notes (signed)
    const recast = (c, was, { by = null, keyMoves = false } = {}) => {
      const keep = { key: c.key, added: c.added };
      if (!placed(was)) return false;
      const ok = (f) => f >= 0 && f <= NFRETS;
      if (pcOf(c.root) !== pcOf(was.root)) {
        const iv = mod12(pcOf(c.root) - pcOf(was.root)), steps = by != null ? [by, by > 0 ? by - 12 : by + 12] : iv > 6 ? [iv - 12, iv] : [iv, iv - 12];
        const all = [...(was.anchor ? [was.anchor] : []), ...(was.notes || []), ...was.added, ...outOf(was)];
        const d = steps.find((x) => all.every((n) => ok(n.fret + x)));
        if (d == null) return false;
        shifted = d;
        const mv = (n) => ({ ...n, fret: n.fret + d });
        Object.assign(c, { anchor: was.anchor ? mv(was.anchor) : null, set: was.set, notes: was.notes ? was.notes.map(mv) : null, added: was.added.map(mv) });
        if (was.out) c.out = was.out.map(mv);
        if (c.set && !grip(c)) return false;
        if (keep.key) {
          const k = keep.key, held = keysOf(c).find((x) => x.tonic === k.tonic && x.scale === k.scale);
          const moved = ROOTS.find((r) => pcOf(r) === mod12(pcOf(k.tonic) + d)), there = moved && keysOf(c).find((x) => pcOf(x.tonic) === pcOf(moved) && x.scale === k.scale);
          c.key = held && !keyMoves ? keep.key : there ? { tonic: there.tonic, scale: there.scale } : null;
        }
        return true;
      }
      // a new character: each tone of the old triad moves on its string to the same tone of the new one (the 3rd to the
      // 3rd, the 5th to the 5th, the nearest way); the root and every other note (a 7th, an added note) stay put
      const was3 = triad(was).pcs.map(mod12), now3 = triad(c).pcs.map(mod12);
      const mv = (n) => { const i = was3.indexOf(mod12(opens[n.string] + n.fret)); if (i < 1) return { ...n };
        let dd = mod12(now3[i] - was3[i]); if (dd > 6) dd -= 12; return { ...n, fret: n.fret + dd }; };
      const base = baseOf(was).map((n) => mv({ string: n.string, fret: n.fret }));
      if (!base.every((n) => ok(n.fret))) return false;
      if (was.anchor) {   // a grip stays a grip on the same strings when the engine has it there; else its notes stand as placed
        const a = base.find((n) => n.string === was.anchor.string);
        Object.assign(c, { anchor: a, set: was.set, notes: null });
        const g = grip(c);
        if (!g || g.notes.map((n) => `${n.string}/${n.fret}`).sort().join() !== base.map((n) => `${n.string}/${n.fret}`).sort().join())
          Object.assign(c, { anchor: null, set: null, notes: base });
      } else Object.assign(c, { notes: base });
      const nowHeld = keep.key && keysOf(c).find((x) => x.tonic === keep.key.tonic && x.scale === keep.key.scale);
      c.key = nowHeld ? keep.key : null;
      return true;
    };
    const change = (field, value) => {
      if (field === "root" && !placed(C()) && C().pick && C().aim) { const c = C(), x = suffixOf(c); c.root = value; c.aim = value + x; note = ""; update(); return; }   // a seventh not placed yet keeps its character
      const c = C(), was = { ...c, added: c.added.map((a) => ({ ...a })) };
      c[field] = value;
      Object.assign(c, { sub: null, subOn: true, aim: null }); delete c.sym; delete c.written;   // the name is read back from the notes again
      if (recast(c, was)) {
        note = ""; preview = null;
        ask = { i: cur, field, was: JSON.parse(JSON.stringify(was)), d: field === "root" ? shifted : null, fresh: true };
        update(); soundChord(); return;
      }
      const what = glyph(triad(c).symbol);
      restart();
      if (placed(was)) { note = `${what} has no grip in reach on those strings, so it is placed again by hand.`; render(); }
    };
    /** notes placed as the chord they were asked for: the name kept with them while they stand (asOf), when the read-back differs */
    const place = (c, sym, notes) => {
      Object.assign(c, { anchor: null, set: null, notes: notes.map((n) => ({ string: n.string, fret: n.fret })), added: [], aim: null, character: characterOf(sym) });
      delete c.out; delete c.written; delete c.sym; delete c.pick; delete c.as;
      if (bare(nameOf(c) || "") !== sym) c.as = { sym, at: gripKey(c.notes) };
      if (c.key && !keysOf(c).some((k) => k.tonic === c.key.tonic && k.scale === c.key.scale)) c.key = null;
    };
    /** THE CHARACTER MENU (v1.27, review item 7): a triad to a triad keeps the road above (change). To or from a seventh, each
     *  tone moves on its own string to the same tone of the new chord (the 3rd to the 3rd, the 7th to the 7th), a triad lets
     *  the 7th go; where a tone is missing, or the hand could not hold it, the nearest place for the new chord is taken */
    const chooseCharacter = (id) => {
      const c = C(), q = [...CHARACTERS, ...SEVENTHS].find((x) => x.id === id), from = qualityOf(c); if (!q) return;
      if (!SEVENTHS.includes(q) && !SEVENTHS.includes(from)) { change("character", id); return; }
      const sym = c.root + q.suffix;
      if (!placed(c)) {
        Object.assign(c, { character: characterOf(sym), anchor: null, set: null, aim: SEVENTHS.includes(q) ? sym : null });
        if (c.aim) c.pick = true; else delete c.pick;
        note = ""; update(); return;
      }
      const was = JSON.parse(JSON.stringify(c)), ns = notesOf(c), now = parseChord(sym).pcs.map(mod12);
      const old = from ? parseChord(c.root + from.suffix).pcs.map(mod12) : null;
      let made = null;
      if (old && !twoOnAString(c)) {
        made = ns.flatMap((n) => {
          const i = old.indexOf(mod12(n.midi)); if (i < 0) return [{ string: n.string, fret: -1 }];
          if (i >= now.length) return [];
          let dd = mod12(now[i] - old[i]); if (dd > 6) dd -= 12; return [{ string: n.string, fret: n.fret + dd }];
        });
        const got = new Set(made.map((n) => mod12(opens[n.string] + n.fret))), fr = made.map((n) => n.fret).filter((x) => x > 0);
        const whole = now.every((p, i) => got.has(p) || (i === 2 && now.length === 4 && !ns.some((n) => old.indexOf(mod12(n.midi)) === 2)));   // a shell stays a shell
        if (!whole || made.length < 3 || !made.every((n) => n.fret >= 0 && n.fret <= NFRETS) || (fr.length && Math.max(...fr) - Math.min(...fr) > (stretch ? 4 : 3))) made = null;
      }
      if (!made) {
        const at0 = ns.map((n) => ({ string: n.string, fret: n.fret })), strings = new Set(at0.map((n) => n.string));
        const mean = (l) => l.reduce((t, n) => t + n.fret, 0) / l.length, share = (o) => o.notes.filter((n) => strings.has(n.string)).length;
        const list = positionsFor(sym, { stretch, opens }).options.filter((o) => o.cat !== "Fuller" && o.notes.length >= Math.min(4, now.length));
        list.sort((a, b) => Math.round(Math.abs(mean(a.notes) - mean(at0))) - Math.round(Math.abs(mean(b.notes) - mean(at0))) || share(b) - share(a));
        if (!list.length) { note = `${glyph(sym)} has no grip in reach.`; render(); return; }
        made = list[0].notes;
      }
      Object.assign(c, { sub: null, subOn: true });
      place(c, sym, made); note = ""; preview = null; pulse = true;
      ask = { i: cur, field: "character", was, d: null, fresh: true };
      update(); soundChord();
    };
    /* THE ASK AFTER A CHANGE (Daniel 2026-12-20; a quiet bar, never a pop-up): a new root moved only this chord, and the
     * bar under its name offers the other two readings. Ignoring it is "Just this chord"; it goes at the next change. */
    /** the chord as it was, with the changed chord laid over it as a stand-in — or null when it does not voice-lead */
    const asStandIn = (a) => {
      const now = chart[a.i], sym = placed(now) ? nameOf(now) : null;
      if (!sym) return null;
      const back = { ...JSON.parse(JSON.stringify(a.was)), sub: { family: YOURS, chord: sym }, subOn: true };
      const keepC = chart[a.i]; chart[a.i] = back;
      const L = layerOf(a.i); chart[a.i] = keepC;
      return L ? back : null;
    };
    const moveAll = (a) => {
      const missed = [];
      chart.forEach((cj, j) => {
        if (j === a.i) { if (a.was.key) { const there = keysOf(cj).find((x) => pcOf(x.tonic) === mod12(pcOf(a.was.key.tonic) + a.d) && x.scale === a.was.key.scale); cj.key = there ? { tonic: there.tonic, scale: there.scale } : null; } return; }
        const wj = JSON.parse(JSON.stringify(cj));
        cj.root = ROOTS.find((r) => pcOf(r) === mod12(pcOf(cj.root) + a.d));
        cj.aim = null; delete cj.sym;
        if (!placed(wj)) return;
        if (!recast(cj, wj, { by: a.d, keyMoves: true })) {
          Object.assign(cj, { anchor: null, set: null, notes: null, added: [], key: null, sub: null, subOn: true }); delete cj.out; missed.push(j + 1);
        }
      });
      note = missed.length ? `Chord${missed.length > 1 ? "s" : ""} ${missed.join(", ")} would leave the neck, so ${missed.length > 1 ? "they are" : "it is"} placed again by hand.` : "";
    };
    let pulse = false;   // the name gives one short pulse when the kind of chord changes (no message: visual restraint)
    /** TAKE A CHORD NOTE OUT (Daniel 2026-12-20): any note of the grip, the root too. The chord keeps its notes as placed;
     *  without its root it is heard again from the notes left (the read-back with the shortest name, the bass first on a
     *  tie), and the written chord is kept to say "Fmaj7 without its root". The root brought back re-centres it there. */
    const dropNote = (c, s, f) => {
      const before = plainOf(c);
      if (notesOf(c).length <= 2) { note = "A chord keeps at least two notes."; return; }
      const base = baseOf(c).filter((n) => !(n.string === s && n.fret === f)).map((n) => ({ string: n.string, fret: n.fret }));
      const written = c.written || before;
      const out = [...outOf(c).filter((n) => !(n.string === s && n.fret === f)), { string: s, fret: f }];
      if (!base.length) {   // the last note it was placed with: the notes tapped in are the chord now, one to a string
        const on = c.added.filter((a, i) => c.added.findIndex((b) => b.string === a.string) === i);
        base.push(...on.map((a) => ({ string: a.string, fret: a.fret }))); c.added = c.added.filter((a) => !on.includes(a));
      }
      Object.assign(c, { anchor: null, set: null, notes: base, aim: null, out }); delete c.sym;
      recentre(c, written);
      if (plainOf(c) !== before) pulse = true;
    };
    /** a note taken out, tapped again: back in the chord where it was, and the chord heard again from its notes */
    const backNote = (c, s, f) => {
      const before = plainOf(c);
      const base = baseOf(c).filter((n) => n.string !== s).map((n) => ({ string: n.string, fret: n.fret }));
      const swapped = baseOf(c).filter((n) => n.string === s).map((n) => ({ string: n.string, fret: n.fret }));
      const out = [...outOf(c).filter((n) => !(n.string === s && n.fret === f)), ...swapped];
      Object.assign(c, { anchor: null, set: null, notes: [...base, { string: s, fret: f }], aim: null, added: c.added.filter((a) => !(a.string === s && a.fret === f)) }); delete c.sym;
      if (out.length) c.out = out; else delete c.out;
      recentre(c, c.written || before);
      if (plainOf(c) !== before) pulse = true;
    };
    /** the chord's centre, from its notes: kept while its root sounds, else the best reading of what is left */
    const recentre = (c, written) => {
      const pcs = pcsOf(c), ns = notesOf(c);
      if (written && pcs.includes(pcOf(parseChord(bare(written)).root.name))) {   // the written root is back: the written chord
        const w = parseChord(bare(written)); c.root = spell(w.root.pc); c.character = characterOf(bare(written)); delete c.written;
      } else if (!pcs.includes(pcOf(c.root))) {
        const bass = mod12(ns[0].midi), picks = [];
        for (const p of pcs) { try { const nm = nameStack(spell(p), pcs, bass); if (nm) picks.push({ p, nm }); } catch (err) { /* no reading from here */ } }
        picks.sort((a, b) => bare(a.nm).length - bare(b.nm).length || (b.p === bass) - (a.p === bass));
        const pk = picks[0] || { p: bass, nm: null };
        c.root = spell(pk.p); c.character = pk.nm ? characterOf(bare(pk.nm)) : "maj"; c.written = written;
      }
      if (c.key && !keysOf(c).some((k) => k.tonic === c.key.tonic && k.scale === c.key.scale)) c.key = null;
    };
    const restart = () => { delete C().written; delete C().out; delete C().pick; C().aim = null; Object.assign(C(), { anchor: null, set: null, notes: null, added: [], key: null, colour: "key", sub: null, subOn: true }); note = ""; preview = null; update(); };
    byId("tchRoot").addEventListener("change", (ev) => change("root", ev.target.value));
    byId("tchChar").addEventListener("change", (ev) => chooseCharacter(ev.target.value));
    byId("tchJoin").addEventListener("change", (ev) => { if (ev.target.checked) C().join = true; else delete C().join; update(); });
    byId("tchGrow").addEventListener("change", (ev) => { grow = ev.target.checked; update(); });
    byId("tchStretch").addEventListener("change", (ev) => {
      stretch = ev.target.checked;
      for (const c of chart) if (c.set && !grip(c)) { Object.assign(c, { set: null, added: [], key: null }); delete c.out; }   // a stretch grip, with the stretch turned off
      update();
    });
    byId("tchReset").addEventListener("click", restart);
    byId("tchUndo").addEventListener("click", undo);
    byId("tchRedo").addEventListener("click", redo);
    d.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && pre.open) { pre.open = false; hearStop(); update(); return; }
      if (ev.key === "Escape" && posState.quick) { quickShut(); return; }
      if (ev.key === "Escape" && (sel || selMode) && !(ev.target && ev.target.closest && ev.target.closest("input, textarea, select"))) { sel = null; selPending = false; spanPanel = null; update(); return; }
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
      const k = (ev.key || "").toLowerCase(), t = ev.target;
      if (k !== "z" && k !== "y") return;
      if (t && t.closest && t.closest("input, textarea, select, [contenteditable]")) return;   // a text box keeps its own undo
      const back = k === "z" && !ev.shiftKey;
      if (back ? !past.length : !future.length) return;
      ev.preventDefault();
      if (back) undo(); else redo();
    });
    d.addEventListener("pointerup", () => { dragFrom = null; });
    byId("tchSelect").addEventListener("click", () => { selMode = !selMode; selPending = false; if (!selMode) sel = null; spanPanel = null; update(); });
    for (const b of byId("tchSpan").querySelectorAll("button")) b.addEventListener("click", () => {
      const a = b.dataset.span, r = selRange(); if (!r) return;
      if (a === "subs" || a === "simp") { spanPanel = spanPanel === a ? null : a; render(); }
      else if (a === "lead") leadSpan();
      else if (a === "play") playChain(spanIdx().map((i) => chart[i]));
      else if (a === "save") download(`${spanIdx().map((i) => symbolOf(chart[i])).slice(0, 4).join("-").replace(/[^A-Za-z0-9#-]+/g, "_")}-${stamp()}.atchart.md`, fileText());
      else if (a === "journal") { sayChart(); const fb = byId("focusBtn"); if (fb) fb.click(); }
      else if (a === "clear") { sel = null; selPending = false; spanPanel = null; update(); }
    });
    /** Delete takes out the chord you are on, or the whole span when one is selected (v1.26); Undo brings it back */
    const removeSpan = () => {
      const r = selRange(); if (!r) return;
      const n = r[1] - r[0] + 1; if (n >= chart.length) { askWipe("clear"); return; }
      if (!(r[0] > 0 && chart[r[0]].join) && chart[r[1] + 1] && chart[r[1] + 1].join) delete chart[r[1] + 1].join;
      chart.splice(r[0], n); if (chart[0]) delete chart[0].join;
      sel = null; selPending = false; spanPanel = null; preview = null;
      note = `Removed ${n === 1 ? "one chord" : `${n} chords`}. Undo (Ctrl+Z) brings ${n === 1 ? "it" : "them"} back.`; cur = Math.min(r[0], chart.length - 1); update();
    };
    /* THE KEYS (v1.26): Space plays and stops the chart, ← → step through its chords, Delete takes one out. A box you type or
     * choose in keeps its own keys; so does a button reached with Tab (Space presses it). A button last pressed with the
     * mouse gives Space back to the chart. Not under a panel that covers the page, and not in a Focus journal. */
    let byMouse = true;
    d.addEventListener("pointerdown", () => { byMouse = true; }, true);
    d.addEventListener("keydown", (ev) => { if (ev.key === "Tab") byMouse = false; }, true);
    d.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || ev.defaultPrevented) return;
      const t = ev.target && ev.target.closest ? ev.target : d.body;
      if (t.closest('input:not([type="checkbox"]), textarea, select, [contenteditable]') || pre.open || sure || d.getElementById("focusGuest")) return;
      const k = ev.key;
      if (k === "ArrowLeft" || k === "ArrowRight") {
        if (t.closest('[role="region"][tabindex]')) return;   // the keyboard strip scrolls with them
        ev.preventDefault();
        if (posState.quick) byId(k === "ArrowLeft" ? "tchQPrev" : "tchQNext").click(); else stepBy(k === "ArrowLeft" ? -1 : 1);
      } else if (posState.quick) return;
      else if (k === " ") {
        if (!byMouse && t.closest('button, a, input, [role="button"], summary')) return;
        ev.preventDefault(); if (!ev.repeat) { if (running) stopRun(); else startRun(); }
      } else if (k === "Delete" || k === "Backspace") {
        ev.preventDefault(); if (selRange()) removeSpan(); else byId("tchRemove").click();
      }
    });
    byId("tchRemove").addEventListener("click", () => { if (chart.length < 2) return; const gone = glyph(symbolOf(C()));
      if (!(cur > 0 && C().join) && chart[cur + 1] && chart[cur + 1].join) delete chart[cur + 1].join;   // the bar it started stays a bar
      chart.splice(cur, 1); if (chart[0]) delete chart[0].join;
      note = `Removed ${gone}. Undo (Ctrl+Z) brings it back.`; cur = Math.min(cur, chart.length - 1); preview = null; update(); });
    byId("tchPlay").addEventListener("click", playAll);
    /* ⏮ ⏭ wrap round the chart, as Multetudes' do (v1.24) */
    const stepBy = (k) => { const n = chart.length; sel = null; jumpTo((((cur + k) % n) + n) % n); };
    byId("tchPrevC").addEventListener("click", () => stepBy(-1));
    /* the Chart view's transport: the same four, so the sheet plays and steps without the neck (v1.17) */
    byId("tchChartMini").addEventListener("click", (ev) => {
      const t = ev.target.closest && ev.target.closest("[data-tr]"); if (!t) return;
      const r = t.dataset.tr;
      if (r === "prev") stepBy(-1); else if (r === "next") stepBy(1); else if (r === "stop") stopRun(); else if (r === "run") (running ? stopRun() : startRun()); else if (r === "repeat") toggleRepeat();
    });
    byId("tchStop").addEventListener("click", () => stopRun());
    byId("tchRepeat").addEventListener("click", toggleRepeat);
    listen(d, TEACHER_TR, (m) => {   // the staff's and keys' transport (v1.24): the same five, answered here
      const r = m && m.do;
      if (r === "prev") stepBy(-1); else if (r === "next") stepBy(1); else if (r === "stop") stopRun(); else if (r === "run") (running ? stopRun() : startRun()); else if (r === "repeat") toggleRepeat();
    });
    byId("tchBpm").addEventListener("change", (ev) => { const v = ev.target.value === "" ? NaN : +ev.target.value; if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v }); else ev.target.value = bpm; });
    byId("tchClick").addEventListener("change", (ev) => announce(d, CLOCK, { click: ev.target.checked }));
    byId("tchNextC").addEventListener("click", () => {
      stepBy(1);
    });
    byId("tchPlayMore").addEventListener("click", () => { playOpen = !playOpen; render(); });
    byId("tchFileBtn").addEventListener("click", () => { fileOpen = !fileOpen; render(); if (fileOpen) byId("tchImportBtn").focus(); });
    /* More ▾ is a menu: a choice, a click outside it or Esc closes it (v1.25) */
    byId("tchFileMenu").addEventListener("click", (ev) => { if (ev.target.closest && ev.target.closest("button")) { fileOpen = false; render(); } });
    d.addEventListener("click", (ev) => { if (fileOpen && !byId("tchBarR").contains(ev.target)) { fileOpen = false; render(); } });
    byId("tchBarR").addEventListener("keydown", (ev) => { if (ev.key === "Escape" && fileOpen) { fileOpen = false; render(); byId("tchFileBtn").focus(); } });
    /* CHORD ▾ (v1.27): a choice, a click outside it or Esc closes it; a tick leaves it open. It opens inside the page */
    byId("tchChordBtn").addEventListener("click", () => {
      chordOpen = !chordOpen; render(); if (!chordOpen) return;
      const m = byId("tchChordMenu"), room = d.documentElement.clientWidth - 12 - byId("tchChordR").getBoundingClientRect().left - m.offsetWidth;
      m.style.left = `${Math.min(0, room)}px`;
      const f = m.querySelector("button:not(:disabled)"); if (f) f.focus();
    });
    byId("tchChordMenu").addEventListener("click", (ev) => { if (ev.target.closest && ev.target.closest("button")) { chordOpen = false; render(); } });
    d.addEventListener("click", (ev) => { if (chordOpen && !byId("tchChordR").contains(ev.target)) { chordOpen = false; render(); } });
    byId("tchChordR").addEventListener("keydown", (ev) => { if (ev.key === "Escape" && chordOpen) { chordOpen = false; render(); byId("tchChordBtn").focus(); } });
    byId("tchDup").addEventListener("click", () => { const c = JSON.parse(JSON.stringify(C())); c.built = false; insert(c); });
    /** two neighbours trade places; the bars stay as they were (the join belongs to the place, not the chord) */
    const trade = (i) => {
      const a = chart[i], b = chart[i + 1], ja = a.join, jb = b.join; if (!a || !b) return;
      chart[i] = b; chart[i + 1] = a;
      for (const [x, j] of [[b, ja], [a, jb]]) { if (j) x.join = true; else delete x.join; x.built = false; }
    };
    byId("tchEarlier").addEventListener("click", () => { if (cur < 1) return; trade(cur - 1); cur -= 1; note = ""; preview = null; update(); });
    byId("tchLater").addEventListener("click", () => { if (cur >= chart.length - 1) return; trade(cur); cur += 1; note = ""; preview = null; update(); });
    byId("tchRun").addEventListener("click", () => (running ? stopRun() : startRun()));
    byId("tchAdd").addEventListener("click", addNext);
    for (const b of byId("tchAsk").querySelectorAll("button")) b.addEventListener("click", () => {
      const a = ask; ask = null; if (!a) return;
      if (b.dataset.ask === "all") { moveAll(a); update(); playChain(chart.filter(placed)); return; }
      if (b.dataset.ask === "sub") { const back = asStandIn(a); if (back) { chart[a.i] = back; note = ""; } update(); playAll(); return; }
      update();
    });
    for (const b of byId("tchPlayOpts").querySelectorAll("button[data-pscale]")) b.addEventListener("click", () => { playScale = b.dataset.pscale === "true"; update(); });
    byId("tchThenScale").addEventListener("change", (ev) => { playScale = ev.target.checked; update(); });
    for (const b of byId("tchPlayOpts").querySelectorAll("button[data-pfrom]")) b.addEventListener("click", () => { scaleFrom = b.dataset.pfrom; update(); });
    for (const b of byId("tchSubOn").querySelectorAll("[data-subon]")) b.addEventListener("click", () => { C().subOn = b.dataset.subon === "true"; update(); });
    for (const b of byId("tchBehind").querySelectorAll("button")) b.addEventListener("click", () => { behind = Number(b.dataset.behind); update(); });
    // the walk's own settings: they change the one that plays here, and are how the next one starts out
    byId("tchSixth").querySelectorAll(".tchSixthDo button").forEach((b) => b.addEventListener("click", () => {
      const own = C().sub && C().sub.family === HARRIS ? C().sub : null, D = b.dataset;
      if (D.sixall) {
        if (D.sixall === "on") harrisAll(own ? own.n : sixth.n);
        else { chart.forEach((x) => { if (x.sub && x.sub.family === HARRIS) { x.sub = null; x.subOn = true; } }); note = "Barry Harris is off: every chord plays as it was."; }
        update(); return;
      }
      if (D.sixat) { const L = own && layerOf(cur); if (L) own.shift = L.shift + Number(D.sixat); }
      else { const set = D.sixn ? { n: Number(D.sixn) } : { dir: Number(D.sixdir) }; Object.assign(sixth, set, D.sixdir ? { at: cur } : {}); if (own) Object.assign(own, set); }
      if (own) own.shift = own.shift || 0;
      update(); if (own && C().subOn && !running) playAll();
    }));
    byId("tchByChord").addEventListener("click", () => { C().colour = "chord"; update(); });
    byId("tchByKey").addEventListener("click", () => { C().colour = "key"; update(); });
    byId("tchPresetBtn").addEventListener("click", () => { pre.open = !pre.open; if (!pre.open) hearStop(); update(); if (pre.open) byId("tchPxFind").focus({ preventScroll: true }); });
    byId("tchForm").addEventListener("change", (ev) => pickForm(ev.target.value));
    byId("tchPxClose").addEventListener("click", () => { pre.open = false; hearStop(); update(); byId("tchPresetBtn").focus({ preventScroll: true }); });
    byId("tchPreset").addEventListener("click", (ev) => { if (ev.target === byId("tchPreset")) { pre.open = false; hearStop(); update(); } });   // the scrim closes it
    for (const b of byId("tchPxMode").querySelectorAll("button")) b.addEventListener("click", () => { pre.adv = b.dataset.pxmode === "adv"; update(); });
    for (const b of byId("tchPxStyle").querySelectorAll("button")) b.addEventListener("click", () => { pre.style = b.dataset.style; update(); });
    { const cats = byId("tchPxCats");
      for (const c of CATS) { const b = button(c.name, () => { pre.cat = c.id; narrow(); }); b.dataset.cat = c.id; cats.appendChild(b); } }
    byId("tchPxFind").addEventListener("input", (ev) => { pre.find = ev.target.value; narrow(); });
    byId("tchPxFind").addEventListener("keydown", (ev) => {   // Enter goes to the button that puts the match in
      if (ev.key !== "Enter" || byId("tchPUse").disabled) return;
      ev.preventDefault(); byId("tchPUse").focus();
    });
    byId("tchPxLevel").addEventListener("input", (ev) => { pre.level = Number(ev.target.value); update(); });
    byId("tchPxHear").addEventListener("click", hearPreset);
    byId("tchPxReplace").addEventListener("click", () => usePreset(true));
    byId("tchPxEnd").addEventListener("click", () => usePreset("end"));
    byId("tchPKey").addEventListener("change", (ev) => { pre.tonic = ev.target.value; update(); });
    byId("tchPSet").addEventListener("change", (ev) => { pre.set = Number(ev.target.value); update(); });
    for (const b of byId("tchPChords").querySelectorAll("button")) b.addEventListener("click", () => {
      pre.chords = b.dataset.pc; pre.set = null;
      if (pre.chords !== "sevenths" && (pre.place === "swing" || pre.place === "neo")) pre.place = "led";   // their own four-note grips
      update(); });
    for (const b of byId("tchPPlace").querySelectorAll("button")) b.addEventListener("click", () => {
      pre.place = b.dataset.pp;
      if (pre.place === "swing" || pre.place === "neo") pre.chords = "sevenths";
      update(); });
    byId("tchRegrip").addEventListener("change", (ev) => { pre.regrip = ev.target.value; regrip(); });   // a choice applies at once (v1.26)
    byId("tchPUse").addEventListener("click", () => usePreset(false));
    byId("tchImportBtn").addEventListener("click", () => { impOpen = !impOpen; impSays = ""; update(); });
    byId("tchImpGo").addEventListener("click", bringIn);
    byId("tchEtudeBtn").addEventListener("click", () => { etOpen = !etOpen; etSays = ""; update(); });
    byId("tchEtudeCopy").addEventListener("click", async () => {
      try { await view.navigator.clipboard.writeText(byId("tchEtudeText").value); etSays = "Copied."; }
      catch (err) { etSays = "This browser would not let the page copy: select the block and copy it."; }
      update();
    });
    byId("tchEtudeSave").addEventListener("click", () => {
      const o = etudeOut(); if (o.why) return;
      const name = o.syms.slice(0, 4).join("-").replace(/[^A-Za-z0-9#-]+/g, "_");
      download(`${name} étude.md`, `# ${o.syms.join(" ")}\n\n\`\`\`${ETUDE_FENCE}\n${o.body}\n\`\`\`\n`);
      etSays = "Saved: look in your downloads."; update();
    });
    // THE LIBRARY IS ITS OWN VIEW (Daniel 2026-12-20: "the library is to choose from"): Neck · Chart · Library
    for (const b of byId("tchView").querySelectorAll("button")) b.addEventListener("click", () => {
      const v = b.dataset.view; page = v === "neck" ? "neck" : "chart"; if (v !== "neck") look = v === "library" ? "library" : "chart"; backTo = null; posState.quick = false; update(); });
    for (const b of byId("tchPanels").querySelectorAll("button")) b.addEventListener("click", () => { panel = b.dataset.panel; posState.had = null; preview = null; render(); });
    for (const b of byId("tchPosCats").querySelectorAll("button")) b.addEventListener("click", () => { posState.cat = b.dataset.pcat; render(); });
    for (const b of byId("tchPosSort").querySelectorAll("button")) b.addEventListener("click", () => { posState.sort = b.dataset.psort; render(); });
    byId("tchPosBack").addEventListener("click", posBack);
    byId("tchQuick").addEventListener("click", (ev) => { if (ev.target === byId("tchQuick")) quickShut(); });   // the scrim closes it
    byId("tchQClose").addEventListener("click", quickShut);
    byId("tchQDone").addEventListener("click", quickShut);
    byId("tchQPrev").addEventListener("click", () => { if (cur > 0) { cur--; posState.had = null; update(); } });
    byId("tchQNext").addEventListener("click", () => { if (cur < chart.length - 1) { cur++; posState.had = null; update(); } });
    byId("tchQHear").addEventListener("click", () => { hush(); soundChord(); });
    byId("tchQNeck").addEventListener("click", () => { posState.quick = false; posState.had = null; look = "chart"; toNeck(); });
    byId("tchQRoot").addEventListener("change", (ev) => change("root", ev.target.value));
    byId("tchQChar").addEventListener("change", (ev) => chooseCharacter(ev.target.value));
    byId("tchBack").addEventListener("click", () => {
      page = "chart"; look = backTo || "chart"; backTo = null; update();
      view.requestAnimationFrame(() => { const on = d.querySelector(look === "chart" ? '#tchSheet [data-on="true"]' : "#tchLib"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "center", behavior: "smooth" }); });
    });
    for (const b of byId("tchLibDo").querySelectorAll("button")) b.addEventListener("click", () => { libDo = b.dataset.libdo; libSay = ""; render(); });
    for (const b of byId("tchLook").querySelectorAll("button")) b.addEventListener("click", () => { look = b.dataset.look; update(); });
    for (const b of byId("tchOrient").querySelectorAll("button")) b.addEventListener("click", () => { orient = b.dataset.orient; update(); });

    /* ---------------- the file: .atchart.md (charter §8) ---------------- */
    const fileText = () => {
      const first = entryOf(chart[spanIdx()[0]]);
      const keyLine = first && first.kind === "seven" ? `key: ${first.tonic}${first.scale === "major" ? "" : "m"}\n` : "";
      const idx = barsOf().map((b) => b.filter((i) => !selRange() || inSel(i))).filter((b) => b.length);
      /* THE CHORDS THE CHART PLAYS (2026-12-22 — Daniel: edits made here "didn't port to Multetudes"): a chord whose stand-in
       * is on plays the stand-in (its chords, one or several, in the original's place), so the chart block and Multetudes'
       * keys say those, as "As an étude" already does; the app block below still keeps the original and its stand-in */
      const played = (i) => shownAt(i).list;
      const bars = idx.map((b) => b.flatMap((i) => played(i).map((x) => plainly(symbolOf(x)))).join(" ")), rows = [];
      for (let i = 0; i < bars.length; i += 4) rows.push("| " + bars.slice(i, i + 4).join(" | ") + " |");
      const doc = parseAtchart(`---\natchart: 1\ntitle: Substitute Teacher chart\n${keyLine}---\n\n\`\`\`chart\n${rows.join("\n")}\n\`\`\`\n`);
      /* MODES FROM THE CHART (2026-12-21 — Daniel ruled the Multetudes handoff BY FILE, each chord carrying its key):
       * Multetudes reads only its own entry (format §2.6), so the chart writes one for it — each chord's key, in the
       * chart block's order, as [chord, tonic, scale] (null for a chord with no key yet). Only the key: Multetudes
       * derives the mode from it (charter §7), so the file cannot disagree with itself. */
      const flat = idx.flat().flatMap(played);
      const mt = { v: 1, chartKeys: chartKeysFrom(flat.map((x) => plainly(symbolOf(x))), flat.map((x) => (x.key ? { tonic: x.key.tonic, scale: x.key.scale } : null))) };
      if (tuning) doc.meta = { ...doc.meta, tuning: sparse() };   // the instrument's own key (format §2.1); absent means standard
      doc.meta = { ...doc.meta, tempo: bpm };   // the clock's tempo (format §2.1): Multetudes opens the chart at it (2026-12-22: it opened at 120)
      return serializeAtchart(writeApp(writeApp(doc, APP_ID, appBlock()), "multetudes", mt));
    };
    /** the chart as its choices: what the file's app block holds, and what a notepad entry saves (CONFIG_CHANGED.teacher) */
    const appBlock = () => ({ v: 1, stretch, ...(grow ? { grow: true } : {}), chords: spanIdx().map((i) => chart[i]).map((c, k) => ({
        root: c.root, character: c.character,
        ...(c.anchor && !c.notes ? { anchor: [c.anchor.string, c.anchor.fret] } : {}),
        ...(c.set && !c.notes ? { strings: c.set } : {}),
        ...(c.notes ? { notes: c.notes.map((n) => [n.string, n.fret]) } : {}),
        ...(c.added.length ? { added: c.added.map((a) => [a.string, a.fret]) } : {}),
        ...(outOf(c).length ? { out: outOf(c).map((a) => [a.string, a.fret]) } : {}),
        ...(c.key ? { key: [c.key.tonic, c.key.scale], colour: c.colour } : {}),
        ...(c.aim ? { aim: c.aim, ...(c.pick ? { pick: true } : {}) } : {}),
        ...(asOf(c) ? { as: asOf(c) } : {}),
        ...(c.written ? { written: c.written } : {}),
        ...(c.built ? { built: true } : {}),
        ...(c.from ? { from: c.from } : {}),
        ...(c.join && k > 0 ? { join: true } : {}),
        ...(c.guess && c.key ? { guess: true } : {}),
        ...(c.sub ? { sub: { family: c.sub.family, ...(c.sub.family === HARRIS ? { as: c.sub.as, n: c.sub.n, dir: c.sub.dir, ...(c.sub.shift ? { shift: c.sub.shift } : {}) } : {}), ...(c.sub.depth ? { depth: c.sub.depth } : {}), ...(c.sub.chord ? { chord: c.sub.chord } : {}), on: c.subOn } } : {}),
      })), ...(playScale && scaleFrom === "chord" ? {} : { play: { scale: playScale, from: scaleFrom } }) });
    const stamp = () => { const t = new Date(), z = (n) => String(n).padStart(2, "0");
      return `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}-${z(t.getHours())}${z(t.getMinutes())}`; };
    const download = (name, text) => {
      const blob = new view.Blob([text], { type: "text/markdown" });
      const a = d.createElement("a");
      a.href = view.URL.createObjectURL(blob); a.download = name;
      d.body.appendChild(a); a.click(); a.remove();
      view.setTimeout(() => view.URL.revokeObjectURL(a.href), 1000);
    };
    /* OPEN IN MULTETUDES (v1.27, review item 6): the file stays the only way across (charter §8). The chart is saved, Multetudes
     * opens in a new tab on #open-chart, a word that carries nothing of the chart, and greets with one button that opens the file */
    byId("tchMulti").addEventListener("click", () => {
      byId("tchSave").click();
      const at = view.location, here = /^http/.test(at.protocol) && /\/studies\/substitute-teacher\/study\.html$/.test(at.pathname);
      view.open(`${here ? ".." : "https://atetudes.com/studies"}/multetudes/study.html#open-chart`, "_blank", "noopener");
    });
    /* SAVE THE CHART IS THE WHOLE CHART (2026-12-22, testing Daniel's "didn't port to Multetudes"): a run of chords left
     * selected cut the toolbar's Save, and Open in Multetudes with it, down to that run; "Save these…" is the run's own */
    const wholeText = () => { const s0 = sel; sel = null; try { return fileText(); } finally { sel = s0; } };
    /* A NAME OF ITS OWN (v1.30, 2026-12-23): the date and time follow the first four chords, so a second save of the same
     * chart is a second file beside the first, never "(1)" or one written over */
    byId("tchSave").addEventListener("click", () => {
      const name = `${chart.map(symbolOf).slice(0, 4).join("-").replace(/[^A-Za-z0-9#-]+/g, "_")}-${stamp()}.atchart.md`;
      download(name, wholeText()); savedKey = stateKey(); stKind = "saved"; stFile = name; stAt = Date.now(); render(); keepChart();
    });
    byId("tchOpen").addEventListener("click", () => askWipe("open"));
    byId("tchFileIn").addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      f.text().then((t) => { openText(t); ev.target.value = "";
        if (/^Opened/.test(note) && savedKey === stateKey()) { stKind = "opened"; stFile = f.name; stAt = Date.now(); render(); keepChart(); } });
    });

    const ok2 = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger) && a[0] >= 1 && a[0] <= 6 && a[1] >= 0 && a[1] <= NFRETS;
    /** one chord of a file, every choice checked against what the engine derives; what does not hold is named in `dropped` */
    const readChord = (x, i, dropped) => {
      const tag = `chord ${i + 1}`;
      if (!x || typeof x.root !== "string" || !/^[A-G](b|#)?$/.test(x.root) || !CHARACTERS.some((k) => k.id === x.character)) { dropped.push(`${tag} (no root and character this board knows)`); return null; }
      const c = fresh(x.root); c.character = x.character;
      if (typeof x.aim === "string") { try { c.aim = parseChord(x.aim).symbol; if (x.pick === true) c.pick = true; } catch (err) { dropped.push(`${tag}'s aim (${x.aim} is not a chord)`); } }
      c.built = x.built === true;
      if (typeof x.from === "string" && x.from.length <= 120) c.from = x.from;
      if (x.join === true && i > 0) c.join = true;
      if (typeof x.written === "string") { try { c.written = parseChord(plainly(bare(x.written))).symbol + (x.written.includes("/") ? x.written.slice(x.written.indexOf("/")) : ""); } catch (err) { dropped.push(`${tag}'s written name (${x.written} is not a chord)`); } }
      if (Array.isArray(x.notes)) {
        const ns = x.notes.filter(ok2), strings = ns.map((n) => n[0]);
        const pcs = ns.map((n) => mod12(opens[n[0]] + n[1]));
        // the notes tapped in count too: a chord edited down to one of its first notes, or whose root was tapped in, is whole (v1.27.1)
        const more = (Array.isArray(x.added) ? x.added : []).filter(ok2).map((n) => mod12(opens[n[0]] + n[1]));
        if (ns.length >= 1 && ns.length + more.length >= 2 && ns.length === x.notes.length && new Set(strings).size === strings.length && [...pcs, ...more].includes(pcOf(c.root))) c.notes = ns.map(([s, f]) => ({ string: s, fret: f }));
        else dropped.push(`${tag}'s notes (they must be two or more, one to a string, with the root among them)`);
      } else if (ok2(x.anchor)) {
        const [s, f] = x.anchor;
        if (triad(c).pcs.map(mod12).includes(mod12(opens[s] + f))) c.anchor = { string: s, fret: f };
        else dropped.push(`${tag}'s tapped note (not a tone of the chord)`);
        if (c.anchor && Array.isArray(x.strings)) {
          if (grips(c).some((g) => g.set.join() === x.strings.join())) c.set = x.strings.map(Number);
          else dropped.push(`${tag}'s grip (none in reach on strings ${x.strings.join("-")})`);
        }
      }
      if (placed(c) && c.notes && Array.isArray(x.out)) {   // notes taken out: off the chord's own notes, one a place
        const taken = (s, f) => baseOf(c).some((n) => n.string === s && n.fret === f) || outOf(c).some((n) => n.string === s && n.fret === f);
        const fr = baseOf(c).map((n) => n.fret), near = (f) => f >= Math.min(...fr) - 4 && f <= Math.max(...fr) + 4;   // inside a grip's reach of what is left
        for (const a of x.out) { if (ok2(a) && near(a[1]) && !taken(a[0], a[1])) c.out = [...outOf(c), { string: a[0], fret: a[1] }]; else dropped.push(`${tag}: a note taken out that is not beside the chord`); }
      }
      if (placed(c) && Array.isArray(x.added)) {
        // each added note was tapped beside the notes before it: read them back nearest first, inside a grip's reach
        const rest = x.added.filter((a) => { if (ok2(a)) return true; dropped.push(`${tag}: a tone beside the chord`); return false; });
        for (let grew = true; grew && rest.length;) {
          grew = false;
          for (let k = 0; k < rest.length; k++) {
            const a = rest[k], fr = notesOf(c).map((n) => n.fret), lo = Math.min(...fr) - 4, hi = Math.max(...fr) + 4;   // a note between them may have been taken out
            if (a[1] < lo || a[1] > hi) continue;
            if (!c.added.some((y) => y.string === a[0] && y.fret === a[1])) c.added.push({ string: a[0], fret: a[1] });
            rest.splice(k--, 1); grew = true;
          }
        }
        for (const a of rest) dropped.push(`${tag}: a tone beside the chord`);
      }
      if (placed(c) && Array.isArray(x.key) && x.key.length === 2) {
        const k = keysOf(c).find((y) => y.tonic === x.key[0] && y.scale === x.key[1]);
        if (k) { c.key = { tonic: k.tonic, scale: k.scale }; c.colour = x.colour === "chord" ? "chord" : "key"; c.guess = x.guess === true; }
        else dropped.push(`${tag}: ${x.key.join(" ")} does not hold it`);
      }
      if (typeof x.as === "string" && placed(c)) { try { const p = parseChord(x.as), set = p.pcs.map(mod12); if (notesOf(c).every((n) => set.includes(mod12(n.midi)))) c.as = { sym: p.symbol, at: gripKey(notesOf(c)) }; } catch (err) { dropped.push(`${tag}'s name (${x.as} is not a chord)`); } }
      return c;
    };
    /** an app block (a file's, or a notepad entry's) → the chords it holds, each choice checked; what does not hold is named in dropped */
    const fromApp = (app, dropped) => {
      if (!app || !Array.isArray(app.chords) || !app.chords.length) return [];
      stretch = app.stretch === true; grow = app.grow === true;
      const pl = app.play && typeof app.play === "object" ? app.play : {};
      playScale = pl.scale !== false; scaleFrom = pl.from === "key" ? "key" : "chord";
      const read = app.chords.map((x, i) => [x, readChord(x, i, dropped)]).filter(([, c]) => c);
      const next = read.map(([, c]) => c);
      // a stand-in is checked once its neighbours are in: its family must still derive from the chord and them
      const keepChart = chart; chart = next;
      read.forEach(([x, c], i) => {
        const sb = x.sub;
        if (!sb || typeof sb.family !== "string") return;
        c.sub = { family: sb.family, ...(Number.isInteger(sb.depth) && sb.depth >= 1 && sb.depth <= 4 ? { depth: sb.depth } : {}),
          ...(sb.family === HARRIS ? { as: String(sb.as), n: [1, 2, 4].includes(sb.n) ? sb.n : 4, dir: sb.dir === -1 ? -1 : 1, ...(Number.isInteger(sb.shift) && sb.shift ? { shift: Math.max(-9, Math.min(9, sb.shift)) } : {}) } : {}),
          ...(sb.family === YOURS && typeof sb.chord === "string" ? { chord: sb.chord } : {}) }; c.subOn = sb.on !== false;
        if (!layerOf(i)) { dropped.push(`chord ${i + 1}'s stand-in (${sb.family} does not follow from it)`); c.sub = null; c.subOn = true; }
      });
      chart = keepChart;
      return next;
    };
    const openText = (text) => {
      let doc;
      try { doc = parseAtchart(text); } catch (err) { note = `That file could not be read as an .atchart.md chart: ${err.message}.`; update(); return; }
      const app = readApp(doc, APP_ID), dropped = [];
      let next = [];
      /* the file's tuning first: a chart of ours is frets, read in the tuning it says (none said: standard, the only one this
       * app wrote before v1.28). Another app's file that says none leaves the strings as they are (§2.1, tuning-blind) */
      const wasTuning = tuning, stated = doc.meta && doc.meta.tuning ? doc.meta.tuning : null;
      const ours = !!(app && Array.isArray(app.chords) && app.chords.length);
      if (stated || ours) setOpens(stated);
      if (ours) next = fromApp(app, dropped);
      else {
        // no entry of ours (RiffRaft's, or any family app's): the chart's chords, brought in by the import rule
        const inBars = doc.sections.flatMap((s) => s.bars).map((b) => b.chords.filter((ch) => ch.parsed).map((ch) => ch.parsed.symbol)).filter((b) => b.length);
        const syms = inBars.flat(), joins = inBars.flatMap((b) => b.map((x, k) => k > 0 && k < PER_BAR));
        if (syms.length) {
          const meta = doc.meta && typeof doc.meta.key === "string" ? doc.meta.key.match(/^([A-G](?:b|#)?)(m?)$/) : null;
          next = importChords({ syms, keys: meta ? { tonic: meta[1], scale: meta[2] ? "harm" : "major" } : null });
          if (next.length === joins.length) next.forEach((c, k) => { if (joins[k]) c.join = true; });
          dropped.push("this chart was not written by Substitute Teacher: its chords were placed voice-led and their keys guessed, to confirm");
        }
      }
      if (!next.length) { setOpens(wasTuning); note = "That chart has no chord this board can start from."; update(); return; }
      chart = next; cur = 0; preview = null;
      note = dropped.length ? `Opened. Not applied: ${dropped.join("; ")}.` : "Opened.";
      update(); savedKey = stateKey(); render(); keepChart();
    };

    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m !== "object") return;
      const theirs = "tuning" in m ? readTuningIn(m.tuning) : undefined;   // undefined: none said, or none this neck takes
      if (!m.teacher || typeof m.teacher !== "object") {   // a tuning by itself (a note from another app): the chart follows it
        if (theirs !== undefined && JSON.stringify(totalOffsets(theirs)) !== JSON.stringify(totalOffsets(tuning))) retune(theirs);
        return;
      }
      if (JSON.stringify(m.teacher) === said && JSON.stringify(totalOffsets(theirs)) === JSON.stringify(totalOffsets(tuning))) return;
      const ps = m.teacher.preset;
      if (ps && typeof ps === "object") {   // each choice checked against what the panel offers
        if (FORMS.some((f) => f.id === ps.form) || SONGS.some((f) => f.id === ps.form)) pre.form = ps.form;
        if (typeof ps.tonic === "string" && ROOTS.includes(ps.tonic)) pre.tonic = ps.tonic;
        if (["triads", "sevenths", "shells"].includes(ps.chords)) pre.chords = ps.chords;
        if (["led", "each", "fire", "swing", "neo", "rock"].includes(ps.place)) pre.place = ps.place;
        if (["swing", "shells", "neo", "top", "rock", "fire"].includes(ps.regrip)) pre.regrip = ps.regrip;
        pre.adv = ps.adv === true; pre.level = Number.isInteger(ps.level) && ps.level >= 0 && ps.level < REHARM_LEVELS.length ? ps.level : 0;
        pre.style = typeof ps.style === "string" && STYLES.some((x) => x.id === ps.style) ? ps.style : "none";
        pre.set = Number.isInteger(ps.set) && ps.set >= 0 && ps.set < presetSets().length ? ps.set : null;
      }
      // a saved chart is frets: read in the tuning saved with it, or in standard, the only one there was before v1.28
      const wasTuning = tuning; setOpens(theirs);
      const dropped = [], next = fromApp(m.teacher, dropped);
      if (!next.length) { setOpens(wasTuning); note = "That saved note holds no chord this board can start from."; update(); return; }
      chart = next; cur = 0; preview = null;
      note = dropped.length ? `Restored. Not applied: ${dropped.join("; ")}.` : "Restored from the practice log.";
      update();
    });
    /* NEW CHART AND CLEAR CHART (v1.24): a chart with chords asks first, in the page — Save it first writes the chart file,
     * then the chart goes; one Undo brings it back. New also puts every choice back as the app opens; Clear keeps them. */
    let sure = null;
    const hasChords = () => chart.some((c) => placed(c) || c.anchor);
    const showSure = () => {
      const box = byId("tchSure"); box.style.display = sure ? "" : "none"; if (!sure) return;
      const n = chart.filter(placed).length;
      byId("tchSureSay").textContent = sure === "open" ? "Open another chart? This one has changes no file holds yet, and they go."
        : `${sure === "new" ? "Start a new chart?" : "Clear the chart?"} This one has ${n === 1 ? "one chord" : `${n} chords`}, and it goes (Undo brings it back).`;
      byId("tchSureGo").textContent = sure === "new" ? "New chart without saving" : sure === "open" ? "Open without saving" : "Clear without saving";
    };
    const wipe = (kind) => {
      if (kind === "open") { sure = null; showSure(); byId("tchFileIn").click(); return; }   // v1.30: Open asks first too, while the chart is not saved
      stopRun(); hush(); sel = null; preview = null; spanPanel = null; posState.had = null;
      chart = [fresh()]; cur = 0;
      if (kind === "new") { setOpens(null); stretch = false; grow = false; pre = { ...pre, form: "I-vi-ii-V", tonic: "F", chords: "sevenths", place: "led", set: null, regrip: "swing", adv: false, level: 0, style: "none", cat: "all", find: "" }; }
      note = kind === "new" ? "A new chart. Undo brings the last one back." : "The chart is clear. Undo brings it back.";
      sure = null; showSure(); update();
    };
    const askWipe = (kind) => { if (!hasChords() || (kind === "open" && savedKey === stateKey())) { wipe(kind); return; } sure = kind; showSure(); byId("tchSureSave").focus(); };
    byId("tchNew").addEventListener("click", () => askWipe("new"));
    byId("tchClear").addEventListener("click", () => askWipe("clear"));
    byId("tchSureNo").addEventListener("click", () => { sure = null; showSure(); });
    byId("tchSureGo").addEventListener("click", () => wipe(sure));
    byId("tchSureSave").addEventListener("click", () => { const k = sure; sel = null; byId("tchSave").click(); wipe(k); });
    byId("tchSure").addEventListener("keydown", (ev) => { if (ev.key === "Escape") { sure = null; showSure(); } });
    /* THE CHIP'S MENU (v1.30): each item is the toolbar's own button, so the two can never act differently */
    byId("tchState").addEventListener("click", () => { stateOpen = !stateOpen; render(); });
    for (const [id, to] of [["tchStSave", "tchSave"], ["tchStOpen", "tchOpen"], ["tchStNew", "tchNew"], ["tchStClear", "tchClear"]])
      byId(id).addEventListener("click", () => { stateOpen = false; render(); byId(to).click(); });
    d.addEventListener("click", (ev) => { if (stateOpen && !byId("tchStateBox").contains(ev.target)) { stateOpen = false; render(); } });
    byId("tchStateBox").addEventListener("keydown", (ev) => { if (ev.key === "Escape" && stateOpen) { stateOpen = false; render(); byId("tchState").focus(); } });
    /* THE NOTEPAD'S IMPORT ANSWERS BESIDE ITS BUTTON (v1.24, as Multetudes now does: Daniel imported a file and "got nothing",
     * because the shared Notepad prints Import's message under the Practice log, a screen away): moved at mount into the
     * Notepad's own message line, so the shared card's markup stays as every other page carries it */
    { const im = d.getElementById("importMsg"), pm = d.querySelector(".padmsgs"); if (im && pm && !pm.contains(im)) pm.appendChild(im); }
    /* THE CHART STAYS (v1.24, Daniel 2026-12-21: "On screen refresh all changes get lost"): the whole chart is kept in this
     * browser's storage as it changes, and comes back when the page opens again. Nothing leaves the computer (charter §6).
     * A guest of the Focus journal or of a user guide neither reads nor writes it, nor does an étude opened from a link. */
    const KEEP = "atetudes:substitute-teacher:chart";
    let wasSaved = false;
    const keeping = !d.getElementById("focusGuest") && !/^#etude=/.test(view.location.hash || "");
    let kept = "";
    const keepChart = () => {
      if (!keeping) return;
      const s0 = sel; sel = null; const block = appBlock(); sel = s0;
      const str = JSON.stringify({ v: 1, cur, teacher: block, ...(tuning ? { tuning: sparse() } : {}), ...(savedKey === stateKey() ? { saved: true } : {}), ...(stKind ? { file: { kind: stKind, name: stFile, at: stAt } } : {}), ...(stSince ? { since: stSince } : {}) });
      if (str === kept) return;
      kept = str; try { view.localStorage.setItem(KEEP, str); } catch (err) { /* no storage: the chart lives as long as the page */ }
    };
    if (keeping) {
      try {
        const raw = view.localStorage.getItem(KEEP), back = raw ? JSON.parse(raw) : null;
        if (back && back.teacher && typeof back.teacher === "object") {
          setOpens(readTuningIn(back.tuning));
          const dropped = [], next = fromApp(back.teacher, dropped);
          if (!(next.length && next.some((c) => placed(c) || c.anchor))) setOpens(null);
          if (next.length && next.some((c) => placed(c) || c.anchor)) {
            chart = next; cur = Number.isInteger(back.cur) && back.cur >= 0 && back.cur < next.length ? back.cur : 0;
            note = "Your chart from last time is back. New starts over."; kept = raw; wasSaved = back.saved === true;
            if (back.file && ["saved", "opened"].includes(back.file.kind)) { stKind = back.file.kind; stFile = String(back.file.name || ""); stAt = typeof back.file.at === "number" ? back.file.at : null; }
            if (typeof back.since === "number") stSince = back.since;
          }
        }
      } catch (err) { /* a chart that will not read starts the page fresh */ }
    }
    /* THE FOCUS JOURNAL (2026-12-19, Daniel: "Don't see a Focus journal in there yet"): the family's seam (hub/focus-seam.mjs),
     * as Tetradetudes carries it — a Focus journal button at the end of the Notepad's row; the journal is Multetudes', and
     * this board says what its chart is, in its own words, from a saved chart's choices (never the live one by accident). */
    const chartSaid = (tb, tn) => {
      const keep = stretch, keepG = grow, keepT = tuning; setOpens(readTuningIn(tn));   // read in its own tuning
      try { return fromApp(tb, []).filter(placed).map((c) => ({ sym: glyph(symbolOf(c)), key: entryOf(c) ? glyph(entryOf(c).keyName) : null })); }
      finally { stretch = keep; grow = keepG; setOpens(keepT); }
    };
    const listOf = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
    const record = etudeRecord(d);
    if (typeof view.queueMicrotask === "function" && d.head) view.queueMicrotask(() => focusSeam({
      doc: d, app: "substitute-teacher", v: 1, title: "Substitute Teacher",
      snapshot: () => record.snapshot(), apply: (data) => record.restore(data), stop: () => announce(d, CLOCK, { run: false }),
      name: (c) => { const cs = c && c.teacher ? chartSaid(c.teacher, c.tuning) : []; return cs.length ? cs.slice(0, 4).map((x) => x.sym).join(" – ") + (cs.length > 4 ? " …" : "") : "An empty chart"; },
      say: (c) => {
        const cs = c && c.teacher ? chartSaid(c.teacher, c.tuning) : [];
        if (!cs.length) return "A chord chart with no chord placed yet: the first one is waiting on the neck.";
        const keys = [...new Set(cs.map((x) => x.key).filter(Boolean))];
        return `This chart runs ${listOf(cs.map((x) => x.sym))}, ${cs.length === 1 ? "one chord" : `${["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][cs.length] || cs.length} chords`} on the neck, ` +
          (keys.length === 0 ? "none of them in a key yet. " : keys.length === 1 ? `${cs.length === 1 ? "in" : "all in"} ${keys[0]}. ` : `moving through ${listOf(keys)}, each chord in its own key. `) +
          (describeTuning(c.tuning) === "standard" ? "" : `The guitar is tuned to ${describeTuning(c.tuning) || "a tuning of its own"}. `) +
          (typeof c.bpm === "number" ? `It is set at ${c.bpm} beats a minute${typeof c.meter === "number" ? ` in ${c.meter}/4` : ""}.` : "");
      },
      cards: [{ id: "neck", title: "On the neck", hint: "the chord on the fretboard", chosen: true, find: () => byId("tchNeckWrap") },
        { id: "chords", title: "The chords", hint: "the chart, card by card", chosen: true, find: () => byId("tchCards") },
        { id: "metronome", title: "Metronome", hint: "the click", find: () => { const n = byId("metroBtn"); return n ? n.closest(".card") : null; } }],
      link: () => false, bury: ["header", "footer"], notes: () => { const n = notesRecord(d); return n ? n.read() : { title: "", pad: "", entries: [] }; },
    }));
    if (view.matchMedia) {
      const mq = view.matchMedia("(max-width: 600px)");
      if (mq.addEventListener) mq.addEventListener("change", () => update());
    }
    update();
    if (wasSaved) { savedKey = stateKey(); render(); }   // a chart saved before the reload is still saved
  },
};

if (REACH !== 3) throw new Error("teacher-board: the plan's reach is four frets (REACH 3); grips.mjs says otherwise");
