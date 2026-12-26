/* journal-box.mjs — YOUR JOURNAL, FIRST ON THE SLOG (2026-12-23, Daniel: "that might be kind of cool having the first item in
 * the slog be the users editable current session Slog"). The box above the posts on /blog/.
 *
 * ONE JOURNAL, A SECOND WINDOW ON IT. The Focus journal keeps one draft in this browser (hub/modules/focus-journal.mjs). This
 * box reads that draft with the journal's own reader, shows its newest étude live with the words beside it, and writes back
 * what is typed. It holds no second format and no second rule: the model is engine/focus-journal.mjs, the writing is
 * hub/prose-editor.mjs, the étude is its own app in a frame (hub/focus-guests.mjs), and everything longer happens in the full
 * journal, opened over the page. Nothing is sent anywhere (charter §5, §6).
 *
 * SHIPPED AS ONE FILE: tools/slog_journal.mjs writes site/assets/journal.js from this and what it imports; --check pins it.
 *
 * NEVER LOSES WORDS: a draft it cannot read is left alone; a draft another tab changed is never written over; New, Open and
 * Clear ask first while the journal is not saved to a file, and each can be undone. */
import { readJournal, wordsJournal, draftMark, etudesIn, etudeOfJournal, bodyOf, tidy, toPage, fileName, PAGE_DATA_ID } from "../engine/focus-journal.mjs";
import { etudeBlockBody, readEtudeBlock } from "../engine/etude-block.mjs";
import { toFragment } from "../engine/etude-link.mjs";
import { mountProse } from "./prose-editor.mjs";
import { mountGuest, guestOf } from "./focus-guests.mjs";

export const HOST_APP = "multetudes";              // the app the journal lives in
export const DRAFT = `${HOST_APP}.v1.focus`, SAVED = `${DRAFT}.saved`;
const fileMark = (text) => JSON.stringify(draftMark(text));   // as the journal stores it
const CARDS = ["neck", "staff", "keys", "chart-line", "metronome"];   // the bench's cards, as its own seam names them

/** a chord chart with no chord placed yet: Substitute Teacher's start, whose neck shows a chord nobody chose (2026-12-23, Daniel:
 * "having the substitute teacher starter neck view there is more frustrating than useful"). The rule is the app's own isBlank */
export function isIdle(body) {
  const r = body ? readEtudeBlock(body) : null;
  if (!r || r.app !== "substitute-teacher") return false;
  const cs = r.snapshot.teacher && r.snapshot.teacher.chords;
  return !Array.isArray(cs) || !cs.length || (cs.length === 1 && !cs[0].anchor && !cs[0].set && !(cs[0].notes && cs[0].notes.length));
}

/** what the box shows of a journal: its newest étude and the section that holds it, or its newest words → { id, section } (id
 * null: the journal's own étude; undefined: words alone) */
export function nowIn(j) {
  const it = etudesIn(j).filter((e) => bodyOf(j, e.id) && !isIdle(bodyOf(j, e.id)) && e.sections.length).at(-1);
  if (!it) return { id: undefined, section: j.sections.filter((s) => wrote(j, s)).at(-1) || j.sections.at(-1) };
  const own = it.sections.filter((s) => !(it.id === null && s.id === "s1")), shown = own.filter((s) => s.element && s.element.type !== "metronome");
  return { id: it.id, section: shown.find((s) => s.text.trim()) || shown[0] || own.find((s) => s.text.trim()) || own[0] || it.sections[0] };
}

/** a journal with nothing in it that anybody wrote or chose */
export const isBlank = (j) => !j.etude && !j.etudes.length && j.sections.length === 1 && !j.sections[0].text.trim() && !j.sections[0].element && j.title === j.sections[0].title;

/** does a section hold the player's own words: any but the ones the app wrote about its étude */
const wrote = (j, s) => !!s.text.trim() && !(s.id === "s1" && j.etude && s.text === j.prose);

