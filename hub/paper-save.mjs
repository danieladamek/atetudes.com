/* paper-save.mjs — SAVE A FOCUS JOURNAL AS A PDF OR A WORD FILE (2026-12-24, Daniel). Each étude is drawn
 * (hub/paper-figures.mjs), the player ticks the necks that print ("I think the user should pick or be given the option to
 * pick"), and the journal's blocks (engine/paper.mjs) become a printed page or a Word file (engine/docx.mjs).
 *
 * THE PDF IS THE BROWSER'S OWN, through its print window, as a user guide's is: the words stay words and the drawings stay
 * sharp, and paper is one choice away. Nothing is sent anywhere (charter §5, §6). */
import { figuresOf, legendArt, printsOf } from "./paper-figures.mjs";
import { paperOf, firstPicks, pretty, MANY } from "../engine/paper.mjs";
import { etudesIn, fileName } from "../engine/focus-journal.mjs";
import { readEtudeBlock } from "../engine/etude-block.mjs";
import { qrSvg } from "../engine/qr.mjs";
import { toDocx } from "../engine/docx.mjs";

const SHEET = `
@media screen{#fjSheet{display:none}}
@page{margin:.75in}
@media print{
html,body{background:#fff!important;height:auto!important;overflow:visible!important;margin:0!important;padding:0!important;color-scheme:light}
body>*:not(#fjSheet){display:none!important}
#fjSheet{display:block;color:#1b1b1f;font:11pt/1.5 var(--sheet-face);-webkit-print-color-adjust:exact;print-color-adjust:exact}
#fjSheet *{box-sizing:border-box}
#fjSheet h1,#fjSheet h2,#fjSheet h3,#fjSheet h4{font-family:inherit;line-height:1.2;margin:1.3em 0 .4em;break-after:avoid;color:inherit}
#fjSheet h1{font-size:19pt}#fjSheet h2{font-size:14.5pt}#fjSheet h3{font-size:12pt}#fjSheet h4{font-size:11pt}
#fjSheet .t{font-size:25pt;margin-top:0}
#fjSheet>:first-child{margin-top:0}
#fjSheet p{margin:0 0 .7em;orphans:2;widows:2}
#fjSheet blockquote{margin:0 0 .7em;padding-left:12pt;border-left:2pt solid #b9b9bf;color:#55555c}
#fjSheet ul,#fjSheet ol{margin:0 0 .7em;padding-left:1.5em}
#fjSheet pre{font:9pt/1.4 ui-monospace,Menlo,"Courier New",monospace;white-space:pre-wrap;margin:0 0 .7em}
#fjSheet hr{border:0;border-top:1px solid #b9b9bf;margin:1em 0}
#fjSheet a{color:#1f4e9e}
#fjSheet .s{font-size:9pt;color:#55555c}
#fjSheet .art{display:flex;flex-wrap:wrap;gap:10px 8px;margin:.5em 0 .8em}
#fjSheet .art img{display:block;break-inside:avoid}
#fjSheet .play{break-before:avoid;display:flex;align-items:center;gap:12px;break-inside:avoid;font-size:9.5pt;margin:.4em 0 1.2em}
#fjSheet table{border-collapse:collapse;width:100%;table-layout:fixed;margin:.5em 0 .9em;font-family:Helvetica,Arial,sans-serif;font-size:10.5pt}
#fjSheet tr{break-inside:avoid}
#fjSheet td{border-left:1px solid #73737a;border-right:1px solid #73737a;padding:3px 7px 5px;vertical-align:top}
#fjSheet td.none{border:0}
#fjSheet td small{font-size:7.5pt;color:#73737a;font-weight:400}
#fjSheet td b{margin-right:3px}
}`;

const src = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const load = (win, svg) => new Promise((ok, no) => { const i = new win.Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("a drawing could not be made into a picture")); i.src = src(svg); });
/** a drawing → its PNG, three dots to the pixel (288 to the inch) */
async function pngOf(win, pic) {
  const img = await load(win, pic.svg), c = win.document.createElement("canvas"); c.width = Math.round(pic.w * 3); c.height = Math.round(pic.h * 3);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png")); if (!blob) throw new Error("a drawing could not be made into a picture");
  return new Uint8Array(await blob.arrayBuffer());
}

