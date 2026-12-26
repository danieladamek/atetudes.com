/* guide.js — THE USER GUIDES' THREE BEHAVIOURS (2026-12-21, Daniel: "a link to user guide on every application", "static
 * images for illustration plus interactive components where valuable", "exportable as PDFs", "a complete example that is
 * openable from within the guide … very clear so the user does not inadvertently open the example").
 *
 *   TRY IT HERE   a figure marked data-guide-live shows a picture first. Its button swaps in the app itself, live, showing
 *                 only the cards named, set the way the picture shows (the Focus journal's guest seam, hub/focus-seam.mjs).
 *                 The app draws and sounds every note from its own engine: this file holds no musical fact.
 *   THE EXAMPLE   a guide's example is opened in two steps: "Open the example…" only says what will happen, and the second
 *                 button opens it in a new tab. The example page (data-guide-example-page) frames the whole app with the
 *                 example applied. There the app may not read or write this browser's storage, so the visitor's own
 *                 notes, practice log and settings are never shown, changed or saved over.
 *   SAVE AS PDF   a button that opens the browser's print dialog; the print stylesheet lays the guide out as a document,
 *                 every live figure printed as its picture.
 *
 * tools/user_guides.py writes the data each figure and example carries (by doing the recipe in the real app) and checks it
 * still comes out the same, so a guide cannot drift from its app unnoticed. */
