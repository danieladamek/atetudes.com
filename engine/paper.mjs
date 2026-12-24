/* paper.mjs — THE FOCUS JOURNAL ON PAPER: a journal as a list of printed blocks (2026-12-24, Daniel: "Both PDF and word
 * would be good. Any suggestions on how you would flatten the interactive elements"). One list, two writers: the print page
 * (hub/paper-save.mjs) and the Word file (engine/docx.mjs), so the two say the same thing.
 *
 * WHAT BECOMES OF AN ÉTUDE. Its drawings are printed, never a picture of its card: a neck for each chord, in playing order,
 * with the necks the player picked; the staff in rows; the chart as a table of bars. Buttons and sliders go, and what they
 * were set to is already said by the étude's own paragraph. Under its drawings, the link that plays it, and the same link
 * as a code a phone can read.
 *
 * THE FIGURES COME IN READY (hub/paper-figures.mjs reads them off the app's own boards). Pure: no DOM, no storage.
 *
 * blocks: { k: "title" | "p" | "small" | "quote", runs } · { k: "h", level, runs } · { k: "li", ordered, n, deep, runs }
 *   { k: "code", text } · { k: "rule" } · { k: "art", pics: [{ svg, w, h, alt }] } · { k: "chart", rows: [[{ n, chords }]] }
 *   { k: "play", text, url, code: pic | null, note }
 * runs: [{ t, b, i, c, href } | { br: true }] */
import { parseMarkdown, safeHref } from "./markdown.mjs";
import { etudesIn } from "./focus-journal.mjs";
import { readEtudeBlock, etudeBlockBody } from "./etude-block.mjs";
import { LINK_KEY } from "./etude-link.mjs";

