/* scale_chords.mjs: the chords in a seven-note scale, named by the engine (engine/key-finder.mjs's nameNotes).
 * Reads [[seven notes, by letter], ...] on stdin, one row per key; writes what every key agrees on, by degree (0 = the first note):
 *   stacks: { mask: [root, suffix, roles] }   every choice of three notes or more; roles go with the mask's notes, low bit first
 *   row:    [[mask, suffix, roles], ...]      the seventh chord on each degree, stacked in thirds
 * A key that would say a chord differently is an error, so one table serves them all. */
import { readFileSync } from "node:fs";
import { nameNotes } from "../engine/key-finder.mjs";
import { pcOf } from "../engine/chord.mjs";

const LETTERS = "CDEFGAB", MAJOR = [0, 2, 4, 5, 7, 9, 11];
const step = (root, n) => (LETTERS.indexOf(n[0]) - LETTERS.indexOf(root[0]) + 7) % 7;
const roles = (root, ns) => {
  const seventh = ns.some((n) => step(root, n) === 6);
  return ns.map((n) => {
    const s = step(root, n); let off = (pcOf(n) - pcOf(root) - MAJOR[s] + 24) % 12; if (off > 6) off -= 12;
    return (off < 0 ? "b".repeat(-off) : "#".repeat(off)) + (s === 0 ? "R" : seventh && s % 2 ? s + 8 : s + 1);
  });
};
/* a note's number says what the chord's name says: the #4 of C(b5) is its b5, the b13 of Am9#5 its #5 */
const SAME = [["b5", "#4"], ["b5", "#11"], ["#11", "b5"], ["#5", "b6"], ["#5", "b13"], ["b13", "#5"]];
const agree = ([root, s, rs]) => [root, s, rs.map((r) => (s.includes(r) ? r : (SAME.find(([said, spelled]) => spelled === r && s.includes(said)) || [r])[0]))];
/* the plainest true name wins: short, nothing left out, no added notes, few altered ones, and no note it has to misspell (a b4 for a 3) */
const cost = ([, s, rs]) => s.length + (rs.some((r) => /^(b4|b11|#3|bb.*|##.*|[b#]R)$/.test(r)) ? 40 : 0) + (/no/.test(s) ? 20 : 0) + (/add|sus/.test(s) ? 6 : 0) + (/6/.test(s) ? 4 : 0) + (/b13|#5|b5/.test(s.replace("m7b5", "")) ? 5 : 0) + (/[#b]9|#11/.test(s) ? 3 : 0);

function chordsOf(scale) {
  const named = (root, ns) => {
    const x = nameNotes(root, ns.map(pcOf)); if (!x || x.unsaid.length) return null;
    if (!x.symbol.startsWith(root)) throw new Error(`${x.symbol} is not on ${root}`);
    return x.symbol.slice(root.length).replace(/^[#b]\d+/, "($&)");   // F(#11) in every key: the engine writes F(#11) but Bb#11, only because of the flat
  };
  const of = (mask) => scale.filter((_, i) => mask >> i & 1), stacks = {};
  for (let mask = 1; mask < 128; mask++) {
    const ns = of(mask); if (ns.length < 3) continue;
    const [best] = ns.map((r) => [scale.indexOf(r), named(r, ns), roles(r, ns)]).filter((t) => t[1] !== null).sort((a, b) => cost(a) - cost(b) || a[0] - b[0]);
    if (!best) throw new Error(`no name for ${ns}`);
    stacks[mask] = agree(best);
  }
  const row = scale.map((r, i) => { const mask = [0, 2, 4, 6].reduce((m, t) => m | 1 << (i + t) % 7, 0), s = named(r, of(mask)); if (s === null) throw new Error(`no seventh chord on ${r}`); return [mask, s, roles(r, of(mask))]; });
  return { stacks, row };
}

const all = JSON.parse(readFileSync(0, "utf8")).map(chordsOf);
for (const one of all) if (JSON.stringify(one) !== JSON.stringify(all[0])) throw new Error("two keys name the same chord differently");
process.stdout.write(JSON.stringify(all[0]));