(function () {
  "use strict";
  var root = document.documentElement;
  var light = function () { return root.getAttribute("data-theme") === "light"; };
  var END = "</" + "script>";

  /* the apps without a seam of their own (a frozen study): the seam comes along, as the Focus journal brings it.
     Between the marks, tools/user_guides.py writes hub/focus-seam.mjs and hub/focus-guests.mjs's adapters verbatim. */
  var ADAPT = /* GUIDE SEAM */{"tetrad-voice-leading": "function focusSeam(host) {\n  const d = host.doc, win = d.defaultView, root = d.documentElement;\n  const el = (tag, text, css) => { const n = d.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };\n  const said = (data) => { try { return host.say(data) || \"\"; } catch (e) { return \"\"; } };\n  const plain = ({ app, v, ...data }) => data;   // an étude block names its app and version itself\n  const about = (data) => ({ data: plain(data), said: said(data), name: host.name(data), link: host.link ? ((l) => l && plain(l))(host.link(data)) : plain(data) });\n  const cards = () => host.cards.filter((c) => [].concat(c.find() || []).length).map((c) => ({ id: c.id, title: c.title, hint: c.hint, chosen: !!c.chosen }));\n\n  if (d.getElementById(\"focusGuest\")) {\n    const tell = (m) => win.parent.postMessage({ focusGuest: 1, ...m }, \"*\");\n    const css = el(\"style\");\n    css.textContent = \"html.fg,html.fg body{height:auto!important;min-height:0!important;overflow:hidden;background:transparent!important}\" +\n      \"html.fg body{display:flow-root!important;margin:0!important;padding:0!important;max-width:none!important}\" +\n      \"html.fg-cards body :not(.fg-path,.fg-on,.fg-on *){display:none!important}\" +\n      \"html.fg-cards .fg-path{display:block!important;margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;max-width:none!important;width:auto!important}\" +\n      \"html.fg-cards .fg-on{margin:0 0 10px!important;width:auto!important;max-width:none!important}html.fg .fg-bury{display:none!important}\";\n    d.head.append(css); root.classList.add(\"fg\", \"fg-cards\");\n    try { win.Storage.prototype.setItem = () => {}; } catch (e) { /* no storage here: nothing to protect */ }   // the journal keeps this étude; the app's own saved settings and notes are left as they are\n    let show = [], was = \"\", due = 0, set = false;\n    const mark = () => {\n      due = 0;\n      for (const n of d.querySelectorAll(\".fg-on,.fg-path,.fg-bury\")) n.classList.remove(\"fg-on\", \"fg-path\", \"fg-bury\");\n      for (const s of [\"#focusBtn\", \"#themeBtn\", ...(host.bury || [])]) for (const n of d.querySelectorAll(s)) n.classList.add(\"fg-bury\");\n      for (const c of host.cards) if (show.includes(c.id)) for (const n of [].concat(c.find() || [])) {\n        n.classList.add(\"fg-on\");\n        for (let p = n.parentElement; p && p !== d.body; p = p.parentElement) p.classList.add(\"fg-path\");\n      }\n      size();\n    };\n    const size = () => tell({ say: \"size\", height: Math.ceil(d.body.getBoundingClientRect().height) });\n    const look = () => {   // an app's settings have many doors; whatever was pressed, the answer is its own snapshot\n      if (!set) return;\n      const data = host.snapshot(), now = JSON.stringify(data);\n      if (now !== was) { was = now; tell({ say: \"changed\", ...about(data) }); }\n    };\n    let timer = 0;\n    const soon = () => { win.clearTimeout(timer); timer = win.setTimeout(look, 160); };\n    for (const k of [\"input\", \"change\", \"click\", \"pointerup\", \"keyup\"]) d.addEventListener(k, soon, true);\n    new win.MutationObserver(() => { if (!due) due = win.requestAnimationFrame(mark); }).observe(d.body, { childList: true, subtree: true });   // a board the app draws again is still the card\n    new win.ResizeObserver(size).observe(d.body);\n    let heard = 0;\n    for (const K of [win.AudioScheduledSourceNode, win.AudioBufferSourceNode]) {\n      if (!K || !Object.prototype.hasOwnProperty.call(K.prototype, \"start\")) continue;\n      const start = K.prototype.start;\n      K.prototype.start = function (...a) { const t = Date.now(); if (t - heard > 150) { heard = t; tell({ say: \"sound\" }); } return start.apply(this, a); };\n    }\n    win.addEventListener(\"message\", (e) => {\n      const m = e.data;\n      if (e.source !== win.parent || !m || !m.focusHost) return;\n      if (m.say === \"stop\") host.stop();\n      if (m.say === \"theme\" || m.say === \"set\") { if (m.light) root.setAttribute(\"data-theme\", \"light\"); else root.removeAttribute(\"data-theme\"); }\n      if (m.say === \"set\") {\n        if (m.data && Object.keys(m.data).length) host.apply(m.data);\n        set = true; const data = host.snapshot(); was = JSON.stringify(data);\n        tell({ say: \"ready\", cards: cards(), ...about(data) });\n      }\n      if (m.say === \"set\" || m.say === \"show\") {\n        show = m.cards || cards().filter((c) => c.chosen).map((c) => c.id);\n        root.classList.toggle(\"fg-cards\", !m.all); mark(); win.dispatchEvent(new win.Event(\"resize\"));\n      }\n    });\n    tell({ say: \"hello\" });\n    return;\n  }\n  if (host.button === false) return;\n\n  /* ONE HOME IN EVERY APP (261217, Daniel: \"put the focus button in the same place on every application\"): the end of the\n   * Notepad's row, beside the other things that can be done with a note, and drawn as they are. */\n  const last = d.getElementById(\"paletteBtn\"), head = d.querySelector(\"header\");\n  if (!last) return;\n  const btn = el(\"button\", \"Focus journal\"); btn.className = last.className;\n  btn.type = \"button\"; btn.id = \"focusBtn\"; btn.title = \"Write in a focused journal, with this étude in it\";\n  last.after(btn);\n  const line = () => { const n = el(\"div\", \"\", \"font-size:12px;line-height:1.4;color:var(--gray,#73737A)\"); n.setAttribute(\"role\", \"status\"); return n; };\n  const note = line(); btn.parentElement.after(note);\n  if (host.read && /^#etude=/.test(win.location.hash)) {   // opened from a journal: cleared once read, so a reload keeps later work\n    const r = host.read(win.location.hash);\n    try { win.history.replaceState(null, \"\", win.location.pathname + win.location.search); } catch (e) { /* a local file may refuse; the étude still opens */ }\n    const top = line(); if (head) head.append(top);\n    if (r.reason) top.textContent = r.reason;\n    else if (r.app !== host.app) top.textContent = `This link holds an étude from ${r.app}, so it did not open here.`;\n    else host.apply({ ...host.snapshot(), ...r.snapshot });\n  }\n  let veil = null, frame = null, slow = 0;\n  const close = (text) => { win.clearTimeout(slow); if (veil) veil.remove(); veil = frame = null; note.textContent = text || \"\"; btn.focus(); };\n  btn.addEventListener(\"click\", () => {\n    if (!/^http/.test(win.location.protocol)) { note.textContent = \"Focus opens on atetudes.com. This downloaded copy cannot reach the journal; Save note keeps the étude.\"; return; }\n    host.stop(); note.textContent = \"\";\n    veil = el(\"div\", \"\", \"position:fixed;inset:0;z-index:9999;background:var(--ground,#fbfaf7)\");\n    frame = el(\"iframe\", \"\", \"position:absolute;inset:0;width:100%;height:100%;border:0\"); frame.title = \"Focus journal\"; frame.allow = \"fullscreen\";\n    frame.src = \"../multetudes/study.html?focus=1\"; veil.append(frame); d.body.append(veil);\n    slow = win.setTimeout(() => close(\"The journal did not open. Check your connection, then try again.\"), 20000);\n  });\n  win.addEventListener(\"message\", (e) => {\n    if (!frame || e.source !== frame.contentWindow || e.origin !== win.location.origin || !e.data || !e.data.focusJournal) return;\n    if (e.data.say === \"done\") close();\n    if (e.data.say === \"ready\") {\n      win.clearTimeout(slow);\n      const doc = host.notes ? host.notes() : { title: \"\", pad: \"\", entries: [] };\n      const entries = doc.entries.map((n) => (n.payload && n.payload.app === host.app && n.payload.data ? { ...n, ...about(n.payload.data), data: undefined } : n));\n      frame.contentWindow.postMessage({ focusHand: 1, app: host.app, v: host.v, title: host.title, cards: cards(), ...about(host.snapshot()), notes: { title: doc.title || \"\", pad: doc.pad || \"\", entries } }, win.location.origin);\n      frame.focus();\n    }\n  });\n}\n\nfocusSeam({ doc: document, app: HOST.app, v: HOST.version, title: \"Tetrad Voice Leading\",\n  snapshot: () => ({ ...HOST.snapshot(), step: 0 }), apply: (d) => HOST.apply(d), stop: () => { if (state.playing) play(false); if (METRO.running) metroToggle(); },\n  name: (d) => DATA.keys[d.key].replace(\"b\", \"♭\").replace(\"#\", \"♯\") + \" \" + DATA.scales[d.scale].name.toLowerCase() + \" seventh chords\",\n  say: (d) => \"Seventh chords \" + { S: \"climb the scale\", 4: \"move around a cycle of fourths\", 5: \"move around a cycle of fifths\", 6: \"move around a cycle of sixths\", 3: \"move around a cycle of thirds\" }[DATA.engines[d.eng].key] +\n    \" in \" + DATA.keys[d.key].replace(\"b\", \"♭\").replace(\"#\", \"♯\") + \" \" + DATA.scales[d.scale].name.toLowerCase() + \", on the \" + DATA.sets[d.set].label + \" strings. Each chord moves to the next by the smallest steps it can. The first chord has its \" +\n    { R: \"root\", 3: \"3rd\", 5: \"5th\", 7: \"7th\" }[DATA.bottoms[d.bot]] + \" at the bottom.\",\n  cards: [{ id: \"study\", title: \"Neck and keys\", hint: \"the chords on the guitar and the keyboard\", chosen: true, find: () => document.getElementById(\"stageCard\") },\n    { id: \"play\", title: \"Play and step\", hint: \"play, and one chord at a time\", chosen: true, find: () => document.getElementById(\"playBtn\").closest(\".controls\") },\n    { id: \"metronome\", title: \"Metronome\", hint: \"the click\", find: () => document.querySelector(\".card.metro\") }],\n  link: () => false, bury: [\"header\", \"footer\", \"#notepadCard\", \".board\"] });"}/* /GUIDE SEAM */;

  var pages = {};
  var page = function (app) {
    if (!pages[app]) {
      var at = document.querySelector("[data-app=\"" + app + "\"][data-src]");   /* an app published under /tools/ names its page */
      pages[app] = fetch(at ? at.getAttribute("data-src") : "/studies/" + app + "/study.html").then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
      pages[app].catch(function () { delete pages[app]; });
    }
    return pages[app];
  };
  /* the page as a guest takes it. sealed: the app reads nothing from this browser's storage and writes nothing to it, from its very first line, so the example never shows the visitor's own notes or log */
  var guestHtml = function (app, html, sealed) {
    var head = '<script type="application/json" id="focusGuest">{}' + END +
      (sealed ? "<script>try{var S=Storage.prototype;S.getItem=function(){return null};S.setItem=S.removeItem=S.clear=function(){};}catch(e){}" + END : "");
    var out = html.replace(/<head>/i, function () { return "<head>" + head; });
    if (ADAPT[app]) {
      var at = out.lastIndexOf("</body>");
      out = out.slice(0, at) + "<script>" + ADAPT[app] + END + out.slice(at);
    }
    return out;
  };

  var guests = [];
  var mount = function (seat, app, data, cards, all, sealed) {
    var frame = document.createElement("iframe");
    frame.title = "The app, live"; frame.setAttribute("scrolling", "no");
    frame.style.cssText = "display:block;width:100%;height:0;border:0;background:transparent";
    seat.appendChild(frame);
    var g = { frame: frame, tell: function (m) { if (frame.contentWindow) { m.focusHost = 1; frame.contentWindow.postMessage(m, "*"); } },
      data: data, cards: cards, all: all };
    guests.push(g);
    return page(app).then(function (html) { frame.srcdoc = guestHtml(app, html, sealed); return g; });
  };
  addEventListener("message", function (e) {
    var m = e.data;
    if (!m || !m.focusGuest) return;
    var g = guests.filter(function (x) { return x.frame.contentWindow === e.source; })[0];
    if (!g) return;
    if (m.say === "hello") g.tell({ say: "set", data: g.data, cards: g.cards, all: g.all, light: light() });
    else if (m.say === "size" && m.height > 0) g.frame.style.height = Math.ceil(m.height) + "px";
    else if (m.say === "ready") { g.frame.setAttribute("data-ready", ""); if (g.onready) g.onready(); }
    else if (m.say === "sound") guests.forEach(function (x) { if (x !== g) x.tell({ say: "stop" }); });
  });
  new MutationObserver(function () { guests.forEach(function (g) { g.tell({ say: "theme", light: light() }); }); })
    .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  var json = function (s) { try { return JSON.parse(s || "{}"); } catch (e) { return {}; } };

  /* ---- TRY IT HERE */
  [].forEach.call(document.querySelectorAll("[data-guide-live]"), function (fig) {
    var btn = fig.querySelector(".live-go");
    if (!btn) return;
    btn.hidden = false;
    btn.addEventListener("click", function () {
      if (fig.classList.contains("is-live")) {   // back to the picture
        guests = guests.filter(function (g) { if (fig.contains(g.frame)) { g.tell({ say: "stop" }); g.frame.remove(); return false; } return true; });
        fig.classList.remove("is-live", "is-loading"); btn.textContent = "Try it here"; return;
      }
      fig.classList.add("is-loading"); btn.textContent = "Loading the app…";
      var seat = fig.querySelector(".live-seat");
      mount(seat, fig.getAttribute("data-app"), json(fig.getAttribute("data-etude")),
        (fig.getAttribute("data-cards") || "").split(",").filter(Boolean), false, true).then(function (g) {
        g.onready = function () { fig.classList.remove("is-loading"); fig.classList.add("is-live"); btn.textContent = "Back to the picture"; };
      }, function () { fig.classList.remove("is-loading"); btn.textContent = "The app did not load. Try again"; });
    });
  });

  /* ---- THE EXAMPLE: ask first, then open in a new tab */
  [].forEach.call(document.querySelectorAll("[data-guide-example]"), function (box) {
    var ask = box.querySelector(".ex-ask"), sure = box.querySelector(".ex-confirm"), no = box.querySelector(".ex-cancel");
    if (!ask || !sure) return;
    ask.hidden = false;
    ask.addEventListener("click", function () { sure.hidden = false; ask.hidden = true; ask.setAttribute("aria-expanded", "true"); var go = sure.querySelector(".ex-go"); if (go) go.focus(); });
    if (no) no.addEventListener("click", function () { sure.hidden = true; ask.hidden = false; ask.setAttribute("aria-expanded", "false"); ask.focus(); });
  });
  var ex = document.querySelector("[data-guide-example-page]");
  if (ex && ex.hasAttribute("data-page")) {   // an app with no seam (a pinned tool): its own page, the example put in its own text box
    var f = document.createElement("iframe"), d0 = json(ex.getAttribute("data-etude"));
    f.title = "The example, in the app"; f.src = ex.getAttribute("data-page");
    f.style.cssText = "display:block;width:100%;height:1400px;border:0;background:transparent";
    f.addEventListener("load", function () {
      try {
        var doc = f.contentDocument, box = doc.querySelector(ex.getAttribute("data-write")), go = doc.querySelector(ex.getAttribute("data-apply"));
        box.value = d0[ex.getAttribute("data-key")] || ""; box.dispatchEvent(new Event("input", { bubbles: true })); go.click();
        f.style.height = Math.max(600, doc.documentElement.scrollHeight) + "px";
        ex.classList.add("is-ready");
      } catch (e) { ex.classList.add("is-failed"); }
    });
    ex.querySelector(".example-seat").appendChild(f);
  } else if (ex) {
    var seat = ex.querySelector(".example-seat");
    mount(seat, ex.getAttribute("data-app"), json(ex.getAttribute("data-etude")), [], true, true).then(function (g) {
      g.onready = function () { ex.classList.add("is-ready"); };
    }, function () { ex.classList.add("is-failed"); });
  }

  /* ---- SAVE AS PDF */
  /* every picture loaded first: the page loads them lazily, and a print takes only what has arrived */
  var allPictures = function () {
    var ims = [].slice.call(document.querySelectorAll("main img"));
    ims.forEach(function (im) { im.loading = "eager"; });
    return Promise.all(ims.map(function (im) {
      return im.complete ? null : new Promise(function (ok) { im.addEventListener("load", ok); im.addEventListener("error", ok); });
    }));
  };
  window.guidePictures = allPictures;
  addEventListener("beforeprint", allPictures);   // ⌘P / Ctrl+P: whatever has arrived by then
  [].forEach.call(document.querySelectorAll("[data-guide-pdf]"), function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      b.disabled = true; b.textContent = "Preparing the PDF…";
      allPictures().then(function () { b.disabled = false; b.textContent = "Save as PDF"; window.print(); });
    });
  });
})();
