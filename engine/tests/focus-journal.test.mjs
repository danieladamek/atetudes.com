import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newJournal, readJournal, etudeOfJournal, insertSection, moveSection, removeSection, toMarkdown, toPage, fileName, PAGE_DATA_ID } from "../focus-journal.mjs";
import { ETUDE_V, findEtudeBlock, readEtudeBlock } from "../etude-block.mjs";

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
