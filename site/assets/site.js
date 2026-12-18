/* site.js — the site's own two behaviours: the chord row on the landing page, and search. No library, nothing sent anywhere.
   Search reads one prebuilt file, /assets/search-index.json, written from the pages by tools/feeds.py. "/" or Cmd/Ctrl-K opens it. */
(function () {
  "use strict";

  /* ---- After Hours or light (assets/theme.js set it before paint): the toggle, and the art's paper twins */
  var root = document.documentElement, KEY = "atetudes-theme";
  function light() { return root.getAttribute("data-theme") === "light"; }
  function art(src) {   // /assets/art/x.svg on the stage, /assets/art/paper/x.svg on paper; the logo and the /studies/ cards likewise
    if (/\/assets\/logo(-stage)?\.svg$/.test(src)) return src.replace(/logo(-stage)?\.svg$/, light() ? "logo.svg" : "logo-stage.svg");
    var m = src.match(/^(.*\/assets\/(?:art|cards)\/)(?:paper\/)?([^\/]+\.(?:svg|png))$/);
    return m ? m[1] + (light() ? "paper/" : "") + m[2] : src;
  }
  function paint() {
    [].forEach.call(document.querySelectorAll("img"), function (im) { var a = im.getAttribute("src"), b = art(a); if (a !== b) im.setAttribute("src", b); });
    [].forEach.call(document.querySelectorAll("[data-neck]"), function (b) { b.dataset.neck = art(b.dataset.neck); });
    [].forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (t) {
      t.setAttribute("aria-pressed", String(light()));
      t.setAttribute("aria-label", light() ? "After Hours (dark) mode" : "Light mode");
    });
  }
  [].forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (t) {
    t.addEventListener("click", function () {
      if (light()) root.removeAttribute("data-theme"); else root.setAttribute("data-theme", "light");
      try { localStorage.setItem(KEY, light() ? "light" : "dark"); } catch (e) {}
      paint();
    });
  });
  window.addEventListener("storage", function (e) {   // another tab, or a study app, changed it
    if (e.key !== KEY) return;
    if (e.newValue === "light") root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme");
    paint();
  });
  paint();
  /* one switch on the page: a study framed here hides its own button (Multetudes and its siblings carry one for when they
     are opened alone). It is only hidden, never removed: the Focus journal's Appearance setting still works through it. */
  function oneSwitch(f) {
    var d; try { d = f.contentDocument; } catch (e) { return; }
    var b = d && d.getElementById("themeBtn");
    if (b) b.style.display = "none";
  }
  [].forEach.call(document.querySelectorAll("iframe.study-frame"), function (f) {
    f.addEventListener("load", function () { oneSwitch(f); });
    oneSwitch(f);
  });

  /* ---- the chord row: press a chord and the neck above shows it (both drawn by tools/site_art.mjs) */
  var neck = document.querySelector(".neck"), chords = [].slice.call(document.querySelectorAll("[data-neck]"));
  function warm() { chords.forEach(function (b) { new Image().src = b.dataset.neck; }); }
  if (neck && chords.length) {
    chords[0].parentNode.addEventListener("pointerover", warm, { once: true });
    chords[0].parentNode.addEventListener("focusin", warm, { once: true });
    chords.forEach(function (b) {
      b.addEventListener("click", function () {
        chords.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        neck.src = b.dataset.neck;
        neck.alt = b.querySelector("b").textContent + " lit on the guitar neck, inside the B flat major scale.";
      });
    });
  }

  /* ---- search */
  var dialog, input, status, list, index, loading;
  function plain(s) {
    return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/♭/g, "b").replace(/♯/g, "#").replace(/[’']/g, "");
  }
  function words(s) { return plain(s).split(/[^a-z0-9#]+/).filter(Boolean); }
  function near(a, b) {   // one letter wrong, missing or extra, or two neighbours swapped
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, x = a.length, y = b.length;
    while (i < x && i < y && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  function rank(terms, loose) {
    return index.map(function (e, at) {
      var score = 0;
      for (var t = 0; t < terms.length; t++) {
        var best = 0;
        e.fields.forEach(function (f) {
          f.words.forEach(function (w) {
            var m = w === terms[t] ? 1 : w.indexOf(terms[t]) === 0 ? .7 : loose && near(terms[t], w) ? .4 : 0;
            best = Math.max(best, m * f.weight);
          });
        });
        if (!best) return null;
        score += best;
      }
      return { d: e.d, score: score, at: at };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score || a.at - b.at; }).map(function (r) { return r.d; });
  }
  function find(q) { var t = words(q); if (!t.length) return []; var r = rank(t, false); return r.length ? r : rank(t, true); }

  function add(parent, tag, text, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    parent.appendChild(n);
    return n;
  }
  function hit(w, terms) { return words(w).some(function (v) { return terms.some(function (t) { return v.indexOf(t) === 0; }); }); }
  function marked(parent, tag, text, terms) {
    var n = add(parent, tag);
    text.split(/(\s+)/).forEach(function (w) { if (hit(w, terms)) add(n, "mark", w); else n.appendChild(document.createTextNode(w)); });
    return n;
  }
  function around(text, terms) {   // the sentence a word was found in, or the opening
    var w = text.split(" "), i = -1;
    w.some(function (x, n) { if (hit(x, terms)) { i = n; return true; } return false; });
    var from = Math.max(0, i - 8), to = from + 30;
    return (from ? "… " : "") + w.slice(from, to).join(" ") + (to < w.length ? " …" : "");
  }
  function draw() {
    if (!index) return;
    var q = input.value.trim(), terms = words(q);
    var found = terms.length ? find(q).slice(0, 8) : index.map(function (e) { return e.d; }).filter(function (d) { return !d.p; });
    status.textContent = !terms.length ? "Everything on the site" : found.length ? found.length + (found.length === 1 ? " result" : " results")
      : "Nothing matches “" + q + "”. Try a chord type, a mode or a study’s name.";
    list.textContent = "";
    found.forEach(function (d) {
      var a = add(add(list, "li"), "a"), thumb, text;
      a.href = d.u;
      thumb = add(a, "span", "", "thumb");
      var img = add(thumb, "img"); img.alt = ""; img.src = art("/assets/art/" + d.a + ".svg");
      text = add(a, "span");
      marked(text, "b", d.t, terms);
      add(text, "i", d.k + (d.p ? " · " + d.p : ""));
      if (d.k === "Slog") marked(text, "em", d.d && (!terms.length || hit(d.d, terms)) ? d.d : around(d.b, terms), terms);
      else {
        var inside = terms.length && !hit(d.d + " " + d.t, terms) ? d.b.split(" ").filter(function (w) { return hit(w, terms); }).slice(0, 5) : [];
        marked(text, "em", inside.length ? "In the app: " + inside.join(", ") : d.d, terms);
      }
    });
  }
  function load() {
    if (index || loading) return;
    loading = true;
    status.textContent = "Loading…";
    fetch("/assets/search-index.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (rows) {
      index = rows.map(function (d) {
        return { d: d, fields: [{ words: words(d.t), weight: 12 }, { words: words(d.d), weight: 5 }, { words: words(d.k + " " + (d.p || "")), weight: 3 },
          { words: words(d.b), weight: 1 }] };
      });
      draw();
    }).catch(function () { status.textContent = "Search could not load. Check the connection and open it again."; })
      .then(function () { loading = false; });
  }
  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "find";
    dialog.setAttribute("aria-label", "Search At-Etudes");
    var form = add(dialog, "form");
    form.appendChild(document.querySelector("[data-search] svg").cloneNode(true));
    input = add(form, "input");
    input.type = "search"; input.placeholder = "Drop-2, Dorian, tempo…"; input.autocomplete = "off"; input.setAttribute("aria-label", "Search");
    var close = add(form, "button", "Close");
    close.type = "button";
    status = add(dialog, "p", "", "status"); status.setAttribute("role", "status");
    list = add(dialog, "ul");
    document.body.appendChild(dialog);
    close.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog || e.target.closest("li a")) dialog.close(); });
    input.addEventListener("input", draw);
    form.addEventListener("submit", function (e) { e.preventDefault(); var a = list.querySelector("a"); if (a && words(input.value).length) a.click(); });
    dialog.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var all = [].slice.call(list.querySelectorAll("a")), i = all.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
      e.preventDefault();
      (i < 0 ? input : all[Math.min(i, all.length - 1)] || input).focus();
    });
  }
  function open() {
    if (!dialog) build();
    if (!dialog.open) dialog.showModal();
    load(); draw(); input.focus(); input.select();
  }
  document.querySelectorAll("[data-search]").forEach(function (b) { b.addEventListener("click", open); });
  document.addEventListener("keydown", function (e) {
    var t = e.target, typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (typing || dialog && dialog.open || document.querySelector(".lofed-modal")) return;
    if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey || e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open(); }
  });
})();
