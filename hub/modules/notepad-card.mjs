/* notepad-card.mjs — THE GATE CASE: the smallest real module that contributes
 * script, markup AND styles, and the one a door must be able to prune whole.
 *
 * Behaviour is engine/notepad-surface.mjs, untouched — it is byte-pinned into
 * two shipped studies, so this module WRAPS it rather than changing it. What
 * moves here is what the shipped study holds at page level and therefore could
 * never prune: the notepad's markup, and every style rule that only the
 * notepad's markup can match (`#journalIn`, `.jcol`, `.hist …`, `.palette …`,
 * the two-column media query).
 *
 * Its transitive reach is the real thing too: notepad-surface pulls notepad,
 * markdown, palette, structures, atchart and chord. A door that locks the
 * notepad out therefore drops six engine modules as well as this card — which
 * is what makes the pruning worth having rather than cosmetic.
 *
 * PERSISTENCE (audit 260818 §A1) — the log stores under the DOOR'S OWN KEY,
 * `<door-id>.v1.log`, never the reference study's. Shared
 * SCHEMA, separate NAMESPACE: the roadmap's merged-history page is then a
 * reader over N keys, not a migration. And under `file://` every page shares
 * ONE origin, so a door that reused the reference's key would silently merge
 * with — or clobber — a study opened from the same disk. Charter: browser
 * storage is a per-app cache, never a transport; the file stays the handoff.
 *
 * THE ENTRY IS NOT BLIND (§B5): its payload is the door's whole announced
 * configuration, and the surface renders `adapter.summarize(data)` on every
 * row — key · scale · cycle · start bottom · set · family · bpm — so Restore
 * says what it will restore. Restore ANNOUNCES the saved config on the bus;
 * every card that owns a piece of it re-renders from the message (§4.2.3).
 * This card reaches into nothing.
 */
import { createNotepadSurface } from "../../engine/notepad-surface.mjs";
import { OPEN_MIDI } from "../../engine/field.mjs";
import { setLabel } from "../../engine/open-string.mjs";
import { describeTuning } from "../../engine/tunings.mjs";
import { fromTriadetudesV1, toAtchart } from "../../engine/notepad.mjs";
import { parseAtchart, readApp } from "../../engine/atchart.mjs";
import { CONFIG_CHANGED, CLOCK, CLOCK_STATE, listen, announce } from "../bus.mjs";
import { etudeRecord } from "../etude-record.mjs";
import { SHARED, pcOfKey } from "../../engine/shared-config.mjs";
import { STAGE } from "../stage.mjs";
import { offerNotes } from "../notes-record.mjs";

/** the three four-string groups' labels under standard tuning — derived from the opens by the
 * one rule, in the enumeration's index order (a sliding window of four down the six strings) */
export const SET_LABELS = [0, 1, 2].map((offset) => setLabel([6, 5, 4, 3].map((n) => n - offset), OPEN_MIDI, OPEN_MIDI));

/* THE NOTEPAD'S ⓘ (261012b, ruled by Daniel): only what the code does — the pad lives in this tab until saved (nothing
 * writes it as you type); a saved entry is the note plus the whole étude (hub/etude-record.mjs), in this browser's storage
 * under the door's key; Export, Copy and Import all speak one .atchart.md. Caption-free (rule 14). 261012b also put one
 * save sentence on every OTHER card through a shell seam; 261013 removed both (Daniel: "no need to say in every info popout
 * that the info will be saved in the practice log") — each card's ⓘ now explains its own card. */
export const NOTEPAD_ABOUT = "Type here as you practise; the note stays in this tab until you save it. Saving files it, " +
  "with every card's settings, in the Practice log at the bottom of the page, kept in this browser on this computer and " +
  "never uploaded. From the log, any take can be brought back or downloaded. Exporting, copying and importing all use " +
  "one plain markdown file (.atchart.md), so your notes open in any text editor and come back in the same way.";

