/* neck.js — the home neck as a small demo (Daniel, 2026-12-17). It draws only what /assets/art/neck.json holds:
   tools/neck_demo.mjs derives every note, colour and chord name from the engine and asserts them. Nothing musical is typed here.
   Each load picks a key, a lens and a window at random; the quiet strip under the neck changes them. Without script, the
   page keeps tools/site_art.mjs's drawn neck and chord row. ?key=Bb&lens=window&pos=1&step=0&dim=0 pins a view. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", CW = 100, RH = 58, F1 = 15, X0 = CW * .75, Y0 = RH * .75;
  var W = X0 + F1 * CW + CW * .12, H = RH * 6.5;
  var LENS = { window: "Window", triads: "Triads", voice: "Voice leading" };
  var NAMES = { C: "C", Db: "D♭", D: "D", Eb: "E♭", E: "E", F: "F", Gb: "G♭", G: "G", Ab: "A♭", A: "A", Bb: "B♭", B: "B" };
  var img = document.querySelector("img.neck"), row = document.querySelector(".chords");
  if (!img || !row || !window.fetch) return;
  var host;
  var data, st = { key: null, lens: null, pos: 0, step: 0, dim: .34, play: null };
  var q = new URLSearchParams(location.search);

  function light() { return document.documentElement.getAttribute("data-theme") === "light"; }
  function theme() {
    return light() ? { fret: "#D2D2D7", nut: "#212126", string: "#8E8E97", inlay: "#DADADE", loop: "#8E8E97", ring: null }
      : { fret: "#42424b", nut: "#fff", string: "#8a8a94", inlay: "#3a3a43", loop: "#c6c6cd", ring: "#fff" };
  }
  function el(tag, a, kids) { var n = document.createElementNS(NS, tag); for (var k in a) n.setAttribute(k, a[k]); (kids || []).forEach(function (c) { n.appendChild(c); }); return n; }
  function at(s, f) { return [f === 0 ? X0 - CW * .36 : X0 + (f - .5) * CW, Y0 + (s - 1) * RH]; }
  function dot(s, f, fam, label, r, op, th) {
    var p = at(s, f), g = el("g", { opacity: op, "class": "d" });
    var c = el("circle", { cx: p[0], cy: p[1], r: r, fill: data.colors[fam] });
    if (fam === "5" && th.ring) { c.setAttribute("stroke", th.ring); c.setAttribute("stroke-width", (r * .13).toFixed(1)); }
    g.appendChild(c);
    var t = el("text", { x: p[0], y: p[1] + r * .36, "text-anchor": "middle", "font-size": r.toFixed(1), "font-weight": 700,
      fill: data.dark.indexOf(fam) >= 0 ? "#212126" : "#fff" });
    t.textContent = label; g.appendChild(t);
    return g;
  }
  function lensOf() { return data.keys[st.key][st.lens][st.pos]; }

  function draw() {
    var th = theme(), K = data.keys[st.key], L = lensOf(), S = L.steps[st.step];
    var lit = {}; S.lit.forEach(function (n) { lit[n[0] + ":" + n[1]] = n[2]; });
    var faint = K.field.filter(function (n) { return !lit[n[0] + ":" + n[1]]; });
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, "font-family": "Helvetica,Arial,sans-serif", role: "img" });
    var mask = el("mask", { id: "nm", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, [el("rect", { width: W, height: H, fill: "#fff" })]);
    if (st.dim > .02) faint.forEach(function (n) { if (n[1] > 0) { var p = at(n[0], n[1]); mask.appendChild(el("circle", { cx: p[0], cy: p[1], r: RH * .36 })); } });
    var grid = el("g", { mask: "url(#nm)" });
    for (var f = 0; f <= F1; f++) grid.appendChild(el("line", { x1: X0 + f * CW, x2: X0 + f * CW, y1: Y0, y2: Y0 + 5 * RH, stroke: f ? th.fret : th.nut, "stroke-width": f ? RH * .035 : RH * .16 }));
    for (f = 1; f <= F1; f++) { var m = f % 12; if ([3, 5, 7, 9].indexOf(m) >= 0) grid.appendChild(el("circle", { cx: X0 + (f - .5) * CW, cy: Y0 + 2.5 * RH, r: RH * .13, fill: th.inlay }));
      if (m === 0) [1.5, 3.5].forEach(function (k) { grid.appendChild(el("circle", { cx: X0 + (f - .5) * CW, cy: Y0 + k * RH, r: RH * .13, fill: th.inlay })); }); }
    for (var s = 1; s <= 6; s++) grid.appendChild(el("line", { x1: X0, x2: X0 + F1 * CW, y1: Y0 + (s - 1) * RH, y2: Y0 + (s - 1) * RH, stroke: th.string, "stroke-width": (RH * (.018 + .008 * s)).toFixed(2) }));
    svg.appendChild(el("defs", {}, [mask])); svg.appendChild(grid);
    var w = L.win;   // [fLo, fHi, strHi, strLo]
    svg.appendChild(el("rect", { x: X0 + (w[0] - 1) * CW, y: Y0 + (w[2] - 1) * RH - RH * .5, width: (w[1] - w[0] + 1) * CW, height: (w[3] - w[2] + 1) * RH,
      rx: RH * .28, fill: "none", stroke: th.loop, "stroke-width": 2.5, "stroke-dasharray": "9 6.6" }));
    faint.forEach(function (n) { svg.appendChild(dot(n[0], n[1], n[2], n[3], RH * .36, st.dim, th)); });
    S.lit.forEach(function (n) {
      var key = K.field.filter(function (x) { return x[0] === n[0] && x[1] === n[1]; })[0];   // colour: the note's function in the key
      svg.appendChild(dot(n[0], n[1], key[2], n[2], RH * .47, 1, th));
    });
    if (innerWidth < 760) {   // a phone sees the window and a fret either side
      var x = Math.max(0, X0 + (w[0] - 2.4) * CW), x2 = Math.min(W, X0 + (w[1] + 1.4) * CW);
      svg.setAttribute("viewBox", x + " 0 " + (x2 - x) + " " + H);
    }
    svg.setAttribute("aria-label", S.sym + " lit on the guitar neck, inside the " + NAMES[st.key] + " major scale.");
    host.replaceChildren(svg);
    [].forEach.call(row.querySelectorAll("button"), function (b, i) { b.setAttribute("aria-pressed", String(i === st.step)); });
  }
  function chords() {
    var L = lensOf(); row.replaceChildren();
    row.setAttribute("aria-label", "The cycle of fourths in " + NAMES[st.key] + " major: choose a chord to see it on the neck");
    L.steps.forEach(function (s, i) {
      var b = document.createElement("button"); b.type = "button";
      b.innerHTML = "<b></b><span></span>"; b.firstChild.textContent = s.sym.replace(/^([A-G])b/, "$1♭").replace(/^([A-G])#/, "$1♯"); b.lastChild.textContent = s.rom;
      b.addEventListener("click", function () { stop(); st.step = i; draw(); });
      row.appendChild(b);
    });
  }
  function set(p) { for (var k in p) st[k] = p[k]; if (st.pos >= data.keys[st.key][st.lens].length) st.pos = 0; chords(); draw(); strip(); }

  /* the strip: key · lens · window · play · dimmer — small, gray, one line */
  var bar;
  function strip() {
    bar.innerHTML = "";
    var keySel = document.createElement("select"); keySel.setAttribute("aria-label", "Key");
    Object.keys(data.keys).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = NAMES[k] + " major"; keySel.appendChild(o); });
    keySel.value = st.key; keySel.onchange = function () { set({ key: keySel.value, step: 0 }); };
    var kw = document.createElement("span"); kw.className = "key"; kw.appendChild(keySel); bar.appendChild(kw);
    var lens = document.createElement("span"); lens.className = "lens";
    Object.keys(LENS).forEach(function (k) { var b = document.createElement("button"); b.type = "button"; b.textContent = LENS[k];
      b.setAttribute("aria-pressed", String(k === st.lens)); b.onclick = function () { set({ lens: k, pos: 0 }); }; lens.appendChild(b); });
    bar.appendChild(lens);
    var n = data.keys[st.key][st.lens].length, mv = document.createElement("span"); mv.className = "move";
    [["‹", -1, "Move the window down the neck"], ["›", 1, "Move the window up the neck"]].forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = a[0]; b.setAttribute("aria-label", a[2]);
      b.disabled = n < 2 || (a[1] < 0 ? st.pos === 0 : st.pos === n - 1); b.onclick = function () { set({ pos: st.pos + a[1] }); }; mv.appendChild(b); });
    bar.appendChild(mv);
    var pl = document.createElement("button"); pl.type = "button"; pl.className = "play"; pl.textContent = st.play ? "❚❚" : "▶";
    pl.setAttribute("aria-label", st.play ? "Pause" : "Play the cycle"); pl.onclick = function () { st.play ? stop() : go(); strip(); }; bar.appendChild(pl);
    var dl = document.createElement("label"); dl.className = "dim"; dl.innerHTML = "<span>Scale</span>";
    var r = document.createElement("input"); r.type = "range"; r.min = 0; r.max = 60; r.value = Math.round(st.dim * 100); r.setAttribute("aria-label", "Brightness of the notes that are not in the chord");
    r.oninput = function () { st.dim = r.value / 100; draw(); }; dl.appendChild(r); bar.appendChild(dl);
  }
  function go() { st.play = setInterval(function () { st.step = (st.step + 1) % lensOf().steps.length; draw(); }, 1600); }
  function stop() { if (st.play) { clearInterval(st.play); st.play = null; strip(); } }

  fetch("/assets/art/neck.json").then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    host = document.createElement("div"); host.className = "neck live"; img.parentNode.replaceChild(host, img);
    bar = document.createElement("div"); bar.className = "neck-strip wrap"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Neck controls");
    row.parentNode.insertBefore(bar, row); var ks = Object.keys(d.keys), ls = Object.keys(LENS), pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    st.key = q.get("key") || pick(ks); st.lens = q.get("lens") || pick(ls);
    st.pos = q.has("pos") ? Math.max(0, parseInt(q.get("pos"), 10) || 0) : Math.floor(Math.random() * d.keys[st.key][st.lens].length);
    if (!d.keys[st.key]) st.key = pick(ks); if (!LENS[st.lens]) st.lens = pick(ls);
    if (q.has("dim")) st.dim = Math.max(0, Math.min(.6, +q.get("dim") || 0)); if (q.has("step")) st.step = Math.max(0, Math.min(7, +q.get("step") || 0));
    if (!q.has("step") && !matchMedia("(prefers-reduced-motion: reduce)").matches) go();
    set({});
  });
  new MutationObserver(function () { if (data) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  var wide = innerWidth < 760; addEventListener("resize", function () { if (data && (innerWidth < 760) !== wide) { wide = !wide; draw(); } });
})();
