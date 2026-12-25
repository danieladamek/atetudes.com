import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { qrOf, qrSvg } from "../qr.mjs";
import { wordsOf, spans, firstPicks, codeLink, paperOf, rowsOf, pretty, MANY } from "../paper.mjs";
import { zip, toDocx } from "../docx.mjs";
import { readEtudeBlock } from "../etude-block.mjs";

/* THE FOCUS JOURNAL ON PAPER (2026-12-24): the code, the blocks and the Word file, without a browser. The drawings, against
 * the engine's own notes, are hub/tests/journal_paper.py's. */

test("a code is, square for square, the one an independent encoder makes (python-qrcode 8, level L, bytes)", () => {
  const made = [
    ["https://atetudes.com/studies/tetrad-voice-leading/study.html", 4, "e18ac4a1033904d6a5647a77ed409c5fc35a5e0045e5cd5009b8d00cf79b701a"],
    ["x".repeat(300), 11, "d0e99d48c1aa34f5c390f2c63a707bac6f4137ba3bfc2ecf73ea5631a1f3680b"],
    ["Étude ♭ ".repeat(60), 18, "0b35ddf0b5c4b00ea96323d1d8b22dbf964d8f1ae482601f7f208c0c0e230cc7"],
  ];
  for (const [text, version, sum] of made) {
    const q = qrOf(text); let bits = "";
    for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) bits += q.at(x, y) ? 1 : 0;
    assert.equal(q.version, version); assert.equal(createHash("sha256").update(bits).digest("hex"), sum, text.slice(0, 20));
  }
  assert.throws(() => qrOf("x".repeat(3000)), /more than a code holds/);
  assert.ok(qrSvg("x".repeat(800)).w > qrSvg("x").w, "a longer link makes a bigger code, never a finer one");
});

test("the player's words keep their form, and typed markup stays typed", () => {
  const b = wordsOf("# Head\n**bold** <i>x</i>\nnext\n\n3. three\n4. four\n\n> said\n\n[a](https://example.com) [b](javascript:x)");
  assert.deepEqual(b.map((x) => x.k), ["h", "p", "li", "li", "quote", "p"]);
  assert.ok(b[1].runs.some((r) => r.b && r.t === "bold") && b[1].runs.some((r) => r.br) && b[1].runs.map((r) => r.t || "").join("").includes("<i>x</i>"));
  assert.deepEqual(b.slice(2, 4).map((x) => x.n), [3, 4]);
  const links = b[5].runs.filter((r) => r.href); assert.deepEqual(links.map((r) => r.href), ["https://example.com"], "an unsafe link is only its words");
});

test("the first ticks: every neck of a short étude, each shape once of a long one", () => {
  const neck = (symbol, fret) => ({ symbol, notes: [{ s: 1, f: fret }] });
  assert.deepEqual(firstPicks(Array.from({ length: MANY }, () => neck("C", 1))).length, MANY);
  assert.deepEqual(firstPicks(Array.from({ length: 12 }, (_, i) => neck(i % 2 ? "C" : "G", i % 4))), [0, 1, 2, 3]);
  assert.equal(spans([1, 2, 4, 5, 6, 6]), "1–2, 4–6");
});

test("bars stand four to a row, whole, and names read as music", () => {
  const rows = rowsOf([1, 1, 2, 3, 4, 5].map((bar) => ({ symbol: "Bbm7b5", roman: "ii", bar })));
  assert.deepEqual(rows.map((r) => r.length), [4, 1]); assert.equal(rows[0][0].chords.length, 2); assert.equal(pretty("Bbm7b5/F#"), "B♭m7♭5/F♯");
});

test("the code's link opens the same étude: only how it sounds is left out", () => {
  const body = "app: tetradetudes\nv: 1\nkey: C\nstrings: [6, 5, 4, 3]\nbpm: 120\nclick: true\nmixer: {chord: 1}";
  const url = "https://atetudes.com/studies/tetradetudes/study.html#etude=" + encodeURIComponent(body), small = codeLink(url);
  const a = readEtudeBlock(body), b = readEtudeBlock(decodeURIComponent(small.split("#etude=")[1]));
  const { click, mixer, ...music } = a.snapshot; assert.ok(click && mixer);
  assert.deepEqual(b.snapshot, music); assert.deepEqual([b.app, b.v], [a.app, a.v]); assert.ok(small.length < url.length);
  assert.equal(codeLink("https://atetudes.com/x"), "https://atetudes.com/x");
});

