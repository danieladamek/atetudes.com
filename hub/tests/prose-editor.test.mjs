/* the writing rules of hub/prose-editor.mjs that need no page (the page's own are in focus_journal.py) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { lineKind, enterAt, backFrom, wrapLines } from "../prose-editor.mjs";

test("line kinds", () => {
  for (const [t, k, n] of [["", "nil", 0], ["## A", "h2", 3], ["---", "hr", 3], ["> a", "quote", 2], ["- a", "ul", 2], ["12. a", "ol", 4], ["a - b", "p", 0], ["#tag", "p", 0]])
    assert.deepEqual(lineKind(t), { kind: k, lead: n }, t);
});
test("Enter: a paragraph ends, a list goes on, an empty item ends it", () => {
  assert.deepEqual(enterAt("ab", 2, 2), { text: "ab\n\n", at: 4 });
  assert.deepEqual(enterAt("ab", 1, 1, true), { text: "a\nb", at: 2 });
  assert.deepEqual(enterAt("- a", 3, 3), { text: "- a\n- ", at: 6 });
  assert.deepEqual(enterAt("1. a", 4, 4), { text: "1. a\n2. ", at: 8 });
  assert.deepEqual(enterAt("- a\n- ", 6, 6), { text: "- a\n", at: 4 });
  assert.deepEqual(enterAt("a\n\nb", 1, 1), { text: "a\n\n\n\nb", at: 3 });
});
test("Backspace: a symbol goes whole, two paragraphs join, a character is a character", () => {
  assert.equal(backFrom("## A", 3), 0); assert.equal(backFrom("a\n\nb", 3), 1); assert.equal(backFrom("a\nb", 2), 1);
  assert.equal(backFrom("x𝄞", 3), 1); assert.equal(backFrom("", 0), 0);
});

test("bold over several lines wraps each line after its sign, and comes off again", () => {
  const t = "One line\n\n## Plan\n- a\n---\n- b", r = wrapLines(t, 0, t.length, { type: "strong" });
  assert.equal(r.src, "**One line**\n\n## **Plan**\n- **a**\n---\n- **b**");
  assert.deepEqual(r.selection, { start: 0, end: r.src.length });
  assert.equal(wrapLines(r.src, 0, r.src.length, { type: "strong" }).src, t);
  assert.equal(wrapLines(t, 4, 18, { type: "em" }).src, "One *line*\n\n## *Plan*\n- a\n---\n- b");
});
