/* focus-journal.mjs — THE FOCUS JOURNAL: a quiet page to write on beside an étude (261217, Daniel — modelled on 1000
 * Words' writing pad). Settings → Focus asks which of the bench's cards to keep; the page opens with a paragraph that
 * describes the étude (engine/etude-prose.mjs), then each card, live, over room to write.
 *
 * WHAT IT OWNS: the page, and the words. The journal itself is a plain value (engine/focus-journal.mjs); what can be
 * embedded is a registry (hub/focus-elements.mjs); the étude is the bench's own record, read and restored as a pasted
 * block is. The cards are BORROWED whole and given back; nothing inside one is touched.
 *
 * SEVERAL ÉTUDES, ONE BENCH (Daniel, 261217: "carry all information including the notepad notes … multiple embedded
 * instances"). A journal holds its own étude and any number of others: the bench's, added later, and every saved note with
 * the étude filed beside it (hub/notes-record.mjs). One of them is UP: its cards are the live ones and what is changed
 * there changes it. The others show a picture of their cards, drawn by the same boards a moment before, and a Play that
 * brings them up. One clock, one étude sounding. "Practice log" in the Save menu files them all back into a notepad.
 *
 * ÉTUDES FROM THE OTHER APPS (Daniel, 261217). Each is its app in a frame (hub/focus-guests.mjs), live in its own section
 * with its own settings; the bench never holds one. The other apps have no journal of their own: their Focus button opens
 * this one over them (?focus=1, hub/focus-seam.mjs) and hands it what is on screen. "All settings" on a framed étude opens
 * the whole app in place, so an étude can be built from the journal. One thing sounds at a time, frames included.
 *
 * WHERE IT IS KEPT: two files, both the player's — the page (this app's own single file, with the journal in it: it opens
 * offline and plays) and a Markdown note (the words and the étude block). On the bench a draft is also kept in this
 * browser under the door's key, a cache and never a transport (charter §8). In a saved page there is no draft: the file
 * is the journal, and leaving with unsaved words asks first. Nothing is sent anywhere (§5, §6). */
import { etudeRecord } from "../etude-record.mjs";
import { measureInPlayer, fitStretches, embedMarkup, FIT_WIDTHS } from "../embed-fit.mjs";
import { toFragment } from "../../engine/etude-link.mjs";
import { notesOf } from "../notes-record.mjs";
import { focusSeam } from "../focus-seam.mjs";
import { GUESTS, guestOf, appSources, mountGuest } from "../focus-guests.mjs";
import { listen, announce, PLAY, CLOCK, CLOCK_STATE, STEP_CHANGED } from "../bus.mjs";
import { FOCUS_ELEMENTS, elementOf } from "../focus-elements.mjs";
import { flatSvg } from "../paper-figures.mjs";
import { paperSaver } from "../paper-save.mjs";
import { mountProse } from "../prose-editor.mjs";
import { STAGE } from "../stage.mjs";
import { checkEtude, etudeBlockBody, readEtudeBlock, ETUDE_V } from "../../engine/etude-block.mjs";
import { prose } from "../../engine/etude-prose.mjs";
import { newJournal, readJournal, draftMark, etudeOfJournal, bodyOf, etudesIn, addNote, tidy, insertSection, moveSection, removeSection, toMarkdown, toPage, fileName, PAGE_DATA_ID, PAGE_APPS_ID } from "../../engine/focus-journal.mjs";

/* THE PAGE AS IT LOADED, read before any module mounts: what a saved journal is made from. The journal a saved page
 * carries is taken out first, so a page saved again holds one journal, never two. */
const PAGE = (() => {
  if (typeof document === "undefined" || !document.documentElement) return { source: null, data: null, apps: {} };
  const el = document.getElementById(PAGE_DATA_ID), data = el ? el.textContent : null;
  if (el) el.remove();
  const box = document.getElementById(PAGE_APPS_ID); let apps = {};
  if (box) { try { apps = JSON.parse(box.textContent); } catch { /* damaged: its frames say so */ } box.remove(); }
  const root = document.documentElement, light = root.getAttribute("data-theme");   // the reader's theme is theirs, not the page's
  root.removeAttribute("data-theme");
  const source = "<!doctype html>\n" + root.outerHTML + "\n";
  if (light) root.setAttribute("data-theme", light);
  return { source, data, apps };
})();

const FORMATS = [["B", "Bold", { type: "strong" }], ["I", "Italic", { type: "em" }], ["H", "Heading", { type: "heading", level: 2 }], ["•", "Bulleted list", { type: "bullet" }],
  ["1.", "Numbered list", { type: "ordered" }], ["“", "Quote", { type: "quote" }], ["Link", "Link", { type: "link" }]];