const J = { focus: 2, id: "a", title: "T", app: null, etude: "", prose: "", seen: [], etudes: [{ id: "e1", title: "One", etude: "app: metronome\nv: 1\nbpm: 72" }],
  sections: [{ id: "s1", title: "T", text: "First.", element: null }, { id: "s2", title: "One", text: "Mine.", element: { type: "neck" }, of: "e1" }] };
const pic = (alt) => ({ svg: "<svg/>", w: 10, h: 10, alt });
const paper = (f, picks = [0]) => paperOf(J, { figures: (id) => (id ? f : null), picks: () => picks, about: (id) => (id ? "Played at 72." : ""), link: (id) => (id ? { text: "One", url: "https://atetudes.com/#etude=app%3A%20metronome%0Av%3A%201%0Abpm%3A%2072" } : null),
  code: () => pic("code"), legend: pic("legend"), cardsOf: (s) => (s.element ? ["neck"] : []) });
const chart = [1, 2].map((bar) => ({ symbol: "C", roman: "I", bar }));

test("an étude prints its words, its necks and its link; what is left out, or cannot be drawn, is said", () => {
  const f = { chart, necks: [{}, {}], art: (k, p) => p.map((i) => pic(`neck ${i}`)) };
  const all = paper(f, [0, 1]), some = paper(f, [1]), none = paper(f, []);
  assert.deepEqual(all.map((b) => b.k), ["h", "p", "h", "p", "art", "art", "play", "p"]);
  assert.deepEqual(some.map((b) => b.k), ["h", "p", "h", "p", "chart", "art", "art", "play", "p"], "with necks left out, the chart says where they fall");
  assert.ok(none.some((b) => b.k === "chart") && !none.some((b) => b.k === "art"));
  const failed = paper({ failed: "its app did not open" });
  assert.ok(failed.some((b) => b.k === "small" && /could not be drawn here: its app did not open/.test(b.runs[0].t)) && failed.some((b) => b.runs && b.runs[0].t === "Mine."));
});

test("the Word file is a zip whose parts are whole, and nothing written breaks out of its XML", () => {
  const file = toDocx([{ k: "p", runs: [{ t: "a <b> & \u0001\"" }, { t: "go", href: "https://example.com/?a=1&b=2" }] }, { k: "art", pics: [{ png: Uint8Array.of(1, 2, 3), w: 10, h: 20, alt: 'x"<y>' }] }], { title: "<T>" });
  const parts = unzip(file), doc = parts["word/document.xml"].toString();
  assert.ok(doc.includes("a &lt;b&gt; &amp; &quot;") && doc.includes('descr="x&quot;&lt;y&gt;"') && !doc.includes("\u0001"));
  assert.ok(parts["word/_rels/document.xml.rels"].toString().includes('Target="https://example.com/?a=1&amp;b=2" TargetMode="External"'));
  assert.deepEqual([...parts["word/media/image1.png"]], [1, 2, 3]);
  for (const need of ["[Content_Types].xml", "_rels/.rels", "word/styles.xml", "word/numbering.xml"]) assert.ok(parts[need], need);
  assert.deepEqual(Buffer.from(toDocx([], {})), Buffer.from(toDocx([], {})), "the same journal makes the same file");
  assert.equal(Object.keys(unzip(zip([{ name: "é.txt", data: Uint8Array.of(65) }])))[0], "é.txt");
});

/** a reader of its own, off the directory at the end, as Word reads it */
function unzip(u8) {
  const b = Buffer.from(u8), end = b.length - 22, out = {}; assert.equal(b.readUInt32LE(end), 0x06054b50);
  let at = b.readUInt32LE(end + 16);
  for (let i = b.readUInt16LE(end + 10); i; i--) {
    assert.equal(b.readUInt32LE(at), 0x02014b50); const n = b.readUInt16LE(at + 28), size = b.readUInt32LE(at + 20), from = b.readUInt32LE(at + 42), how = b.readUInt16LE(at + 10);
    const start = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), raw = b.subarray(start, start + size);
    out[b.toString("utf8", at + 46, at + 46 + n)] = how ? inflateRawSync(raw) : raw; at += 46 + n + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return out;
}
