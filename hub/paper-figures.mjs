/* paper-figures.mjs — AN ÉTUDE'S DRAWINGS, FOR PAPER (2026-12-24, Daniel: Focus journals as PDF and Word).
 *
 * NOTHING IS WORKED OUT HERE. The étude's own app is opened once, whole and silent, in a frame nobody sees, in its light
 * colors, with the étude's settings. Every chord of its chart is pressed in turn, and what its neck then shows is READ OFF
 * THE DRAWING: which string and fret each lit note is on, its color, the number in it. So the notes on paper are the notes
 * the app drew, whichever of the seven apps it is (golden rule 1), and hub/tests/journal_paper.py holds them to the
 * engine's own answer.
 *
 * ONE NECK FOR EVERY APP: the notes read are drawn again on a small neck cut to the frets in use, four to a row. What only
 * means something on a screen is left out: the faint notes, the window and its handles, the string buttons. What the player
 * needs is kept: the number in the note (so it reads in black and white), the dashed ring of a bass note underneath, the
 * hollow ring of an approach, the line that joins a figure's notes in playing order, the numbers of an arpeggio.
 * The staff and the keyboard are the app's own drawings, cut into rows a page can hold. */
import { guestPage } from "./focus-guests.mjs";
import { FAM_COLOR, FAM_TEXT, FAM } from "./palette.mjs";
import { starburst } from "./marks.mjs";
import { pretty, spans, sameNeck } from "../engine/paper.mjs";

const NS = "http://www.w3.org/2000/svg", esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/** the page's writing width, in 96ths of an inch: Letter, less its margins */
export const PAGE_W = 672;
const FONT = "Helvetica,Arial,sans-serif", GRAY = "#73737A", INK = "#212126";
/* where each app keeps its drawings: the first that is there is the one */
const NECK = "#fieldSvg,#fret,#fretSvg,#tchNeck,svg#neck", STAFF = "#stSvg,svg#score", KEYS = "#kySvg,svg#kbd";
const CHORDS = "[data-tlchip],#tchCards>[role=listitem]:not(#tchMore)";

/** a journal section's element → what of it prints */
export function printsOf(app, element, cards) {
  if (!element) return [];
  if (element.type !== "app") return { neck: ["neck"], staff: ["staff"], keys: ["keys"], "chart-line": ["chart"] }[element.type] || [];
  if (app === "riffraft-too") return (element.cards || cards || []).filter((c) => c === "roll").map(() => "still roll");   // a riff prints as its roll
  return (element.cards || cards || []).flatMap((c) => (app === "modes-from-pentatonic-boxes" ? (/^box-\d$|^neck$/.test(c) ? [`still ${c}`] : [])
    : { neck: ["neck"], study: ["neck", "keys"], keys: ["keys"], staff: ["staff"], chords: ["chart"], play: ["chart"] }[c] || []));
}