const pretty = (s) => String(s).replace(/([A-G])b/g, "$1♭").replace(/([A-G])#/g, "$1♯");

export const focusJournal = {
  id: "focus-journal",
  layer: "surface",
  requires: { surface: "multetudes" },
  mount_point: "hidden",
  order: 95,
  controls: ["fjFocus", "fjContinue", "fjJoin", "fjAll", "fjOpen", "fjCancel", "fjKeepOld", "fjJoinOld", "fjDropOld", "fjBack", "fjLog", "fjMore", "fjToc", "fjAdd", "fjTitle", "fjLook", "fjFace", "fjSize", "fjTheme", "fjFull", "fjSave", "fjHtml", "fjPdf", "fjWord", "fjMd", "fjPaperGo", "fjPaperNo", "fjDone"],

  markup: `
  <button id="fjFocus" data-control="fjFocus" title="Write in a focused journal, with this étude in it">Focus journal</button>
  <div class="fj-veil" id="fjPick" role="dialog" aria-modal="true" aria-labelledby="fjPickHead" hidden><div class="fj-ask" id="fjAsk">
    <p class="fj-big" id="fjPickHead">Open a journal page with</p>
    <div id="fjChoices"></div>
    <div id="fjNotes"><label class="fj-choice fj-all"><input type="checkbox" id="fjAll" data-control="fjAll" checked><span>From the notepad</span><span class="fj-small" id="fjNotesSay"></span></label><div class="fj-notes" id="fjNoteList"></div></div>
    <p class="fj-small">The page starts with a paragraph describing this étude. You can add or remove anything later.</p>
    <div class="fj-row"><button class="fj-main" id="fjOpen" data-control="fjOpen">Open the journal</button><button id="fjCancel" data-control="fjCancel">Cancel</button></div>
    <div class="fj-last" id="fjLast"><span class="fj-small" id="fjLastNote"></span><span class="fj-row"><button id="fjJoin" data-control="fjJoin">Add this étude to it</button><button id="fjContinue" data-control="fjContinue">Continue it</button></span></div>
  </div><div class="fj-ask" id="fjWarn" role="alertdialog" aria-labelledby="fjWarnHead" aria-describedby="fjWarnNote" hidden>
    <p class="fj-big" id="fjWarnHead"></p>
    <p class="fj-small" id="fjWarnNote"></p>
    <div class="fj-ways"><button class="fj-main" id="fjKeepOld" data-control="fjKeepOld">Save it, then start the new one</button><button id="fjJoinOld" data-control="fjJoinOld">Add this étude to it instead</button><button id="fjDropOld" data-control="fjDropOld">Start the new one without saving</button><button id="fjBack" data-control="fjBack">Go back</button></div>
    <p class="fj-small" id="fjWarnSay" role="status"></p>
  </div></div>
  <div id="fj" role="region" aria-label="Focus journal" hidden>
    <div class="fj-bar">
      <button id="fjToc" data-control="fjToc" aria-expanded="true" aria-controls="fjList">Sections</button>
      <span class="fj-wrap"><button id="fjAdd" data-control="fjAdd" aria-expanded="false" aria-controls="fjAddPop">Add ▾</button><span class="fj-pop" id="fjAddPop" hidden></span></span>
      <span class="fj-tools" id="fjTools" role="toolbar" aria-label="Formatting"></span>
      <input type="text" class="fj-name" id="fjTitle" data-control="fjTitle" aria-label="Name of this journal" maxlength="80" autocomplete="off">
      <span class="fj-wrap"><button id="fjLook" data-control="fjLook" aria-expanded="false" aria-controls="fjLookPop">Appearance ▾</button><span class="fj-pop" id="fjLookPop" hidden>
        <label for="fjFace">Typeface</label><select id="fjFace" data-control="fjFace"><option value="serif">Serif</option><option value="sans">Sans</option></select>
        <label for="fjSize">Text size</label><select id="fjSize" data-control="fjSize"><option value="17">Small</option><option value="19" selected>Medium</option><option value="22">Large</option></select>
        <label for="fjTheme">Colors</label><select id="fjTheme" data-control="fjTheme"><option value="stage">After Hours</option><option value="light">Light</option></select></span></span>
      <button id="fjFull" data-control="fjFull">Full screen</button>
      <span class="fj-wrap"><button class="fj-main" id="fjSave" data-control="fjSave" aria-expanded="false" aria-controls="fjSavePop">Save ▾</button><span class="fj-pop fj-right" id="fjSavePop" hidden>
        <button id="fjHtml" data-control="fjHtml"><b>Web page</b><span class="fj-small">Opens in any browser, offline, with your words and every étude playing. <span id="fjHow">About 1 MB</span></span></button>
        <button id="fjPdf" data-control="fjPdf"><b>PDF</b><span class="fj-small">For paper: your words, the necks you pick, and a code that opens each étude</span></button>
        <button id="fjWord" data-control="fjWord"><b>Word file</b><span class="fj-small">The same page to edit: your words as text, the necks as pictures</span></button>
        <button id="fjMd" data-control="fjMd"><b>Markdown note</b><span class="fj-small">For Obsidian: your words, a live player of each Multetudes étude, and a link to every other</span></button>
        <button id="fjLog" data-control="fjLog"><b>Practice log</b><span class="fj-small">Files every étude here, with its words, in this browser’s notepad</span></button></span></span>
      <button id="fjDone" data-control="fjDone">Done</button>
    </div>
    <div class="fj-body"><nav class="fj-list" id="fjList" aria-label="Sections"></nav><div class="fj-page" id="fjPage" tabindex="-1"><div class="fj-col fj-more"><button id="fjMore" data-control="fjMore" aria-expanded="false" aria-controls="fjMorePop">Add another étude ▾</button><div class="fj-apps" id="fjMorePop" hidden></div></div></div></div>
    <div class="fj-veil" id="fjPaper" role="dialog" aria-modal="true" aria-labelledby="fjPaperHead" hidden><div class="fj-ask fj-wide">
      <p class="fj-big" id="fjPaperHead"></p>
      <p class="fj-small" id="fjPaperNote" role="status"></p>
      <div class="fj-paper" id="fjPaperList"></div>
      <div class="fj-row"><button class="fj-main" id="fjPaperGo" data-control="fjPaperGo"></button><button id="fjPaperNo" data-control="fjPaperNo">Cancel</button></div>
    </div></div>
    <div class="fj-foot"><span id="fjSay" role="status"></span><button id="fjUndo" hidden>Undo</button></div>
  </div>`,

  styles: `
#fj,#fjPick{--fj-paper:#fbfaf7;--fj-sheet:#fff;--fj-ink:#24211c;--fj-soft:#625c52;--fj-line:#e4ded2;--fj-wash:#f1ede4;--fj-band:#f3efe6;color:var(--fj-ink);font-size:13px}
${STAGE} #fj,${STAGE} #fjPick{--fj-paper:var(--ground);--fj-sheet:var(--card);--fj-ink:#ECEBE7;--fj-soft:#A3A3AC;--fj-line:#34343C;--fj-wash:#26262D;--fj-band:#15151A}
#fj{position:fixed;inset:0;z-index:40;background:var(--fj-paper);flex-direction:column}
#fj:not([hidden]),#fjPick:not([hidden]),#fjPaper:not([hidden]){display:flex}
.fj-veil{position:fixed;inset:0;z-index:41;background:rgba(33,33,38,.35);align-items:center;justify-content:center;padding:16px}
.fj-ask{background:var(--fj-sheet);border-radius:12px;padding:20px 22px;width:100%;max-width:400px;max-height:100%;overflow:auto;box-shadow:0 16px 50px rgba(0,0,0,.25)}
.fj-wide{max-width:760px;display:flex;flex-direction:column}
.fj-paper{overflow:auto;min-height:0;margin:0 0 14px}
.fj-necks{border:0;border-top:1px solid var(--fj-line);margin:0 0 14px;padding:10px 0 0;min-width:0}
.fj-necks legend{float:left;width:100%;font-weight:600;font-size:14px;padding:0 0 6px}
.fj-necks legend+*{clear:both}
.fj-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:8px}
.fj-grid label{display:grid;grid-template-columns:auto 1fr;gap:2px 7px;align-items:center;margin:0;padding:7px;border:1px solid var(--fj-line);border-radius:8px;background:#fff;color:#212126;cursor:pointer}
.fj-grid .fj-small{margin:0;color:#55555c}
.fj-grid svg{grid-column:1/-1;display:block;width:100%;height:auto;opacity:.35}
.fj-grid input:checked ~ svg{opacity:1}
.fj-ask button:disabled{opacity:.45;cursor:default}
.fj-big{font-size:17px;font-weight:600;margin:0 0 10px}
.fj-small{font-size:12px;line-height:1.45;color:var(--fj-soft);font-weight:400;margin:10px 0}
.fj-choice{display:flex;gap:9px;align-items:baseline;font-size:14px;margin:0;padding:6px 0;color:var(--fj-ink);cursor:pointer}
.fj-choice .fj-small{margin:0}
.fj-row{display:flex;gap:8px}
.fj-ways{display:flex;flex-direction:column;gap:8px;margin-top:14px}
.fj-last{border-top:1px solid var(--fj-line);margin-top:16px;padding-top:14px;gap:10px;flex-direction:column}
.fj-last:not([hidden]){display:flex}
.fj-last .fj-small{margin:0}
.fj-all{border-top:1px solid var(--fj-line);margin-top:6px;padding-top:12px}
.fj-notes{max-height:190px;overflow:auto;padding-left:22px}
.fj-ask button,.fj-bar button,.fj-foot button,.fj-head button{font:inherit;color:inherit;border:0;background:none;border-radius:6px;padding:6px 10px;cursor:pointer;white-space:nowrap}
.fj-ask button{border:1px solid var(--fj-line);flex:none}
.fj-ask button:hover,.fj-bar button:hover,.fj-foot button:hover,.fj-head button:hover{background:var(--fj-wash)}
.fj-ask .fj-main,.fj-bar .fj-main{background:var(--ink);color:var(--onink,#fff)}
.fj-ask .fj-main:hover,.fj-bar .fj-main:hover{background:var(--ink);opacity:.86}
.fj-bar{flex:none;display:flex;align-items:center;gap:2px;padding:8px 14px;color:var(--fj-soft);border-bottom:1px solid var(--fj-line)}
.fj-tools{display:flex;border-left:1px solid var(--fj-line);margin-left:6px;padding-left:6px}
#fj .fj-name,#fj .fj-h{background:none}
.fj-bar .fj-name{flex:1;min-width:60px;border:0;text-align:center;font-weight:600;font-size:14px;color:var(--fj-ink)}
.fj-wrap{position:relative}
.fj-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:30;width:270px;background:var(--fj-sheet);color:var(--fj-ink);border:1px solid var(--fj-line);border-radius:10px;padding:8px;box-shadow:0 10px 32px rgba(0,0,0,.16)}
.fj-right{left:auto;right:0}
.fj-pop button{display:block;width:100%;text-align:left;white-space:normal}
.fj-pop .fj-small{display:block;margin:1px 0 0}
.fj-body{flex:1;min-height:0;display:flex}
.fj-list{flex:none;width:220px;overflow:auto;border-right:1px solid var(--fj-line);padding:14px 10px}
.fj-list button{display:flex;gap:9px;width:100%;font:inherit;text-align:left;border:0;background:none;border-radius:6px;padding:7px 10px;color:var(--fj-soft);cursor:pointer}
.fj-list button:hover,.fj-list [aria-current="true"]{background:var(--fj-wash);color:var(--fj-ink)}
.fj-page{flex:1;min-width:0;overflow:auto;padding:0 24px 45vh;outline:0}
.fj-page>.fj-sec:first-child{padding-top:36px}
.fj-col{max-width:690px;margin:0 auto}
.fj-el{max-width:980px;margin:12px auto 16px}
.fj-pic{display:block;width:100%;min-height:72px;font:inherit;text-align:left;color:var(--fj-ink);background:var(--card);border:1px solid var(--fj-line);border-radius:12px;padding:12px;cursor:pointer}
.fj-pic:hover{border-color:var(--fj-soft)}
.fj-pic svg{display:block;width:100%;height:auto}
.fj-pic .fj-go{display:table;margin:0 0 8px auto;background:var(--ink);color:var(--onink,#fff);border-radius:6px;padding:6px 10px}
.fj-guest{display:block;width:100%;height:120px;border:0;background:none;color-scheme:auto}
.fj-col .fj-small a{color:var(--fj-ink);margin-left:4px;text-underline-offset:3px;white-space:nowrap}
.fj-gbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:0 0 8px;font-size:12px;color:var(--fj-soft)}
.fj-gbar b{margin-right:auto;font-weight:600}
.fj-gbar button,.fj-more button{font:inherit;color:inherit;border:1px solid var(--fj-line);background:none;border-radius:6px;padding:4px 9px;cursor:pointer}
.fj-gbar button:hover,.fj-more button:hover{background:var(--fj-wash)}
.fj-gbar [aria-pressed="true"]{background:var(--fj-wash);color:var(--fj-ink);border-color:var(--fj-soft)}
.fj-page .fj-more{margin-top:44px;color:var(--fj-ink);font-size:14px}
.fj-more>button{padding:8px 14px}
.fj-apps{margin-top:8px}
.fj-apps button{display:block;width:100%;text-align:left;border:0;padding:8px 10px}
.fj-apps .fj-small,.fj-apps b{display:block;margin:1px 0 0}
.fj-pop hr{border:0;border-top:1px solid var(--fj-line);margin:6px 0}
.fj-sec{margin:0 -24px;padding:0 24px 52px}
.fj-sec[data-alt="true"]{background:var(--fj-band)}
.fj-sec[data-opens="true"]{padding-top:76px}
.fj-sec[data-closes="true"]{padding-bottom:84px}
.fj-page>.fj-sec[data-opens="true"]:first-child{padding-top:36px}
.fj-no{display:none;font-family:var(--fj-face);font-size:92px;line-height:1;font-weight:400;color:var(--fj-soft);opacity:.5;margin:0 0 14px;font-variant-numeric:lining-nums}
.fj-sec[data-opens="true"] .fj-no{display:block}
.fj-sec[data-opens="true"] .fj-h{font-size:36px}
.fj-page[data-many="true"] .fj-head span{font-weight:400}
.fj-list [data-opens="true"]{margin-top:16px;font-weight:600;color:var(--fj-ink)}
.fj-list [data-in="true"]{padding-left:28px}
.fj-head{display:flex;align-items:center;gap:2px;color:var(--fj-soft);font-weight:600;min-height:28px}
.fj-head span{margin-right:auto}
.fj-head button{font-weight:400;font-size:12px;padding:4px 8px}
.fj-col .fj-small button{font:inherit;color:inherit;border:0;background:none;padding:0;margin-left:4px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.fj-col .fj-small button:hover{color:var(--fj-ink)}
.fj-page .fj-h{display:block;width:100%;border:0;padding:0;margin:0 0 10px;font-family:var(--fj-face);font-size:28px;font-weight:650;color:var(--fj-ink)}
.fj-ed{outline:0;font-family:var(--fj-face);font-size:var(--fj-size);line-height:1.65;min-height:1.65em;white-space:pre-wrap;overflow-wrap:break-word}
.fj-ed[data-ph]::before{content:attr(data-ph);float:left;height:0;color:var(--fj-soft);pointer-events:none}
.fj-mk{color:var(--fj-soft);font-weight:400;font-style:normal}
.fj-ac{font-family:"Apple Symbols","Segoe UI Symbol","Noto Music",sans-serif;font-style:normal;margin:0 -.03em;line-height:1}
.fj-ln[data-gap="true"]{height:.7em}
.fj-ln[data-k="h1"],.fj-ln[data-k="h2"],.fj-ln[data-k="h3"]{font-weight:650;font-size:1.2em}
.fj-ln[data-k="quote"]{border-left:3px solid var(--fj-line);padding-left:14px;color:var(--fj-soft)}
.fj-ln[data-k="ul"],.fj-ln[data-k="ol"]{padding-left:1.3em;position:relative}
.fj-ln[data-k="ul"][data-open="false"]::before{content:"•";position:absolute;left:.3em}
.fj-ln[data-k="hr"]{border-bottom:1px solid var(--fj-line)}
.fj-tk[data-k="strong"]{font-weight:700}
.fj-tk[data-k="em"]{font-style:italic}
.fj-tk[data-k="code"]{font-family:ui-monospace,Menlo,monospace;font-size:.86em;background:var(--fj-wash);border-radius:4px}
.fj-tk[data-k="link"]{text-decoration:underline;text-underline-offset:3px}
.fj-foot{flex:none;display:flex;align-items:center;gap:8px;min-height:32px;padding:2px 24px;color:var(--fj-soft);font-size:12px;border-top:1px solid var(--fj-line)}
@media (max-width:820px){
.fj-bar{flex-wrap:wrap;padding:6px 8px}
.fj-bar .fj-name{order:-1;flex:1 0 100%}
.fj-list{position:absolute;z-index:20;background:var(--fj-paper);bottom:33px;max-height:60vh;border:1px solid var(--fj-line);border-radius:0 10px 0 0}
.fj-page{padding:0 14px 40vh}
.fj-sec{margin:0 -14px;padding-left:14px;padding-right:14px}
.fj-no{font-size:68px}
.fj-page .fj-h{font-size:23px}
.fj-sec[data-opens="true"] .fj-h{font-size:26px}
.fj-wrap{position:static}
.fj-bar{position:relative}
.fj-pop{left:8px;right:auto;max-width:calc(100vw - 16px)}
.fj-right{left:auto;right:8px}
}`,

  mount(ctx) {
    const d = ctx.doc, win = d.defaultView, byId = ctx.byId, record = etudeRecord(d);
    const root = byId("fj"), pick = byId("fjPick"), page = byId("fjPage"), list = byId("fjList");
    if (!root || !pick || typeof root.after !== "function" || !d.body || typeof d.body.append !== "function") return;   // a headless parse
    const env = { app: ctx.door.id, v: ETUDE_V };
    const named = (c) => `${pretty(c.key || "")} ${{ major: "major", harm: "harmonic minor", mel: "melodic minor" }[c.scale] || ""} étude`.trim();
    if (d.getElementById("focusGuest")) {   // this page is an étude in somebody's journal: it has none of its own
      root.remove(); pick.remove(); byId("fjFocus").remove();
      const card = { neck: "fieldSvg", staff: "stSvg", keys: "kySvg", "chart-line": "tlScroll", metronome: "metroBtn" };
      const rail = byId("fdRail"), fold = byId("fdRailBtn");
      win.queueMicrotask(() => { if (rail && fold && !rail.classList.contains("fd-shut")) fold.click(); });   // the neck comes to be played, as it does on the journal's own bench
      win.queueMicrotask(() => focusSeam({ doc: d, app: env.app, v: env.v, title: ctx.door.present.title, snapshot: () => record.snapshot(), name: named, say: (s) => prose(s),
        apply: (s) => { const snap = { ...s }; for (const b of checkEtude(snap)) delete snap[b.key]; record.restore(snap); announce(d, STEP_CHANGED, { index: 0, request: true }); },
        stop: () => announce(d, CLOCK, { run: false }), bury: ["header", "footer"], notes: null,
        cards: FOCUS_ELEMENTS.map((e) => ({ id: e.type, title: e.title, hint: e.hint, chosen: e.type === "neck", find: () => byId(card[e.type]).closest(".board,.card") })) }));
      return;
    }
    byId("paletteBtn").after(byId("fjFocus"));   // the Notepad's row, where every app has it (hub/focus-seam.mjs)
    d.body.append(root, pick);   // out of the hidden seat: a page of its own, beside the bench
    const KEY = `${ctx.door.id}.v1.focus`, LOOK = `${KEY}.look`, SAVED = `${KEY}.saved`;
    const el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const btn = (text, act, label) => { const b = el("button", "", text); b.type = "button"; if (label) { b.setAttribute("aria-label", label); b.title = label; } b.addEventListener("click", act); return b; };
    const store = { get: (k) => { try { return JSON.parse(win.localStorage.getItem(k)); } catch { return null; } },
      set: (k, v) => { try { win.localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };

    let j = null;                  // the journal being written
    let inFile = false;            // this page IS a saved journal
    let dirty = false, opener = null, undone = null, editor = null;
    const live = new Map();        // section id → { node, editor, giveBack }
    const say = (text, undo = null) => { byId("fjSay").textContent = text; undone = undo; byId("fjUndo").hidden = !undo; };

    /* ---- keeping ---- */
    let timer = 0;
    let stored = null, kept = true;   // the draft as this tab last read or wrote it, and whether the browser is keeping one
    const held = () => JSON.stringify(store.get(KEY) ?? null);
    const keep = () => {
      timer = 0;
      if (!j || inFile) return;
      if (stored !== null && held() !== stored) { say("Another tab has changed the journal kept in this browser, so this one is not being kept. Use Save so you do not lose it."); return; }
      kept = store.set(KEY, tidy(j)); stored = held();
      if (kept) { if (!undone) say("Draft kept in this browser. Save makes a file you can move."); }
      else say("This browser is not keeping a draft: use Save before you leave.");
    };
    const touched = () => { dirty = true; if (inFile) { if (!undone) say("Changed since it was saved: Save writes a new file."); return; } if (!timer) timer = win.setTimeout(keep, 400); };
    /* what was last saved to a file, as a mark of the draft it was made from: the Slog's "Saved" and "Not saved" read it */
    const filed = () => { if (!inFile && kept && held() !== "null") store.set(SAVED, draftMark(held())); };
    const flush = () => { if (timer) { win.clearTimeout(timer); keep(); } };
    win.addEventListener("pagehide", flush);
    win.addEventListener("beforeunload", (e) => { if (dirty && inFile) { e.preventDefault(); e.returnValue = ""; } });

    /* ---- the études: which one is up, both ways ---- */
    let on = null, asIs = "";      // the étude on the bench (null: the journal's own), and its body as the bench first said it
    let running = false;
    listen(d, CLOCK_STATE, (m) => { if (!m) return; if (m.running && !running) hush(null); running = !!m.running; });
    /* THE GUESTS: section id → its frame. An étude whose app is not this one, or that was added here, plays in a frame */
    const guests = new Map(), source = appSources(win, { app: env.app, html: PAGE.source }, PAGE.apps);
    const hush = (but) => { for (const [id, g] of guests) if (id !== but) g.stop(); };
    const holder = (id) => (id === null ? j : j.etudes.find((e) => e.id === id));
    const appOf = (id) => etudeOfJournal(j, id).app || env.app;
    const framed = (id) => appOf(id) !== env.app || j.sections.some((s) => ofSec(s) === id && s.element && s.element.type === "app");
    const ofSec = (s) => s.of || null;
    const first = (id) => j.sections.find((s) => ofSec(s) === id);
    const paragraph = (id = null) => { if (appOf(id) !== env.app) return holder(id).said || null; if (!bodyOf(j, id)) return null; try { return prose(readEtudeBlock(bodyOf(j, id)).snapshot); } catch { return null; } };
    const follow = () => {
      if (!j || root.hidden || framed(on) || !bodyOf(j, on)) return;   // (a journal begun with words alone has no étude to follow)
      if (due) { win.clearTimeout(due); due = 0; }
      const body = etudeBlockBody(record.snapshot(), env);
      if (body === asIs) return;   // brought up and not changed: an old entry keeps exactly what it said
      asIs = body;
      if (on === null) j.etude = body; else j.etudes.find((e) => e.id === on).etude = body;
      rename(on, named(record.snapshot())); reword(); touched();
    };
    const intro = (id) => (id === null ? j.sections.find((x) => x.id === "s1") : first(id));   // the section that introduces an étude
    const called = new Map();      // étude → the name its settings gave it, so a title nobody changed keeps up
    const rename = (id, name) => {
      const s = intro(id), was = called.get(id); called.set(id, name);
      if (!s || s.title !== was || was === name) return;
      s.title = name; if (id !== null) holder(id).title = name;
      live.get(s.id).node.querySelector("input").value = name; paintList();
    };
    /* THE ÉTUDE IN ITS OWN APP: the link carries its settings, as an étude block in the fragment (engine/etude-link.mjs) */
    const linkOf = (id, site = false) => {
      const app = appOf(id), h = holder(id), g = guestOf(app); let frag = h.link;
      if (!g || !bodyOf(j, id)) return null;
      if (app === env.app) try { frag = toFragment(readEtudeBlock(bodyOf(j, id)).snapshot, env); } catch { frag = null; }
      if (frag == null) return { none: frag === null };
      const here = /^http/.test(win.location.protocol) && /\/studies\/multetudes\/study\.html$/.test(win.location.pathname) && !site;
      return { text: `Open in ${g.title}`, url: `${here ? ".." : "https://atetudes.com/studies"}/${app}/study.html${frag}` };
    };
    const reword = () => {
      const next = paragraph(), s = j.sections.find((x) => x.id === "s1"), at = live.get("s1");
      if (s && at && next && next !== j.prose && s.text === j.prose) { j.prose = next; at.editor.set(next); }   // still the page's own words: it keeps up
      paintSource();
    };
    let due = 0;
    record.onChange(() => { if (j && !root.hidden && !due) due = win.setTimeout(() => { due = 0; follow(); }, 120); });
    /** put an étude on the bench → what could not be used, in words */
    const bring = (id) => {
      if (framed(id) || !bodyOf(j, id)) { on = id; return ""; }   // its own app has it, or it is words alone: the bench stays as it is
      const r = etudeOfJournal(j, id), bad = [...r.flagged.map((f) => ({ key: f.key || `line ${f.n}`, reason: f.reason })), ...checkEtude(r.snapshot)];
      let note = "";
      const snap = { ...r.snapshot };
      for (const b of bad) delete snap[b.key];
      if (running) announce(d, CLOCK, { run: false });
      record.restore(snap);
      announce(d, STEP_CHANGED, { index: 0, request: true });
      if (bad.length) note = `skipped ${bad.map((b) => `${b.key} (${b.reason})`).join("; ")}`;
      on = id; asIs = etudeBlockBody(record.snapshot(), env); called.set(id, named(record.snapshot()));
      return note;
    };
    const photograph = (id) => flatSvg(byId(id));   // a picture of a board: the drawing it has just made
    const pictures = new Map();    // section id → its drawing, while another étude is up
    const putAway = (s) => {
      const at = live.get(s.id), kind = s.element && elementOf(s.element.type);
      if (!at || !at.giveBack || !kind) return;
      if (kind.picture && !root.hidden) pictures.set(s.id, photograph(kind.picture));
      at.giveBack(); at.giveBack = null;
    };
    /* EVERY SEAT FILLED: the live card where its étude is up (once), the picture and its Play everywhere else */
    const seat = () => {
      const used = new Set(), want = [];
      for (const s of j.sections) {
        const kind = s.element && elementOf(s.element.type);
        if (!kind) continue;
        const yes = (kind.shared || ofSec(s) === on) && !used.has(s.element.type);
        if (yes) used.add(s.element.type); else putAway(s);
        want.push([s, kind, yes]);
      }
      for (const [s, kind, yes] of want) {
        const at = live.get(s.id);
        if (yes) { if (!at.giveBack) { at.seat.textContent = ""; at.giveBack = kind.mount(ctx, at.seat, s.element); } continue; }
        const name = ofSec(s) ? j.etudes.find((e) => e.id === s.of).title : j.title, pic = el("button", "fj-pic"), img = pictures.get(s.id);
        pic.type = "button"; pic.setAttribute("aria-label", `Play ${name || "this étude"}`);
        pic.append(el("span", "fj-go", "▶ Play this étude"), img || el("span", "fj-small", `${kind.title} shows this étude while it is up.`));
        pic.addEventListener("click", () => { const note = raise(ofSec(s)); announce(d, PLAY, { run: true }); if (note) say(note); });
        at.seat.textContent = ""; at.seat.append(pic);
      }
    };
    const raise = (id) => {   // bring one up: the page stays where the reader's eye is
      follow();
      for (const s of j.sections) putAway(s);
      const note = bring(id);
      seat(); settle(); return note;
    };
    /* each of the others is brought up once, so that its picture is drawn by the boards themselves */
    const tour = (end) => {
      const ids = etudesIn(j).map((e) => e.id).filter((id) => id !== end && !framed(id));
      let note = "";
      for (const id of [...ids, end]) { const n = raise(id); if (id === end) note = n; }
      return note;
    };

    /* ---- the page ---- */
    const paintSource = () => {
      for (const s of j.sections) { const at = live.get(s.id); if (at && at.about) {
        const yes = first(s.of) === s, h = holder(s.of), p = paragraph(s.of), want = h.words ?? p ?? "";
        at.about.hidden = !yes; if (p) h.said = p;
        if (yes && at.told !== want) { at.told = want; at.tell.set(want); }
        if (yes) paintLine(at.line, h.words === undefined, s.of);
      } }
      const at = live.get("s1"), s = j.sections.find((x) => x.id === "s1");
      if (!at || !at.source) return;
      at.source.hidden = !j.etude;   // words alone: nothing was written from settings
      paintLine(at.source, s.text === paragraph(), null);
    };
    /* under every description: whose words they are, the way back to the étude's own, and the étude in its app */
    const line = (again) => { const p = el("p", "fj-small"), a = el("a"); a.target = "_blank"; a.rel = "noopener"; p.append(el("span"), " ", btn("Write it again from the étude", again), " ", a); return p; };
    const paintLine = (p, same, id) => {
      const [text, again, a] = p.children, to = linkOf(id), g = guestOf(appOf(id));
      text.textContent = same ? "Written from the étude’s settings. Change it as you like." : "These words are yours now."; again.hidden = same;
      a.hidden = !to || !to.url; if (!a.hidden) { a.textContent = `${to.text} ↗`; a.href = to.url; a.title = /#/.test(to.url) ? "Opens this étude, with its settings, in a new tab" : `${g.title} opens with its own starting settings`; }
      if (to && to.none) text.textContent += " Changes you typed stay on this computer, so this étude has no link.";
    };
    const build = (s) => {
      const node = el("section", "fj-sec"), head = el("div", "fj-head"), top = el("div", "fj-col"), under = el("div", "fj-col");
      const num = el("span"), name = el("input", "fj-h");
      name.type = "text"; name.value = s.title; name.placeholder = "Untitled"; name.setAttribute("aria-label", "Section title");
      name.addEventListener("focus", () => current(s.id));
      name.addEventListener("input", () => { s.title = name.value; paintList(); touched(); });
      head.append(num, btn("↑", () => shift(s.id, -1), "Move this section up"), btn("↓", () => shift(s.id, 1), "Move this section down"), btn("Remove", () => drop(s.id), "Remove this section"));
      const no = el("div", "fj-no"); no.setAttribute("aria-hidden", "true");
      top.append(no, head, name); node.append(top);
      const at = { node, num, no, giveBack: null, source: null };
      if (s.of) {   // the étude's description, the same as the first one's: written from its settings until the player changes it
        at.about = el("div"); top.append(at.about); at.told = "";
        at.tell = mountProse(at.about, { text: "", label: "About this étude", placeholder: "About this étude…",
          onChange: (t) => { if (t === at.told) return; at.told = t; const h = holder(s.of); if (t === (paragraph(s.of) || "")) delete h.words; else h.words = t; paintLine(at.line, h.words === undefined, s.of); touched(); },
          onFocus: () => { editor = at.tell; current(s.id); } });
        at.line = line(() => { delete holder(s.of).words; paintSource(); touched(); }); at.about.append(at.line);
      }
      if (s.element) {
        at.seat = el("div", "fj-el"); node.append(at.seat);
        if (s.element.type === "app") win.queueMicrotask(() => { if (live.get(s.id) === at) host(s, at); });
        else if (!elementOf(s.element.type)) at.seat.append(el("p", "fj-small", `This page cannot show “${s.element.type}”. It stays in the journal.`));
      }
      node.append(under);
      at.editor = mountProse(under, { text: s.text, label: s.title || "Section", placeholder: "Write here…",
        onChange: (t) => { s.text = t; if (s.id === "s1") paintSource(); touched(); }, onFocus: () => { editor = at.editor; current(s.id); } });
      if (s.id === "s1") {
        at.source = line(() => { const p = paragraph(); if (p) { j.prose = p; at.editor.set(p); } });
        under.append(at.source);
      }
      live.set(s.id, at);
      return at;
    };
    const toFrag = (data, e) => { if (data === false) return ""; try { return toFragment(data, e); } catch { return null; } };
    /* A GUEST'S SECTION: its app's name, the cards it can show, and "All settings", over the frame */
    const host = (s, at) => {
      const app = appOf(ofSec(s)), bar = el("div", "fj-gbar"), e = s.element, g = guestOf(app);
      at.seat.append(bar); bar.append(el("b", "", g ? g.title : app));
      const press = (b, yes) => { b.setAttribute("aria-pressed", String(yes)); return b; };
      const paintBar = (cards) => {
        bar.textContent = ""; bar.append(el("b", "", g ? g.title : app));
        if (!at.all) for (const c of cards) bar.append(press(btn(c.title, () => {
          const now = e.cards.includes(c.id) ? e.cards.filter((x) => x !== c.id) : [...e.cards, c.id];
          if (!now.length) { say("An étude keeps at least one card. Remove the section to take it out."); return; }
          e.cards = now; frame.show(); paintBar(cards); touched();
        }), e.cards.includes(c.id)));
        bar.append(press(btn(at.all ? "Show the cards only" : "All settings", () => { at.all = !at.all; frame.show(); paintBar(cards); }), !!at.all));
      };
      const keepUp = (m, quiet) => {
        const h = holder(ofSec(s)), body = etudeBlockBody(m.data, { app, v: etudeOfJournal(j, ofSec(s)).v || 1 }), moved = body !== h.etude;
        const plain = s.title === at.gave; h.etude = body; h.said = m.said; h.link = toFrag(m.link, { app, v: etudeOfJournal(j, ofSec(s)).v || 1 }); at.gave = m.name;
        if (h === j) { if (!called.has(null)) called.set(null, m.name); rename(null, m.name); }
        else if (plain && s.title !== m.name) { s.title = h.title = m.name; at.node.querySelector("input").value = m.name; paintList(); }
        reword(); if (moved && !quiet) touched();
      };
      at.gave = at.fresh ? s.title : null;
      const frame = mountGuest(win, at.seat, { app, source, want: () => ({ data: etudeOfJournal(j, ofSec(s)).snapshot, cards: e.cards || null, all: !!at.all, light: theme() === "light" }), on: {
        ready: (m) => {
          if (!e.cards) e.cards = m.cards.filter((c) => c.chosen).map((c) => c.id);
          if (at.gave === null && s.title === m.name) at.gave = m.name;
          paintBar(m.cards); keepUp(m, true); },
        changed: (m) => keepUp(m),
        sound: () => { hush(s.id); if (running) announce(d, CLOCK, { run: false }); },
        failed: (err) => { frame.frame.hidden = true; bar.append(el("span", "", `This étude could not be opened: ${err.message}. It stays in the journal.`), btn("Try again", () => { at.giveBack(); at.seat.textContent = ""; host(s, at); })); },
      } });
      guests.set(s.id, frame);
      at.giveBack = () => { guests.delete(s.id); frame.remove(); at.giveBack = null; };
    };
    const close = (id) => { const at = live.get(id); if (!at) return; at.editor.destroy(); if (at.tell) { at.tell.destroy(); if (editor === at.tell) editor = null; } if (at.giveBack) at.giveBack(); at.node.remove(); live.delete(id); if (editor === at.editor) editor = null; };
    const settle = () => win.dispatchEvent(new win.Event("resize"));   // the boards draw for the room they have now
    const paintPage = () => {   // a section that stays is moved, never rebuilt: its words keep their cursor and their undo
      for (const id of [...live.keys()]) if (!j.sections.some((s) => s.id === id)) close(id);
      j.sections.forEach((s, i) => { const at = live.get(s.id) || build(s); if (page.childNodes[i] !== at.node) page.insertBefore(at.node, page.childNodes[i] || null); });
      chapters();
      if (on !== null && !j.sections.some((s) => s.of === on)) raise(null); else { seat(); settle(); }
      paintList(); paintSource();
    };
    /* WHERE ONE ÉTUDE ENDS AND THE NEXT BEGINS (Daniel, 261217: "something more elegant than a simple line"): a large quiet
     * numeral over its first section, room above it, and the paper changing tone under every other étude. A journal of one
     * étude has none of this. A section is in the étude it follows: `chapter` is the étude's number on the page */
    const chapter = new Map();
    const chapters = () => {
      const many = j.sections.some((s) => s.of), opens = new Set(); let n = 0;
      chapter.clear(); page.dataset.many = String(many);
      j.sections.forEach((s, i) => { const id = ofSec(s); if (many && (i === 0 || (id !== null && first(id) === s))) { n++; opens.add(s.id); } chapter.set(s.id, n); });
      j.sections.forEach((s, i) => {
        const at = live.get(s.id), c = chapter.get(s.id), next = j.sections[i + 1], open = opens.has(s.id);
        at.node.dataset.opens = String(open); at.node.dataset.alt = String(many && c % 2 === 0); at.node.dataset.closes = String(many && (!next || opens.has(next.id)));
        at.no.textContent = open ? String(c) : ""; at.num.textContent = many ? (open ? `Étude ${c}` : "") : String(i + 1);
      });
    };
    const paintList = () => {
      list.textContent = "";
      j.sections.forEach((s, i) => { const b = btn("", () => { live.get(s.id).node.scrollIntoView({ block: "start" }); current(s.id); if (win.innerWidth <= 820) toc(false); });
        const at = live.get(s.id).node.dataset, many = page.dataset.many === "true";
        b.dataset.sec = s.id; b.dataset.opens = at.opens; b.dataset.in = String(many && at.opens !== "true");
        b.append(...(many ? (at.opens === "true" ? [el("span", "", String(chapter.get(s.id)))] : []) : [el("span", "", String(i + 1))]), el("span", "", s.title || "Untitled")); list.append(b); });
      point(here);
    };
    /* WHERE YOU ARE: the section you wrote in or chose stays the current one for as long as any of it is on screen,
     * however the page scrolls under it (a repaint moves it too); once it has gone, the section at the top is. */
    let here = "s1", pinned = null;
    const current = (id) => { pinned = id; point(id); };
    const point = (id) => { here = id; for (const b of list.children) b.setAttribute("aria-current", String(b.dataset.sec === id)); };
    for (const kind of ["pointerdown", "input"]) page.addEventListener(kind, (e) => {   // back in words that never lost the cursor
      const words = e.target.closest(".fj-ed, .fj-h"), at = words && [...live].find(([, x]) => x.node.contains(words));
      if (at && at[0] !== pinned) current(at[0]);
    });
    page.addEventListener("scroll", () => {
      const box = page.getBoundingClientRect(), y = box.top + 90, at = live.get(pinned), r = at && at.node.getBoundingClientRect();
      if (r && r.bottom > y && r.top < box.bottom) return;
      pinned = null;
      const s = j && [...j.sections].reverse().find((x) => live.get(x.id) && live.get(x.id).node.getBoundingClientRect().top <= y);
      if (s && s.id !== here) point(s.id);
    });
    const shift = (id, dir) => { if (moveSection(j, id, dir)) { paintPage(); live.get(id).node.scrollIntoView({ block: "nearest" }); touched(); } };
    const drop = (id) => {
      const was = removeSection(j, id);
      if (!was) { say("A journal keeps at least one section."); return; }
      if (here === id) current(j.sections[Math.max(0, was.at - 1)].id);
      paintPage(); touched();
      say(`Removed “${was.section.title || "Untitled"}”.`, () => { j.sections.splice(Math.min(was.at, j.sections.length), 0, was.section); paintPage(); touched(); });
    };
    byId("fjUndo").addEventListener("click", () => { const u = undone; say(""); if (u) u(); });

    /* ADD: every element not already here, and plain writing. Elements built in the journal will be offered here too. */
    const paintAdd = () => {
      const pop = byId("fjAddPop"); pop.textContent = "";
      const at = j.sections.find((s) => s.id === here), of = at && at.of;   // a card joins the étude it is added beside
      const done = (s) => { paintPage(); const x = live.get(s.id); x.node.scrollIntoView({ block: "start" }); touched(); return x; };
      const add = (title, element) => { pops(); if (element && !of && !j.etude && !elementOf(element.type).shared) { j.etude = asIs = etudeBlockBody(record.snapshot(), env); on = null; } const x = done(insertSection(j, { title, element, after: here, of: element && !elementOf(element.type).shared ? of : undefined })); if (!element) x.node.querySelector("input").focus(); };
      const item = (title, hint, act) => { const b = btn("", act); b.append(el("b", "", title), el("span", "fj-small", hint)); pop.append(b); };
      item("Writing", "an empty section", () => add("", null));
      for (const e of FOCUS_ELEMENTS) if ((e.shared || !framed(of || null)) && !j.sections.some((s) => s.element && s.element.type === e.type && (e.shared || ofSec(s) === (of || null)))) item(e.title, e.hint, () => add(e.title, { type: e.type }));
      pop.append(el("hr"), el("span", "fj-small", "Another étude, from")); another(pop, here);
      const more = notes().filter((x) => !has(x));
      if (more.length) pop.append(el("hr"), el("span", "fj-small", "From the notepad"));
      for (const n of more) item(n.title, n.hint, () => { pops(); const s = addNote(j, { ...n, after: here }); const x = done(s); if (s.of && !framed(s.of)) raise(s.of); x.node.scrollIntoView({ block: "start" }); });
    };

    /* ANOTHER ÉTUDE: any app's, live in a section of its own, with its settings open so it can be made here */
    const another = (box, after) => {
      for (const g of GUESTS) {
        const b = btn("", () => {
          pops(); more(false);
          const data = g.app === env.app ? record.snapshot() : {}, e = { app: g.app, v: g.app === env.app ? env.v : 1 };
          const s = addNote(j, { title: g.app === env.app ? named(data) : g.title, etude: etudeBlockBody(data, e), element: { type: "app" }, after });
          paintPage(); const at = live.get(s.id); at.all = at.fresh = true;
          at.node.scrollIntoView({ block: "start" }); current(s.id); touched();
          say(`${g.title} is open below with all its settings. Set it up, then choose “Show the cards only”.`);
        });
        b.append(el("b", "", g.title), el("span", "fj-small", g.hint)); box.append(b);
      }
    };
    const more = (yes) => { const box = byId("fjMorePop"); box.textContent = ""; box.hidden = !yes; byId("fjMore").setAttribute("aria-expanded", String(yes)); if (yes) another(box, j.sections.at(-1).id); };
    byId("fjMore").addEventListener("click", () => more(byId("fjMorePop").hidden));

    /* ---- the notepad ---- */
    /** what the notepad holds, as notes a journal can take: what is typed now, then every saved entry */
    const notes = () => {
      const api = notesOf(d); if (!hand && !api) return [];
      const { title, pad, entries } = hand ? hand.notes : api.read(), plain = / journal — \d{4}-\d\d-\d\d$/;   // the notepad's own default name says nothing
      const out = pad.trim() ? [{ title: title && !plain.test(title) ? title : "Notepad", text: pad.trim(), from: "pad", hint: "what is typed there now" }] : [];
      for (const e of entries) {
        const p = e.payload, mine = p && guestOf(p.app) && p.data && typeof p.data === "object";
        let etude = null; if (mine) try { const { app: _a, v: _v, ...data } = p.data; etude = etudeBlockBody(data, { app: p.app, v: p.v || ETUDE_V }); } catch { /* its words still come */ }
        const day = e.savedAt ? new Date(e.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
        const native = mine && p.app === env.app, name = !mine ? "" : native ? named(p.data) : e.name || guestOf(p.app).title;
        const own = e.heading && !plain.test(e.heading);
        out.push({ title: own ? e.heading : [etude ? name : "Note", day].filter(Boolean).join(", "), text: e.text.trim(), from: e.id, etude, ...(etude && !native ? { said: e.said, ...(e.link !== undefined ? { link: toFrag(e.link, { app: p.app, v: p.v || 1 }) } : {}), element: { type: "app" } } : {}),
          hint: [own && etude ? name : "", etude ? "with its étude" : "words only", own ? day : ""].filter(Boolean).join(" · ") });
      }
      return out;
    };
    const has = (n, k = j) => k.sections.some((s) => s.from === n.from && (n.from !== "pad" || s.text === n.text));
    const mark = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
    byId("fjLog").addEventListener("click", () => {
      pops(); follow();
      const api = notesOf(d), had = new Map(api.read().entries.map((e) => [e.id, e]));
      const entry = (heading, secs, body, from) => {
        const text = secs.map((s, i) => [i ? `**${s.title}**` : "", s.text.trim()].filter((x, k) => x && s.text.trim()).join("\n\n")).filter(Boolean).join("\n\n");
        const was = from && had.get(from);
        if (was && was.text.trim() === text) return null;   // already there, word for word
        const r = body && readEtudeBlock(body);
        return { id: from && !was ? from : `focus-${j.id}-${mark(heading + text + body)}`, savedAt: new Date().toISOString(), heading, text,
          payload: r ? { app: r.app || ctx.door.id, v: r.v || ETUDE_V, data: r.snapshot } : null };
      };
      const all = etudesIn(j).map((e) => entry(e.title || "Journal", e.sections.filter((s) => !s.from || e.id), e.etude, e.id && (e.sections.find((s) => s.from) || {}).from));
      for (const s of j.sections) if (s.from && !s.of) all.push(entry(s.title, [s], null, s.from === "pad" ? null : s.from));
      const { added, refused } = api.file(all.filter(Boolean));
      say([`Filed ${added} new note${added === 1 ? "" : "s"} in the ${hand ? "Multetudes " : ""}Practice log.`, ...refused.map((x) => `“${x.heading}” was not filed: ${x.reason}.`)].join(" "));
    });

    /* ---- the bar ---- */
    const POPS = [["fjAdd", "fjAddPop"], ["fjLook", "fjLookPop"], ["fjSave", "fjSavePop"]];
    const pops = (open = null) => { for (const [b, p] of POPS) { const on = p === open && byId(p).hidden; byId(p).hidden = !on; byId(b).setAttribute("aria-expanded", String(on)); } };
    for (const [b, p] of POPS) byId(b).addEventListener("click", () => { if (b === "fjAdd") paintAdd(); pops(p); });
    d.addEventListener("pointerdown", (e) => { if (!root.hidden && !e.target.closest(".fj-wrap")) pops(); });
    d.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!pick.hidden) { no(); return; }
      if (paper.open()) { paper.shut(); byId("fjSave").focus(); return; }
      const open = !root.hidden && POPS.find(([, p]) => !byId(p).hidden);
      if (open) { pops(); byId(open[0]).focus(); }
    });
    const toc = (on) => { list.hidden = !on; byId("fjToc").setAttribute("aria-expanded", String(on)); settle(); };
    byId("fjToc").addEventListener("click", () => toc(list.hidden));
    for (const [text, label, op] of FORMATS) {
      const b = btn(text, () => { if (editor) editor.format(op); else say("Click into your writing first, then choose a format."); }, label);
      b.addEventListener("pointerdown", (e) => e.preventDefault());   // the words keep the cursor
      byId("fjTools").append(b);
    }
    byId("fjTitle").addEventListener("input", (e) => { j.title = e.target.value; touched(); });
    const look = { face: "serif", size: "19", ...(store.get(LOOK) || {}) };
    const paintLook = () => {
      root.style.setProperty("--fj-face", look.face === "sans" ? "Helvetica,Arial,sans-serif" : "Georgia,STIXGeneral,'Arial Unicode MS','Iowan Old Style',serif");
      root.style.setProperty("--fj-size", `${Number(look.size) || 19}px`);
      byId("fjFace").value = look.face; byId("fjSize").value = look.size;
    };
    for (const [id, k] of [["fjFace", "face"], ["fjSize", "size"]]) byId(id).addEventListener("change", (e) => { look[k] = e.target.value; store.set(LOOK, look); paintLook(); });
    paintLook();
    /* COLOURS: the page's one theme, by its own button (theme-switch), which the journal covers while it is open */
    const theme = () => (d.documentElement.getAttribute("data-theme") === "light" ? "light" : "stage");
    byId("fjLook").addEventListener("click", () => { byId("fjTheme").value = theme(); });
    byId("fjTheme").addEventListener("change", (e) => { if (e.target.value !== theme()) { byId("themeBtn").click(); for (const g of guests.values()) g.theme(theme() === "light"); if (j.etudes.length) tour(on); } });   // the pictures are drawn again in the new colours
    if (!d.documentElement.requestFullscreen) byId("fjFull").hidden = true;
    byId("fjFull").addEventListener("click", () => { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => say("This browser would not go full screen.")); });

    /* ---- save ---- */
    const file = (text, type, ext) => {
      pops();
      const url = win.URL.createObjectURL(new win.Blob([text], { type })), a = el("a");
      a.href = url; a.download = fileName(j.title, ext); d.body.append(a); a.click(); a.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 10000);
      return a.download;
    };
    const carried = () => [...new Set(etudesIn(j).map((e) => appOf(e.id)))].filter((a) => a !== env.app);
    byId("fjSave").addEventListener("click", () => { const n = carried().length; byId("fjHow").textContent = n ? `Carries ${n + 1} apps so it needs no connection, so it is a few MB` : "About 1 MB"; });
    const saveWeb = async () => {   // → the file's name; throws why not
      const apps = {};
      for (const a of carried()) { try { apps[a] = await source(a); } catch (e) { throw new Error(`Not saved: ${(guestOf(a) || { title: a }).title} could not be put in the file (${e.message}). Try again when you are online.`); } }
      return file(toPage(j, PAGE.source, apps), "text/html", "html");
    };
    byId("fjHtml").addEventListener("click", async () => {
      follow(); pops(); let n; try { n = await saveWeb(); } catch (e) { say(e.message); return; }
      flush(); filed(); dirty = false; say(`Saved ${n} to your downloads. Open it to go on writing.`);
    });
    /* ON PAPER (2026-12-24): a PDF through the browser's print window, or a Word file; which necks print is
     * asked first. Neither opens here again, so neither makes the journal "Saved" */
    const paper = paperSaver(win, { veil: byId("fjPaper"), head: byId("fjPaperHead"), list: byId("fjPaperList"), note: byId("fjPaperNote"), go: byId("fjPaperGo"), cancel: byId("fjPaperNo") }, {
      journal: () => tidy(j), appOf, source, face: () => look.face, about: (id) => paragraph(id), file, back: () => byId("fjSave").focus(),
      link: (id) => { const to = linkOf(id, true); return to && to.url ? to : null; },
      done: (text) => { flush(); say(text); byId("fjSave").focus(); } });
    for (const [id, kind] of [["fjPdf", "pdf"], ["fjWord", "word"]]) byId(id).addEventListener("click", () => { follow(); pops(); if (running) announce(d, CLOCK, { run: false }); hush(null); paper.ask(kind); });
    /* THE NOTE PLAYS (261217, Daniel: "Is there a reason the MD format for Obsidian can't include the embedded code"): the
     * same code Copy embed code writes, its frame measured in the real player; an app with no player of its own gets its
     * link. When the player cannot be reached to be measured, the frame has the door's general height, and it is said. */
    const fits = new Map(), embed = ctx.door.embed;
    let writing = false;
    byId("fjMd").addEventListener("click", async () => {
      if (writing) return;
      follow(); pops(); writing = true;
      const of = j, plays = new Map(), seen = new Set(of.sections.map((s) => s.of || null)), all = etudesIn(of).map((e) => e.id).filter((id) => seen.has(id) && linkOf(id, true)?.url);
      const live = all.filter((id) => embed && appOf(id) === env.app);
      let missed = win.navigator.onLine === false;   // the note is saved either way: the player only tells it how tall to be
      for (const id of all) {
        const to = linkOf(id, true), frag = to.url.slice(to.url.indexOf("#"));
        if (!live.includes(id)) { plays.set(id, `[${to.text}](${to.url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`); continue; }
        if (!fits.has(frag) && !missed) {
          say(`Fitting the player to its étude: ${live.indexOf(id) + 1} of ${live.length}…`);
          try { const got = await measureInPlayer(d, embed.player + frag, FIT_WIDTHS, { limit: 10000 }); fits.set(frag, { stretches: fitStretches(got), tallest: Math.max(...got.map((x) => x[1])) }); }
          catch { missed = true; }
        }
        plays.set(id, embedMarkup({ src: embed.player + frag, open: embed.open + frag, height: embed.height, fit: fits.get(frag) || null }).trim());
      }
      writing = false;
      if (j !== of) return;   // another journal was opened meanwhile
      const n = file(toMarkdown(of, (id) => plays.get(id) || null), "text/markdown", "md"); flush(); filed();
      if (live.some((id) => !fits.has(linkOf(id, true).url.replace(/^[^#]*/, "")))) { say(`Saved ${n} to your downloads. The player could not be measured from here, so there may be space under it in the note.`); return; } say(`Saved ${n} to your downloads. The web page is the one that opens here again.`); });

    /* ---- open and close ---- */
    const bench = d.querySelector(".wrap");
    const show = (end = null) => {
      ask(false); opener = d.activeElement;
      root.hidden = false; bench.inert = true; d.body.style.overflow = "hidden";
      byId("fjTitle").value = j.title;
      if (win.innerWidth <= 820) toc(false);
      pictures.clear(); paintPage();
      const rest = j.etude ? null : (j.etudes.find((e) => !framed(e.id) && first(e.id)) || { id: null }).id;   // words alone: the first étude that has a bench to be on
      const note = tour(end && !framed(end) ? end : rest), top = end && first(end);
      page.scrollTop = 0; current(top ? top.id : j.sections[0].id); page.focus();
      if (top) live.get(top.id).node.scrollIntoView({ block: "start" });
      if (note) { say(note); return; }
      const fresh = inFile ? [] : notes().filter((n) => !has(n) && !(j.seen || []).includes(n.from));
      if (fresh.length) { say(`Your notepad has ${fresh.length} note${fresh.length === 1 ? "" : "s"} this journal does not. Add puts ${fresh.length === 1 ? "it" : "them"} here.`); saw(); return; }
      say(inFile ? "This page is your journal. Save writes a new copy with your changes." : "Your words stay on this computer. Save makes a file you can move.");
    };
    const saw = () => { j.seen = [...new Set([...(j.seen || []), ...notes().map((n) => n.from).filter((x) => x !== "pad")])]; };
    const leave = () => {
      follow(); flush(); pops(); paper.shut();
      for (const id of [...live.keys()]) close(id);
      root.hidden = true; bench.inert = false; d.body.style.overflow = "";
      settle(); more(false);
      if (hand || over) tellHost("done"); else byId("fjFocus").focus();
    };
    byId("fjDone").addEventListener("click", leave);
    /* the journal kept here. Another tab may have gone on with it, so the browser's copy is read again, unless this tab
     * holds the only one (a saved page, or a browser that keeps nothing). */
    const draft = () => {
      if (j && (inFile || !kept || !root.hidden)) return j;
      const r = readJournal(store.get(KEY)); stored = held(); return r.journal || null;
    };
    const ask = (on) => {
      pick.hidden = !on; if (!root.hidden) return;
      bench.inert = on;
      byId("fjAsk").hidden = false; byId("fjWarn").hidden = true;
      if (!on) { if (!hand) byId("fjFocus").focus(); return; }
      const last = draft();
      byId("fjLast").hidden = !last;
      if (last) byId("fjLastNote").textContent = `“${last.title || "Journal"}” is the journal you started.`;
      byId("fjOpen").textContent = last ? "Start a new journal" : "Open the journal";
      paintNotes();
      byId("fjOpen").focus();
    };
    let offered = [];
    const paintNotes = () => {
      const ul = byId("fjNoteList"), all = byId("fjAll"); ul.textContent = "";
      offered = notes().map((n) => {
        const lab = el("label", "fj-choice"), box = el("input"); box.type = "checkbox"; box.checked = true;
        box.addEventListener("change", tally); lab.append(box, el("span", "", n.title), el("span", "fj-small", n.hint)); ul.append(lab);
        return [n, box];
      });
      byId("fjNotes").hidden = !offered.length; all.checked = true; tally();
    };
    const tally = () => { const n = offered.filter(([, b]) => b.checked).length, all = byId("fjAll"); all.checked = n > 0; all.indeterminate = n > 0 && n < offered.length; byId("fjNotesSay").textContent = `${n} of ${offered.length} come along`; };
    byId("fjAll").addEventListener("change", (e) => { for (const [, b] of offered) b.checked = e.target.checked; tally(); });
    let boxes = [];
    const choices = (cards) => { byId("fjChoices").textContent = ""; boxes = cards.map((e) => {
      const lab = el("label", "fj-choice"), box = el("input"); box.type = "checkbox"; box.checked = !!e.chosen;
      lab.append(box, el("span", "", e.title), el("span", "fj-small", e.hint)); byId("fjChoices").append(lab);
      return [e, box];
    }); };
    choices(FOCUS_ELEMENTS);
    byId("fjFocus").addEventListener("click", () => ask(true));
    /* OPENED OVER ANOTHER APP: it hands over its étude, and gets the screen back when the journal is done */
    let hand = null, over = false;   // over: opened from the Slog's box, on the journal kept here and with no étude in hand (2026-12-23)
    const tellHost = (word) => win.parent.postMessage({ focusJournal: 1, say: word }, win.location.origin);
    const no = () => { ask(false); if (hand && root.hidden) tellHost("done"); };
    if (win.parent !== win && /[?&]focus=1\b/.test(win.location.search)) {
      d.querySelector(".wrap").style.visibility = "hidden";   // the app behind is the one that asked
      win.addEventListener("message", (e) => {
        if (e.source !== win.parent || e.origin !== win.location.origin || !e.data || !e.data.focusHand || hand || over) return;
        if (e.data.open) {
          over = true; j = draft(); if (!j) { tellHost("done"); return; }
          bring(null); show(); tellHost("open");
          if (e.data.add) { more(true); byId("fjMore").scrollIntoView({ block: "start" }); byId("fjMorePop").querySelector("button").focus(); }
          return;
        }
        hand = e.data; choices(hand.cards); ask(true);
      });
      win.queueMicrotask(() => tellHost("ready"));
    }
    byId("fjCancel").addEventListener("click", no);
    pick.addEventListener("pointerdown", (e) => { if (e.target === pick) no(); });
    const guestCard = () => ({ type: "app", cards: chosen().length ? chosen().map((c) => c.id) : [hand.cards[0].id] });
    /* A NEW JOURNAL NEVER TAKES A STARTED ONE'S PLACE UNASKED (261217, Daniel: "content is lost. Need a warning and save
     * option"): save it as a page, add to it, or say so; and Undo brings back the one that was replaced. */
    byId("fjOpen").addEventListener("click", () => {
      const old = draft(); if (!old) { start(); return; }
      const n = old.sections.length;
      byId("fjWarnHead").textContent = `Save “${old.title || "Journal"}” first?`;
      byId("fjWarnNote").textContent = `You have already started that journal (${n} section${n === 1 ? "" : "s"}). ${inFile ? "This page shows one journal at a time" : "This browser keeps one journal at a time"}, so a new one takes its place.`;
      byId("fjWarnSay").textContent = ""; byId("fjAsk").hidden = true; byId("fjWarn").hidden = false; byId("fjKeepOld").focus();
    });
    byId("fjBack").addEventListener("click", () => { byId("fjWarn").hidden = true; byId("fjAsk").hidden = false; byId("fjOpen").focus(); });
    byId("fjJoinOld").addEventListener("click", () => byId("fjJoin").click());
    byId("fjDropOld").addEventListener("click", () => { const old = draft(); start(); if (old) say(`This new journal took the place of “${old.title || "Journal"}”.`, () => swap(old)); });
    byId("fjKeepOld").addEventListener("click", async () => {
      const b = byId("fjKeepOld"), old = draft(), was = j; if (b.disabled) return;
      b.disabled = true; byId("fjWarnSay").textContent = "Saving…"; j = old;
      try { const n = await saveWeb(); if (byId("fjWarn").hidden) { j = was; return; } start(); say(`“${old.title || "Journal"}” is in your downloads as ${n}. This is a new journal.`, () => swap(old)); }
      catch (e) { j = was; byId("fjWarnSay").textContent = e.message; }
      finally { b.disabled = false; }
    });
    const swap = (to) => {   // Undo, both ways: neither journal is lost
      follow(); called.clear(); const from = j; for (const id of [...live.keys()]) close(id);
      j = to; on = null; bring(null); show(); dirty = true; if (!inFile) keep();
      say(`“${to.title || "Journal"}” is back.`, () => swap(from));
    };
    const start = () => {
      called.clear();
      if (hand) {
        j = newJournal({ id: Date.now().toString(36), title: hand.name, snapshot: hand.data, envelope: { app: hand.app, v: hand.v }, prose: hand.said,
          elements: [{ title: hand.title, element: guestCard() }], notes: offered.filter(([, b]) => b.checked).map(([n]) => n) });
        j.said = hand.said; j.link = toFrag(hand.link, hand); called.delete(null); saw(); on = null; show(); dirty = true; keep(); return;
      }
      const snapshot = record.snapshot(); let words = ""; try { words = prose(snapshot); } catch { /* an étude with nothing to say yet */ }
      j = newJournal({ id: Date.now().toString(36), title: named(snapshot), snapshot, envelope: env, prose: words, elements: chosen(),
        notes: offered.filter(([, b]) => b.checked).map(([n]) => n) });
      saw(); on = null; asIs = j.etude;
      show(); dirty = true; if (!inFile) keep();
    };
    const chosen = () => boxes.filter(([, b]) => b.checked).map(([e]) => e);
    byId("fjJoin").addEventListener("click", () => {   // the étude on the bench joins the last journal, with the cards and the notes ticked above
      if (hand) {
        j = draft();
        for (const [n, b] of offered) if (b.checked && !has(n)) addNote(j, n);
        const s = addNote(j, { title: hand.name, etude: etudeBlockBody(hand.data, { app: hand.app, v: hand.v }), said: hand.said, link: toFrag(hand.link, hand), element: guestCard() });
        saw(); bring(null); show(s.of); touched(); return;
      }
      const snapshot = record.snapshot(), etude = etudeBlockBody(snapshot, env), cards = chosen().filter((e) => !e.shared);
      j = draft();
      for (const [n, b] of offered) if (b.checked && !has(n)) addNote(j, n);
      const s = addNote(j, { title: named(snapshot), etude, element: cards.length ? { type: cards[0].type } : null });
      let after = s.id; for (const e of cards.slice(1)) after = insertSection(j, { title: e.title, element: { type: e.type }, of: s.of, after }).id;
      saw(); bring(null); show(s.of); touched();
    });
    byId("fjContinue").addEventListener("click", () => { j = draft(); bring(null); show(); });

    /* A SAVED PAGE OPENS ON ITS JOURNAL, once every module has mounted and the clock has said what it is */
    if (PAGE.data != null) win.queueMicrotask(() => {
      let r; try { r = readJournal(JSON.parse(PAGE.data)); } catch { r = { reason: "this journal cannot be read: the file is damaged" }; }
      if (r.reason) { byId("psBlockMsg").textContent = `${r.reason}; the bench opened as usual`; return; }
      j = r.journal; inFile = true; d.title = j.title || d.title;
      bring(null); show(); dirty = false;
    });
  },
};
