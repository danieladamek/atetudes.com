/* focus-seam.mjs — WHAT EVERY APP BRINGS TO A focus JOURNAL (261217, Daniel: études "only from multetudes. Is that
 * correct?"). One function, self-contained, carried the way wireThemeToggle is: a door's module calls it, the bridge's
 * pages and the hand pages hold its source verbatim (hub/tests/focus-seam.test.mjs pins every copy).
 *
 * It does one of two things, and the page says which:
 *
 *   AS ITSELF   the app gets a Focus button. The journal is Multetudes' (one journal, one place its rules live); it opens
 *               over the app in a frame and is handed what is on screen: the étude, the app's own words for it, the cards
 *               it can show, the notes in its notepad. On a downloaded copy there is no site to open it from, and the
 *               button says so. Nothing leaves the computer (charter §5, §6).
 *   AS A GUEST  a page carrying the focusGuest mark was put in a journal by the journal. It shows only the cards it
 *               is told to, reports its settings when they change, says when it starts to sound and stops when asked.
 *
 * The app declares, and stays the owner of all of it:
 *   { doc, app, v, title, snapshot(), apply(data), stop(), say(data), name(data), cards, bury, notes() }
 *   say    the étude as a paragraph, read off its own settings · name   a short name for it
 *   cards  [{ id, title, hint, chosen, find() → an element or several }] · bury   what "All settings" still leaves out
 *   read   a location hash → the étude link's { app, snapshot } or { reason } (engine/etude-link.mjs, the one reader): a journal's
 *          "Open in …" comes back through it · link(data)  what may travel in one: data, null (typed changes never do,
 *          charter §6), or false for an app that cannot open a link
 *   notes  { title, pad, entries }, the notepad's document, or absent */