/** a journal an app began on a blank chart, and nobody has gone on with: the box says what a journal is for instead */
export const isUnstarted = (j) => etudesIn(j).every((e) => !bodyOf(j, e.id) || isIdle(bodyOf(j, e.id))) && j.title === j.sections[0].title
  && j.sections.every((s) => !wrote(j, s) && (s.id === "s1" || (s.element && (s.of || j.etude))));

/** the player's words out, the études and what their apps say about them left in place */
export function clearWords(j) {
  const c = JSON.parse(JSON.stringify(j));
  for (const s of c.sections) s.text = s.id === "s1" && c.etude ? c.prose : "";
  for (const e of c.etudes) delete e.words;
  return c;
}

/** an étude changed in its frame: what the journal then says of it. The titles and the paragraph keep up only while they are
 * still the app's own words */
export function follow(j, id, { app, v, data, said, name, link }, was) {
  const h = id === null ? j : j.etudes.find((e) => e.id === id), body = etudeBlockBody(data, { app, v });
  if (body === h.etude) return false;
  h.etude = body;
  if (app === HOST_APP && id === null) { const s = j.sections.find((x) => x.id === "s1"); if (s && said && s.text === j.prose) s.text = j.prose = said; }
  else h.said = said;
  if (app !== HOST_APP) { let f = null; try { f = link === false ? "" : toFragment(link, { app, v }); } catch { /* typed changes stay here (charter §6) */ } h.link = f; }
  const intro = id === null ? j.sections.find((s) => s.id === "s1") : j.sections.find((s) => s.of === id);
  if (intro && was && was !== name && intro.title === was) { intro.title = name; if (id !== null) h.title = name; }
  return true;
}

const LOCK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="1.5"/><path d="M6.8 9V6.2a3.2 3.2 0 0 1 6.4 0V9"/></svg>';
/* the tools and the journal together (2026-12-23, Daniel: "an explanatory paragraph with links to the different tools with hints
 * on how you might use them in conjunction with the Journal"). Tetrad Voice Leading and RiffRaft have no Focus journal button */
const to = (path, name) => `<a href="/${path}/">${name}</a>`;
const TOOLS = `Build a tune’s changes in ${to("studies/substitute-teacher", "Substitute Teacher")} and note which substitutions you’d play again. Run a cycle in ${to("studies/multetudes", "Multetudes")} and name the chord that trips you up.
Work through ${to("studies/triadetudes", "Triadetudes")} or ${to("studies/tetradetudes", "Tetradetudes")}, then come back tomorrow and compare. Follow one voice through ${to("studies/tetrad-voice-leading", "Tetrad Voice Leading")}, or find a mode inside a box you already know in ${to("studies/modes-from-pentatonic-boxes", "Modes from Pentatonic Boxes")}, and describe what you heard.
Log the tempo where it stayed clean on the ${to("studies/metronome", "Metronome")}. Catch a riff in ${to("studies/riffraft-too", "RiffRaft Too")} or the original ${to("tools/riffraft", "RiffRaft")} and say where it came from. Most of these have a Focus journal button that brings what you’re playing into this journal, or you can start here with Add an étude.`;
const PAGE = `<div class="mine-top">${LOCK}<h2>Your journal</h2><span class="where">Only you can see this. It stays in this browser and is never posted.</span>
<span class="mine-chip" hidden><button type="button" class="chip" aria-expanded="false" aria-controls="mineMenu"></button><span class="mine-menu" id="mineMenu" hidden><span class="say"></span>
<button type="button" class="main" data-do="save">Save the journal<span>download it as a web page that opens offline and plays</span></button>
<button type="button" data-do="open">Open…<span>a journal you saved as a web page</span></button><hr>
<button type="button" data-do="new">New journal<span>start fresh</span></button>
<button type="button" data-do="clear">Clear words<span>take your writing out, keep the études</span></button></span></span></div>
<div class="mine-sure" role="alertdialog" aria-labelledby="mineSure" hidden><p id="mineSure"></p><button type="button" data-sure="save">Save it first</button><button type="button" data-sure="go"></button><button type="button" data-sure="no">Cancel</button></div>
<div class="mine-why" hidden><h3>Keep a practice journal</h3><p>The posts below are mine. This space is yours. Write down what you practiced, what you heard and what to try next, and it will be here when you come back.</p></div>
<div class="mine-body"><input class="mine-title" type="text" aria-label="Name of this journal" maxlength="80" autocomplete="off" hidden><p class="date" hidden></p>
<p class="mine-part" hidden></p><div class="mine-words"></div><div class="mine-etude" hidden></div><details class="mine-about" hidden><summary>About this étude</summary><p></p></details></div>
<div class="mine-foot"><button type="button" class="go" data-do="full" hidden>Open the full journal</button><button type="button" data-do="add">Add an étude</button><button type="button" data-do="reopen">Open a saved journal</button><span class="hint"></span></div>
<div class="mine-tools" hidden><h3>Something to write about</h3><p>${TOOLS}</p></div>
<p class="mine-say" role="status"><span></span> <button type="button" data-do="undo" hidden>Undo</button></p><input type="file" accept=".html,text/html" hidden>`;

