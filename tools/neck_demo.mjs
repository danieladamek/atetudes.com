#!/usr/bin/env node
/* neck_demo.mjs — THE HOME NECK AS A DEMO: every key, three lenses, derived by the engine and asserted (Daniel, 2026-12-17).
 *
 *   node tools/neck_demo.mjs [out.json]     write the payload (default site/assets/art/neck.json)
 *   node tools/neck_demo.mjs --check        fail, by name, if the written payload is not what this script derives now
 *
 * The home page's neck plays Multetudes' étude in any key, through three lenses that nod to the apps:
 *   window   tetrads on strings 4-3-2-1 inside one window (Multetudes): oneOfEach in materialIn, as the app's neck places them
 *   triads   triads on strings 3-2-1 inside one window (Triadetudes' strings): the same placement, the triad object
 *   voice    drop-2 grips on 4-3-2-1, each the smallest move from the last (Tetradetudes): tetradPass, its box the window
 * The rules the hero already keeps hold in every lens: COLOUR is function against the KEY, so the map stands still; the NUMBER
 * on a lit note is its role in the chord passing; the chord moves, nothing else. The page only draws this file: no pitch,
 * fret or spelling is typed in site code. */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { FAM, FAM_COLOR } from "../engine/degree-palette.mjs";
import { tetradPass, tetradOnDegree, romanOf } from "../engine/tetrad-sequence.mjs";
import { field, notesOn, OPEN_MIDI } from "../engine/field.mjs";
import { positionOf, regionOf, materialIn } from "../engine/position.mjs";
import { progressionOf, chordAt } from "../engine/progression.mjs";
import { oneOfEach, UNCAPPED } from "../engine/selection.mjs";

const mod = (n, m = 12) => ((n % m) + m) % m, MAJ = [0, 2, 4, 5, 7, 9, 11], F1 = 15;
let asserted = 0; const ok = (c, m) => { asserted++; if (!c) throw new Error("neck demo: " + m); };
export const KEYS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const ROLE = { R: [0], 3: [3, 4], 5: [6, 7, 8], 7: [9, 10, 11] };          // a role is a family of intervals from the chord's root
const roleOf = (iv) => Object.keys(ROLE).find((r) => ROLE[r].includes(iv));

/** the key's whole field on the neck, each note read against the key's root: [string, fret, family, label] */
function fieldOf(key) {
  const fld = field({ key, scale: "major" }), tonic = fld.refNote.pc;
  return [1, 2, 3, 4, 5, 6].flatMap((s) => notesOn(s, fld, F1)).map((n) => {
    ok(OPEN_MIDI[n.string] + n.fret === n.midi, "fret→pitch");
    const iv = mod(n.midi - tonic); ok(iv === MAJ[n.deg], "a major key's note is its degree, unaltered");
    ok(fld.pcs.includes(mod(n.midi)), "in the key");
    return [n.string, n.fret, FAM[n.deg], FAM[n.deg]];
  });
}

/** a window lens: the object's tones in each chord of the cycle, placed inside one position — Multetudes' own placement */
function windowLens(key, { object, strings, startDeg }) {
  const fld = field({ key, scale: "major" }), anchor = Math.max(...strings);
  const pos = positionOf({ field: fld, anchorString: anchor, startDegree: startDeg, nearFret: 5, strings });
  const reg = regionOf(pos, strings), pool = materialIn(pos, strings, fld);
  if (!pos.covered || reg.fHi > F1 || reg.fLo < 1) return null;            // a window that loses a tone, or runs off this neck, is not offered
  const prog = progressionOf({ source: "cycle", cycle: "fourths" }, key), size = object === "tetrad" ? 4 : 3;
  const steps = prog.bars.map((_, i) => {
    const cur = chordAt(prog, i, fld, object), t = tetradOnDegree(key, "major", prog.chords[i].degree);
    ok(cur.rootPc === t.chord.root.pc, "one root");
    const r = oneOfEach(cur.tones, pool, { n: UNCAPPED, centre: pos.centre });
    if (!r.notes || r.missing?.length || r.notes.length !== size) return null;
    ok(new Set(r.notes.map((n) => mod(n.midi))).size === size, "every tone once");
    if (new Set(r.notes.map((n) => n.string)).size !== size) return null;   // a window that folds two tones onto one string is not offered
    const lit = r.notes.map((n) => {
      ok(OPEN_MIDI[n.string] + n.fret === n.midi, "fret→pitch");
      ok(strings.includes(n.string) && n.fret >= reg.fLo && n.fret <= reg.fHi, "inside the window");
      ok(t.chord.pcs.includes(mod(n.midi)), "a tone of the degree's tetrad");
      const role = roleOf(mod(n.midi - t.chord.root.pc)); ok(role === String(n.role), "the role is the chord's");
      return [n.string, n.fret, role];
    });
    const sym = object === "tetrad" ? t.symbol : cur.symbol;
    return { sym, rom: object === "tetrad" ? romanOf(t) : cur.roman, lit };
  });
  if (steps.some((s) => !s)) return null;
  return { win: [reg.fLo, reg.fHi, reg.strHi, reg.strLo], steps };
}

