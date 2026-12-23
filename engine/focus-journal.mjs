/* focus-journal.mjs — THE FOCUS JOURNAL: the page a player writes beside an étude, as a plain value (261217).
 *
 * { focus: 2, id, title, app, etude, prose, etudes: [{ id, title, etude }], sections: [{ id, title, text, element, of?, from? }] }
 *   etude    the étude block's body (engine/etude-block.mjs) — settings, never notes; one writer, one reader. "" in a journal
 *            begun with words alone, until an étude is made its own
 *   etudes   the other études it carries (v2 — Daniel, 261217: "multiple embedded instances"), each a block's body too
 *   of       the id in `etudes` a section belongs to; absent means the journal's own étude
 *   from     the notepad entry a section came from, or "pad" for the note that was being typed
 *   said     on an étude (and on the journal, for its own): the paragraph its app wrote, where this one cannot
 *   link     the fragment that opens that étude in its own app ("" for an app that reads none, null when it may not travel)
 *   words    the player's own description of that étude, once they have changed the one the app wrote
 *   prose    the paragraph etude-prose.mjs last wrote, so the page can tell the player's words from its own
 *   element  null for plain writing, or { type } — what is embedded there
 *
 * ELEMENTS ARE NAMED HERE, NEVER KNOWN. This file holds no list of types: whoever draws the journal keeps the registry
 * (hub/focus-elements.mjs). That is the room left for the journal-first workflow (Daniel, 261217: "elements can be built
 * and inserted from the journal"): a new kind of element is a new registry entry, and it plays the étude its section is
 * `of`. A type this build does not know is kept and
 * said, never dropped, so a journal from a later build survives a visit to an earlier one.
 *
 * TWO FILES, NO SERVER (charter §5, §6): the page (toPage — the app's own single file with the journal inside it) and the
 * note (toMarkdown — the words, what plays or opens each étude, and its settings as a block). Pure: no DOM, no storage. */
import { etudeBlockBody, readEtudeBlock, ETUDE_FENCE } from "./etude-block.mjs";

export const FOCUS_V = 2;
/** the id of the element a saved page carries its journal in */
export const PAGE_DATA_ID = "focusJournalData";
/** and of the one it carries the other apps in (261217): { app: that app's page } */
export const PAGE_APPS_ID = "focusJournalApps";

const freshId = (j) => { let n = 1; while (j.sections.some((s) => s.id === `s${n}`)) n++; return `s${n}`; };

/** a new journal: the description first, then one section per chosen element, in the order given ({ type, title }) */
export function newJournal({ id, title, snapshot, envelope, prose, elements = [], notes = [] }) {
  const j = { focus: FOCUS_V, id: String(id), title: String(title), app: envelope.app, etude: etudeBlockBody(snapshot, envelope), prose, etudes: [],
    sections: [{ id: "s1", title: String(title), text: prose, element: null },
      ...elements.map((e, i) => ({ id: `s${i + 2}`, title: e.title, text: "", element: e.element || { type: e.type } }))] };
  for (const n of notes) addNote(j, n);
  return j;
}

/** a journal begun with words alone (2026-12-23, the Slog's box): no étude of its own yet, so `etude` is "" until one is made */
export const wordsJournal = ({ id, title, text = "" }) => ({ focus: FOCUS_V, id: String(id), title: String(title), app: null, etude: "", prose: "", etudes: [],
  sections: [{ id: "s1", title: String(title), text, element: null }] });