export function mountJournalBox(box) {
  const d = box.ownerDocument, win = d.defaultView, root = d.documentElement;
  box.innerHTML = PAGE;   // fixed text: nothing a player wrote is ever parsed as markup
  const q = (s) => box.querySelector(s), chip = q(".chip"), menu = q(".mine-menu"), sure = q(".mine-sure"), title = q(".mine-title"), words = q(".mine-words"), seat = q(".mine-etude"), file = q("input[type=file]");
  const get = (k) => { try { return win.localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { if (v === null) win.localStorage.removeItem(k); else win.localStorage.setItem(k, v); return true; } catch { return false; } };
  const day = (t, year) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  const light = () => root.getAttribute("data-theme") === "light";
  const pages = new Map();
  const source = (app) => {   // an app's published page, fetched once; a failure is asked again
    if (!pages.has(app)) {
      const p = guestOf(app) ? win.fetch(`/studies/${app}/study.html`).then((r) => { if (!r.ok) throw new Error(`the site answered ${r.status}`); return r.text(); }) : Promise.reject(new Error("this page does not know that app"));
      pages.set(app, p); p.catch(() => pages.delete(app));
    }
    return pages.get(app);
  };

  let j = null, stored = null, stuck = "";   // the journal, the draft's text as this page last read or wrote it, and why it may not be written
  let editor = null, wordsOf = null, frame = null, framed = "", name = "", timer = 0, undone = null, veil = null, wanted = null;
  const say = (text, undo = null) => { q(".mine-say span").textContent = text; undone = undo; q('[data-do="undo"]').hidden = !undo; };

  /* ---- keeping ---- */
  const keep = () => {
    timer = 0;
    if (!j || stuck) return;
    if (get(DRAFT) !== stored) { stuck = "tab"; say("Another tab has changed this journal, so what you type here is not being kept. Copy your words, then reload this page."); return; }
    const text = isBlank(j) ? null : JSON.stringify(tidy(j));
    if (!set(DRAFT, text)) { say("This browser is not keeping your words. Use Save before you leave."); paintChip(); return; }
    stored = text; paintChip();
  };
  const touched = () => { if (!timer) timer = win.setTimeout(keep, 400); say(""); paintChip(); };
  const flush = () => { if (timer) { win.clearTimeout(timer); keep(); } };
  win.addEventListener("pagehide", flush);
  const isSaved = () => !timer && stored !== null && get(SAVED) === fileMark(stored);
  const paintChip = () => {
    const blank = !j || isBlank(j), yes = !blank && isSaved();
    q(".mine-chip").hidden = blank; chip.dataset.saved = String(yes); chip.textContent = yes ? "Saved ▾" : "Not saved ▾";
    menu.querySelector(".say").textContent = yes ? "Saved to a file. This browser keeps it too." : "Not saved to a file. This browser keeps it, so a reload brings it back.";
  };

  /* ---- drawing ---- */
  const read = () => {
    stored = get(DRAFT); stuck = ""; j = null;
    if (stored === null) return;
    let r; try { r = readJournal(JSON.parse(stored)); } catch { r = { reason: "this journal cannot be read: it is damaged" }; }
    if (r.reason) { stuck = "unread"; say(`There is a journal in this browser, but ${r.reason}. It has been left as it is.`); return; }
    j = isUnstarted(r.journal) ? null : r.journal;   // what is kept stays as it is until there are words, or an étude, to take its place
  };
  const began = () => { const t = parseInt(j.id, 36); return t > 1.6e12 && t < 4e12 ? `Started ${day(t, true)}` : ""; };
  const paint = () => {
    const now = j ? nowIn(j) : { id: undefined, section: null }, s = now.section, full = !!j && !isBlank(j);
    q(".mine-why").hidden = q(".mine-tools").hidden = full || !!stuck; box.classList.toggle("new", !full && !stuck);
    title.hidden = !full; q(".date").hidden = !full || !began(); q('[data-do="full"]').hidden = !full; q('[data-do="reopen"]').hidden = full || !!stuck; q('[data-do="add"]').hidden = !!stuck;
    if (full) { title.value = j.title; q(".date").textContent = began(); }
    const part = q(".mine-part"); part.hidden = !(full && s.title && s.title !== j.title && (now.id || now.id === undefined)); part.textContent = part.hidden ? "" : s.title;
    if (!editor || wordsOf !== (s && s.id)) {
      if (editor) editor.destroy(); words.textContent = ""; wordsOf = s ? s.id : null;
      editor = stuck ? null : mountProse(words, { text: s ? s.text : "", label: "Your words", placeholder: now.id === undefined ? "What did you practice today?" : "Write about this étude…", onChange: typed });
    } else if (s && editor.get() !== s.text) editor.set(s.text);
    const h = now.id ? j.etudes.find((e) => e.id === now.id) : j, about = now.id === undefined ? "" : now.id === null ? j.sections[0].id === "s1" ? j.sections[0].text : j.prose || j.said || "" : h.words ?? h.said ?? "";
    q(".mine-about").hidden = !about; q(".mine-about p").textContent = about;
    seatEtude(now);
    menu.querySelector('[data-do="clear"]').hidden = !(j && (j.etude || j.etudes.length));
    const more = full ? j.sections.filter((x) => x !== s && !(x.id === "s1" && now.id === null)).length : 0;
    q(".hint").textContent = stuck ? "" : full ? (more ? `${more} more section${more === 1 ? "" : "s"} in the full journal.` : "") : "";
    paintChip();
  };
  const typed = (t) => {
    if (!j) { const n = `Practice, ${day(Date.now())}`; j = wordsJournal({ id: Date.now().toString(36), title: n }); wordsOf = "s1"; }
    j.sections.find((s) => s.id === wordsOf).text = t; touched();
    if (title.hidden && !isBlank(j)) say("Draft kept in this browser.");
  };
  /* The name and the date join once the first words are down: never under the cursor, and never under a press. They push the
   * buttons down, so a press that ends the writing has to land before they come. */
  let pressed = false;
  const settle = () => win.setTimeout(() => { if (!pressed && !veil && j && title.hidden && !isBlank(j) && !words.contains(d.activeElement)) paint(); }, 60);
  d.addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const up of ["pointerup", "pointercancel"]) d.addEventListener(up, () => { pressed = false; settle(); }, true);
  words.addEventListener("focusout", settle);
  title.addEventListener("input", () => { const s = j.sections.find((x) => x.id === "s1"); if (s && !j.etude && s.title === j.title) s.title = title.value; j.title = title.value; touched(); });

  const seatEtude = ({ id, section: s }) => {
    const r = id === undefined ? null : etudeOfJournal(j, id), app = r && (r.app || HOST_APP), e = s && s.element, cards = !e ? null : e.type === "app" ? e.cards || null : [e.type];
    const known = r && e && guestOf(app) && (e.type === "app" || CARDS.includes(e.type)), key = known ? JSON.stringify([j.id, id, s.id, cards, bodyOf(j, id)]) : "";
    if (key && key === framed) return;
    if (frame) frame.remove(); frame = null; framed = key; name = ""; seat.textContent = ""; seat.hidden = !known;
    if (!known) return;
    const v = r.v || 1;
    frame = mountGuest(win, seat, { app, source, want: () => ({ data: etudeOfJournal(j, id).snapshot, cards, all: false, light: light() }), on: {
      ready: (m) => { name = m.name; }, sound: () => {},
      changed: (m) => {
        if (!follow(j, id, { app, v, ...m }, name)) { name = m.name; return; }
        name = m.name; framed = JSON.stringify([j.id, id, s.id, cards, bodyOf(j, id)]); touched(); paint();
      },
      failed: (err) => { seat.textContent = ""; framed = ""; const p = d.createElement("p"); p.textContent = `The étude could not be opened: ${err.message}. It is still in your journal. `;
        const b = d.createElement("button"); b.type = "button"; b.textContent = "Try again"; b.addEventListener("click", paint); p.append(b); seat.append(p); },
    } });
  };
  new win.MutationObserver(() => { if (frame) frame.theme(light()); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  win.addEventListener("storage", (e) => {   // another tab or an app went on with it
    if (veil) return;
    if (e.key === SAVED) paintChip();
    if ((e.key === DRAFT || e.key === null) && !timer && get(DRAFT) !== stored) { read(); paint(); }
  });

  /* ---- the full journal, over the page (the app side is hub/modules/focus-journal.mjs, "opened over another app") ---- */
  const openFull = (from, add = false) => {
    flush(); if (stuck) return;
    if (!j && add) { j = wordsJournal({ id: Date.now().toString(36), title: `Practice, ${day(Date.now())}` }); stored = JSON.stringify(j); if (!set(DRAFT, stored)) { j = stored = null; say("This browser keeps nothing for this site, so an étude cannot be added here."); return; } }
    if (frame) frame.stop();
    veil = d.createElement("div"); veil.className = "mine-veil"; const p = d.createElement("p"); p.textContent = "Opening your journal…";
    const f = d.createElement("iframe"); f.title = "Your journal"; f.allow = "fullscreen"; f.src = `/studies/${HOST_APP}/study.html?focus=1`; f.style.visibility = "hidden";
    veil.append(p, f); d.body.append(veil); root.style.overflow = "hidden";
    const rest = [...d.body.children].filter((n) => n !== veil && !n.inert); for (const n of rest) n.inert = true;
    const slow = win.setTimeout(() => close("The full journal did not open. Check your connection, then try again."), 20000);
    const hear = (e) => {
      if (e.source !== f.contentWindow || e.origin !== win.location.origin || !e.data || !e.data.focusJournal) return;
      if (e.data.say === "ready") f.contentWindow.postMessage({ focusHand: 1, open: true, add }, win.location.origin);
      if (e.data.say === "open") { win.clearTimeout(slow); f.style.visibility = ""; f.focus(); }
      if (e.data.say === "done") close("");
    };
    const close = (text) => {
      win.clearTimeout(slow); win.removeEventListener("message", hear); veil.remove(); veil = null; root.style.overflow = ""; for (const n of rest) n.inert = false;
      read(); const left = !j && !stuck && stored !== null && !isBlank(readJournal(JSON.parse(stored)).journal);
      if (!j && !stuck && stored !== null && !left) keepBlank();
      say(text || (left ? "Substitute Teacher’s chart is still empty. Place a chord in it and it will show here." : "")); paint(); (from.hidden ? words.querySelector("[contenteditable]") || box : from).focus();
    };
    win.addEventListener("message", hear);
  };
  const keepBlank = () => { if (set(DRAFT, null)) stored = null; };

  /* ---- save, open, new, clear ---- */
  const save = async () => {
    flush(); if (stuck || !j) return false;
    say("Saving…");
    try {
      const of = JSON.stringify(tidy(j)), used = [...new Set(etudesIn(j).filter((e) => bodyOf(j, e.id)).map((e) => etudeOfJournal(j, e.id).app || HOST_APP))].filter((a) => a !== HOST_APP), apps = {}, was = j;
      const page = await source(HOST_APP);
      for (const a of used) apps[a] = await source(a);
      const url = win.URL.createObjectURL(new win.Blob([toPage(JSON.parse(of), page, apps)], { type: "text/html" })), a = d.createElement("a");
      a.href = url; a.download = fileName(was.title, "html"); d.body.append(a); a.click(); a.remove(); win.setTimeout(() => win.URL.revokeObjectURL(url), 10000);
      set(SAVED, fileMark(of)); paintChip(); say(`Saved ${a.download} to your downloads.`); return true;
    } catch (e) { say(`Not saved: ${e.message}. Try again when you are online.`); return false; }
  };
  const swap = (next, saved, text) => {   // one journal takes another's place, and Undo puts it back
    flush(); if (stuck) return;
    const old = stored, mark = get(SAVED), t = next ? JSON.stringify(tidy(next)) : null;
    const put = (x, m) => { const ok = set(DRAFT, x) && set(SAVED, m); read(); paint(); return ok; };
    if (!put(t, saved && t ? fileMark(t) : t && mark)) { say("This browser could not keep that change."); return; }
    say(text, old === null ? null : () => { flush(); put(old, mark); say("It is back."); });
  };
  const GO = { new: ["New journal without saving", () => swap(null, false, "A new journal.")], clear: ["Clear without saving", () => swap(clearWords(j), false, "Your words are out. The études are still here.")],
    open: ["Open without saving", () => { const w = wanted; wanted = null; swap(w.journal, true, `Opened ${w.name}.`); }] };
  let asked = "";
  const ask = (what) => {
    flush(); if (stuck) return;
    if (!j || isBlank(j) || isSaved()) { GO[what][1](); return; }
    asked = what; q("#mineSure").textContent = `“${j.title || "Your journal"}” is not saved to a file.`; q('[data-sure="go"]').textContent = GO[what][0];
    sure.hidden = false; q('[data-sure="save"]').focus();
  };
  const back = () => { sure.hidden = true; wanted = null; if (!q(".mine-chip").hidden) chip.focus(); };
  const shut = () => { menu.hidden = true; chip.setAttribute("aria-expanded", "false"); };
  sure.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-sure]"); if (!b) return;
    if (b.dataset.sure === "no") { back(); return; }
    if (b.dataset.sure === "save") { b.disabled = true; const ok = await save(); b.disabled = false; if (!ok || sure.hidden) return; }
    sure.hidden = true; GO[asked][1](); words.querySelector("[contenteditable]").focus();
  });
  file.addEventListener("change", async () => {
    const f = file.files[0]; file.value = ""; if (!f) return;
    let r; try { const el = new win.DOMParser().parseFromString(await f.text(), "text/html").getElementById(PAGE_DATA_ID); r = el ? readJournal(JSON.parse(el.textContent)) : { reason: "it holds no journal. Choose a web page that Save made" }; }
    catch { r = { reason: "the journal in it is damaged" }; }
    if (r.reason) { say(`${f.name} was not opened: ${r.reason}.`); return; }
    wanted = { journal: r.journal, name: f.name }; ask("open");
  });
  const DO = { save, open: () => file.click(), reopen: () => file.click(), new: () => ask("new"), clear: () => ask("clear"), undo: () => { const u = undone; say(""); if (u) u(); },
    full: (b) => openFull(b), add: (b) => openFull(b, true) };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]"); if (!b) return;
    shut(); DO[b.dataset.do](b);
  });
  chip.addEventListener("click", () => { const on = menu.hidden; menu.hidden = !on; chip.setAttribute("aria-expanded", String(on)); });
  d.addEventListener("pointerdown", (e) => { if (!e.target.closest(".mine-chip")) shut(); });
  box.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (!sure.hidden) back(); else if (!menu.hidden) { shut(); chip.focus(); } });

  read(); paint();
}