/** the voice-leading lens: Tetradetudes' pass — drop 2 on 4-3-2-1, the optimizer's smallest moves, its box the window */
function voiceLens(key) {
  /* the pass's seed is its first chord's bass tone; of the four, the demo takes the pass that stays in its box best
   * (fewest notes outside it), then moves least — a choice among the optimizer's own passes, never an edit of one */
  const out = (q) => q.steps.flatMap((s) => s.voicing.notes).filter((n) => n.fret < q.box.fLo || n.fret > q.box.fHi).length;
  const moves = (q) => q.steps.slice(1).reduce((a, s, i) => a + s.voicing.notes.reduce((b, n, j) => b + Math.abs(n.fret - q.steps[i].voicing.notes[j].fret), 0), 0);
  const p = [0, 1, 2, 3].map((bottom) => tetradPass({ key, cycle: "fourths", setIndex: 2, bottom }))
    .sort((a, b) => out(a) - out(b) || moves(a) - moves(b))[0];
  ok(p.set.strings.join() === "4,3,2,1", "strings 4-3-2-1");
  const steps = p.steps.map((s) => {
    const lit = s.voicing.notes.map((n, j) => {
      ok(OPEN_MIDI[n.string] + n.fret === n.midi, "fret→pitch");
      ok(s.chord.pcs.includes(mod(n.midi)), "chord tone");
      const role = roleOf(mod(n.midi - s.chord.root.pc)); ok(role && s.labels[j].replace(/^b/, "").replace("R", "R") === role.replace("R", "R"), "the role is the pass's label");
      return [n.string, n.fret, role];
    });
    ok(lit.every((n) => n[1] <= F1), "on this neck");
    return { sym: s.symbol, rom: s.roman, lit };
  });
  return { win: [p.box.fLo, p.box.fHi, 1, 4], steps, out: out(p), moves: moves(p) };
}

export function neckPayload() {
  const keys = {};
  for (const key of KEYS) {
    const lens = (object, strings) => [0, 1, 2, 3, 4, 5, 6].map((d) => windowLens(key, { object, strings, startDeg: d }))
      .filter(Boolean).sort((a, b) => a.win[0] - b.win[0]);
    const win = lens("tetrad", [4, 3, 2, 1]), tri = lens("triad", [3, 2, 1]);
    ok(win.length && tri.length, key + ": a window on the neck");
    const rows = [win, tri].map((ls) => ls.map((l) => l.steps.map((s) => s.sym + "/" + s.rom).join()));
    rows.forEach((r) => ok(new Set(r).size === 1, key + ": every window plays the same chords"));
    keys[key] = { field: fieldOf(key), window: win, triads: tri, voice: [voiceLens(key)] };
  }
  const colors = Object.fromEntries(["R", "2", "3", "4", "5", "6", "7"].map((f) => { ok(/^#[0-9A-Fa-f]{6}$/.test(FAM_COLOR[f]), "colour " + f); return [f, FAM_COLOR[f]]; }));
  return { about: "written by tools/neck_demo.mjs from the engine; never edited", colors, dark: ["4", "6", "7"], keys };
}

const OUT = fileURLToPath(new URL("../site/assets/art/neck.json", import.meta.url));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : OUT;
  const json = JSON.stringify(neckPayload()) + "\n";
  if (process.argv.includes("--check")) {
    const same = fs.existsSync(out) && fs.readFileSync(out, "utf8") === json;
    console.log(`neck demo: ${asserted} musical assertions; ${same ? "the payload is current" : "PROBLEM: " + out + " is not what tools/neck_demo.mjs derives — run it"}`);
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(out, json);
  const p = JSON.parse(json);
  console.log(`neck demo: ${asserted} musical assertions; wrote ${out} (${json.length} bytes)`);
  for (const k of KEYS) console.log(`  ${k.padEnd(3)} window ${p.keys[k].window.map((l) => l.win[0] + "-" + l.win[1]).join(" ")} · triads ${p.keys[k].triads.map((l) => l.win[0] + "-" + l.win[1]).join(" ")} · voice box ${p.keys[k].voice[0].win.slice(0, 2).join("-")} (${p.keys[k].voice[0].out} out, ${p.keys[k].voice[0].moves} frets moved)`);
}