/** a short mark of a kept draft's exact text: equal marks mean the file last saved holds what is kept now */
export const draftMark = (text) => { let h = 5381; for (const c of String(text)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

/** put a note in the journal → its section. { title, text, from, etude?: a block's body, name? } — with an étude, the étude
 * comes too, and `element` is the card that shows it */
export function addNote(j, { title, text = "", from = null, etude = null, said = "", link, element = { type: "neck" }, after = null }) {
  let of;
  if (etude) {
    let n = 1; while (j.etudes.some((e) => e.id === `e${n}`)) n++;
    of = `e${n}`; j.etudes.push({ id: of, title, etude, ...(said ? { said } : {}), ...(link !== undefined ? { link } : {}) });
  }
  const s = insertSection(j, { title, element: etude ? element : null, after, of });
  s.text = text; if (from) s.from = from;
  return s;
}

/** the journal as a file keeps it: an étude no section is of any more is left behind */
export function tidy(j) {
  return { ...j, etudes: j.etudes.filter((e) => j.sections.some((s) => s.of === e.id)) };
}

/** every étude in the journal → [{ id (null: the journal's own), title, etude, sections }] in reading order */
export function etudesIn(j) {
  const own = { id: null, title: j.title, etude: j.etude };
  return [own, ...j.etudes].map((e) => ({ ...e, sections: j.sections.filter((s) => (s.of || null) === e.id) })).filter((e) => !e.id || e.sections.length);
}

/** a parsed value → { journal } or { reason }; unknown keys ride along untouched */
export function readJournal(v) {
  const no = (reason) => ({ reason: `this journal cannot be read: ${reason}` });
  if (!v || typeof v !== "object" || Array.isArray(v)) return no("it is not a journal");
  if (!Number.isInteger(v.focus) || v.focus < 1) return no("it names no version");
  if (v.focus > FOCUS_V) return no(`it is version ${v.focus}, and this page reads up to ${FOCUS_V}`);
  if (typeof v.etude !== "string") return no("it holds no étude");
  const etudes = v.etudes === undefined ? [] : v.etudes;   // version 1 had the one étude
  if (!Array.isArray(etudes) || etudes.some((e) => !e || typeof e.id !== "string" || typeof e.etude !== "string")) return no("one of its études is damaged");
  if (!Array.isArray(v.sections) || !v.sections.length) return no("it has no sections");
  const seen = new Set();
  for (const s of v.sections) {
    if (!s || typeof s.id !== "string" || typeof s.text !== "string" || typeof s.title !== "string") return no("a section is damaged");
    if (seen.has(s.id)) return no(`two sections share the id ${s.id}`);
    if (s.element !== null && (typeof s.element !== "object" || typeof s.element.type !== "string")) return no(`section ${s.id} embeds something unnamed`);
    if (s.of !== undefined && !etudes.some((e) => e.id === s.of)) return no(`section ${s.id} belongs to an étude that is not here`);
    seen.add(s.id);
  }
  return { journal: JSON.parse(JSON.stringify({ title: "", prose: "", id: "", app: null, ...v, focus: FOCUS_V, etudes })) };
}

/** an étude's block body, by id (null: the journal's own), and the same read */
export const bodyOf = (j, id = null) => (id === null ? j.etude : j.etudes.find((e) => e.id === id).etude);
export const etudeOfJournal = (j, id = null) => readEtudeBlock(bodyOf(j, id));

/** insert a section after the one named (or at the end); `element` null is plain writing → the new section */
export function insertSection(j, { title = "", element = null, after = null, of = undefined } = {}) {
  const s = { id: freshId(j), title, text: "", element, ...(of ? { of } : {}) }, i = j.sections.findIndex((x) => x.id === after);
  j.sections.splice(i < 0 ? j.sections.length : i + 1, 0, s);
  return s;
}
/** move a section by ±1; false at the ends */
export function moveSection(j, id, dir) {
  const i = j.sections.findIndex((s) => s.id === id), k = i + dir;
  if (i < 0 || k < 0 || k >= j.sections.length) return false;
  j.sections.splice(k, 0, j.sections.splice(i, 1)[0]);
  return true;
}
/** take a section out → { section, at } for an undo, or null (the last one stays) */
export function removeSection(j, id) {
  const at = j.sections.findIndex((s) => s.id === id);
  return at < 0 || j.sections.length < 2 ? null : { section: j.sections.splice(at, 1)[0], at };
}

/** the note: the words, and each étude's block once, under its first section. An embedded card has no Markdown form, so its
 * section keeps its title and its words; a section with neither words nor étude is left out */
/** journal → a Markdown note. `playOf(étude id)` gives what plays or opens that étude, ready written (a live player and its
 * link, or a link), or null for one that may not travel. The étude's settings follow: folded away (an Obsidian callout)
 * under a player or a link, in the open when they are all there is. */
export function toMarkdown(j, playOf = () => null) {
  const title = j.title || "Journal", out = j.sections[0].title === title ? [] : [`# ${title}`], said = new Set();
  const fence = (body) => "```" + ETUDE_FENCE + "\n" + body + "\n```";
  if (j.etude && j.sections.every((s) => s.of)) out.push(fence(j.etude));   // its own étude has no section left: it still travels
  j.sections.forEach((s) => {
    const of = s.of || null, block = said.has(of) ? null : bodyOf(j, of);
    if (!block && !s.text.trim()) return;
    const e = block && of ? j.etudes.find((x) => x.id === of) : null, play = block ? playOf(of) : null, words = s.text.trim();
    out.push([`## ${s.title || "Untitled"}`, ...(e ? [(e.words ?? e.said ?? "").trim(), play, words] : [words, play])].filter(Boolean).join("\n\n"));
    if (block) { said.add(of); out.push(play ? ["> [!abstract]- Étude settings", ...fence(block).split("\n").map((l) => `> ${l}`)].join("\n") : fence(block)); }
  });
  return out.join("\n\n") + "\n";
}

const escHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/** the page: the app's own source with the journal in its head. `source` is the page as it loaded, with no journal in it */
export function toPage(j, source, apps = {}) {
  const at = source.indexOf("</head>");
  if (at < 0) throw new Error("focus journal: the page's source has no head to carry the journal");
  const head = source.slice(0, at).replace(/<title>[^<]*<\/title>/, () => `<title>${escHtml(j.title || "Journal")}</title>`);
  // "<" never appears in the data, so nothing a player writes can end the element early
  const carry = (name, v) => `<script type="application/json" id="${name}">${JSON.stringify(v).replace(/</g, "\\u003c")}</` + "script>\n";
  return head + carry(PAGE_DATA_ID, tidy(j)) + (Object.keys(apps).length ? carry(PAGE_APPS_ID, apps) : "") + source.slice(at);
}

/** a file name from a title, safe on every system */
export const fileName = (title, ext) => `${(String(title || "").replace(/♭/g, "b").replace(/♯/g, "#").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim() || "Journal").slice(0, 80)}.${ext}`;