/** blocks → the printed page, built as nodes (what a player typed is never read as markup) → a promise of its pictures */
function layOut(win, sheet, blocks) {
  const d = win.document, el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }, ready = [];
  const runs = (to, rs) => { for (const r of rs) {
    if (r.br) { to.append(el("br")); continue; }
    let n = d.createTextNode(r.t); for (const [on, tag] of [[r.c, "code"], [r.i, "em"], [r.b, "strong"]]) if (on) { const e = el(tag); e.append(n); n = e; }
    if (r.href) { const a = el("a"); a.href = r.href; a.append(n); n = a; } to.append(n);
  } return to; };
  const pic = (p) => { const i = new win.Image(p.w, p.h); i.alt = p.alt; ready.push(new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error("a drawing could not be printed")); })); i.src = src(p.svg); return i; };
  const lists = [];
  for (const b of blocks) {
    if (b.k !== "li") lists.length = 0;
    if (b.k === "title") sheet.append(runs(el("h1", "t"), b.runs));
    else if (b.k === "h") sheet.append(runs(el(`h${b.level}`), b.runs));
    else if (b.k === "p" || b.k === "small") sheet.append(runs(el("p", b.k === "small" ? "s" : ""), b.runs));
    else if (b.k === "quote") sheet.append(runs(el("blockquote"), b.runs));
    else if (b.k === "code") sheet.append(el("pre", "", b.text));
    else if (b.k === "rule") sheet.append(el("hr"));
    else if (b.k === "li") {
      lists.length = Math.min(lists.length, b.deep + 1); const tag = b.ordered ? "OL" : "UL";
      if (!lists[b.deep] || lists[b.deep].tagName !== tag) { const l = el(tag); if (b.ordered && b.n !== 1) l.start = b.n; (b.deep ? lists[b.deep - 1].lastElementChild : sheet).append(l); lists[b.deep] = l; }
      lists[b.deep].append(runs(el("li"), b.runs));
    } else if (b.k === "art") { const box = el("div", "art"); box.append(...b.pics.map(pic)); sheet.append(box); }
    else if (b.k === "chart") {
      const t = el("table"); for (const bars of b.rows) { const tr = el("tr"); for (let i = 0; i < 4; i++) { const bar = bars[i], td = el("td", bar ? "" : "none"); if (bar) { td.append(el("small", "", `${bar.n}  `)); for (const c of bar.chords) td.append(el("b", "", c.symbol), el("small", "", `${c.roman}   `)); } tr.append(td); } t.append(tr); }
      sheet.append(t);
    } else if (b.k === "play") {
      const box = el("div", "play"), p = el("span", "", b.plays ? "Play this étude: " : ""), a = el("a", "", b.text); a.href = b.url; p.append(a, b.plays ? "" : " (it opens with its own starting settings)"); if (b.code) box.append(pic(b.code)); box.append(p); sheet.append(box);
    } else throw new Error(`paper: no way to print a ${b.k}`);
  }
  return Promise.all(ready);
}