export const notepadCard = {
  id: "notepad-card",
  layer: "surface",
  requires: { notepad: true },
  mount_point: "boards",
  /* the notebook is where a take is written DOWN, so it reads last on any door
   * that also carries material boards (build.mjs `order`, default 0) */
  order: 90,
  controls: ["journalIn", "saveEntry", "clearPad", "exportLog", "copyBtn",
    "importBtn", "paletteBtn", "paletteRoot", "npTitle",
    "histList", "histCount", "clearConfirm", "clearSave", "clearDiscard",
    "clearCancel", "storeNote", "handoffNote"],

  /* PART MARKERS (the parts primitive, 2026-08-30): the PAD — the note
   * column — is marked `pad`, so a door may seat it away from the log (the
   * multetudes door rows it beside the metronome under a "Notepad" heading,
   * v0.9's own card). The log half, its header and the history column, stays
   * at this module's own mount. A door that seats nothing renders every byte
   * in place, markers stripped: one module, one surface, one state, wherever
   * the parts sit. */
  markup: `
  <div class="bh"><span>Practice log — <span id="histCount" data-control="histCount">0</span> saved</span>
    <span id="storeNote" data-control="storeNote" class="storenote"></span></div>
  <div class="nb2j">
    <div class="jcol" id="logCol">
      <div id="histList" data-control="histList"></div>
      <span id="importMsg" class="hint"></span>
    </div>
    <div id="dragBar" title="drag to resize"></div>
    <!--part:pad--><div class="jcol" id="noteCol">
      <!-- THE DOCUMENT'S TITLE (260913b, item 2 — D11 unblocked): fills
           file.title and drives file.name(); empty falls back to today's
           default, so an untouched field changes nothing that ships. It
           does NOT relabel entries — those keep deriving (260811.3). The
           shell seats it in the header band via data-header-slot. -->
      <input type="text" id="npTitle" data-control="npTitle" data-header-slot>
      <textarea id="journalIn" data-control="journalIn"
        placeholder="Type your session notes here in plain text."></textarea>
      <!-- v0.9's ratified row (260911, item 1): six buttons, one row, THAT
           order — Copy between Export and Import. The host takes the
           placement the auto-append was covering for; the message line sits
           UNDER the row so it can never wrap the buttons. -->
      <div class="transport journalcontrols" id="journalControls">
        <button id="saveEntry" data-control="saveEntry" class="primary"></button>
        <button id="clearPad" data-control="clearPad"></button>
        <button id="exportLog" data-control="exportLog"></button>
        <button id="copyBtn" data-control="copyBtn"></button>
        <button id="importBtn" data-control="importBtn"></button>
        <button id="paletteBtn" data-control="paletteBtn"></button>
        <input type="file" id="importFile" accept=".md,.json,text/markdown,application/json">
      </div>
      <!-- the message prints where the press happened (260911, item 2b):
           one slot per talking capability, all on the line under the row —
           an empty slot collapses, so the row itself can never wrap -->
      <div class="padmsgs"><span id="saveMsg" class="hint nomargin"></span><span
        id="exportMsg" class="hint nomargin"></span><span
        id="copyMsg" class="hint nomargin"></span></div>
      <div id="paletteRoot" data-control="paletteRoot"></div>
      <div class="transport journalconfirm" id="clearConfirm" data-control="clearConfirm">
        <span class="hint nomargin">that note is filed nowhere —</span>
        <button id="clearSave" data-control="clearSave" class="primary">Save and clear</button>
        <button id="clearDiscard" data-control="clearDiscard">Discard</button>
        <button id="clearCancel" data-control="clearCancel">keep writing</button>
      </div>
      <div class="hint" id="handoffNote" data-control="handoffNote"></div>
    </div><!--/part:pad-->
  </div>`,

  /* Every rule below names a token only this module ships. In the shipped
   * study these same rules sit in the page's one stylesheet, where no lock
   * could reach them — the move IS the mechanism. */
  styles: `
.nb2j{display:flex;align-items:stretch}
.jcol{min-width:0;position:relative}
#logCol{flex:0 1 auto;width:50%;padding-right:12px}
#noteCol{flex:1 1 0;padding-left:12px}
#dragBar{flex:0 0 8px;cursor:col-resize;border-left:2px solid var(--line);
  border-radius:2px;touch-action:none}
#dragBar:hover{border-left-color:var(--ink)}
#journalIn{font:inherit;font-size:13px;padding:6px 8px;border:1px solid var(--line);border-radius:6px;width:100%;resize:vertical;color:var(--ink);background:var(--field,#fff);min-height:210px}
#importFile{display:none}
/* 215px (260916, item 2a): wide enough to show the whole pre-populated
 * default, "multetudes journal — 2026-09-16" — a field that clips the value
 * it holds does not visibly hold it (170px clipped the date) */
#npTitle{font:inherit;font-size:11.5px;padding:2px 7px;border:1px solid var(--line);
  border-radius:6px;color:var(--ink);background:var(--field,#fff);width:215px}
.journalcontrols{margin-top:10px}
.journalconfirm{display:none;margin-top:6px}
.padmsgs{margin-top:6px;min-height:0}
.padmsgs .hint:empty{display:none}
.nomargin{margin:0}
.storenote{text-transform:none;letter-spacing:0;font-weight:normal}
.hist{border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:12.5px}
.hist .hd{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.hist .when{color:var(--gray);font-size:11.5px;white-space:nowrap}
.hist .note{color:var(--ink);margin:2px 0;white-space:pre-wrap}
.hist .acts{display:flex;gap:6px;margin-top:6px}
.hist .acts button{font:inherit;font-size:11px;padding:2px 9px;border:1px solid var(--line);
  border-radius:6px;background:var(--field,#fff);cursor:pointer;color:var(--ink)}
.hist .acts button.danger{color:var(--red)} ${STAGE} .hist .acts button.danger{color:var(--ink)}
/* a NAMED entry (260916, item 2b) leads with its name in bold and carries
 * its derived summary on the line below — v0.9's own row shape */
.hist .sum{color:var(--gray);font-size:11.5px;margin:1px 0 2px}
/* the row's own message slot (260916, item 3): an entry's export speaks
 * beside the button that was pressed, never up at the pad */
.hist .acts .emsg{font-size:11px;color:var(--gray);align-self:center}
.hist .acts .emsg:empty{display:none}
.hist .note.md{white-space:normal}
.hist .note.md p{margin:4px 0}
.hist .note.md pre{background:var(--ground);border-radius:6px;padding:5px 7px;
  overflow:auto;font-size:11.5px}
.hist .note.md code{font-family:ui-monospace,monospace;font-size:11.5px}
.palette{flex-basis:100%;display:flex;flex-direction:column;gap:6px;margin-top:6px;
  border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--ground)}
.palette .prow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.palette .plab{color:var(--gray);font-size:11px;min-width:62px;text-transform:uppercase;
  letter-spacing:.4px}
.palette select{font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);
  border-radius:6px;background:var(--card);color:var(--ink);width:auto}
.palette button.pbtn{font:inherit;font-size:13px;padding:4px 10px;border:1px solid var(--line);
  border-radius:6px;background:var(--card);color:var(--ink);cursor:pointer}
.palette button.pbtn:hover{border-color:var(--gray)}
@media (max-width:719px){
  .nb2j{flex-direction:column}
  #dragBar{display:none}
  #logCol{width:auto;padding-right:0;order:2}
  #noteCol{padding-left:0;order:1;margin-bottom:12px}
}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    const doorId = ctx.door.id;
    const KEY = doorId + ".v1.log";          // the door's OWN namespace, derived

    /* THE ⓘ PROSE (261012b): the pad's and the log's own panels carry NOTEPAD_ABOUT — each column gets it, once per panel
     * (one panel on a door that keeps them together, two where the pad is seated in a row). Static prose, so it is .info:
     * the shell moves it into the ⓘ. Written into this card's own columns only. */
    {
      const mine = [byId("noteCol"), byId("logCol")];
      const panelOf = (col) => col.closest(".card, .board");
      const said = new Set();
      for (const col of mine) {
        if (said.has(panelOf(col))) continue;
        said.add(panelOf(col));
        const about = d.createElement("div");
        about.className = "hint info"; about.textContent = NOTEPAD_ABOUT;
        col.appendChild(about);
      }
    }

    /* the last configuration heard on the bus, merged across its owners — the
     * harmony panel, Shape & Motion, and the clock's tempo. This is what an
     * entry snapshots. Nothing here is read from another module. */
    /* MOVED 261024 (night 66, rule 7 — the record, not a second reader): this merge and the clock's bpm/meter
     * were kept here, and the snapshot below read them. They now live in hub/etude-record.mjs, the ONE place
     * "what the étude is" is computed, because the Settings card describes the same object on its face — the
     * log and the description are one list (Daniel, 261014), so they share one instance per document. */
    const record = etudeRecord(d);

    const view = d.defaultView;
    const storage = {
      load: () => view.localStorage.getItem(KEY),          // MAY THROW — the
      save: (str) => view.localStorage.setItem(KEY, str),   // surface handles denial
    };

    /* the one-line summary, in the reference's register: every fact the door
     * can restore, and only those. `family` and `set` are Shape & Motion's
     * words; the rest are Harmony's. */
    const FAMILY = { close: "close", drop2: "drop-2", drop3: "drop-3" };
    const SCALE = { major: "major", harm: "harmonic minor", mel: "melodic minor" };
    const CYCLE = { scale: "Scaler", thirds: "Cycling 3rds", fourths: "Cycling 4ths",
      fifths: "Cycling 5ths", sixths: "Cycling 6ths" };
    /* setIndex is the STORED IDENTITY (its position in engine STRING_SETS); the
     * label is presentation, DERIVED (night 44, 261008 — the absorbed chore
     * "notepad-card restates the string-set labels, deliberately and
     * unasserted"): the same rule string-run and tetrad-sequence use, from the
     * standard opens, index for index — index i is the same physical set it
     * always was, so a saved étude restores unchanged. The reason the card kept
     * a local list is honoured: it takes the LABELS, not the tree — open-string
     * is a leaf and field.mjs is not the tetrad engine (scribe reaches neither
     * tetrad-sequence nor tetrad-voicings). Under a movable tuning a literal
     * here would have been WRONG, not merely unasserted. */
    const SETS = SET_LABELS;
    const summarize = (c) => {
      if (!c || typeof c !== "object") return "no configuration attached";
      const parts = [];
      if (c.key) parts.push(c.key + (c.scale ? " " + (SCALE[c.scale] || c.scale) : ""));
      if (c.cycle) parts.push(CYCLE[c.cycle] || c.cycle);
      if (typeof c.bottom === "number") parts.push("bottom " + ["R", "3", "5", "7"][c.bottom]);
      if (typeof c.setIndex === "number") parts.push("set " + (SETS[c.setIndex] || c.setIndex));
      if (Array.isArray(c.families) && c.families.length) parts.push(FAMILY[c.families[0]] || c.families[0]);
      if (c.placement && c.placement !== "free") parts.push(c.placement);
      if (c.zone && Array.isArray(c.zone.frets) && c.zone.frets.length)
        parts.push("zone " + Math.min(...c.zone.frets) + "–" + Math.max(...c.zone.frets));
      /* the tuning (night 49): a fact the entry restores, so the summary says it — by the strip's
       * one namer ("DADGAD", "drop D, a whole step down") or the moved strings; standard says nothing */
      if (c.tuning && typeof c.tuning === "object" && Object.values(c.tuning).some((v) => v))
        parts.push(describeTuning(c.tuning) || SHARED.tuning.describe(c.tuning));
      if (Array.isArray(c.gamut) && c.gamut.length) parts.push("gamut " + c.gamut.join(" "));   // degrees, the stored identity (night 48)
      if (typeof c.bpm === "number") parts.push(c.bpm + " bpm");
      /* the click's on/off (night 83 — the round-trip item: the reference's summary names it). Said when OFF only:
       * an entry that silences the click is the one a player would otherwise restore and wonder at */
      if (c.click === false) parts.push("click off");
      return parts.join(" · ") || "no configuration attached";
    };

    /* THE CHART CHANNEL (child 7): the pad's one ```chart fence, announced
     * so the progression can read the note back — §8's handoff closing. The
     * fence pair is scanned here (first opener to its closer, the same shape
     * notepad.mjs enforces one-of at export); the CONTENT is never parsed
     * here — the progression parses it through parseAtchart, whose
     * assertions gate the read. Announced only when the body CHANGES. */
    let lastChart;
    const announceChart = (pad) => {
      const lines = String(pad || "").split("\n");
      let body = null;
      const open = lines.findIndex((l) => /^```chart\s*$/.test(l));
      if (open >= 0) {
        const close = lines.findIndex((l, i) => i > open && /^```\s*$/.test(l));
        if (close > open) body = lines.slice(open + 1, close).join("\n");
      }
      if (body !== lastChart) { lastChart = body; announce(d, CONFIG_CHANGED, { chart: body }); }
    };

    const typed = () => (byId("npTitle").value || "").trim();
    const fallback = () => doorId + " journal — " + new Date().toISOString().slice(0, 10);
    const safeName = (t) => t.replace(/[\\/:*?"<>|]+/g, "").replace(/[\s—–-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    let surface = null;
    surface = createNotepadSurface({
      adapter: {
        app: doorId, version: 2,   // v2 (night 59): the payload carries no `object`; v1 payloads are read, their object a label
        /* v0.9's wording, adopted 260911 (item 1 / D12): "Save note", not
         * "Save entry" — the label derives from this noun, never hand-set */
        nouns: { item: "note", apply: "Restore étude" },
        /* THE TUNING IS SNAPSHOTTED (night 49, alternate tunings item 3 — 261010). Night 47 left
         * it out here, naming item 3 as the closer; between the two nights the export described
         * every étude AS IF IN STANDARD, and Daniel met it in real use (261010: all fourths built,
         * exported for a friend, absent on import). Ruled: no interim warning — the cause goes,
         * not a narration of it. `tuning` is the field board's total map or null; an entry saved
         * in standard carries `tuning: null` EXPLICITLY (a restore returns the neck to standard),
         * while an entry from before this night carries no key at all and is tuning-blind: its
         * restore leaves the live tuning where it is — nothing retro-interprets it. */
        /* ONLY TONES IS STORED (night 59 — the Centricity re-cut): the object is the name the tones make
         * (selection.mjs objectOf), derived at the harmony card, so the snapshot drops it — and the legacy
         * `dyad` alias with it. A payload from before tonight (v1) still carries an `object`; the card reads
         * it as a label to compare, never as the truth, and says so once when they disagree. */
        snapshot: () => record.snapshot(),   // hub/etude-record.mjs — the one computation (night 66)
        /* RESTORE = ANNOUNCE. The owners of each piece of config re-render from
         * the message; the clock's part goes to the clock owner as a request.
         * MOVED 261052 (night 83): the way home lives in the record, beside the
         * snapshot it inverts — a saved étude comes back as the whole bench, and
         * an entry from before tonight restores only what it has. */
        apply: (data) => record.restore(data),
        summarize,
        /* SHARE WHAT YOU MAKE (261005, night 41): this door's map of its own state to the
         * family's shared vocabulary (engine/shared-config.mjs — the one definition), and what
         * it can take back. The door DECLARES what it carries (door.shared); the card derives
         * the rest: nothing is typed here that the door and the vocabulary do not state.
         *   to       the announced configuration → the shared form (progression only when the
         *            source is a cycle; strings as the set's real string numbers)
         *   canTake  per concept AND value, against the door's declaration
         *   apply    ANNOUNCE the taken concepts — the owners re-render from the message,
         *            exactly as Restore does; the tempo and meter go to the clock owner */
        shared: {
          to: (c) => {
            const out = {};
            if (typeof c.key === "string") out.key = c.key;
            if (c.scale in SHARED.scale.values) out.scale = c.scale;
            if ((c.source === undefined || c.source === "cycle") && c.cycle in SHARED.progression.values) out.progression = c.cycle;
            const st = Number.isInteger(c.start) ? c.start : c.startDegree;
            if (Number.isInteger(st)) out.startOn = st;
            if (Array.isArray(c.strings) && c.strings.length) out.stringSet = [...c.strings];
            if (typeof c.bpm === "number") out.bpm = c.bpm;
            if (typeof c.meter === "number") out.meter = c.meter;
            /* the tuning (night 49): the file's own shape — sparse offsets, standard as absence */
            if (c.tuning && typeof c.tuning === "object") {
              const t = {};
              for (const k of Object.keys(c.tuning)) if (c.tuning[k]) t[k] = c.tuning[k];
              if (Object.keys(t).length) out.tuning = t;
            }
            return out;
          },
          canTake: (concept, value) => {
            const decl = (ctx.door.shared || {});
            if (!decl.carries || !decl.carries.includes(concept)) {
              /* a tuning withheld BY NAME (night 49): a door with strings keeps standard until its
               * own item exposes the control (item 4, one door at a time); a door without strings
               * has nothing to tune — the declaration says which (stringSet is the strings' own sign) */
              if (concept === "tuning")
                return decl.stringSet ? `${doorId} keeps standard tuning — its tuning control is a later item` : `${doorId} has no strings to tune`;
              return `${doorId} has no ${SHARED[concept].label}`;
            }
            if (concept === "stringSet" && decl.stringSet) {
              const n = value.length;
              if (decl.stringSet.size && n !== decl.stringSet.size) return `${doorId} works in sets of ${decl.stringSet.size} strings; this set has ${n}`;
              if (decl.stringSet.min && n < decl.stringSet.min) return `${doorId} needs at least ${decl.stringSet.min} string${decl.stringSet.min === 1 ? "" : "s"}; this set has ${n}`;
            }
            return true;
          },
          apply: (take) => {
            const m = {};
            if ("key" in take) m.key = take.key;
            if ("scale" in take) m.scale = take.scale;
            if ("progression" in take) { m.source = "cycle"; m.cycle = take.progression; }
            if ("startOn" in take) { m.start = take.startOn; m.startDegree = take.startOn; }
            if ("stringSet" in take) m.strings = [...take.stringSet];
            if ("tuning" in take) m.tuning = { ...take.tuning };   // the field board normalises and re-announces the total map
            if (Object.keys(m).length) announce(d, CONFIG_CHANGED, m);
            if ("bpm" in take) announce(d, CLOCK, { bpm: take.bpm });
            if ("meter" in take) announce(d, CLOCK, { meter: take.meter });
          },
          /* the describers (night 49): a foreign note's tuning reads by the strip's ONE namer —
           * "DADGAD", "drop D, a whole step down" — never a second table. tunings.mjs reaches only
           * field.mjs and open-string.mjs, both already this card's (the SETS labels above), so
           * scribe still reaches no tetrad module; the vocabulary itself stays a leaf. */
          describe: { tuning: describeTuning },
        },
      },
      storage,
      /* the shared schema is a fact: a Triadetudes v1 log imports through the
       * engine's own migration. Nothing to migrate on first run here — this
       * door has no v1 predecessor — but the path is wired, and the gate
       * asserts one import through it. */
      migrate: () => null,
      importFallback: (text) => {
        try {
          const j = JSON.parse(text);
          const log = Array.isArray(j) ? j : (j && Array.isArray(j.entries) ? j.entries : null);
          if (!log || !log.length || !log.some((e) => e && (e.cfg !== undefined || e.intention !== undefined))) return null;
          return fromTriadetudesV1(log).entries;
        } catch { return null; }
      },
      els: { pad: byId("journalIn"), title: byId("npTitle"), saveBtn: byId("saveEntry"),
        clearBtn: byId("clearPad"), confirmRoot: byId("clearConfirm"),
        confirmSave: byId("clearSave"), confirmDiscard: byId("clearDiscard"),
        confirmCancel: byId("clearCancel"), exportBtn: byId("exportLog"),
        copyBtn: byId("copyBtn"), paletteBtn: byId("paletteBtn"),
        paletteRoot: byId("paletteRoot"),
        importBtn: byId("importBtn"), importFile: byId("importFile"),
        msg: byId("saveMsg"), importMsg: byId("importMsg"),
        exportMsg: byId("exportMsg"), copyMsg: byId("copyMsg"),
        list: byId("histList"), count: byId("histCount"),
        storeNote: byId("storeNote"), controls: byId("journalControls"),
        handoff: byId("handoffNote") },
      /* THE ONE NAMING RULE (260916, item 2 — ruled): the field is the single
       * source of the name; empty falls back to the standing default, which
       * is v0.4.0's export convention Daniel approved verbatim ("multetudes
       * journal, that's what I'd hope for") in the placeholder's own format —
       * `<door> journal — <date>`. The filename DERIVES from that string by
       * one sanitiser (illegal filename characters dropped; whitespace and
       * dashes fold to one hyphen), so an untouched field writes EXACTLY
       * v0.4.0's `multetudes-journal-<date>.atchart.md` — proven at the
       * artifact by the door gate. name() takes an optional stem: an entry's
       * own name, so the surface's per-entry export names its file by the
       * same rule (item 3) and no second naming path exists. Read per call
       * (a getter), so the export always sees the field NOW. */
      file: {
        get title() { return typed() || fallback(); },
        name: (stem) => safeName(stem !== undefined ? String(stem).trim() || fallback()
                                                     : typed() || fallback()) + ".atchart.md",
      },
      onChange: () => { ctx.changed(); announceChart(surface ? surface.getDoc().pad : ""); },
    });
    announceChart(surface.getDoc().pad);
    offerNotes(d, {   // 261217: the focus journal carries the notepad, and files études back into the log
      read: () => ({ title: typed(), pad: byId("journalIn").value, entries: JSON.parse(JSON.stringify(surface.getDoc().entries)) }),
      file: (entries) => {
        let added = 0; const refused = [];
        for (const e of entries) {
          try { added += surface.importText(toAtchart({ pad: "", entries: [e] }, { title: e.heading || fallback() })); }
          catch (err) { refused.push({ heading: e.heading || "a note", reason: err.message }); }
        }
        surface.renderRows();
        return { added, refused };
      },
    });
    /* A HAND-TYPED CHART OPENS ON THE PINNED VALUES (night 84 — Daniel, 2026-10-02). A file that carries a chart is opened
     * on what this door DECLARES a silent file opens as (door.opensAs — literals, never the live defaults, which move),
     * key by key: what the file STATES wins — an `apps.<door>` block's own keys, or the file's top-level `tempo:` for
     * the tempo. Announced the way a restore is (the record routes each key to its owner). Read beside the surface's own
     * import, from the same file: the surface merges the notes, this sets what the étude opens as. A file with no chart
     * (an exported journal of notes) opens nothing; a door that declares nothing applies nothing. */
    const pin = ctx.door.opensAs;
    /* CAPTURED ON THE DOCUMENT, before the input's own listener: the surface empties the input (value = "") in the same
     * dispatch it reads the file, so a second listener on the input itself would find no file */
    d.addEventListener("change", async (e) => {
      if (e.target !== byId("importFile")) return;
      const f = e.target.files && e.target.files[0];
      if (!pin || !f) return;
      let at;
      try { at = parseAtchart(await f.text()); } catch { return; }   // not a chart file: the surface says why
      if (!at.sections.some((sec) => sec.bars.length)) return;
      const block = readApp(at, doorId) || {};
      const opens = {};
      for (const k of Object.keys(pin)) opens[k] = k in block ? block[k] : pin[k];
      if (!("bpm" in block) && typeof at.meta.tempo === "number") opens.bpm = at.meta.tempo;
      const { config, clock } = record.parts(opens);
      /* MODES FROM THE CHART (2026-12-21 — Daniel: Substitute Teacher's charts open here BY FILE, each chord with its
       * key). A file whose block for this door carries `chartKeys` (one [chord, tonic, scale] per chord, or null) is a
       * chart to PLAY: its changes become the progression and each chord takes its own key (progression.mjs keyAt,
       * which checks every entry against the chord it names and falls back by name). Only the keys are read; the modes
       * are derived. A file without them opens as before: the chart waits in the pad for "From the note's chart". */
      if (Array.isArray(block.chartKeys) && block.chartKeys.length) {
        const bars = at.sections.flatMap((sec) => sec.bars).map((b) => b.chords.map((ch) => ch.symbol).join(" ")).filter(Boolean);
        const keys = block.chartKeys.map((e) => (Array.isArray(e) ? e.map(String) : null));
        Object.assign(config, { source: "custom", custom: "| " + bars.join(" | ") + " |", chartKeys: keys, chartModes: true });
        /* the HOME key (the one a chord without a usable key plays in, and the window's): the chart's first seven-note
         * key, so the chart opens in its own key rather than whatever the page last held */
        const first = keys.find((e) => e && ["major", "harm", "mel"].includes(e[2]) && /^[A-G](b|#)?$/.test(e[1]));
        if (first) Object.assign(config, { key: first[1], scale: first[2] });
      }
      if (Object.keys(config).length) announce(d, CONFIG_CHANGED, config);
      if (Object.keys(clock).length) announce(d, CLOCK, clock);
    }, true);
    /* the placeholder is the fallback itself: a field the player empties
     * shows, greyed, exactly the name the export will fall back to */
    byId("npTitle").placeholder = fallback();
  },
};
