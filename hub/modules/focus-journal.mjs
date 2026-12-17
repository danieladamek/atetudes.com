/* focus-journal.mjs — THE FOCUS JOURNAL: a quiet page to write on beside an étude (261217, Daniel — modelled on 1000
 * Words' writing pad). Settings → Focus asks which of the bench's cards to keep; the page opens with a paragraph that
 * describes the étude (engine/etude-prose.mjs), then each card, live, over room to write.
 *
 * WHAT IT OWNS: the page, and the words. The journal itself is a plain value (engine/focus-journal.mjs); what can be
 * embedded is a registry (hub/focus-elements.mjs); the étude is the bench's own record, read and restored as a pasted
 * block is. The cards are BORROWED whole and given back; nothing inside one is touched.
 *
 * WHERE IT IS KEPT: two files, both the player's — the page (this app's own single file, with the journal in it: it opens
 * offline and plays) and a Markdown note (the words and the étude block). On the bench a draft is also kept in this
 * browser under the door's key, a cache and never a transport (charter §8). In a saved page there is no draft: the file
 * is the journal, and leaving with unsaved words asks first. Nothing is sent anywhere (§5, §6). */
import { etudeRecord } from "../etude-record.mjs";
import { listen } from "../bus.mjs";
import { FOCUS } from "../focus-request.mjs";
import { FOCUS_ELEMENTS, elementOf } from "../focus-elements.mjs";
import { mountProse } from "../prose-editor.mjs";
import { STAGE } from "../stage.mjs";
import { checkEtude, etudeBlockBody, ETUDE_V } from "../../engine/etude-block.mjs";
import { prose } from "../../engine/etude-prose.mjs";
import { newJournal, readJournal, etudeOfJournal, insertSection, moveSection, removeSection, toMarkdown, toPage, fileName, PAGE_DATA_ID } from "../../engine/focus-journal.mjs";

/* THE PAGE AS IT LOADED, read before any module mounts: what a saved journal is made from. The journal a saved page
 * carries is taken out first, so a page saved again holds one journal, never two. */
