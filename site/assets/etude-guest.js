/* etude-guest.js — AN ÉTUDE FROM ANY APP, LIVE IN A SLOG POST (2026-12-18, Daniel: "replace the white static images
 * with the equivalent embedding").
 *
 * The Focus journal already puts any app's étude in a page, live: the app itself, whole, in a frame, showing only the
 * cards it is asked for (hub/focus-guests.mjs is the journal's side, hub/focus-seam.mjs the app's). This is the same
 * host side for a post, and nothing more: the app draws and sounds every note from its own engine; this file holds no
 * musical fact. The markup is written by tools/etude_guest.py from an étude link, and tools/check_site.py reads the
 * link back with the engine's one reader and asserts the étude here is the same one.
 *
 *   <div class="etude-embed" data-etude-guest="APP" data-cards="box-2" data-etude="{…the app's snapshot…}">
 *   <p><a href="/studies/APP/study.html#etude=…">Open this étude on At-Etudes</a></p></div>
 *
 * The frame is as tall as the cards it shows (the app says so), so there is no space under it. It follows the page's
 * theme. One étude sounds at a time, guests and players together: a guest that starts stops the others, and says so
 * on the players' channel (hub/modules/etude-player.mjs PLAYER_CHANNEL), which also stops it when a player starts. */
(function () {
  "use strict";
  var seats = [].slice.call(document.querySelectorAll(".etude-embed[data-etude-guest]"));
  if (!seats.length) return;
  var root = document.documentElement, me = Math.random().toString(36).slice(2);
  var light = function () { return root.getAttribute("data-theme") === "light"; };
  var ch = typeof BroadcastChannel === "function" ? new BroadcastChannel("atetudes-player") : null;
  var pages = {};   // each app's page, fetched once
  var page = function (app) {
    if (!pages[app]) {
      pages[app] = fetch("/studies/" + app + "/study.html").then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
      pages[app].catch(function () { delete pages[app]; });
    }
    return pages[app];
  };
  var guests = seats.map(function (seat) {
    var app = seat.getAttribute("data-etude-guest"), cards = (seat.getAttribute("data-cards") || "").split(",").filter(Boolean);
    var data = {}; try { data = JSON.parse(seat.getAttribute("data-etude") || "{}"); } catch (e) { /* the app's own default */ }
    var frame = document.createElement("iframe");
    frame.title = "An étude from At-Etudes, live"; frame.setAttribute("scrolling", "no");
    frame.style.cssText = "display:block;width:100%;height:0;border:0;background:transparent";
    seat.insertBefore(frame, seat.firstChild);
    var tell = function (m) { if (frame.contentWindow) { m.focusHost = 1; frame.contentWindow.postMessage(m, "*"); } };
    var g = { frame: frame, tell: tell, app: app, cards: cards, data: data, sounding: false };
    var seen = new IntersectionObserver(function (es) {
      if (!es.some(function (x) { return x.isIntersecting; })) return;
      seen.disconnect();
      page(app).then(function (html) {   // marked as a guest, as the journal marks it
        frame.srcdoc = html.replace(/<head>/i, function () { return '<head><script type="application/json" id="focusGuest">{}</' + 'script>'; });
      }, function () { frame.remove(); });   // the link under it still opens the étude
    }, { rootMargin: "600px" });
    seen.observe(frame);
    return g;
  });
  var stopAll = function (but) { guests.forEach(function (g) { if (g !== but) g.tell({ say: "stop" }); }); };
  addEventListener("message", function (e) {
    var m = e.data;
    if (!m || !m.focusGuest) return;
    var g = guests.filter(function (x) { return x.frame.contentWindow === e.source; })[0];
    if (!g) return;
    if (m.say === "hello") g.tell({ say: "set", data: g.data, cards: g.cards, all: false, light: light() });
    else if (m.say === "size" && m.height > 0) g.frame.style.height = Math.ceil(m.height) + "px";
    else if (m.say === "sound") { stopAll(g); if (ch) ch.postMessage({ started: me }); }
  });
  if (ch) ch.onmessage = function (e) { if (e.data && e.data.started && e.data.started !== me) stopAll(null); };
  new MutationObserver(function () { guests.forEach(function (g) { g.tell({ say: "theme", light: light() }); }); })
    .observe(root, { attributes: true, attributeFilter: ["data-theme"] });
})();
