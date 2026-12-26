/* host-conformance.test.mjs — family spec §4.3: consistency is asserted,
 * not remembered.
 *
 * One suite, one host list per shared module, the same assertions against
 * every entry — the generalisation of three mechanisms that each existed for
 * one case (§4.2's config locks, the metronome anti-drift pin, the
 * characterization tests). NOT a framework: adding a host is one entry in a
 * list, and an unwired host fails with a message NAMING what is missing —
 * the failures are the specification a third app wires against.
 *
 * Everything here asserts on the ARTIFACT: the ids present in the shipped
 * page, and the controls that actually render when the shared surface mounts
 * over exactly those elements — never on what the code registers (a host can
 * register five handlers and render four buttons). Same discipline as the
 * byte-identity and content-fingerprint rules (docs/render-dependencies.md).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createNotepadSurface, CAPABILITIES } from "../notepad-surface.mjs";
import { makeDoc, memStorage, capsOf } from "./_dom-stub.mjs";
import { carriersOf, preHubCarriersOf, maintainedCarriersOf, driftScope, CENSUS, STUDY_SLUGS } from "./_carriers.mjs";
import { isMaintained } from "./_family.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const studyOf = (slug) =>
  readFileSync(join(here, "..", "..", "site", "studies", slug, "study.html"), "utf8");

// ================= notepad-surface.mjs: THE HOST LIST =================
// Adding a host is ONE entry here. mounts maps the surface's els keys to the
// page's element ids; a capability with no mount arrives via `controls`
// (auto-append), which is itself asserted present.

const NOTEPAD_HOSTS = [
  /* RE-HOUSED (night 35, 260929): both hand-authored studies now carry
   * notepad-card.mjs's own markup — the metronome study with the pad part
   * seated beside the metronome as the multetudes door seats it, triadetudes
   * unseated — so their ids ARE the card's, every capability an explicit
   * mount (copy included: the loss the surface's header cites), plus the
   * title field and the per-capability message slots. The auto-append path
   * is exercised by no shipped host any more; it stays the family's net for
   * a host that has not decided, covered by notepad-surface.test.mjs. */
  { name: "metronome",
    nouns: { item: "note", apply: "Apply settings" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
  { name: "triadetudes",
    nouns: { item: "entry", apply: "Restore étude" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
  { name: "tetradetudes",   // the door's notepad-card ports triadetudes' ids wholesale
    nouns: { item: "entry", apply: "Restore étude" },
    mounts: { pad: "journalIn", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", list: "histList",
      count: "histCount", storeNote: "storeNote", controls: "journalControls",
      handoff: "handoffNote" } },
  /* THE FIRST TIER C PORT (261003, night 39): a GENERATOR-EMITTED page carrying the
   * cards through generators/atetudes_bridge.py — the census detected it the moment the
   * generator emitted notepad-surface, and this list refused it by name until the entry
   * existed ("a study carrying notepad-surface.mjs has no host entry"). The mounts are the
   * card's ids, every capability explicit, the title field seated by the host. */
  { name: "modes-from-pentatonic-boxes",
    nouns: { item: "note", apply: "Restore map" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
  /* THE SECOND TIER C PORT (261004, night 40) — the same bridge, the same shape */
  { name: "tetrad-voice-leading",
    nouns: { item: "note", apply: "Restore study" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
  { name: "multetudes",
    /* item 1 (260911): this host TOOK the placement — copyBtn and paletteRoot
     * are DECLARED mounts here, not auto-appends. The auto-append path was
     * exercised by triadetudes until night 35 re-housed it onto the card; it
     * remains the family's net for a host that has not decided, and no host
     * deciding is not a reason to remove it (notepad-surface.test.mjs keeps it).
     * nouns: "note" is v0.9's word, adopted by the same item (D12) — the
     * entry describes the host as SHIPPED. */
    nouns: { item: "note", apply: "Restore étude" },
    mounts: { pad: "journalIn", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", importBtn: "importBtn",
      importFile: "importFile", msg: "saveMsg", importMsg: "importMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
  /* 2026-12-19 (Daniel: "in line with the rest"): the family's notepad-card, seated beside the metronome as Multetudes
   * seats it; a saved note keeps the whole chart (CONFIG_CHANGED.teacher) */
  { name: "substitute-teacher",
    nouns: { item: "note", apply: "Restore étude" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },

  /* 2026-12-26: RiffRaft Too, a door with the family's notepad-card beside the roll; a saved note keeps the whole riff */
  { name: "riffraft-too",
    nouns: { item: "note", apply: "Restore étude" },
    mounts: { pad: "journalIn", title: "npTitle", saveBtn: "saveEntry", clearBtn: "clearPad",
      confirmRoot: "clearConfirm", confirmSave: "clearSave",
      confirmDiscard: "clearDiscard", confirmCancel: "clearCancel",
      exportBtn: "exportLog", copyBtn: "copyBtn", paletteBtn: "paletteBtn",
      paletteRoot: "paletteRoot", importBtn: "importBtn", importFile: "importFile",
      msg: "saveMsg", importMsg: "importMsg", exportMsg: "exportMsg", copyMsg: "copyMsg",
      list: "histList", count: "histCount", storeNote: "storeNote",
      controls: "journalControls", handoff: "handoffNote" } },
];

/* The MEMBERSHIP of these host lists is the census's fact: every study the
 * census says carries the module must have an entry here, and no entry may
 * name a study that does not carry it. The per-host CONFIG (mounts, nouns,
 * control ids) stays here — that is genuinely per-host — but a new carrier
 * shipping without a host entry now FAILS NAMING WHAT IS MISSING instead of
 * passing quietly, which is how the fifth study slipped every list (260819.5). */
test("§4.3 hosts: the notepad host list IS the census's carrier list for notepad-surface", () => {
  assert.deepEqual(NOTEPAD_HOSTS.map((h) => h.name).sort(), carriersOf("notepad-surface"),
    "a study carrying notepad-surface.mjs has no host entry (or an entry names a non-carrier) — wire it here");
});

function mountHost(host) {
  // build stub els from exactly the mounts the page provides, then let the
  // surface render over them — what comes out is what a user gets
  const d = makeDoc();
  const els = {};
  for (const key of Object.keys(host.mounts))
    els[key] = d.createElement(key === "pad" ? "textarea" :
      key === "importFile" || key === "title" ? "input" : key.endsWith("Btn") ? "button" : "div");
  const surface = createNotepadSurface({
    adapter: { app: host.name, version: 1, nouns: host.nouns,
      snapshot: () => ({ probe: 1 }), apply: () => {},
      summarize: () => "label" },
    storage: memStorage(false), els,
    file: { title: host.name, name: () => host.name + ".atchart.md" } });
  return { els, surface };
}

test("§4.3 notepad: every declared mount exists in every host's shipped page, and is wired", () => {
  for (const host of NOTEPAD_HOSTS) {
    const page = studyOf(host.name);
    const preHub = CENSUS.get(host.name).source === "detected";
    for (const [key, id] of Object.entries(host.mounts)) {
      assert.ok(page.includes('id="' + id + '"'),
        `[${host.name}] mount "${key}" expects #${id} in the page — ` +
        `add the element, or update this host list if it moved`);
      /* the wiring and nouns greps below read the HAND-AUTHORED idiom
       * (getElementById, minified adapter literals) and are those pages'
       * only check. A door-built host wires through ctx.byId and is asserted
       * LIVE by door_locks.py — every declared control rendered and driven in
       * a real browser — which is the stronger claim, so the textual proxy is
       * not applied to it. */
      if (preHub) assert.ok(page.includes('getElementById("' + id + '")'),
        `[${host.name}] #${id} exists but nothing passes it to the surface — ` +
        `wire els.${key} in the host's init`);
    }
    // the declaration, in either spelling — the hand pages minify it, a generator-emitted page (261003) does not
    if (preHub) assert.ok(new RegExp('nouns:\\s*\\{\\s*item:\\s*"' + host.nouns.item + '"').test(page),
      `[${host.name}] the adapter must declare nouns {item:"${host.nouns.item}"} — ` +
      `vocabulary is adapter-supplied, never hand-written in the page`);
  }
});

test("§4.3 notepad: the RENDERED capability set is identical across all hosts", () => {
  const rendered = NOTEPAD_HOSTS.map((host) => {
    const { els } = mountHost(host);
    return { name: host.name,
      caps: capsOf(Object.values(els)).filter((c) => CAPABILITIES.includes(c)) };
  });
  for (const r of rendered)
    assert.deepEqual(r.caps, [...CAPABILITIES].sort(),
      `[${r.name}] renders ${r.caps.join(",")} — the declared set is ` +
      CAPABILITIES.join(",") + `; a missing one means a mount or els.controls is gone`);
  for (let i = 1; i < rendered.length; i++)
    assert.deepEqual(rendered[i].caps, rendered[0].caps,
      `[${rendered[i].name}] and [${rendered[0].name}] render different capability sets`);
});

test("§4.3 notepad: charter guarantee statements render in every host", () => {
  for (const host of NOTEPAD_HOSTS) {
    const { els } = mountHost(host);
    /* PIN REWRITTEN 260915 (5d, the plain-English pass — rule 7, never
     * relaxed): the guarantee is IDENTICAL, the words are a player's.
     * Daniel, on the old sentence: "none of that means anything to me". */
    assert.equal(els.handoff.textContent,
      "Your notes stay on this computer — nothing is uploaded. "
        + "Moving notes anywhere happens only through the file Export writes.",
      `[${host.name}] must render the §5/§6 privacy guarantee — it is a ` +
      `charter statement, not helper prose`);
  }
});

test("§4.3 notepad: the behavioural contract holds per host — save clears the pad", () => {
  for (const host of NOTEPAD_HOSTS) {
    const { els, surface } = mountHost(host);
    els.pad.value = "an idea"; els.pad.dispatch("input");
    els.saveBtn.click();
    assert.equal(els.pad.value, "",
      `[${host.name}] save must CLEAR the pad — the canonical semantics are ` +
      `not optional per host`);
    assert.equal(surface.getDoc().entries.at(-1).text, "an idea",
      `[${host.name}] the note must be FILED, not lost`);
    assert.equal(els.saveBtn.textContent, "Save " + host.nouns.item,
      `[${host.name}] the save label composes from the adapter's nouns`);
  }
});

test("§4.3 notepad: an unwired host fails NAMING what is missing (the spec for host #3)", () => {
  // a third app adds itself to the list, runs the suite, and reads the
  // failures as its wiring checklist — simulate one with nothing wired
  const d = makeDoc();
  const bare = { pad: d.createElement("textarea"),
    saveBtn: d.createElement("button"), clearBtn: d.createElement("button"),
    confirmRoot: d.createElement("div"), confirmSave: d.createElement("button"),
    confirmDiscard: d.createElement("button"), confirmCancel: d.createElement("button") };
  assert.throws(() => createNotepadSurface({
    adapter: { app: "third-app", version: 1, snapshot: () => ({}),
      apply: () => {}, summarize: () => "" },
    storage: memStorage(false), els: bare,
    file: { title: "t", name: () => "t.md" } }),
    /declared capability "export" — provide els\.exportBtn or els\.controls/,
    "the failure names the capability and both ways to satisfy it");
});

// ================= RULE 14 (ratified 260928; asserted 261001, night 37): no error string quotes a CAPTION =================
// "A user-facing string never quotes a control's CAPTION. Name the mode, the
// value, or the thing itself. The caption is the part that changes, and a
// sentence quoting it goes stale the day it is renamed."
// THE SPLIT THAT MAKES IT PRECISE: CAPTION words (Centricity · Movement · The
// figure is · Bass / reference tone · Placement · Subdivision …) name a
// CONTROL and are banned in an error string; OPTION words (strum, arpeggiate,
// tones, pattern, Grip, Line …) name a VALUE the user chose or typed and are
// LEGAL — selection.mjs's own refusal "the address is set to pattern; switch
// it to tones" is the sentence held up as correct. A blanket ban would break
// it. The captions come from the lexicon, never a list here; the population
// is every string or template literal that is an argument of `new Error(`
// or the value of an `err:` / `reason:` property, in engine/ and
// hub/modules/ — the strings a player reads when something is refused.
const CAPTIONS = Object.values(LEXICON).map((e) => e.caption).filter(Boolean);
const OPTION_WORDS = Object.values(LEXICON).flatMap((e) => Object.values(e.options || {}));
function errorStringsOf(src) {
  const out = [];
  const grab = (start) => {   // the balanced expression from `start` to the closing paren / the next `,` or `}` at depth 0
    let depth = 0, i = start, inStr = null;
    for (; i < src.length; i++) {
      const c = src[i], p = src[i - 1];
      if (inStr) { if (c === inStr && p !== "\\") inStr = null; continue; }
      if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
      if (c === "(" || c === "{" || c === "[") depth++;
      else if (c === ")" || c === "}" || c === "]") { if (depth === 0) break; depth--; }
      else if ((c === "," || c === ";") && depth === 0) break;
    }
    return src.slice(start, i);
  };
  for (const m of src.matchAll(/new Error\(|\b(?:err|reason)\s*:\s*/g)) {
    const expr = grab(m.index + m[0].length);
    for (const lit of expr.matchAll(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g))
      out.push({ line: src.slice(0, m.index).split("\n").length, text: lit[0].slice(1, -1) });
  }
  return out;
}
const RULE14_FILES = [
  ...readdirSync(join(here, "..")).filter((f) => f.endsWith(".mjs")).map((f) => "engine/" + f),
  ...readdirSync(join(here, "..", "..", "hub", "modules")).filter((f) => f.endsWith(".mjs")).map((f) => "hub/modules/" + f),
];
test("rule 14: no error string in engine/ or hub/modules/ quotes a caption the lexicon owns — option words stay legal", () => {
  assert.ok(CAPTIONS.length >= 10 && OPTION_WORDS.length >= 10, "the lexicon supplies the words");
  const hits = [];
  let strings = 0;
  for (const rel of RULE14_FILES) {
    const src = readFileSync(join(here, "..", "..", rel), "utf8");
    for (const s of errorStringsOf(src)) {
      strings++;
      for (const cap of CAPTIONS) {
        const re = new RegExp("(^|[^\\w])" + cap.replace(/[.*+?^$()|[\]\\/{}]/g, "\\$&") + "($|[^\\w])");
        if (re.test(s.text)) hits.push(`${rel}:${s.line} quotes the caption "${cap}": ${JSON.stringify(s.text.slice(0, 90))}`);
      }
    }
  }
  assert.ok(strings >= 200, `the sweep must actually read the refusals (found ${strings})`);
  assert.deepEqual(hits, [], "rule 14 — name the mode, the value or the thing; a quoted caption goes stale the day it is renamed");
  // the sentence held up as correct still passes: option words are legal
  const sel = readFileSync(join(here, "..", "selection.mjs"), "utf8");
  const held = errorStringsOf(sel).find((s) => /the address is set to pattern; switch it to tones/.test(s.text));
  assert.ok(held, "selection.mjs's address refusal is in the population");
  assert.ok(OPTION_WORDS.includes("tones") || CAPTIONS.every((c) => !held.text.includes(c)), "…and it quotes option words only");
});

// ================= the CARD CARRIERS (night 35, 260929): a hub card's bytes in a hand-authored page =================
// The two hand-authored studies were RE-HOUSED onto notepad-card.mjs and
// metronome-card.mjs — Daniel, 260923: "the same split notepad/log in all
// including the metronome". A page cannot import a hub module, so it carries
// the card's markup and styles the way it carries an engine module: VERBATIM,
// and pinned. The markup must appear in one of the BUILD'S OWN assemblies —
// markupWithout(markup, seats) plus each seated part, computed by the same
// function the door build runs (hub/tools/parts.mjs) for every subset of the
// card's parts — so a hand page ships exactly the bytes a door would. Nothing
// is listed by hand: the carriers are DETECTED (the census's own rule —
// presence needs the module's name in the page or any 60+ char markup line,
// so a partially drifted carrier still reads as carried and the pin fires on
// the drift rather than the card quietly leaving). Door-built pages are the
// resolver's and the build's business, not this pin's.
import { notepadCard } from "../../hub/modules/notepad-card.mjs";
import { metronomeCard } from "../../hub/modules/metronome-card.mjs";
import { BPM_FIELD_STYLES } from "../../hub/bpm-field.mjs";
import { tokensCss, HINT_CSS } from "../../hub/card-shell.mjs";
import { FAM_COLOR } from "../degree-palette.mjs";
import { partsOf, markupWithout } from "../../hub/tools/parts.mjs";

/* metronome-card's pinned region is its FOUR ROW GROUPS — the grammar the
 * family constant above counts; the h2, the collapse summary and the info
 * prose are the host's (an appliance with no étude cannot say "the étude
 * subscribes to this grid"). Sliced from the module, never retyped. */
const rowsOf = (markup) => {
  const a = markup.indexOf('  <div class="transport">'), b = markup.indexOf('  <div class="clpsum"');
  assert.ok(a >= 0 && b > a, "metronome-card's markup no longer opens with the transport row and closes with the summary — re-site the slice");
  return markup.slice(a, b);
};
const CARDS = [
  { card: notepadCard, file: "hub/modules/notepad-card.mjs", markup: notepadCard.markup, styles: notepadCard.styles },
  { card: metronomeCard, file: "hub/modules/metronome-card.mjs", markup: rowsOf(metronomeCard.markup), styles: metronomeCard.styles },
];
const subsets = (names) => names.reduce((acc, n) => acc.concat(acc.map((s) => [...s, n])), [[]]);
const assembliesOf = (markup) => {
  const parts = partsOf(markup);
  return subsets([...parts.keys()]).map((seated) => ({
    seated, pieces: [markupWithout(markup, new Set(seated)), ...seated.map((n) => parts.get(n))] }));
};
const carriesCard = (page, c) =>
  page.includes(c.file) || c.markup.split("\n").some((l) => l.trim().length >= 60 && page.includes(l));

test("§4.3 card carriers: a MAINTAINED hand-authored page that carries a hub card carries its bytes VERBATIM, in one of the build's own assemblies (a frozen one is EXEMPT, R3)", () => {
  let pinned = 0;
  /* EVERY DRIFTED CARRIER IS NAMED (night 77): the pin collects its failures and asserts once, so a drift reports
   * every page it reaches — the proof of WHICH pages a check binds is the list of pages it names, not the first. */
  const drifted = [];
  /* THE SUBJECT IS DRIFT, SO THE SCOPE IS THE MAINTAINED PAGES (ruling 261036 §4, rule 16): a frozen study is never
   * edited and cannot drift. It is EXEMPT — printed with R3's own words from the register, never a pass, never
   * silence (§4.4) — and the exemption is counted, so the skip proves it ran. */
  const detected = STUDY_SLUGS.filter((slug) => CENSUS.get(slug).source === "detected");   // door-built: the build's proof
  const { bound, exempt: exempted } = driftScope(detected, "§4.3 card carriers");
  for (const slug of bound) {
    const page = studyOf(slug);
    for (const c of CARDS) {
      if (!carriesCard(page, c)) continue;
      if (!page.includes(c.styles))
        drifted.push(`[${slug}] carries ${c.file} but its styles have drifted from the module's — re-copy the styles block verbatim`);
      const ok = assembliesOf(c.markup).find((a) => a.pieces.every((piece) => page.includes(piece)));
      if (!ok) drifted.push(`[${slug}] carries ${c.file} but its markup matches none of the build's assemblies ` +
        `(seats tried: ${assembliesOf(c.markup).map((a) => "{" + a.seated.join(",") + "}").join(" ")}) — ` +
        "re-copy the markup verbatim from the module; the host's own pieces are seated at init, never typed into the card");
      pinned++;
    }
  }
  assert.equal(drifted.length, 0, `card carriers drifted:\n${drifted.join("\n")}`);
  // the count is the census's: every detected carrier of notepad-surface carries both cards (261003: three pages, six pins)
  const expected = maintainedCarriersOf("notepad-surface").length * CARDS.length;
  assert.ok(expected >= 4 && pinned === expected, `the pin must actually have run ${expected} times (maintained carriers × cards), ran ${pinned}`);
  const frozen = preHubCarriersOf("notepad-surface").filter((s) => !isMaintained(s));
  assert.deepEqual(exempted.sort(), frozen, "every frozen carrier is reported EXEMPT by name, and nothing else is");
});

// ================= the tokens a carried style refers to must RESOLVE on the carrier (261005) =================
// Seen in the night-41 renders: the two bridge pages carry notepad-card's styles verbatim, but
// `border:1px solid var(--line)` and `color:var(--red)` resolved to nothing there — the door
// gets those tokens from hub/shell.mjs's :root, which the bridge had not carried. The list of
// tokens is COMPUTED from the styles each page carries (rule 6), never maintained by hand.
// The same for the shell's `.hint` rule: the card's import message is class "hint", which the
// shell sizes at 11.5px and the bridge pages left at the body's 16px.
// ================= the one bpm field's LOOK rides with it (night 77, ruling 261036 §5) =================
// The card's tempo is hub/bpm-field.mjs's field (class clk-bpm); a door gets its look from the build (shipped to any
// door reaching that file). A maintained hand page has no build, so it must carry that rule itself — the module's own
// bytes, imported here, never retyped. Subject: does the page still match the source
// (drift) — so the scope is the maintained carriers, the frozen one exempt as in the pin above.
test("§4.3 card carriers: a maintained carrier seating the one bpm field carries hub/bpm-field.mjs's look verbatim", () => {
  const rule = BPM_FIELD_STYLES.trim();
  assert.ok(rule.startsWith(".clk-bpm{"), "hub/bpm-field.mjs states no .clk-bpm rule — re-site this pin");
  let checked = 0;
  for (const slug of maintainedCarriersOf("notepad-surface")) {
    const page = studyOf(slug);
    if (!page.includes('class="clk-bpm"')) continue;
    assert.ok(page.includes(rule), `[${slug}] seats the one bpm field but does not carry hub/bpm-field.mjs's .clk-bpm rule verbatim — its box is unstyled`);
    checked++;
  }
  assert.equal(checked, maintainedCarriersOf("notepad-surface").length, `every maintained carrier seats the field since night 77 — checked ${checked}`);
});

test("§4.3 card carriers: every var(--token) the carried card styles reference is defined on the page, and the shell's .hint rule is carried", () => {
  const hintRule = HINT_CSS.trim();   // 261119: the shell's .hint lives in hub/card-shell.mjs, the one copy
  assert.match(hintRule, /^\.hint\{[^}]*\}$/, "card-shell.mjs's HINT_CSS is one .hint rule");
  let checked = 0;
  for (const name of GRAMMAR_HOSTS) {
    const page = studyOf(name);
    const styles = [notepadCard.styles, metronomeCard.styles].join("\n");
    const tokens = [...new Set([...styles.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))].sort();
    assert.ok(tokens.length >= 4, `the card styles reference tokens (${tokens.length})`);
    for (const t of tokens) {
      assert.ok(new RegExp(`${t}\\s*:`).test(page), `[${name}] ${t} is referenced by a carried card style but never defined on the page`);
      checked++;
    }
    assert.ok(page.includes(hintRule), `[${name}] carries the shell's .hint rule verbatim: ${hintRule}`);
  }
  assert.ok(checked >= 4 * GRAMMAR_HOSTS.length, `not vacuous: ${checked} token checks`);
});

// ================= THE CARD SHELL'S TOKENS, ONE COPY (261119 — shell 1.0.0, decision A) =================
// The tokens are written ONCE, in hub/card-shell.mjs; every carrier holds tokensCss(skin) BYTE FOR BYTE, --red lent by
// the degree palette. The two hand pages wear the PAGE skin (their values, unchanged); the two bridge pages and the doors
// wear the DOOR skin. A page that types its own :root again is the drift this pin exists for.
// tetrad-voice-leading is FROZEN (R3, the generator-identity exemption): it keeps the :root it was frozen with, named in
// shell 1.0.0's manifest as outside the bundle
const SKIN_OF = { triadetudes: "page", metronome: "page", tetradetudes: "door", multetudes: "door",
  "modes-from-pentatonic-boxes": "door" };
test("§4.3 the card shell: every carrier's :root is hub/card-shell.mjs's tokensCss, byte for byte, and the only one it types", () => {
  let checked = 0;
  for (const [slug, skin] of Object.entries(SKIN_OF)) {
    const page = studyOf(slug), want = tokensCss(skin, { red: FAM_COLOR.R });
    assert.ok(page.includes(want), `[${slug}] carries tokensCss("${skin}") byte for byte:\n${want}`);
    const roots = [...page.matchAll(/:root\s*\{[^}]*\}/g)].map((m) => m[0]).filter((r) => r !== want);
    // the generator pages also state their own --light (and ink/gray restated) for the charts — a drawing token, named in shell 1.0.0's manifest
    for (const r of roots) assert.doesNotMatch(r, /--(ground|card|line|edge|red)\s*:/, `[${slug}] types a chrome token outside the card shell: ${r}`);
    checked++;
  }
  assert.equal(checked, 5, "five carriers — the frozen one exempt");
});

// ================= v1.4's mark, on the artifacts (night 45, 261009 — "remove the violet colour function for good") =================
// Design Spec v1.4 (Update Log 260930.1) struck the v1.3 clause "a chromatic approach tone
// takes violet the struck hex": chromaticity is SHAPE (the starburst) and colour tracks the degree the
// note alters. Night 36 swept violet by the IDENTIFIER and found every hub module; triadetudes
// is hand-authored and inlines the raw hex, so it kept painting by the struck rule for eight
// nights on a published study. THE SWEEP IS BY VALUE: the literal, either case, in no published
// study — a doctrine that moves in docs/ must move on the face, and prose is not asserted.
const STRUCK_HEX = ["78", "47", "a8"].join("");   // built at runtime: a sweep BY VALUE over the repo must read zero
test("§2.6 v1.4: no published study paints by the struck violet rule — the literal the struck hex appears in none", () => {
  for (const slug of STUDY_SLUGS) {
    const page = studyOf(slug);
    const hits = (page.match(new RegExp(STRUCK_HEX, "gi")) || []).length;
    assert.equal(hits, 0, `[${slug}] paints by the struck v1.3 rule (${hits} × the struck hex) — v1.4 §2.6: draw a non-diatonic note as a STARBURST in the colour of the degree it alters (chromaticSpeller's letter; hub/modules/field-board.mjs and score-board.mjs are the reference); a hand page re-ports, a door rebuilds`);
  }
});
// the hand page carries the hub's marks helper the way it carries a card: VERBATIM, pinned
import { readFileSync as _rf } from "node:fs";
test("§4.3 the starburst is one geometry: triadetudes carries hub/marks.mjs's inline form verbatim", () => {
  const marks = _rf(join(here, "..", "..", "hub", "marks.mjs"), "utf8");
  const inline = marks.replace(/^import [^\n]*\n/gm, "").replace(/^export /gm, "").replace(/^\n+/, "").replace(/\n+$/, "\n");
  const page = studyOf("triadetudes");
  assert.ok(page.includes(inline), "[triadetudes] carries hub/marks.mjs (STARBURST, starburst) byte for byte — re-copy the inline form; the geometry is the family's finding, not a taste");
  assert.ok(/starburst\(/.test(page.replace(inline, "")), "[triadetudes] …and draws with it");
});

// ================= SHARE WHAT YOU MAKE (261005, night 41): every host maps to the ONE vocabulary =================
// engine/shared-config.mjs is the family's shared config vocabulary — one definition. Each
// host declares `shared: { to, canTake, apply }` on its adapter; the surface writes the
// writer's form into every entry and offers a foreign entry's form to the reader. This
// asserts, on the ARTIFACT, that every notepad host declares the map: the hand-authored
// and generator-emitted pages in their adapter literal, the doors in the card they share.
// A host without the declaration would still work (additive) — it would simply send notes
// whose settings never travel, which is the gap the item closes; so it is asserted.
import { CONCEPTS, describeShared, offerOf, readShared } from "../shared-config.mjs";
test("§4.3 shared: every notepad host declares its map to the family's shared vocabulary — on the artifact", () => {
  for (const host of NOTEPAD_HOSTS) {
    const preHub = CENSUS.get(host.name).source === "detected";
    const src = preHub ? studyOf(host.name) : readFileSync(join(here, "..", "..", "hub", "modules", "notepad-card.mjs"), "utf8");
    assert.ok(/shared:\s*\{[\s\S]{0,400}?to:/.test(src) && /canTake/.test(src) && /apply/.test(src),
      `[${host.name}] the adapter must declare shared: { to, canTake, apply } — its notes' settings do not travel otherwise`);
    if (preHub) assert.ok(src.includes("/* shared-config.mjs"), `[${host.name}] must carry engine/shared-config.mjs inline (the census detects it)`);
  }
  assert.deepEqual(carriersOf("shared-config"), carriersOf("notepad-surface"), "every carrier of the surface carries the vocabulary it reads");
  // the vocabulary is one: no host restates a concept's label or values
  const labels = CONCEPTS.map((c) => describeShared({ [c]: c === "stringSet" ? [6, 5, 4, 3] : c === "tuning" ? { 6: -2 } : c === "startOn" ? 0 : c === "bpm" ? 72 : c === "meter" ? 4 : c === "scale" ? "major" : c === "progression" ? "fourths" : "C" }));
  assert.equal(labels.length, 8, "eight concepts since night 49 (tuning)");
  assert.equal(offerOf(readShared({ shared: { bpm: 72 } }), { canTake: () => true }).wording, "apply the bpm from this note");
});

// ================= chart-line.mjs: THE FAMILY'S CHART LINE (night 43, 261007) =================
// Daniel, 260907: "and can we get this standard across the etudes please?" — Multetudes'
// chart line (timeline-strip.mjs) became engine/chart-line.mjs, one module rendering from
// DATA: chips with a symbol, a degree (the dot), a roman (data — the spelling gate, built
// for KEEP), beats, and a sub-line only where the host has a reference. THE STANDARD
// REACHES FOUR STUDIES, NOT SIX: modes-from-pentatonic-boxes is a fretboard map (boxes,
// keySeg, droneBtn — no ordered chord sequence) and the metronome has no chords; a chart
// line on either would be a strip with nothing to chart. The census is the list: a study
// carrying chart-line.mjs must have an entry here, and no entry may name a non-carrier.
// Position ownership is the host's, named per host and asserted on the SOURCE — a strip
// that quietly became a second owner on a page that has one is a §4.4 divergence.
import { chartLineStyles } from "../chart-line.mjs";
const CHART_LINE_HOSTS = [
  { name: "multetudes", strip: "tlScroll", subline: true,
    owner: "answers", source: "hub/modules/timeline-strip.mjs" },        // THE POSITION OWNER: answers requests, echoes the truth
  { name: "tetradetudes", strip: "tlBars", subline: false,
    owner: "asks", source: "hub/modules/chord-timeline.mjs" },           // asks the transport by announcing a request; adopts echoes
  { name: "triadetudes", strip: "tlBars", subline: false,
    owner: "own", source: null },                                        // hand-authored: st.cur is the page's own position
  { name: "tetrad-voice-leading", strip: "timeline", subline: false,
    owner: "own", source: null },                                        // generated: state.step is the page's own position
];
test("§4.3 hosts: the chart-line host list IS the census's carrier list for chart-line — four studies, not six", () => {
  assert.deepEqual(CHART_LINE_HOSTS.map((h) => h.name).sort(), carriersOf("chart-line"),
    "a study carrying chart-line.mjs has no host entry (or an entry names a non-carrier) — wire it here");
  for (const none of ["modes-from-pentatonic-boxes", "metronome"])
    assert.ok(!carriersOf("chart-line").includes(none), `${none} has no ordered chord sequence — a chart line there would chart nothing`);
  /* every chart-line carrier carries the palette; the reverse need not hold. Substitute Teacher (2026-12-18) carries
   * the palette for its neck and chord cards (hub/stage.mjs, hub/palette.mjs) and has no chart line: it is a chart
   * builder whose chart is its cards and its grid diagrams. */
  for (const s of carriersOf("chart-line"))
    assert.ok(carriersOf("degree-palette").includes(s), `[${s}] every chart-line carrier carries the one palette the dot reads`);
  /* RiffRaft Too (2026-12-26) colors its roll's notes by the key with the same palette; its chords are a lane over the
   * roll's bars, and it has no chart line. */
  assert.deepEqual(carriersOf("degree-palette").filter((s) => !carriersOf("chart-line").includes(s)), ["riffraft-too", "substitute-teacher"],
    "a palette carrier without a chart line is named here, with its reason");
});

test("§4.3 chart line: every host mounts its strip, carries the scoped styles verbatim, and keeps its own position grammar", () => {
  /* THE STYLES-VERBATIM HALF IS A DRIFT CHECK (night 77, ruling 261037 §2): scoped by driftScope — a frozen host is
   * exempt from it, printed. Every other assertion here is "is it there" and still binds every host. */
  const { bound: clBound } = driftScope(CHART_LINE_HOSTS.map((h) => h.name), "§4.3 chart line styles verbatim");
  const clDrifted = [];
  for (const host of CHART_LINE_HOSTS) {
    const page = studyOf(host.name);
    assert.ok(page.includes(`id="${host.strip}"`), `[${host.name}] the strip #${host.strip} is in the page`);
    const css = chartLineStyles("#" + host.strip, { subline: host.subline });
    if (clBound.includes(host.name) && !page.includes(css))
      clDrifted.push(`[${host.name}] carries chartLineStyles("#${host.strip}", { subline: ${host.subline} }) verbatim — the one set of names, scoped under its own strip`);
    if (!host.subline) assert.ok(!page.includes(`#${host.strip} .tl-us`), `[${host.name}] has no bass reference and gets no sub-line rules`);
    for (const twin of [".tlbar", ".tlrn", ".curbar", ".tlscroll", ".tl-scroll", "#" + host.strip + " button.cur"])
      assert.ok(!page.includes(twin + "{") && !page.includes(twin + " ") && !page.includes(twin + "."), `[${host.name}] the near-miss twin "${twin}" survives in the page`);
    const preHub = CENSUS.get(host.name).source === "detected";
    if (preHub) assert.ok(/renderChartLine\(/.test(page), `[${host.name}] renders its strip through renderChartLine — nothing else draws chips`);
    // ownership on the source (doors) — the grammar each host already had, unchanged
    if (host.source) {
      const src = readFileSync(join(here, "..", "..", host.source), "utf8");
      const answers = /m\.request === true[^\n]*\n?[^\n]*setIndex\(m\.index\)/.test(src) || /request === true\) \{ setIndex\(m\.index\)/.test(src);
      const adoptsOnRequest = /request === true[^\n]*\b(step|index) = m\.index/.test(src);
      if (host.owner === "answers") assert.ok(answers, `[${host.name}] ${host.source} is the position owner — it answers STEP requests`);
      else { assert.ok(!answers && !adoptsOnRequest, `[${host.name}] ${host.source} ASKS — it must never answer or adopt a request (a second owner is a divergence with a timer on it)`);
             assert.ok(/announce\(d, STEP_CHANGED, \{ index: i, request: true \}\)/.test(src), `[${host.name}] the chip click is a request to the owner`); }
    }
  }
  assert.equal(clDrifted.length, 0, `chart line styles drifted:\n${clDrifted.join("\n")}`);
});

// ================= metronome.mjs: widened to the same shape =================
// The anti-drift pin (metronome.test.mjs) already asserts CODE identity per
// carrier; this asserts the RENDERED control inventory and the shared-
// component guarantee line, from the same one-line-per-host list.

const METRONOME_HOSTS = [
  /* 260820.4 closed the recorded divergence: the appliance's Sound button
   * became the mute icon too — all three hosts ship one inventory again. */
  { name: "metronome", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "triadetudes", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "tetradetudes", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "multetudes", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "modes-from-pentatonic-boxes", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",   // 261003: through the bridge
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "tetrad-voice-leading", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",   // 261004: through the bridge
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },  { name: "substitute-teacher", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",   // 2026-12-18: a door
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
  { name: "riffraft-too", controls: ["metroBtn", "tapBtn", "bpmRange", "bpmVal",   // 2026-12-26: a door; the card is folded into the Play bar, its controls kept
      "meterSel", "subSel", "voiceSel", "clickMute", "accChk", "clickVolR",
      "clickVolVal", "beatLamp"] },
];
const METRONOME_GUARANTEE = "every At-Etudes app carries this metronome, first block, this look";

test("§4.3 hosts: the metronome host list IS the census's carrier list for metronome", () => {
  assert.deepEqual(METRONOME_HOSTS.map((h) => h.name).sort(), carriersOf("metronome"),
    "a study carrying metronome.mjs has no host entry (or an entry names a non-carrier) — wire it here");
});

test("§4.3 metronome: the control inventory and the family guarantee render in every carrier", () => {
  for (const host of METRONOME_HOSTS) {
    const page = studyOf(host.name);
    for (const id of host.controls)
      assert.ok(page.includes('id="' + id + '"'),
        `[${host.name}] the metronome card must render #${id} — the appliance ` +
        `is a family constant (clock row, first block)`);
    // whitespace-normalized: HTML prose wraps at the author's line length
    assert.ok(page.replace(/\s+/g, " ").includes(METRONOME_GUARANTEE),
      `[${host.name}] must carry the shared-component sentence: "${METRONOME_GUARANTEE}"`);
  }
});

// ================= the card grammar (260820.4): four rows, none spent on a checkbox =================
// Daniel's sketch made row count part of the family look: the metronome card is
// exactly four row groups (transport · BPM · selects+accents · icon+Vol) — the
// checkbox-only rows (`metrosound`, `trChecks`, and the hand-authored studies'
// inline-styled equivalents) are gone, their controls riding the right end of
// rows that already exist. This asserts the SHAPE statically: row-group counts
// per card region and the absence of the retired row classes. The stronger
// predicate — "no row group's live content is only checkboxes" — needs a DOM,
// and lives in hub/tests/door_locks.py where one runs.
//
// RE-CUT 261012 (night 58 — Daniel's 261009 mockup, ruled 261010 as a family-standard decision):
// the transport card had been FIVE rows (play · BPM · sig+voice · chord · bass), and rows 3–5 were
// a mixer under the clock's name. A TRANSPORT CARD IS THE CLOCK — play · BPM · time signature
// (with the bar split) — THREE row groups. A MIXER CARD IS WHAT SOUNDS — voice · chord · bass —
// THREE row groups; voice travels with the mixer because a voice is a timbre, WHAT sounds, beside
// the levels of what sounds (proposed by the night, Daniel's to reverse). Every host that carries
// a Transport card carries a Mixer card beside it. Multetudes' mixer is a BOARD under its neck
// (the 260919 ruling seated its clock row there), which this constant never counted; the door
// gate pins that board's rows by DOM. The constant is not edited to fit a page: it says what a
// card IS across the six studies, and the floor runs on all six.

const ROW_COUNTS = { Metronome: 4, Transport: 3, Mixer: 3 };
const GRAMMAR_HOSTS = ["metronome", "triadetudes", "tetradetudes", "multetudes", "modes-from-pentatonic-boxes", "tetrad-voice-leading"];   // 261003/261004: the bridge's two pages

test("§4.3 grammar: metronome cards are four row groups, transport cards three and mixer cards three, in every host — and a host with a clock has a mixer beside it", () => {
  for (const name of GRAMMAR_HOSTS) {
    const page = studyOf(name);
    assert.ok(!/metrosound|trChecks/.test(page),
      `[${name}] carries a retired checkbox-row class — the card grammar item deleted these`);
    // the re-cut (261012): the clock and the mixer are two cards, in every host that has the clock
    const titles = [...page.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1].trim().replace("&amp;", "&"));
    if (titles.includes("Transport"))
      assert.ok(titles.includes("Mixer"), `[${name}] carries a Transport card and no Mixer card — the mixer left the transport (261012) and must have a card of its own`);
    // a door page holds each card twice (module template + door body); the
    // count must hold for EVERY occurrence of a card's <h2> region
    for (const m of page.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)) {
      const title = m[1].trim().replace("&amp;", "&");
      if (!(title in ROW_COUNTS)) continue;
      const next = page.indexOf("<h2", m.index + m[0].length);
      const seg = page.slice(m.index, next < 0 ? page.length : next);
      const rows = seg.match(/class="(transport|row2[^"]*|bpmrow)"/g) || [];
      assert.equal(rows.length, ROW_COUNTS[title],
        `[${name}] the ${title} card must be exactly ${ROW_COUNTS[title]} row groups, ` +
        `found ${rows.length} — the card grammar is a family constant`);
    }
  }
});

// ================= hub/lexicon.mjs: THE FOURTH HOST LIST — the words =================
// 260926 (night 32). Multetudes is the reference for every word (Daniel, 260923).
// Adding a host is ONE entry: it maps the lexicon's ROLES to its own ids (a segment
// is [id, the data-attribute its buttons carry]); a role it does not offer is
// omitted. Asserted on the ARTIFACT — the shipped page's <option>s and segment
// <button>s; for the reference door, whose harmony card fills its selects at
// mount, the words are read from the module source THE PAGE SHIPS. Never from
// what a module registers.
import { LEXICON } from "../../hub/lexicon.mjs";

const LEXICON_HOSTS = [
  { name: "metronome",
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel" },
    captions: ["bpm", "volume", "subdivision", "voice"] },
  { name: "triadetudes",
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel", scale: "scaleSel" },
    segments: { placement: ["placeSeg", "place"], movement: ["playbackSeg", "pb"], figureIs: ["motionSeg", "mm"] },
    captions: ["bpm", "volume", "subdivision", "voice", "scale", "placement", "centricity", "movement", "figureIs", "bass"] },
  { name: "tetradetudes",
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel", scale: "scaleSel" },
    shippedSource: { placement: "PLACE_LABEL" },   // shape-motion builds #placeSeg at mount from this literal, which the page ships
    segments: { movement: ["playbackSeg", "pb"], figureIs: ["figAddrSeg", "mm"] },
    captions: ["bpm", "volume", "subdivision", "voice", "scale", "placement", "centricity", "movement", "figureIs", "bass"] },
  { name: "modes-from-pentatonic-boxes",   // 261003: the metronome card through the bridge — its selects and captions
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel" },
    captions: ["bpm", "volume", "subdivision", "voice"] },
  { name: "tetrad-voice-leading",   // 261004: the same card through the same bridge
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel" },
    captions: ["bpm", "volume", "subdivision", "voice"] },
  { name: "multetudes",
    selects: { meter: "meterSel", subdivision: "subSel", voice: "voiceSel" },
    shippedSource: { scale: "SCALES" },   // harmony-card fills #hcScale at mount from this literal, which the page ships
    segments: { placement: ["fdNSeg", "nps"], movement: ["fdMoveSeg", "move"], figureIs: ["fdAddrSeg", "addr"] },
    captions: ["bpm", "volume", "subdivision", "voice", "scale", "placement", "centricity", "movement", "figureIs", "bass"] },
];
// a host's STORED value for a lexicon value where they differ: multetudes' placement stores the
// per-string ceiling (grip 1, line 3); the tetrad family stores "arpeggiated" for the word "arpeggiate"
const HOST_VALUE = { fdNSeg: { grip: "1", line: "3" }, playbackSeg: { arpeggiate: "arpeggiated" } };

const optionsOf = (page, id) => {
  const m = page.match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)</select>`));
  if (!m) return null;
  return Object.fromEntries([...m[1].matchAll(/<option[^>]*value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map((o) => [o[1], o[2].trim()]));
};
const segmentOf = (page, id, attr) => {
  const m = page.match(new RegExp(`id="${id}"[^>]*>([\\s\\S]*?)</div>`));
  if (!m) return null;
  return Object.fromEntries([...m[1].matchAll(new RegExp(`<button[^>]*data-${attr}="([^"]*)"[^>]*>([^<]*)</button>`, "g"))].map((o) => [o[1], o[2].trim()]));
};
// EXACT since 260928 (night 34): the canon's CASE is the canon's too — multetudes' segments read lowercase
const sameWord = (a, b) => String(a).trim() === String(b).trim();

test("§4.3 lexicon: every shared control says the family's word on every host that offers it — the reference is multetudes", () => {
  let checked = 0;
  for (const host of LEXICON_HOSTS) {
    const page = studyOf(host.name);
    for (const [role, id] of Object.entries(host.selects || {})) {
      const found = optionsOf(page, id);
      assert.ok(found, `[${host.name}] ${role}: no <select id="${id}"> in the shipped page — the host list names a control the page does not carry`);
      for (const [value, word] of Object.entries(LEXICON[role].options)) {
        assert.ok(value in found, `[${host.name}] ${role} (#${id}): the family offers value "${value}" ("${word}") and this page does not`);
        assert.ok(sameWord(found[value], word), `[${host.name}] ${role} (#${id}): for value "${value}" the family's word is "${word}", found "${found[value]}" — Multetudes is the reference (260923)`);
        checked++;
      }
    }
    for (const [role, literal] of Object.entries(host.shippedSource || {})) {
      for (const [value, word] of Object.entries(LEXICON[role].options)) {
        // the literal's shape is the module's: [["value", "word"], …] pairs, or { value: "word", … }
        const re = new RegExp(`(?:\\["${value}",\\s*"([^"]*)"\\]|\\b${value}:\\s*"([^"]*)")`);
        const m = page.match(new RegExp(`const ${literal} = [^;]*?` + re.source));
        if (m) m[1] = m[1] ?? m[2];
        assert.ok(m, `[${host.name}] ${role}: the shipped page's ${literal} literal offers no value "${value}"`);
        assert.ok(sameWord(m[1], word), `[${host.name}] ${role} (${literal}): for value "${value}" the family's word is "${word}", found "${m[1]}" — Multetudes is the reference (260923)`);
        checked++;
      }
    }
    for (const [role, [id, attr]] of Object.entries(host.segments || {})) {
      const found = segmentOf(page, id, attr);
      assert.ok(found, `[${host.name}] ${role}: no segment #${id} with data-${attr} buttons in the shipped page`);
      for (const [value, word] of Object.entries(LEXICON[role].options)) {
        const v = (HOST_VALUE[id] || {})[value] ?? value;
        assert.ok(v in found, `[${host.name}] ${role} (#${id}): the family offers value "${v}" ("${word}") and this segment does not — found ${JSON.stringify(found)}`);
        assert.ok(sameWord(found[v], word), `[${host.name}] ${role} (#${id}): for value "${v}" the family's word is "${word}", found "${found[v]}" — Multetudes is the reference (260923)`);
        checked++;
      }
    }
    for (const role of host.captions || []) {
      const cap = LEXICON[role].caption;
      const esc = cap.replace(/[.*+?^$()|[\]\\/{}]/g, "\\$&");   // escaped outside the template (a `${` inside one is an interpolation)
      assert.ok(new RegExp(`>\\s*${esc}\\s*<`).test(page), `[${host.name}] ${role}: the caption "${cap}" is not on the shipped page — Multetudes is the reference (260923)`);
      checked++;
    }
  }
  assert.ok(checked >= 60, `the lexicon sweep must actually run: ${checked} words checked`);
});

// ================= restated literals: guarded, never imported =================
// 260926 (night 32 item 3). notepad-card.mjs:201 restates the three string-set labels
// engine/tetrad-sequence.mjs derives, and says why (the card is shared with non-tetrad
// doors — scribe — and may not import the tetrad engine). The duplication is defensible;
// the SILENCE was not: nothing asserted the literal still matched, which is how the
// lowercase "e" survived in the notepad while the panel said something else (N4,
// 260820). A test may import both; the shipping module may not. That is the whole
// trick, and it costs nothing at runtime.
import { STRING_SETS, CYCLES } from "../tetrad-sequence.mjs";
import { SET_LABELS } from "../../hub/modules/notepad-card.mjs";

test("§4.3 the card's set labels are DERIVED (night 44) — equal to the engine's, and the card still imports no tetrad engine", () => {
  /* REWRITTEN 261008 (night 44, alternate tunings item 1 — the absorbed chore closed). Until
   * tonight this pin guarded a LITERAL: `const SETS = ["G–D–A–E", …]` had to equal the labels
   * tetrad-sequence derives, and the message said "update the literal, do NOT import". Under a
   * movable tuning a literal is not merely unasserted, it is wrong — so the card derives its
   * labels from the standard opens through engine/open-string.mjs's one rule (SET_LABELS), and
   * the reason it kept a literal is honoured a better way: it takes the LABELS, not the tree.
   * open-string is a leaf; field.mjs is not the tetrad engine. This pin now asserts both. */
  assert.deepEqual(SET_LABELS, STRING_SETS.map((s) => s.label),
    `hub/modules/notepad-card.mjs derives ${JSON.stringify(SET_LABELS)} but engine/tetrad-sequence.mjs derives ${JSON.stringify(STRING_SETS.map((s) => s.label))} — one rule, two readers, and they disagree`);
  const src = readFileSync(join(here, "..", "..", "hub", "modules", "notepad-card.mjs"), "utf8");
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  assert.ok(!/const SETS = \[/.test(code), "no SETS literal survives in the card");
  assert.ok(!/tetrad-sequence\.mjs|tetrad-voicings\.mjs|isolation\.mjs|drill\.mjs/.test(code),
    "the card imports no tetrad engine — take the labels, not the tree (the card is shared with scribe)");
  assert.ok(/from "\.\.\/\.\.\/engine\/open-string\.mjs"/.test(code), "…the labels come through open-string.mjs, the leaf");
});

// the rider (260928, night 34): notepad-card's CYCLE map restates CYCLES[k].name for exactly the
// SETS reason — the same guard, the same instruction
test("§4.3 restated literal: notepad-card's CYCLE equals the engine's cycle names — update the literal, do NOT import", () => {
  const src = readFileSync(join(here, "..", "..", "hub", "modules", "notepad-card.mjs"), "utf8");
  const m = src.match(/const CYCLE = \{([^}]*)\};/);
  assert.ok(m, "notepad-card.mjs no longer carries the CYCLE literal — if it now imports CYCLES, scribe carries the tetrad engine; put the literal back");
  const literal = Object.fromEntries([...m[1].matchAll(/(\w+):\s*"([^"]*)"/g)].map((x) => [x[1], x[2]]));
  const derived = Object.fromEntries(Object.entries(CYCLES).map(([k, c]) => [k, c.name]));
  assert.deepEqual(literal, derived,
    `hub/modules/notepad-card.mjs's CYCLE literal reads ${JSON.stringify(literal)} but engine/tetrad-sequence.mjs derives ${JSON.stringify(derived)} — ` +
    `UPDATE THE LITERAL in notepad-card.mjs to match; do NOT import CYCLES there (the card is shared with non-tetrad doors: scribe)`);
  assert.ok(!/from "\.\.\/\.\.\/engine\/tetrad-sequence\.mjs"/.test(src), "notepad-card.mjs must not import the tetrad engine (scribe)");
});

// shape-motion.mjs restates the dialect in a DOCSTRING (line 12). Asserted too, and
// here is why: a comment that names the family's three labels is the reader's
// specification of the panel, and the README inventory precedent (below) already
// treats a document as an artifact worth pinning; the cost is one regex.
test("§4.3 restated literal: shape-motion.mjs's docstring names the dialect STRING_SETS derives", () => {
  const src = readFileSync(join(here, "..", "..", "hub", "modules", "shape-motion.mjs"), "utf8");
  for (const s of STRING_SETS)
    assert.ok(src.includes(s.label), `hub/modules/shape-motion.mjs's docstring no longer names "${s.label}" — update the comment to the derived dialect (${STRING_SETS.map((x) => x.label).join(", ")})`);
});

// triadetudes carries figure.mjs's playbackWord alias as ONE inlined line (it does not
// carry figure.mjs) — guarded the same way: the page's line is the engine's, verbatim
test("§4.3 restated literal: triadetudes' inlined playbackWord is engine/figure.mjs's line", () => {
  const eng = readFileSync(join(here, "..", "figure.mjs"), "utf8").match(/export const playbackWord = (.*);/);
  assert.ok(eng, "figure.mjs no longer exports playbackWord");
  const page = studyOf("triadetudes");
  assert.ok(page.includes(`const playbackWord = ${eng[1]};`),
    `triadetudes/study.html's playbackWord differs from engine/figure.mjs's — update the page's one line to: const playbackWord = ${eng[1]};`);
});

// ================= the engine inventory: derived, not remembered =================
// engine/README.md hand-typed its module list and was already missing three
// modules — the exact defect §4.3 exists to prevent, in the document that
// describes the engine. The list is now CI-asserted against engine/*.mjs.

test("§4.3 inventory: every engine module appears in engine/README.md", () => {
  const readme = readFileSync(join(here, "..", "README.md"), "utf8");
  const modules = readdirSync(join(here, "..")).filter((f) => f.endsWith(".mjs"));
  for (const m of modules)
    assert.ok(readme.includes(m),
      `engine/README.md is missing "${m}" — the inventory is asserted against ` +
      `engine/*.mjs (§4.3: derive or assert, never retype)`);
});
