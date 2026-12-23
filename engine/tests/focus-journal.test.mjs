import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newJournal, readJournal, addNote, etudesIn, tidy, bodyOf, etudeOfJournal, insertSection, moveSection, removeSection, toMarkdown, toPage, fileName, PAGE_DATA_ID, wordsJournal, draftMark } from "../focus-journal.mjs";
import { ETUDE_V, findEtudeBlock, readEtudeBlock, etudeBlockBody } from "../etude-block.mjs";

const CORPUS = JSON.parse(readFileSync(new URL("../../hub/tests/fixtures/etude-corpus.json", import.meta.url), "utf8"));
const make = (saved) => newJournal({ id: "a", title: "T", snapshot: saved, envelope: { app: "multetudes", v: ETUDE_V }, prose: "P.", elements: [{ type: "neck", title: "On the neck" }] });
const less = ({ chart, ...s }) => s;   // the block leaves the notepad's chart mirror out, by name

test("a journal carries its étude whole, through the model, the note and the page", () => {
  for (const { name, saved } of CORPUS) {
    const j = make(saved);
    assert.deepEqual(etudeOfJournal(j).snapshot, less(saved), name);
    assert.deepEqual(readEtudeBlock(findEtudeBlock(toMarkdown(j))).snapshot, less(saved), `${name}: the note`);
    const page = toPage(j, "<html><head><title>App</title></head><body></body></html>");
    const data = page.match(new RegExp(`id="${PAGE_DATA_ID}">([^<]*)<`))[1];
    assert.deepEqual(readJournal(JSON.parse(data)).journal, j, `${name}: the page`);
  }
});
test("nothing written can break out of the page", () => {
  const j = make(CORPUS[0].saved);
  j.title = "</title><b>$& x"; j.sections[0].text = "</" + "script><!-- <script> $1";
  const page = toPage(j, "<html><head><title>App</title></head><body>B</body></html>");
  assert.equal(page.split("</" + "script>").length, 2); assert.ok(!page.includes("<b>") && page.includes("$&amp; x") && !page.includes("<!--"));
  assert.equal(JSON.parse(page.match(/Data">([^<]*)</)[1]).sections[0].text, j.sections[0].text);
});
test("sections insert, move and leave; an element this build does not know is kept, with its own settings", () => {
  const j = make(CORPUS[0].saved);
  const s = insertSection(j, { title: "Built here", element: { type: "from-a-later-build", etude: "key: C" }, after: "s1" });
  assert.deepEqual(j.sections.map((x) => x.id), ["s1", s.id, "s2"]);
  assert.deepEqual(readJournal(JSON.parse(JSON.stringify(j))).journal.sections[1].element, { type: "from-a-later-build", etude: "key: C" });
  assert.equal(moveSection(j, "s1", -1), false); assert.equal(moveSection(j, s.id, 1), true);
  assert.equal(removeSection(j, "s2").at, 1); removeSection(j, s.id); assert.equal(removeSection(j, "s1"), null, "the last section stays");
});
test("a damaged or later journal is refused by name", () => {
  for (const [v, why] of [[null, /not a journal/], [{}, /no version/], [{ focus: 9 }, /version 9/], [{ focus: 1 }, /no étude/], [{ focus: 1, etude: "", sections: [] }, /no sections/],
    [{ focus: 1, etude: "", sections: [{ id: "a" }] }, /damaged/]]) assert.match(readJournal(v).reason, why);
});
test("file names", () => { assert.equal(fileName("B♭ major: 4ths / a", "md"), "Bb major 4ths a.md"); assert.equal(fileName("", "html"), "Journal.html"); });
test("a journal carries several études and the notes that came with them, through both files (Daniel, 261217)", () => {
  const env = { app: "multetudes", v: ETUDE_V }, j = make(CORPUS[0].saved);
  addNote(j, { title: "Notepad", text: "typed just now", from: "pad" });
  CORPUS.slice(1, 5).forEach(({ name, saved }, i) => addNote(j, { title: name, text: `note ${i}`, from: `n${i}`, etude: etudeBlockBody(saved, env) }));
  const page = toPage(j, "<html><head><title>App</title></head><body></body></html>");
  const back = readJournal(JSON.parse(page.match(/Data">([^<]*)</)[1])).journal;
  assert.deepEqual(back, j);
  const all = etudesIn(back);
  assert.deepEqual(all.map((e) => e.id), [null, "e1", "e2", "e3", "e4"]);
  CORPUS.slice(0, 5).forEach(({ name, saved }, i) => assert.deepEqual(etudeOfJournal(back, all[i].id).snapshot, less(saved), name));
  const md = toMarkdown(j), blocks = [...md.matchAll(/```etude\n([^`]*)\n```/g)].map((m) => m[1]);
  assert.deepEqual(blocks, all.map((e) => bodyOf(j, e.id)), "each block once, in reading order");
  const played = toMarkdown(j, (id) => `PLAY ${id}`), bare = played.replace(/^> ?/gm, "");
  assert.deepEqual([...bare.matchAll(/```etude\n([^`]*)\n```/g)].map((m) => m[1]), blocks, "under a player the same blocks, folded");
  assert.equal(played.split("\n").filter((l) => l.startsWith("PLAY ")).length, all.length, "one player an étude");
  for (const t of ["typed just now", "note 0", "note 3"]) assert.ok(md.includes(t), t);
  while (j.sections[0].id !== "x" && !j.sections[0].of) removeSection(j, j.sections[0].id);
  assert.ok(toMarkdown(j).includes(j.etude), "the journal's own étude travels even with no section left");
  removeSection(j, j.sections[0].id);
  assert.equal(j.etudes.length, 4, "kept for an undo"); assert.equal(tidy(j).etudes.length, 3, "and left out of the file");
});
test("version 1, with its one étude, opens; a section of a missing étude is refused", () => {
  const { etudes, ...v1 } = make(CORPUS[0].saved);
  const r = readJournal({ ...v1, focus: 1 });
  assert.deepEqual([r.journal.focus, r.journal.etudes], [2, []]);
  v1.sections[1].of = "e9"; assert.match(readJournal({ ...v1, focus: 1 }).reason, /étude that is not here/);
});

test("a journal may begin with words alone, and takes an étude later (2026-12-23, the Slog's box)", () => {
  const j = wordsJournal({ id: "a", title: "Practice", text: "Slow today." });
  assert.deepEqual(readJournal(JSON.parse(JSON.stringify(j))).journal, j);
  assert.equal(toMarkdown(j), "## Practice\n\nSlow today.\n", "no empty étude block in the note");
  const s = addNote(j, { title: "E", etude: etudeBlockBody(CORPUS[0].saved, { app: "multetudes", v: ETUDE_V }) });
  assert.deepEqual(etudeOfJournal(j, s.of).snapshot, less(CORPUS[0].saved));
  removeSection(j, "s1");
  assert.equal(toMarkdown(j).split("```etude").length, 2, "one étude, one block");
  assert.notEqual(draftMark("a"), draftMark("b")); assert.equal(draftMark("♭é"), draftMark("♭é"));
});
