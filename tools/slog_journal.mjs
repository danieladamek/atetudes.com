#!/usr/bin/env node
/* slog_journal.mjs — THE SLOG'S JOURNAL BOX, AS THE ONE FILE THE SITE SERVES (2026-12-23).
 *
 *   node tools/slog_journal.mjs           write site/assets/journal.js from hub/journal-box.mjs and everything it imports
 *   node tools/slog_journal.mjs --check   fail when the written file is not what the sources make now
 *
 * The box reads and writes the Focus journal's own draft, so it must run the journal's own code: the modules are inlined by
 * the door build's function (hub/tools/build.mjs moduleChunk), never copied by hand. Never edit site/assets/journal.js. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { moduleChunk, nsOf } from "../hub/tools/build.mjs";
import { importStatementsOf } from "../hub/tools/resolve.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), ENTRY = "hub/journal-box.mjs", OUT = join(REPO, "site/assets/journal.js");
const dep = (from, spec) => relative(REPO, resolve(dirname(join(REPO, from)), spec)).split("\\").join("/");
const order = [], open = new Set();
const visit = (rel) => {
  if (order.includes(rel)) return;
  if (open.has(rel)) throw new Error(`slog journal: ${rel} imports itself, round a circle`);
  open.add(rel);
  for (const s of importStatementsOf(readFileSync(join(REPO, rel), "utf8"), rel)) visit(dep(rel, s.spec));
  order.push(rel);
};
visit(ENTRY);
const made = `/* journal.js — your journal, first on the Slog. WRITTEN BY tools/slog_journal.mjs from hub/journal-box.mjs: never edit this file. */
(() => {
"use strict";
${order.map((rel) => moduleChunk(rel, readFileSync(join(REPO, rel), "utf8"), dep)).join("\n")}
const box = document.getElementById("journal");
if (box) ${nsOf(ENTRY)}.mountJournalBox(box);
})();
`;
if (process.argv.includes("--check")) {
  let now = ""; try { now = readFileSync(OUT, "utf8"); } catch { /* missing: said below */ }
  if (now !== made) { console.error("FAIL site/assets/journal.js is not what its sources make: run node tools/slog_journal.mjs"); process.exit(1); }
  console.log(`slog journal: ${order.length} modules, ${Buffer.byteLength(made)} bytes, as written`);
} else { writeFileSync(OUT, made); console.log(`wrote site/assets/journal.js: ${order.length} modules, ${Buffer.byteLength(made)} bytes`); }