export const pretty = (s) => String(s).replace(/([A-G])b/g, "$1♭").replace(/([A-G])#/g, "$1♯").replace(/([a-z\d(])b(\d)/g, "$1♭$2").replace(/([a-z\d(])#(\d)/g, "$1♯$2");

/** Markdown's inline nodes → runs */
function runsOf(nodes, on = {}) {
  const out = [];
  for (const n of nodes || []) {
    if (n.type === "text") out.push({ ...on, t: n.text });
    else if (n.type === "code") out.push({ ...on, c: true, t: n.text });
    else if (n.type === "br") out.push({ br: true });
    else if (n.type === "strong") out.push(...runsOf(n.children, { ...on, b: true }));
    else if (n.type === "em") out.push(...runsOf(n.children, { ...on, i: true }));
    else if (n.type === "link") {
      const href = safeHref(n.href), inner = runsOf(n.children, on);
      if (href && !href.startsWith("#")) out.push(...inner.map((r) => ({ ...r, href })));   // a place within the page means nothing on paper
      else out.push({ ...on, t: "[" }, ...inner, { ...on, t: `](${n.href})` });
    }
  }
  return out;
}

/** the player's words → blocks. A line the journal's page shows on its own line keeps it, as it did there */
export function wordsOf(text) {
  const out = [], walk = (nodes, quote) => {
    for (const b of nodes) {
      if (b.type === "heading") out.push({ k: "h", level: Math.min(4, b.level + 1), runs: runsOf(b.children) });
      else if (b.type === "para") out.push({ k: quote ? "quote" : "p", runs: runsOf(b.children) });
      else if (b.type === "rule") out.push({ k: "rule" });
      else if (b.type === "quote") walk(b.children, true);
      else if (b.type === "fence") out.push({ k: "code", text: b.body });
      else if (b.type === "list") list(b, 0);
    }
  };
  const list = (l, deep) => l.items.forEach((it, i) => { out.push({ k: "li", ordered: l.ordered, n: l.start + i, deep, runs: runsOf(it.children) }); if (it.sub) list(it.sub, deep + 1); });
  walk(parseMarkdown(text.replace(/([^\n])\n(?=[^\n])/g, "$1  \n")).children, false);
  return out;
}

/** 1, 2, 4–6 */
export const spans = (ns) => {
  const out = []; let from = null, to = null;
  const end = () => { if (from !== null) out.push(from === to ? `${from}` : `${from}–${to}`); };
  for (const n of [...new Set(ns)].sort((a, b) => a - b)) { if (n === to + 1 && from !== null) to = n; else { end(); from = to = n; } }
  end(); return out.join(", ");
};

/** two necks that print alike: the same chord on the same notes */
export const sameNeck = (n) => JSON.stringify([n.symbol, n.notes]);

export const MANY = 8;
/** the necks ticked when the player is first asked: all of a short étude; of a long one, each shape the first time it comes */
export function firstPicks(necks) {
  if (necks.length <= MANY) return necks.map((_, i) => i);
  const seen = new Set();
  return necks.map((_, i) => i).filter((i) => { const s = sameNeck(necks[i]); if (seen.has(s)) return false; seen.add(s); return true; });
}

/* THE CODE IS SHORTER THAN THE LINK: a phone reads a code more easily the less it holds, so it leaves out how the click and
 * the notes sound, which each reader's own app decides, and writes : , / as themselves. The link's reader takes both. */
const SOUND = new Set(["click", "accents", "clickLevel", "clickVoice", "clickVol", "clickOn", "clickAccent", "mixer", "noteVoice", "triadVol", "bassVol", "countIn"]);
export function codeLink(url) {
  const at = url.indexOf(`#${LINK_KEY}=`); if (at < 0) return url;
  const r = readEtudeBlock(decodeURIComponent(url.slice(at + LINK_KEY.length + 2)));
  const kept = Object.fromEntries(Object.entries(r.snapshot).filter(([k]) => !SOUND.has(k)));
  return url.slice(0, at) + `#${LINK_KEY}=` + encodeURIComponent(etudeBlockBody(kept, { app: r.app, v: r.v })).replace(/%3A/g, ":").replace(/%2C/g, ",").replace(/%2F/g, "/");
}
/** past this a code is too fine to read off paper, and the link stands alone */
export const CODE_LIMIT = 860;

const run = (t) => [{ t }];

/** journal → blocks. `figures(étude id)` → { chart, necks, art(kind, picks) } or null · `picks(id)` → the indices to print
 * `about(id)` → the app's own paragraph · `link(id)` → { text, url } or null · `code(url)` → a picture of it · `legend` a picture */
export function paperOf(j, { figures, picks, about, link, code, legend, cardsOf }) {
  const out = [], title = j.title || "Journal", met = new Set(), all = etudesIn(j), many = j.sections.some((s) => s.of);
  let told = false;
  if (j.sections[0].title !== title) out.push({ k: "title", runs: run(title) });
  const own = (s) => s.of || null, last = new Map();
  for (const s of j.sections) if (!last.has(own(s)) || cardsOf(s).length) last.set(own(s), s.id);   // where the étude's drawings end
  j.sections.forEach((s, at) => {
    const id = own(s), opens = !met.has(id), h = id ? j.etudes.find((e) => e.id === id) : null, f = figures(id);
    met.add(id);
    const words = s.text.trim(), cards = cardsOf(s);
    out.push({ k: "h", level: at === 0 || (many && opens && id) ? 1 : 2, runs: run(s.title || "Untitled") });
    if (h && opens) {
      const said = (h.words ?? about(id) ?? "").trim();
      if (said) out.push(...wordsOf(said));
      if (h.words !== undefined && about(id) && h.words.trim() !== about(id).trim()) out.push({ k: "small", runs: run(`Its settings: ${about(id)}`) });
    }
    if (id === null && at === 0 && !cards.length && words) out.push(...wordsOf(words));
    if (id === null && at === 0 && j.etude && about(null) && !words.includes(about(null))) out.push({ k: "small", runs: run(`The étude: ${about(null)}`) });
    if (f && f.failed && cards.length) out.push({ k: "small", runs: run(`This étude could not be drawn here: ${f.failed}.`) });
    if (f && !f.failed) for (const c of [...cards].sort((a, b) => (b === "chart") - (a === "chart"))) {   // the chart first: it says where the necks fall
      const chosen = picks(id), got = f.art(c, chosen);
      if (c === "chart" || (c === "neck" && chosen.length < f.necks.length && !cards.includes("chart") && opensNeck(j, s, cardsOf)))
        if (f.chart.length) out.push({ k: "chart", rows: rowsOf(f.chart) });
      if (got && got.length) { const p = out.at(-1); if (c.startsWith("still") && p.still) p.pics.push(...got); else out.push({ k: "art", pics: [...got], ...(c.startsWith("still") ? { still: true } : {}) }); }
      if (c === "neck" && got && got.length && !told) { out.push({ k: "art", pics: [legend] }); told = true; }
    }
    if (last.get(id) === s.id && (id === null ? j.etude : true)) {
      const to = link(id);
      if (to) { const small = codeLink(to.url), plays = /#/.test(to.url); out.push({ k: "play", text: to.text, url: to.url, plays, code: plays && small.length <= CODE_LIMIT ? code(small) : null }); }
    }
    if (words && !(id === null && at === 0 && !cards.length)) out.push(...wordsOf(words));
  });
  return out;
}
/** is this the first section of its étude to show a neck (the chart is printed over the first, once) */
const opensNeck = (j, s, cardsOf) => j.sections.find((x) => (x.of || null) === (s.of || null) && cardsOf(x).includes("neck")) === s && !j.sections.some((x) => (x.of || null) === (s.of || null) && cardsOf(x).includes("chart"));
/** the chart's chords, bar by bar, four bars to a row (Spec §7, rule 4) */
export function rowsOf(chart) {
  const bars = []; for (const c of chart) { if (!bars.length || bars.at(-1).n !== c.bar) bars.push({ n: c.bar, chords: [] }); bars.at(-1).chords.push({ symbol: pretty(c.symbol), roman: c.roman }); }
  const rows = []; for (let i = 0; i < bars.length; i += 4) rows.push(bars.slice(i, i + 4)); return rows;
}