const PAGE = (() => {
  if (typeof document === "undefined" || !document.documentElement) return { source: null, data: null };
  const el = document.getElementById(PAGE_DATA_ID), data = el ? el.textContent : null;
  if (el) el.remove();
  const root = document.documentElement, light = root.getAttribute("data-theme");   // the reader's theme is theirs, not the page's
  root.removeAttribute("data-theme");
  const source = "<!doctype html>\n" + root.outerHTML + "\n";
  if (light) root.setAttribute("data-theme", light);
  return { source, data };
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
  controls: ["fjContinue", "fjOpen", "fjCancel", "fjToc", "fjAdd", "fjTitle", "fjLook", "fjFace", "fjSize", "fjTheme", "fjFull", "fjSave", "fjHtml", "fjMd", "fjDone"],

  markup: `
  <div class="fj-veil" id="fjPick" role="dialog" aria-modal="true" aria-labelledby="fjPickHead" hidden><div class="fj-ask">
    <p class="fj-big" id="fjPickHead">Open a journal page with</p>
    <div id="fjChoices"></div>
    <p class="fj-small">The page starts with a paragraph describing this étude. You can add or remove cards later.</p>
    <div class="fj-row"><button class="fj-main" id="fjOpen" data-control="fjOpen">Open the journal</button><button id="fjCancel" data-control="fjCancel">Cancel</button></div>
    <div class="fj-last" id="fjLast"><button id="fjContinue" data-control="fjContinue">Continue</button><span class="fj-small" id="fjLastNote"></span></div>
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
        <label for="fjTheme">Colours</label><select id="fjTheme" data-control="fjTheme"><option value="stage">After Hours</option><option value="light">Light</option></select></span></span>
      <button id="fjFull" data-control="fjFull">Full screen</button>
      <span class="fj-wrap"><button class="fj-main" id="fjSave" data-control="fjSave" aria-expanded="false" aria-controls="fjSavePop">Save ▾</button><span class="fj-pop fj-right" id="fjSavePop" hidden>
        <button id="fjHtml" data-control="fjHtml"><b>Web page</b><span class="fj-small">Opens in any browser, offline, with your words and the étude playing. About 1 MB</span></button>
        <button id="fjMd" data-control="fjMd"><b>Markdown note</b><span class="fj-small">For Obsidian: your words and the étude, which RiffRaft plays. The other cards stay behind</span></button></span></span>
      <button id="fjDone" data-control="fjDone">Done</button>
    </div>
    <div class="fj-body"><nav class="fj-list" id="fjList" aria-label="Sections"></nav><div class="fj-page" id="fjPage" tabindex="-1"></div></div>
    <div class="fj-foot"><span id="fjSay" role="status"></span><button id="fjUndo" hidden>Undo</button></div>
  </div>`,

  styles: `
#fj,#fjPick{--fj-paper:#fbfaf7;--fj-sheet:#fff;--fj-ink:#24211c;--fj-soft:#625c52;--fj-line:#e4ded2;--fj-wash:#f1ede4;color:var(--fj-ink);font-size:13px}
${STAGE} #fj,${STAGE} #fjPick{--fj-paper:var(--ground);--fj-sheet:var(--card);--fj-ink:#ECEBE7;--fj-soft:#A3A3AC;--fj-line:#34343C;--fj-wash:#26262D}
#fj{position:fixed;inset:0;z-index:40;background:var(--fj-paper);flex-direction:column}
#fj:not([hidden]),#fjPick:not([hidden]){display:flex}
.fj-veil{position:fixed;inset:0;z-index:41;background:rgba(33,33,38,.35);align-items:center;justify-content:center;padding:16px}
.fj-ask{background:var(--fj-sheet);border-radius:12px;padding:20px 22px;width:100%;max-width:400px;max-height:100%;overflow:auto;box-shadow:0 16px 50px rgba(0,0,0,.25)}
.fj-big{font-size:17px;font-weight:600;margin:0 0 10px}
.fj-small{font-size:12px;line-height:1.45;color:var(--fj-soft);font-weight:400;margin:10px 0}
.fj-choice{display:flex;gap:9px;align-items:baseline;font-size:14px;margin:0;padding:6px 0;color:var(--fj-ink);cursor:pointer}
.fj-choice .fj-small{margin:0}
.fj-row{display:flex;gap:8px}
.fj-last{border-top:1px solid var(--fj-line);margin-top:16px;padding-top:14px;gap:10px;align-items:center}
.fj-last:not([hidden]){display:flex}
.fj-last .fj-small{margin:0}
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
.fj-page{flex:1;min-width:0;overflow:auto;padding:36px 24px 45vh;outline:0}
.fj-col{max-width:690px;margin:0 auto}
.fj-el{max-width:980px;margin:12px auto 16px}
.fj-sec+.fj-sec{margin-top:52px}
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
.fj-page{padding:22px 14px 40vh}
.fj-wrap{position:static}
.fj-bar{position:relative}
.fj-pop{left:8px;right:auto;max-width:calc(100vw - 16px)}
.fj-right{left:auto;right:8px}
}`,

  mount(ctx) {
    const d = ctx.doc, win = d.defaultView, byId = ctx.byId, record = etudeRecord(d);
    const root = byId("fj"), pick = byId("fjPick"), page = byId("fjPage"), list = byId("fjList");
    if (!root || !pick || typeof root.after !== "function" || !d.body || typeof d.body.append !== "function") return;   // a headless parse
    d.body.append(root, pick);   // out of the hidden seat: a page of its own, beside the bench
    const env = { app: ctx.door.id, v: ETUDE_V }, KEY = `${ctx.door.id}.v1.focus`, LOOK = `${KEY}.look`;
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
    const keep = () => {
      timer = 0;
      if (!j || inFile) return;
      if (store.set(KEY, j)) { if (!undone) say("Draft kept in this browser. Save makes a file you can move."); }
      else say("This browser is not keeping a draft: use Save before you leave.");
    };
    const touched = () => { dirty = true; if (inFile) { if (!undone) say("Changed since it was saved: Save writes a new file."); return; } if (!timer) timer = win.setTimeout(keep, 400); };
    const flush = () => { if (timer) { win.clearTimeout(timer); keep(); } };
    win.addEventListener("pagehide", flush);
    win.addEventListener("beforeunload", (e) => { if (dirty && inFile) { e.preventDefault(); e.returnValue = ""; } });

    /* ---- the étude, both ways ---- */
    const paragraph = () => { try { return prose(record.snapshot()); } catch { return null; } };
    const follow = () => {
      if (!j || root.hidden) return;
      const body = etudeBlockBody(record.snapshot(), env);
      const moved = body !== j.etude; j.etude = body;
      const next = paragraph(), s = j.sections.find((x) => x.id === "s1"), at = live.get("s1");
      if (s && at && next && next !== j.prose && s.text === j.prose) { j.prose = next; at.editor.set(next); }   // still the page's own words: it keeps up
      paintSource();
      if (moved) touched();
    };
    let due = 0;
    record.onChange(() => { if (j && !root.hidden && !due) due = win.setTimeout(() => { due = 0; follow(); }, 120); });
    const bringEtude = () => {
      const r = etudeOfJournal(j), bad = [...r.flagged.map((f) => ({ key: f.key || `line ${f.n}`, reason: f.reason })), ...checkEtude(r.snapshot)];
      if (r.app && r.app !== ctx.door.id) return `this étude was written by ${r.app}, so the bench keeps its own`;
      const snap = { ...r.snapshot };
      for (const b of bad) delete snap[b.key];
      record.restore(snap);
      return bad.length ? `skipped ${bad.map((b) => `${b.key} (${b.reason})`).join("; ")}` : "";
    };

    /* ---- the page ---- */
    const paintSource = () => {
      const at = live.get("s1"), s = j.sections.find((x) => x.id === "s1");
      if (!at || !at.source) return;
      const same = s.text === paragraph();
      at.source.firstChild.textContent = same ? "Written from the étude’s settings. Change it as you like." : "These words are yours now.";
      at.source.lastChild.hidden = same;
    };
    const build = (s) => {
      const node = el("section", "fj-sec"), head = el("div", "fj-head"), top = el("div", "fj-col"), under = el("div", "fj-col");
      const num = el("span"), name = el("input", "fj-h");
      name.type = "text"; name.value = s.title; name.placeholder = "Untitled"; name.setAttribute("aria-label", "Section title");
      name.addEventListener("input", () => { s.title = name.value; paintList(); touched(); });
      head.append(num, btn("↑", () => shift(s.id, -1), "Move this section up"), btn("↓", () => shift(s.id, 1), "Move this section down"), btn("Remove", () => drop(s.id), "Remove this section"));
      top.append(head, name); node.append(top);
      const at = { node, num, giveBack: null, source: null };
      if (s.element) {
        const seat = el("div", "fj-el"), kind = elementOf(s.element.type);
        node.append(seat);
        at.giveBack = kind ? kind.mount(ctx, seat, s.element) : null;
        if (!at.giveBack) seat.append(el("p", "fj-small", `This page cannot show “${s.element.type}”. It stays in the journal.`));
      }
      node.append(under);
      at.editor = mountProse(under, { text: s.text, label: s.title || "Section", placeholder: "Write here…",
        onChange: (t) => { s.text = t; if (s.id === "s1") paintSource(); touched(); }, onFocus: () => { editor = at.editor; current(s.id); } });
      if (s.id === "s1") {
        at.source = el("p", "fj-small");
        at.source.append(el("span"), " ", btn("Write it again from the étude", () => { const p = paragraph(); if (p) { j.prose = p; at.editor.set(p); } }));
        under.append(at.source);
      }
      live.set(s.id, at);
      return at;
    };
    const close = (id) => { const at = live.get(id); if (!at) return; at.editor.destroy(); if (at.giveBack) at.giveBack(); at.node.remove(); live.delete(id); if (editor === at.editor) editor = null; };
    const settle = () => win.dispatchEvent(new win.Event("resize"));   // the boards draw for the room they have now
    const paintPage = () => {   // a section that stays is moved, never rebuilt: its words keep their cursor and their undo
      for (const id of [...live.keys()]) if (!j.sections.some((s) => s.id === id)) close(id);
      j.sections.forEach((s, i) => { const at = live.get(s.id) || build(s); at.num.textContent = String(i + 1); if (page.childNodes[i] !== at.node) page.insertBefore(at.node, page.childNodes[i] || null); });
      paintList(); paintAdd(); paintSource(); settle();
    };
    const paintList = () => {
      list.textContent = "";
      j.sections.forEach((s, i) => { const b = btn("", () => { live.get(s.id).node.scrollIntoView({ block: "start" }); current(s.id); if (win.innerWidth <= 820) toc(false); });
        b.dataset.sec = s.id; b.append(el("span", "", String(i + 1)), el("span", "", s.title || "Untitled")); list.append(b); });
      current(here);
    };
    let here = "s1";
    const current = (id) => { here = id; for (const b of list.children) b.setAttribute("aria-current", String(b.dataset.sec === id)); };
    page.addEventListener("scroll", () => {
      const y = page.getBoundingClientRect().top + 90;
      const s = j && [...j.sections].reverse().find((x) => live.get(x.id) && live.get(x.id).node.getBoundingClientRect().top <= y);
      if (s && s.id !== here) current(s.id);
    });
    const shift = (id, dir) => { if (moveSection(j, id, dir)) { paintPage(); live.get(id).node.scrollIntoView({ block: "nearest" }); touched(); } };
    const drop = (id) => {
      const was = removeSection(j, id);
      if (!was) { say("A journal keeps at least one section."); return; }
      paintPage(); touched();
      say(`Removed “${was.section.title || "Untitled"}”.`, () => { j.sections.splice(Math.min(was.at, j.sections.length), 0, was.section); paintPage(); touched(); });
    };
    byId("fjUndo").addEventListener("click", () => { const u = undone; say(""); if (u) u(); });

    /* ADD: every element not already here, and plain writing. Elements built in the journal will be offered here too. */
    const paintAdd = () => {
      const pop = byId("fjAddPop"); pop.textContent = "";
      const add = (title, element) => { pops(); const s = insertSection(j, { title, element, after: here }); paintPage(); const at = live.get(s.id); at.node.scrollIntoView({ block: "start" }); if (!element) at.node.querySelector("input").focus(); touched(); };
      const item = (title, hint, act) => { const b = btn("", act); b.append(el("b", "", title), el("span", "fj-small", hint)); pop.append(b); };
      item("Writing", "an empty section", () => add("", null));
      for (const e of FOCUS_ELEMENTS) if (!j.sections.some((s) => s.element && s.element.type === e.type)) item(e.title, e.hint, () => add(e.title, { type: e.type }));
    };

    /* ---- the bar ---- */
    const POPS = [["fjAdd", "fjAddPop"], ["fjLook", "fjLookPop"], ["fjSave", "fjSavePop"]];
    const pops = (open = null) => { for (const [b, p] of POPS) { const on = p === open && byId(p).hidden; byId(p).hidden = !on; byId(b).setAttribute("aria-expanded", String(on)); } };
    for (const [b, p] of POPS) byId(b).addEventListener("click", () => pops(p));
    d.addEventListener("pointerdown", (e) => { if (!root.hidden && !e.target.closest(".fj-wrap")) pops(); });
    d.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!pick.hidden) { ask(false); return; }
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
      root.style.setProperty("--fj-face", look.face === "sans" ? "Helvetica,Arial,sans-serif" : "Georgia,'Iowan Old Style',serif");
      root.style.setProperty("--fj-size", `${Number(look.size) || 19}px`);
      byId("fjFace").value = look.face; byId("fjSize").value = look.size;
    };
    for (const [id, k] of [["fjFace", "face"], ["fjSize", "size"]]) byId(id).addEventListener("change", (e) => { look[k] = e.target.value; store.set(LOOK, look); paintLook(); });
    paintLook();
    /* COLOURS: the page's one theme, by its own button (theme-switch), which the journal covers while it is open */
    const theme = () => (d.documentElement.getAttribute("data-theme") === "light" ? "light" : "stage");
    byId("fjLook").addEventListener("click", () => { byId("fjTheme").value = theme(); });
    byId("fjTheme").addEventListener("change", (e) => { if (e.target.value !== theme()) byId("themeBtn").click(); });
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
    byId("fjHtml").addEventListener("click", () => { follow(); const n = file(toPage(j, PAGE.source), "text/html", "html"); flush(); dirty = false; say(`Saved ${n} to your downloads. Open it to go on writing.`); });
    byId("fjMd").addEventListener("click", () => { follow(); const n = file(toMarkdown(j), "text/markdown", "md"); flush(); say(`Saved ${n} to your downloads. The web page is the one that opens here again.`); });

    /* ---- open and close ---- */
    const bench = d.querySelector(".wrap");
    const show = () => {
      ask(false); opener = d.activeElement;
      root.hidden = false; bench.inert = true; d.body.style.overflow = "hidden";
      byId("fjTitle").value = j.title;
      if (win.innerWidth <= 820) toc(false);
      paintPage(); page.scrollTop = 0; current(j.sections[0].id); page.focus();
      say(inFile ? "This page is your journal. Save writes a new copy with your changes." : "Your words stay on this computer. Save makes a file you can move.");
    };
    const leave = () => {
      follow(); flush(); pops();
      for (const id of [...live.keys()]) close(id);
      root.hidden = true; bench.inert = false; d.body.style.overflow = "";
      settle();
      byId("psFocus").focus();
    };
    byId("fjDone").addEventListener("click", leave);
    const draft = () => { if (j) return j; const r = readJournal(store.get(KEY)); return r.journal || null; };
    const ask = (on) => {
      pick.hidden = !on; if (!root.hidden) return;
      bench.inert = on;
      if (!on) { byId("psFocus").focus(); return; }
      const last = draft();
      byId("fjLast").hidden = !last;
      if (last) byId("fjLastNote").textContent = `“${last.title || "Journal"}”, where you left it, with its own étude. Opening a new one replaces it.`;
      byId("fjOpen").focus();
    };
    const boxes = FOCUS_ELEMENTS.map((e) => {
      const lab = el("label", "fj-choice"), box = el("input"); box.type = "checkbox"; box.checked = !!e.chosen;
      lab.append(box, el("span", "", e.title), el("span", "fj-small", e.hint)); byId("fjChoices").append(lab);
      return [e, box];
    });
    listen(d, FOCUS, () => ask(true));
    byId("fjCancel").addEventListener("click", () => ask(false));
    pick.addEventListener("pointerdown", (e) => { if (e.target === pick) ask(false); });
    byId("fjOpen").addEventListener("click", () => {
      const snapshot = record.snapshot(), words = paragraph() || "";
      const named = `${pretty(snapshot.key || "")} ${{ major: "major", harm: "harmonic minor", mel: "melodic minor" }[snapshot.scale] || ""} étude`.trim();
      j = newJournal({ id: Date.now().toString(36), title: named, snapshot, envelope: env, prose: words, elements: boxes.filter(([, b]) => b.checked).map(([e]) => e) });
      show(); dirty = true; if (!inFile) keep();
    });
    byId("fjContinue").addEventListener("click", () => { j = draft(); const note = bringEtude(); show(); if (note) say(note); });

    /* A SAVED PAGE OPENS ON ITS JOURNAL, once every module has mounted and the clock has said what it is */
    if (PAGE.data != null) win.queueMicrotask(() => {
      let r; try { r = readJournal(JSON.parse(PAGE.data)); } catch { r = { reason: "this journal cannot be read: the file is damaged" }; }
      if (r.reason) { byId("psBlockMsg").textContent = `${r.reason}; the bench opened as usual`; return; }
      j = r.journal; inFile = true; d.title = j.title || d.title;
      const note = bringEtude(); show(); dirty = false; if (note) say(note);
    });
  },
};