/* A DRAWING ON ITS OWN: a board's SVG with the styles it is painted with written in, and nothing live in it */
const PAINT = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "fill-opacity", "stroke-opacity", "font-size", "font-weight", "font-family", "text-anchor", "dominant-baseline", "display", "visibility", "transform"];
const SHAPE = new Set(["viewBox", "xmlns", "transform", "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "d", "points", "dx", "dy"]);
export function flatSvg(from) {
  const win = from.ownerDocument.defaultView, to = from.cloneNode(true), a = [from, ...from.querySelectorAll("*")], b = [to, ...to.querySelectorAll("*")];
  a.forEach((n, i) => {
    const cs = win.getComputedStyle(n), moved = n.style && n.style.transform;
    for (const at of [...b[i].attributes]) if (!SHAPE.has(at.name)) b[i].removeAttribute(at.name);
    for (const p of PAINT) if (p !== "transform" || moved) b[i].style.setProperty(p, cs.getPropertyValue(p));
  });
  to.setAttribute("aria-hidden", "true"); to.removeAttribute("width"); to.removeAttribute("height");
  return to;
}

/* ---- reading a neck ---- */
const HEX = new Map(FAM.map((f) => { const h = FAM_COLOR[f]; return [`rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ")})`, f]; }));
const seen = (n, top) => { const win = n.ownerDocument.defaultView; let o = Number(win.getComputedStyle(n).fillOpacity); for (; n && n !== top.parentElement; n = n.parentElement) { const cs = win.getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden") return 0; o *= Number(cs.opacity); } return o; };
const mid = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };

/** a neck's drawing → { notes: [{ string, fret, fam, label, kind, n }], line: [[string, fret]] }; throws when it is not a neck.
 * kind: "note" · "square" (a core note) · "burst" (outside the key) · "under" (a bass note, dashed) · "near" and "nearburst" (an approach, hollow) */
export function readNeck(svg) {
  const win = svg.ownerDocument.defaultView, box = svg.getBoundingClientRect(), all = [...svg.querySelectorAll("line")].map((l) => l.getBoundingClientRect());
  const uniq = (v) => v.sort((a, b) => a - b).filter((x, i, t) => !i || x - t[i - 1] > 2);
  const ys = uniq(all.filter((r) => r.width > box.width * 0.4 && r.height < 4).map((r) => r.top + r.height / 2));
  if (ys.length !== 6) throw new Error(`its neck shows ${ys.length} strings`);
  const tall = (ys[5] - ys[0]) * 0.95, xs = uniq(all.filter((r) => r.height >= tall && r.width < 8).map((r) => r.left + r.width / 2));
  const gap = xs[1] - xs[0], texts = [...svg.querySelectorAll("text")].filter((t) => seen(t, svg) > 0.45).map((t) => ({ t: t.textContent.trim(), ...mid(t) }));
  /* which fret the first space is: a printed fret number, over or under the strings, in the middle of a space */
  let base = null;
  for (const t of texts) if (/^\d+$/.test(t.t) && (t.y < ys[0] - 8 || t.y > ys[5] + 8)) {
    const i = xs.findIndex((x, k) => k < xs.length - 1 && Math.abs((x + xs[k + 1]) / 2 - t.x) < 3);
    if (i >= 0) { if (base !== null && base !== +t.t - i) throw new Error("its fret numbers disagree"); base = +t.t - i; }
  }
  if (base === null) throw new Error("its neck has no fret numbers");
  const seat = (x, y) => {
    const s = ys.findIndex((v) => Math.abs(v - y) < 3); if (s < 0) return null;
    if (x < xs[0]) return base === 1 ? { string: s + 1, fret: 0 } : null;
    const i = xs.findIndex((v, k) => k < xs.length - 1 && x > v && x < xs[k + 1]); return i < 0 ? null : { string: s + 1, fret: base + i };
  };
  const notes = [];
  for (const m of svg.querySelectorAll("circle,rect,polygon")) {
    const cs = win.getComputedStyle(m), at = mid(m), full = HEX.get(cs.fill), ring = cs.fill === "none" ? HEX.get(cs.stroke) : null;
    if (!(full || ring) || at.w < gap * 0.15 || at.w > gap * 1.4 || at.h > gap * 1.4 || seen(m, svg) < 0.6) continue;
    const place = seat(at.x, at.y); if (!place) continue;
    const dashed = ring && cs.strokeDasharray !== "none", burst = m.tagName === "polygon";
    const label = texts.find((t) => Math.abs(t.x - at.x) < 3 && Math.abs(t.y - at.y) < 4), near = texts.find((t) => /^\d$/.test(t.t) && t !== label && t.x > at.x + 4 && t.x < at.x + at.w && t.y < at.y - 4 && t.y > at.y - at.h);
    if (full && !label) continue;   // a mark with no number in it is not a note
    if (ring && !dashed && label) continue;
    notes.push({ ...place, fam: full || ring, label: label ? label.t : "", kind: ring ? (dashed ? "under" : burst ? "nearburst" : "near") : burst ? "burst" : m.tagName === "rect" ? "square" : "note", ...(near ? { n: +near.t } : {}) });
  }
  const poly = [...svg.querySelectorAll("polyline")].find((p) => p.getAttribute("points") && seen(p, svg) > 0.3 && win.getComputedStyle(p).strokeDasharray !== "none"), line = [];
  if (poly) { const m = poly.getScreenCTM(); for (const q of poly.points) { const at = seat(q.x * m.a + m.e, q.y * m.d + m.f); if (at) line.push([at.string, at.fret]); } }
  const order = { under: 0, near: 1, nearburst: 1 };
  notes.sort((a, b) => (order[a.kind] ?? 2) - (order[b.kind] ?? 2) || b.string - a.string || a.fret - b.fret);
  return { notes, line };
}

/* ---- drawing it for paper ---- */
const STR = 15, TOP = 37;
/** the frets a set of necks is cut to: one window for all of them when they sit together, so a move along the neck shows */
function windowsOf(necks) {
  const reach = (list) => { const f = list.flatMap((n) => n.notes.map((x) => x.fret)); let lo = Math.max(1, Math.min(...f)), hi = Math.max(lo, ...f); if (Math.min(...f) === 0) lo = 1; while (hi - lo < 3) { if (lo > 1 && hi - lo === 2) lo--; else hi++; } return [lo, hi]; };
  const drawn = necks.filter((n) => n.notes.length); if (!drawn.length) return { of: () => [1, 5], frets: 5 };
  const all = reach(drawn); if (all[1] - all[0] < 7) return { of: () => all, frets: all[1] - all[0] + 1 };
  const frets = Math.max(...drawn.map((n) => { const [a, b] = reach([n]); return b - a + 1; }));
  return { frets, of: (n) => { if (!n.notes.length) return [1, frets]; let [a, b] = reach([n]); while (b - a + 1 < frets) { if (a > 1 && (frets - (b - a + 1)) % 2) a--; else b++; } return [a, b]; } };
}
/** one neck → its SVG. `where` is the small print beside the chord: the bars it is played in */
export function neckSvg(neck, [lo, hi], w, where = "") {
  const x0 = 20, fw = (w - x0 - 6) / (hi - lo + 1), y = (s) => TOP + (s - 1) * STR, r = Math.min(7.2, fw * 0.42), h = TOP + 5 * STR + 28, out = [];
  const x = (f) => (f === 0 ? x0 - 9 : x0 + (f - lo + 0.5) * fw), t = (px, py, s, size, fill, more = "") => out.push(`<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" font-size="${size}" fill="${fill}" ${more}>${esc(s)}</text>`);
  out.push(`<text x="${x0 - 4}" y="13" font-size="13" font-weight="bold" fill="${INK}">${esc(pretty(neck.symbol))}${neck.roman ? `<tspan dx="6" font-size="9.5" font-weight="normal" fill="${GRAY}">${esc(neck.roman)}</tspan>` : ""}</text>`);
  if (where) t(x0 - 4, 23, where, 8, GRAY);
  for (let f = lo; f <= hi + 1; f++) { const px = x0 + (f - lo) * fw, nut = f === 1; out.push(`<line x1="${px.toFixed(1)}" y1="${TOP}" x2="${px.toFixed(1)}" y2="${y(6)}" stroke="${nut ? INK : "#C4C4CA"}" stroke-width="${nut ? 3 : 1}"/>`); }
  for (let s = 1; s <= 6; s++) out.push(`<line x1="${x0}" y1="${y(s)}" x2="${w - 6}" y2="${y(s)}" stroke="#8E8E96" stroke-width="${s > 3 ? 1.3 : 0.8}"/>`);
  for (let f = lo; f <= hi; f++) t(x(f), y(6) + 19, f, 8.5, GRAY, 'text-anchor="middle"');
  if (neck.line.length > 1) out.push(`<polyline points="${neck.line.map(([s, f]) => `${x(f).toFixed(1)},${y(s)}`).join(" ")}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.6"/>`);
  for (const n of neck.notes) {
    const cx = x(n.fret), cy = y(n.string), c = FAM_COLOR[n.fam], hollow = /^(under|near)/.test(n.kind), k = /^near/.test(n.kind) ? r * 0.6 : r, paint = hollow ? `fill="#fff" stroke="${c}" stroke-width="1.6"${n.kind === "under" ? ' stroke-dasharray="2.6 1.8"' : ""}` : `fill="${c}"`;
    out.push(/burst$/.test(n.kind) ? `<polygon points="${starburst(cx, cy, k + 1)}" ${paint}/>` : n.kind === "square" ? `<rect x="${(cx - k).toFixed(1)}" y="${(cy - k).toFixed(1)}" width="${2 * k}" height="${2 * k}" rx="2" ${paint}/>` : `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="${k.toFixed(2)}" ${paint}/>`);
    if (n.label) t(cx, cy + 3, n.label.replace(/^b/, "♭").replace(/^#/, "♯"), n.label.length > 1 ? 7 : 8.4, hollow ? INK : FAM_TEXT[n.fam], 'text-anchor="middle" font-weight="bold"');
    if (n.n) t(cx + r + 0.5, cy - r + 1.5, n.n, 6.5, INK);
  }
  if (!neck.notes.length) t(x0 + 4, y(3) + 10, "no notes here", 9, GRAY);
  return `<svg xmlns="${NS}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${FONT}">${out.join("")}</svg>`;
}
const inWords = (n) => `${pretty(n.symbol)} on the neck: ${n.notes.map((x) => `${x.label || "approach"} on string ${x.string}, ${x.fret ? `fret ${x.fret}` : "open"}${x.kind === "under" ? " underneath" : ""}`).join("; ") || "no notes"}`;

/** the picked necks → pictures, in playing order */
export function neckArt(necks, picks) {
  const chosen = picks.map((i) => necks[i]), { of, frets } = windowsOf(chosen), per = frets <= 7 ? 4 : frets <= 9 ? 3 : 2, w = Math.floor((PAGE_W - (per - 1) * 8) / per);
  const part = picks.length < necks.length;
  return chosen.map((n) => {
    let where = part ? spans(necks.filter((x) => sameNeck(x) === sameNeck(n)).map((x) => x.bar)) : "";
    if (where) where = `${/\D/.test(where) ? "bars" : "bar"} ${where.length > 26 ? `${where.slice(0, where.lastIndexOf(",", 24))} …` : where}`;
    const svg = neckSvg(n, of(n), w, where); return { svg, w, h: +svg.match(/height="([\d.]+)"/)[1], alt: inWords(n) };
  });
}
export function legendArt() {
  const w = 620; let x = 6; const out = FAM.map((f) => { const s = `<circle cx="${x + 6}" cy="9" r="6.4" fill="${FAM_COLOR[f]}"/><text x="${x + 6}" y="12" font-size="8" font-weight="bold" text-anchor="middle" fill="${FAM_TEXT[f]}">${f}</text>`; x += 20; return s; });
  return { w, h: 18, alt: "The color of a note is its place in the key; the number in it is its role in the chord; a dashed bass is numbered by the key",
    svg: `<svg xmlns="${NS}" viewBox="0 0 ${w} 18" width="${w}" height="18" font-family="${FONT}">${out.join("")}<text x="${x + 6}" y="12.4" font-size="9.5" fill="${GRAY}">color = place in the key, number = role in the chord; a dashed bass is numbered by the key</text></svg>` };
}

/* ---- the staff and the keys: the app's own drawing, cut to the page ---- */
const write = (el) => new el.ownerDocument.defaultView.XMLSerializer().serializeToString(el);
const window_ = (inner, x, w, vx, vy, vw, vh) => `<svg x="${x}" y="0" width="${w}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">${inner}</svg>`;
const inside = (svg) => write(svg).replace(/^<svg[^>]*>|<\/svg>$/g, "");

function staffArt(svg, symbols) {
  const win = svg.ownerDocument.defaultView, vb = svg.viewBox.baseVal, heads = [], from = [...svg.querySelectorAll("*")];
  const flat = flatSvg(svg), to = [...flat.querySelectorAll("*")]; let next = 0;
  from.forEach((n, i) => {
    const words = n.tagName === "text" ? n.textContent.trim() : "";
    if (n.tagName === "rect") { const cs = win.getComputedStyle(n), a = /rgba\(.*,\s*([\d.]+)\)/.exec(cs.fill); if (Number(cs.opacity) * (a ? +a[1] : 1) < 0.12) to[i].remove(); }   // the bar that was current
    else if (/^\d\/\d+$/.test(words)) to[i].remove();   // its string/fret labels, which only the current bar has
    else if (/ · bar \d+ of \d+$/.test(words)) { to[i].textContent = words.replace(/ · bar .*/, ""); to[i].style.setProperty("fill", GRAY); }
    else if (/^#b9b9bf$/i.test(n.getAttribute("fill") || "") && words) to[i].style.setProperty("fill", GRAY);   // print is paler than a screen
    else if (words && words === symbols[next] && Number(n.getAttribute("font-size")) > 11) { heads.push(+n.getAttribute("x")); to[i].textContent = pretty(words); next++; }
  });
  const pic = (inner, vw, vh) => { const k = PAGE_W / vw; return { w: PAGE_W, h: Math.round(vh * k), svg: `<svg xmlns="${NS}" viewBox="0 0 ${vw} ${vh}" width="${PAGE_W}" height="${Math.round(vh * k)}">${inner}</svg>` }; };
  const say = (list) => `On the staff: ${list.map(pretty).join(", ")}`, body = inside(flat);
  if (heads.length !== symbols.length || heads.length < 5) return [{ ...pic(window_(body, 0, vb.width, vb.x, vb.y, vb.width, vb.height), vb.width, vb.height), alt: say(symbols) }];
  const col = heads[1] - heads[0], left = heads[0] - 5 - vb.x; let per = 4; while (per < heads.length && per * col < 440) per += 4;
  const out = [];
  for (let i = 0; i < heads.length; i += per) {
    const a = heads[i] - 5, end = i + per >= heads.length ? vb.x + vb.width : heads[i + per] - 2;
    out.push({ ...pic(window_(body, 0, left, vb.x, vb.y, left, vb.height) + window_(body, left, end - a, a, vb.y, end - a, vb.height), left + per * col + 6, vb.height), alt: say(symbols.slice(i, i + per)) });
  }
  return out;
}
/** a keyboard → { svg, whites, lo, hi } in its own units; several are cut alike by keysArt */
function readKeys(svg) {
  const win = svg.ownerDocument.defaultView, vb = svg.viewBox.baseVal, box = svg.getBoundingClientRect(), k = vb.width / box.width, ux = (x) => (x - box.left) * k + vb.x;
  const rects = [...svg.querySelectorAll("rect")].map((r) => r.getBoundingClientRect()), high = Math.max(...rects.map((r) => r.height)), whites = rects.filter((r) => r.height > high - 2).map((r) => ux(r.left)).sort((a, b) => a - b), one = whites[1] - whites[0];
  const dots = [...svg.querySelectorAll("circle")].filter((c) => HEX.has(win.getComputedStyle(c).fill) && seen(c, svg) > 0.6).map((c) => ux(mid(c).x));
  /* the number on a dot takes the ink its dot calls for (Spec §2.1), whatever ink the board gave it */
  const flat = flatSvg(svg), from = [...svg.querySelectorAll("*")], to = [...flat.querySelectorAll("*")], lit = from.filter((n) => n.tagName === "circle" && HEX.has(win.getComputedStyle(n).fill));
  from.forEach((n, i) => { if (n.tagName !== "text") return; const m = mid(n), on = lit.find((c) => { const q = mid(c); return Math.abs(q.x - m.x) < 3 && Math.abs(q.y - m.y) < 4; }); if (on) to[i].style.setProperty("fill", FAM_TEXT[HEX.get(win.getComputedStyle(on).fill)]); });
  return { body: inside(flat), whites, one, dots, vb: [vb.x, vb.y, vb.width, vb.height] };
}
/** each keyboard cut to its chord, all to the same number of keys, so the notes are big enough to read; the C under a key says where it is */
function keysArt(keys, necks, picks) {
  const list = picks.map((i) => keys[i]).filter((k) => k && k.dots.length); if (!list.length) return [];
  const at = (k, x) => k.whites.reduce((n, w, i) => (w <= x ? i : n), 0), ends = (k) => [at(k, Math.min(...k.dots)), at(k, Math.max(...k.dots))];
  const wide = Math.max(12, ...list.map((k) => { const [a, b] = ends(k); return b - a + 3; })), w = Math.floor((PAGE_W - 8) / 2);
  return picks.filter((i) => keys[i] && keys[i].dots.length).map((i) => {
    const k = keys[i], [a, b] = ends(k), from = Math.max(0, Math.min(k.whites.length - wide, a - Math.floor((wide - (b - a + 1)) / 2))), vw = wide * k.one + 2, h = Math.round(k.vb[3] * (w / vw));
    return { w, h: h + 20, alt: `${pretty(necks[i].symbol)} on the keys`, svg: `<svg xmlns="${NS}" viewBox="0 0 ${w} ${h + 20}" width="${w}" height="${h + 20}"><text x="1" y="13" font-family="${FONT}" font-size="13" font-weight="bold" fill="${INK}">${esc(pretty(necks[i].symbol))}</text><svg x="0" y="20" width="${w}" height="${h}" viewBox="${k.whites[from] - 1} ${k.vb[1]} ${vw} ${k.vb[3]}">${k.body}</svg></svg>` };
  });
}
const stillArt = (svg, name) => { const vb = svg.viewBox.baseVal, half = vb.width < 500, w = half ? 332 : PAGE_W, h = Math.round((vb.height / vb.width) * w);
  return { w, h: h + 20, alt: name, svg: `<svg xmlns="${NS}" viewBox="0 0 ${w} ${h + 20}" width="${w}" height="${h + 20}"><text x="2" y="13" font-family="${FONT}" font-size="13" font-weight="bold" fill="${INK}">${esc(name)}</text><svg x="0" y="20" width="${w}" height="${h}" viewBox="${vb.x} ${vb.y} ${vb.width} ${vb.height}">${inside(flatSvg(svg))}</svg></svg>` }; };

/* ---- the app, opened to be drawn ---- */
/* Silent, and with nothing left to wait for: two apps change a dot's number 260 ms after the dot (fretboard-stage.mjs), so a neck
 * read before then says the last chord's numbers. Here every short timer is due at once, and a neck is read behind them. */
const QUIET = `<style>*,*::before,*::after{transition:none!important;animation:none!important}</style><script>for(const K of[window.AudioScheduledSourceNode,window.AudioBufferSourceNode,window.HTMLMediaElement])if(K)for(const f of["start","stop","play"])if(Object.prototype.hasOwnProperty.call(K.prototype,f))K.prototype[f]=function(){return Promise.resolve()};{const T=window.setTimeout;window.setTimeout=(f,ms,...x)=>T.call(window,f,ms<=600?0:ms,...x)}</` + "script>";

/** an étude → { cards, chart, necks, art(kind, picks) }; rejects with why it could not be drawn */
export const figuresOf = async (win, { app, html, data }) => {
  const d = win.document, frame = d.createElement("iframe"), wait = (ms) => new Promise((ok) => win.setTimeout(ok, ms));
  frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1; frame.title = "Drawing an étude for paper";
  frame.style.cssText = "position:fixed;left:0;top:0;width:1280px;height:900px;border:0;opacity:0;pointer-events:none;z-index:-1";
  let hear = null;
  try {
    const cards = await new Promise((ok, no) => {
      const late = win.setTimeout(() => no(new Error("its app did not open")), 20000);
      hear = (e) => {
        const m = e.data; if (e.source !== frame.contentWindow || !m || !m.focusGuest) return;
        if (m.say === "hello") frame.contentWindow.postMessage({ focusHost: 1, say: "set", data, all: true, light: true }, "*");
        if (m.say === "ready") { win.clearTimeout(late); ok(m.cards.filter((c) => c.chosen).map((c) => c.id)); }
      };
      win.addEventListener("message", hear);
      frame.srcdoc = guestPage(app, html).replace(/<head>/i, () => `<head>${QUIET}`); d.body.append(frame);
    });
    const own = frame.contentWindow, settled = async () => { for (let i = 0; i < 3; i++) await new Promise((ok) => own.setTimeout(ok, 0)); };
    await wait(60); await settled();
    const g = frame.contentDocument, find = (s) => g.querySelector(s);
    if (app === "modes-from-pentatonic-boxes") {
      const still = new Map(), rows = [...g.querySelectorAll("#boxes .boxrow")]; rows.forEach((r, i) => still.set(`still box-${i + 1}`, stillArt(r.querySelector("svg"), r.querySelector(".boxtitle").textContent)));
      const neck = find("#neckBoard svg"); if (neck) still.set("still neck", stillArt(neck, "The whole neck"));
      return { cards, chart: [], necks: [], art: (kind) => (still.has(kind) ? [still.get(kind)] : []) };
    }
    if (app === "riffraft-too") {   /* THE ROLL AS RIFFRAFT TOO DRAWS IT, once for each track that holds notes, with that track
       * picked: drawn whole and named note by note, the others faint behind it. Drawn now: the frame is gone when the page asks */
      const still = [], rows = [...g.querySelectorAll("#rfTracks .rf-trk")];
      for (const [i, row] of rows.entries()) {
        if (!g.querySelector(`#rfRoll .rf-n[data-track="${i}"]`)) continue;
        row.querySelector(".rf-trk-num").click(); await wait(60); await settled();
        const name = row.querySelector("input"), called = (name && (name.value || name.placeholder)) || `track ${i + 1}`;
        still.push(stillArt(find("#rfRoll"), rows.length > 1 ? `The roll: ${called}` : "The roll"));
      }
      return { cards, chart: [], necks: [], art: (kind) => (kind === "still roll" ? still : []) };
    }
    const chips = () => [...g.querySelectorAll(CHORDS)].filter((b) => !/^placing/.test(b.title));
    const first = chips(), bars = [...new Set(first.map((b) => b.closest(".tl-bar")))];
    const chart = first.map((b) => {
      const no = b.querySelector(".tchBarNo"), rn = b.querySelector(".tl-rn,.tchRn"), name = b.dataset.tlchip || [...(b.querySelector("b") || b).childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
      return { symbol: name, roman: rn ? rn.textContent.trim().split(" · ")[0] : "", bar: no ? +no.textContent : bars.indexOf(b.closest(".tl-bar")) + 1 };
    });
    chart.forEach((c, i) => { if (!c.bar) c.bar = i ? chart[i - 1].bar : 1; });
    const staff = find(STAFF) ? staffArt(find(STAFF), chart.map((c) => c.symbol)) : [];
    const necks = [], keys = [];
    for (let i = 0; i < chart.length; i++) {
      const b = chips()[i];
      if (!b.classList.contains("tl-cur") && b.getAttribute("aria-current") !== "true") { b.click(); await settled(); }
      necks.push({ ...chart[i], ...(find(NECK) ? readNeck(find(NECK)) : { notes: [], line: [] }) });
      if (find(KEYS)) keys.push(readKeys(find(KEYS)));
    }
    return { cards, chart, necks, art: (kind, picks) => (kind === "neck" ? (picks.length ? neckArt(necks, picks) : []) : kind === "keys" ? keysArt(keys, necks, picks) : kind === "staff" ? staff : []) };
  } finally { if (hear) win.removeEventListener("message", hear); frame.remove(); }
};
