/* focus-journal.mjs — THE FOCUS JOURNAL: the page a player writes beside an étude, as a plain value (261217).
 *
 * { focus: 1, id, title, app, etude, prose, sections: [{ id, title, text, element }] }
 *   etude    the étude block's body (engine/etude-block.mjs) — settings, never notes; one writer, one reader
 *   prose    the paragraph etude-prose.mjs last wrote, so the page can tell the player's words from its own
 *   element  null for plain writing, or { type, etude? } — what is embedded there
 *
 * ELEMENTS ARE NAMED HERE, NEVER KNOWN. This file holds no list of types: whoever draws the journal keeps the registry
 * (hub/focus-elements.mjs). That is the room left for the journal-first workflow (Daniel, 261217: "elements can be built
 * and inserted from the journal"): a new kind of element is a new registry entry, and an element built in the journal
 * carries its own settings in `etude` — absent means "the journal's étude". A type this build does not know is kept and
 * said, never dropped, so a journal from a later build survives a visit to an earlier one.
 *
 * TWO FILES, NO SERVER (charter §5, §6): the page (toPage — the app's own single file with the journal inside it) and the
 * note (toMarkdown — the words and the étude block, which RiffRaft plays). Pure: no DOM, no storage. */
import { etudeBlockBody, readEtudeBlock, ETUDE_FENCE } from "./etude-block.mjs";

export const FOCUS_V = 1;
/** the id of the element a saved page carries its journal in */
export const PAGE_DATA_ID = "focusJournalData";

const freshId = (j) => { let n = 1; while (j.sections.some((s) => s.id === `s${n}`)) n++; return `s${n}`; };

/** a new journal: the description first, then one section per chosen element, in the order given ({ type, title }) */
export function newJournal({ id, title, snapshot, envelope, prose, elements = [] }) {
  return { focus: FOCUS_V, id: String(id), title: String(title), app: envelope.app, etude: etudeBlockBody(snapshot, envelope), prose,
    sections: [{ id: "s1", title: "The étude", text: prose, element: null },
      ...elements.map((e, i) => ({ id: `s${i + 2}`, title: e.title, text: "", element: { type: e.type } }))] };
}

/** a parsed value → { journal } or { reason }; unknown keys ride along untouched */
export function readJournal(v) {
  const no = (reason) => ({ reason: `this journal cannot be read: ${reason}` });
  if (!v || typeof v !== "object" || Array.isArray(v)) return no("it is not a journal");
  if (!Number.isInteger(v.focus) || v.focus < 1) return no("it names no version");
  if (v.focus > FOCUS_V) return no(`it is version ${v.focus}, and this page reads up to ${FOCUS_V}`);
  if (typeof v.etude !== "string") return no("it holds no étude");
  if (!Array.isArray(v.sections) || !v.sections.length) return no("it has no sections");
  const seen = new Set();
  for (const s of v.sections) {
    if (!s || typeof s.id !== "string" || typeof s.text !== "string" || typeof s.title !== "string") return no("a section is damaged");
    if (seen.has(s.id)) return no(`two sections share the id ${s.id}`);
    if (s.element !== null && (typeof s.element !== "object" || typeof s.element.type !== "string")) return no(`section ${s.id} embeds something unnamed`);
    seen.add(s.id);
  }
  return { journal: JSON.parse(JSON.stringify({ title: "", prose: "", id: "", app: null, ...v })) };
}

export const etudeOfJournal = (j) => readEtudeBlock(j.etude);

/** insert a section after the one named (or at the end); `element` null is plain writing → the new section */
export function insertSection(j, { title = "", element = null, after = null } = {}) {
  const s = { id: freshId(j), title, text: "", element }, i = j.sections.findIndex((x) => x.id === after);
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

/** the note: the words, and the étude block once, under the first section. An embedded card has no Markdown form, so its
 * section keeps its title and its words; a section with neither words nor étude is left out */
export function toMarkdown(j) {
  const out = [`# ${j.title || "Journal"}`];
  j.sections.forEach((s, i) => {
    if (i && !s.text.trim()) return;
    out.push([`## ${s.title || "Untitled"}`, s.text.trim()].filter(Boolean).join("\n\n"));
    if (!i) out.push("```" + ETUDE_FENCE + "\n" + j.etude + "\n```");
  });
  return out.join("\n\n") + "\n";
}

const escHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/** the page: the app's own source with the journal in its head. `source` is the page as it loaded, with no journal in it */
export function toPage(j, source) {
  const at = source.indexOf("</head>");
  if (at < 0) throw new Error("focus journal: the page's source has no head to carry the journal");
  const head = source.slice(0, at).replace(/<title>[^<]*<\/title>/, () => `<title>${escHtml(j.title || "Journal")}</title>`);
  // "<" never appears in the data, so nothing a player writes can end the element early
  const data = JSON.stringify(j).replace(/</g, "\\u003c");
  return `${head}<script type="application/json" id="${PAGE_DATA_ID}">${data}</` + `script>\n${source.slice(at)}`;
}

/** a file name from a title, safe on every system */
export const fileName = (title, ext) => `${(String(title || "").replace(/♭/g, "b").replace(/♯/g, "#").replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim() || "Journal").slice(0, 80)}.${ext}`;