/** wires the panel. `ui` { veil, head, list, note, go, cancel } · `from` { journal(), appOf(id), source(app), about(id), link(id), face(), say(text), done(name), file(bytes, type, ext) } */
export function paperSaver(win, ui, from) {
  const d = win.document, el = (tag, cls, text) => { const n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const drawn = new Map(), kept = new Map();   // an étude's settings → its drawings, and the necks last picked for it
  let turn = 0, act = null, sheet = null, css = null, named = null;
  const clear = () => { if (sheet) sheet.remove(); if (css) css.remove(); sheet = css = null; if (named !== null) d.title = named; named = null; };
  win.addEventListener("afterprint", clear);
  const shut = () => { turn++; act = null; ui.veil.hidden = true; ui.list.textContent = ""; };
  ui.cancel.addEventListener("click", () => { shut(); from.back(); });
  ui.go.addEventListener("click", () => { if (act) act(); });

  const drawingOf = (win_, body, app) => {
    const key = `${app}\n${body}`;
    if (!drawn.has(key)) { const p = from.source(app).then((html) => figuresOf(win_, { app, html, data: readEtudeBlock(body).snapshot })).catch((e) => ({ failed: e.message, cards: [], chart: [], necks: [], art: () => [] })); drawn.set(key, p); p.then((f) => { if (f.failed) drawn.delete(key); }); }
    return drawn.get(key);
  };
  const thumb = (svg) => { const n = d.importNode(new win.DOMParser().parseFromString(svg, "image/svg+xml").documentElement, true); n.setAttribute("aria-hidden", "true"); return n; };

  /** the necks of one étude, each with its tick */
  const offer = (e, f, body, count) => {
    const box = el("fieldset", "fj-necks"), head = el("legend", "", e.name), row = el("div", "fj-row"), grid = el("div", "fj-grid"), picks = kept.get(body) || new Set(firstPicks(f.necks)); kept.set(body, picks);
    const ticks = [], set = (want) => { ticks.forEach((t, i) => { t.checked = want.has(i); }); picks.clear(); for (const i of want) picks.add(i); count(); };
    const b = (text, act_) => { const x = el("button", "", text); x.type = "button"; x.addEventListener("click", act_); return x; };
    row.append(b("All", () => set(new Set(f.necks.keys()))), b("None", () => set(new Set())));
    if (firstPicks(f.necks).length < f.necks.length) row.append(b("Each shape once", () => set(new Set(firstPicks(f.necks)))));
    f.art("neck", [...f.necks.keys()]).forEach((p, i) => { const lab = el("label"), t = el("input"); t.type = "checkbox"; t.checked = picks.has(i); t.setAttribute("aria-label", `${pretty(f.necks[i].symbol)}, bar ${f.necks[i].bar}`); t.addEventListener("change", () => { if (t.checked) picks.add(i); else picks.delete(i); count(); }); ticks.push(t); lab.append(t, el("span", "fj-small", `bar ${f.necks[i].bar}`), thumb(p.svg)); grid.append(lab); });
    box.append(head, row, grid); return box;
  };

  return {
    shut, open: () => !ui.veil.hidden,
    async ask(kind) {
      clear();
      const mine = ++turn, j = from.journal(), word = kind === "word"; act = null;
      ui.veil.hidden = false; ui.head.textContent = word ? "Save as a Word file" : "Save as a PDF"; ui.go.textContent = word ? "Save the Word file" : "Print or save as PDF"; ui.go.disabled = true; ui.list.textContent = ""; ui.cancel.focus();
      const shown = new Set(j.sections.map((s) => s.of || null)), all = etudesIn(j).filter((e) => e.etude && shown.has(e.id)), figs = new Map();
      for (const [i, e] of all.entries()) {
        ui.note.textContent = `Drawing étude ${i + 1} of ${all.length}…`;
        const f = await drawingOf(win, e.etude, from.appOf(e.id)); if (mine !== turn) return;
        figs.set(e.id, { f, body: e.etude });
      }
      const cardsOf = (s) => { const x = figs.get(s.of || null); return x ? printsOf(from.appOf(s.of || null), s.element, x.f.cards) : []; };
      const asks = all.filter((e) => figs.get(e.id).f.necks.length > 1 && j.sections.some((s) => (s.of || null) === e.id && cardsOf(s).some((c) => c === "neck" || c === "keys")));
      const count = () => {
        const n = asks.reduce((k, e) => k + kept.get(figs.get(e.id).body).size, 0), of = asks.reduce((k, e) => k + figs.get(e.id).f.necks.length, 0), failed = all.filter((e) => figs.get(e.id).f.failed).length;
        ui.note.textContent = [asks.length ? `Tick the necks to print: ${n} of ${of}.${asks.some((e) => figs.get(e.id).f.necks.length > MANY) ? " A long chart starts with each shape ticked once, and its chart always prints in full." : ""}` : "Ready.",
          failed ? `${failed} étude${failed === 1 ? "" : "s"} could not be drawn; the words still print.` : "", word ? "" : "In the print window, choose Save as PDF."].filter(Boolean).join(" ");
      };
      for (const e of asks) ui.list.append(offer({ name: j.sections.find((s) => (s.of || null) === e.id).title || "This étude" }, figs.get(e.id).f, figs.get(e.id).body, count));
      count(); ui.go.disabled = false; ui.go.focus();
      const blocks = () => paperOf(j, { figures: (id) => (figs.has(id) ? figs.get(id).f : null), cardsOf, about: from.about, link: from.link, legend: legendArt(),
        picks: (id) => { const x = figs.get(id), p = kept.get(x.body); return p ? [...p].sort((a, b) => a - b) : firstPicks(x.f.necks); },
        code: (url) => ({ ...qrSvg(url), alt: "A code to scan: it opens this étude on a phone" }) });
      let busy = false;
      act = async () => {
        if (busy) return; busy = true; ui.go.disabled = true;
        try {
          if (word) {
            const list = blocks(); ui.note.textContent = "Writing the file…";
            for (const b of list) { for (const p of b.pics || []) p.png = await pngOf(win, p); if (b.code) b.code.png = await pngOf(win, b.code); }
            const bytes = toDocx(list, { title: j.title || "Journal", face: from.face() === "sans" ? "Arial" : "Georgia" });
            if (mine !== turn) return;
            const name = from.file(bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"); shut(); from.done(`Saved ${name} to your downloads. The web page is the one that opens here again.`);
          } else {
            clear(); css = el("style", "", SHEET); sheet = el("div"); sheet.id = "fjSheet"; sheet.style.setProperty("--sheet-face", from.face() === "sans" ? "Helvetica,Arial,sans-serif" : "Georgia,STIXGeneral,'Times New Roman',serif");
            const ready = layOut(win, sheet, blocks()); d.head.append(css); d.body.append(sheet); await ready;
            if (mine !== turn) { clear(); return; }
            named = d.title; d.title = fileName(j.title, "pdf").replace(/\.pdf$/, ""); shut(); from.done("The print window has your journal: choose Save as PDF there. The web page is the one that opens here again."); win.print();
          }
        } catch (e) { clear(); if (mine === turn) { ui.note.textContent = `Not saved: ${e.message}.`; ui.go.disabled = false; } } finally { busy = false; }
      };
    },
  };
}