export function focusSeam(host) {
  const d = host.doc, win = d.defaultView, root = d.documentElement;
  const el = (tag, text, css) => { const n = d.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const said = (data) => { try { return host.say(data) || ""; } catch (e) { return ""; } };
  const plain = ({ app, v, ...data }) => data;   // an étude block names its app and version itself
  const about = (data) => ({ data: plain(data), said: said(data), name: host.name(data), link: host.link ? ((l) => l && plain(l))(host.link(data)) : plain(data) });
  const cards = () => host.cards.filter((c) => [].concat(c.find() || []).length).map((c) => ({ id: c.id, title: c.title, hint: c.hint, chosen: !!c.chosen }));

  if (d.getElementById("focusGuest")) {
    const tell = (m) => win.parent.postMessage({ focusGuest: 1, ...m }, "*");
    const css = el("style");
    css.textContent = "html.fg,html.fg body{height:auto!important;min-height:0!important;overflow:hidden;background:transparent!important}" +
      "html.fg body{display:flow-root!important;margin:0!important;padding:0!important;max-width:none!important}" +
      "html.fg-cards body :not(.fg-path,.fg-on,.fg-on *){display:none!important}" +
      "html.fg-cards .fg-path{display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;max-width:none!important;width:auto!important}" +
      "html.fg-cards .fg-on{margin:0 0 10px!important;width:auto!important;max-width:none!important}html.fg .fg-bury{display:none!important}";
    d.head.append(css); root.classList.add("fg", "fg-cards");
    try { win.Storage.prototype.setItem = () => {}; } catch (e) { /* no storage here: nothing to protect */ }   // the journal keeps this étude; the app's own saved settings and notes are left as they are
    let show = [], was = "", due = 0, set = false;
    const mark = () => {
      due = 0;
      for (const n of d.querySelectorAll(".fg-on,.fg-path,.fg-bury")) n.classList.remove("fg-on", "fg-path", "fg-bury");
      for (const s of ["#focusBtn", "#themeBtn", ...(host.bury || [])]) for (const n of d.querySelectorAll(s)) n.classList.add("fg-bury");
      for (const c of host.cards) if (show.includes(c.id)) for (const n of [].concat(c.find() || [])) {
        n.classList.add("fg-on");
        for (let p = n.parentElement; p && p !== d.body; p = p.parentElement) p.classList.add("fg-path");
      }
      size();
    };
    const size = () => tell({ say: "size", height: Math.ceil(d.body.getBoundingClientRect().height) });
    const look = () => {   // an app's settings have many doors; whatever was pressed, the answer is its own snapshot
      if (!set) return;
      const data = host.snapshot(), now = JSON.stringify(data);
      if (now !== was) { was = now; tell({ say: "changed", ...about(data) }); }
    };
    let timer = 0;
    const soon = () => { win.clearTimeout(timer); timer = win.setTimeout(look, 160); };
    for (const k of ["input", "change", "click", "pointerup", "keyup"]) d.addEventListener(k, soon, true);
    new win.MutationObserver(() => { if (!due) due = win.requestAnimationFrame(mark); }).observe(d.body, { childList: true, subtree: true });   // a board the app draws again is still the card
    new win.ResizeObserver(size).observe(d.body);
    let heard = 0;
    for (const K of [win.AudioScheduledSourceNode, win.AudioBufferSourceNode]) {
      if (!K || !Object.prototype.hasOwnProperty.call(K.prototype, "start")) continue;
      const start = K.prototype.start;
      K.prototype.start = function (...a) { const t = Date.now(); if (t - heard > 150) { heard = t; tell({ say: "sound" }); } return start.apply(this, a); };
    }
    win.addEventListener("message", (e) => {
      const m = e.data;
      if (e.source !== win.parent || !m || !m.focusHost) return;
      if (m.say === "stop") host.stop();
      if (m.say === "theme" || m.say === "set") { if (m.light) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme"); }
      if (m.say === "set") {
        if (m.data && Object.keys(m.data).length) host.apply(m.data);
        set = true; const data = host.snapshot(); was = JSON.stringify(data);
        tell({ say: "ready", cards: cards(), ...about(data) });
      }
      if (m.say === "set" || m.say === "show") {
        show = m.cards || cards().filter((c) => c.chosen).map((c) => c.id);
        root.classList.toggle("fg-cards", !m.all); mark(); win.dispatchEvent(new win.Event("resize"));
      }
    });
    tell({ say: "hello" });
    return;
  }
  if (host.button === false) return;

  /* ONE HOME IN EVERY APP (261217, Daniel: "put the focus button in the same place on every application"): the end of the
   * Notepad's row, beside the other things that can be done with a note, and drawn as they are. */
  const last = d.getElementById("paletteBtn"), head = d.querySelector("header");
  if (!last) return;
  const btn = el("button", "Focus journal"); btn.className = last.className;
  btn.type = "button"; btn.id = "focusBtn"; btn.title = "Write in a focused journal, with this étude in it";
  last.after(btn);
  const line = () => { const n = el("div", "", "font-size:12px;line-height:1.4;color:var(--gray,#73737A)"); n.setAttribute("role", "status"); return n; };
  const note = line(); btn.parentElement.after(note);
  if (host.read && /^#etude=/.test(win.location.hash)) {   // opened from a journal: cleared once read, so a reload keeps later work
    const r = host.read(win.location.hash);
    try { win.history.replaceState(null, "", win.location.pathname + win.location.search); } catch (e) { /* a local file may refuse; the étude still opens */ }
    const top = line(); if (head) head.append(top);
    if (r.reason) top.textContent = r.reason;
    else if (r.app !== host.app) top.textContent = `This link holds an étude from ${r.app}, so it did not open here.`;
    else host.apply({ ...host.snapshot(), ...r.snapshot });
  }
  let veil = null, frame = null, slow = 0;
  const close = (text) => { win.clearTimeout(slow); if (veil) veil.remove(); veil = frame = null; note.textContent = text || ""; btn.focus(); };
  btn.addEventListener("click", () => {
    if (!/^http/.test(win.location.protocol)) { note.textContent = "Focus opens on atetudes.com. This downloaded copy cannot reach the journal; Save note keeps the étude."; return; }
    host.stop(); note.textContent = "";
    veil = el("div", "", "position:fixed;inset:0;z-index:9999;background:var(--ground,#fbfaf7)");
    frame = el("iframe", "", "position:absolute;inset:0;width:100%;height:100%;border:0"); frame.title = "Focus journal"; frame.allow = "fullscreen";
    frame.src = "../multetudes/study.html?focus=1"; veil.append(frame); d.body.append(veil);
    slow = win.setTimeout(() => close("The journal did not open. Check your connection, then try again."), 20000);
  });
  win.addEventListener("message", (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== win.location.origin || !e.data || !e.data.focusJournal) return;
    if (e.data.say === "done") close();
    if (e.data.say === "ready") {
      win.clearTimeout(slow);
      const doc = host.notes ? host.notes() : { title: "", pad: "", entries: [] };
      const entries = doc.entries.map((n) => (n.payload && n.payload.app === host.app && n.payload.data ? { ...n, ...about(n.payload.data), data: undefined } : n));
      frame.contentWindow.postMessage({ focusHand: 1, app: host.app, v: host.v, title: host.title, cards: cards(), ...about(host.snapshot()), notes: { title: doc.title || "", pad: doc.pad || "", entries } }, win.location.origin);
      frame.focus();
    }
  });
}
