/* positions.mjs — CHANGE POSITION: every other place on the neck for the chord a player has, sorted into the four kinds a
 * player asks for (Substitute Teacher v1.21, Daniel 2026-12-21: "a change position selector … categorized to include
 * different positions, alternate voicings, different string sets, expanded string sets").
 *
 * NOTHING HERE PLACES A NOTE BY HAND. Every option is a candidate of engine/grips.mjs (the families' generators, inside the
 * reach) or one of its named shapes; this module only sorts them, by named rules:
 *
 *   POSITIONS   the same voicing (family) on the same strings as the chord now, every one inside the reach, up the neck.
 *   STRING SETS the same voicing on each other set of strings: the two on each set nearest the chord before.
 *   VOICINGS    other ways to stack it: each other family (close, drop 2, drop 3) nearest on each set; the shell (R-3-7 /
 *               R-7-3) and the swing grip nearest on each of their sets; the neo-soul stack when the chord already is one;
 *               the open chord (Campfire Chords), the E-form and A-form barres, a triad's five CAGED forms, and the
 *               library's full shape.
 *   FULLER      the chord now, with chord tones doubled on strings it leaves free: each free string takes the chord tone
 *               nearest the hand's box, never widening the grip past the reach or past four fingers. Every free string
 *               filled, then each one alone. A tag names what was doubled ("drop 2 + R on string 5").
 *
 *   DISTANCE    how far the hand moves from the chord before (or from the chord now, for the first chord): the change in
 *               mean fret, rounded. SMOOTHEST is the option, among those with as many notes as the chord before, whose
 *               voices travel the fewest half steps (voice i to voice i, low to high); ties to the smaller distance.
 *   ONE OPTION, ONE SET OF NOTES: an option that sounds exactly the notes of an earlier one is not shown twice; the earlier
 *               one names it ("also swing grip").
 *
 * Pure: no DOM, no audio, no state. Load-time assertions at the foot (golden rule 1).
 */
import { parseChord } from "./chord.mjs";
import { OPEN_MIDI } from "./field.mjs";
import { placementsOf, setsFor, chordShape, campfire, barreForms, cagedForms, fingersOf, spanOf, neoOf,
  SHELL_SETS, SWING_SETS, NEO_SETS, REACH, NFRETS } from "./grips.mjs";

const mod12 = (x) => ((x % 12) + 12) % 12;
const parsed = (c) => (typeof c === "string" ? parseChord(c) : c);
const distinct = (ch) => [...new Set(ch.pcs.map(mod12))];
export const CATEGORIES = ["Positions", "String sets", "Voicings", "Fuller"];
const FAMILY = { close: "close", drop2: "drop 2", drop3: "drop 3", neo: "neo-soul stack" };

const keyOf = (ns) => ns.map((n) => `${n.string}/${n.fret}`).sort().join();
const meanOf = (ns) => ns.reduce((a, n) => a + n.fret, 0) / ns.length;
const low = (ns) => ns.reduce((a, n) => (n.midi < a.midi ? n : a));

/** a tone's name in the chord, by its interval above the root (the name the dots wear, read on the major ladder) */
export function toneName(ch, pc) {
  const iv = mod12(pc - ch.root.pc), ivs = new Set(distinct(ch).map((p) => mod12(p - ch.root.pc)));
  if (iv === 9 && ivs.has(3) && ivs.has(6) && !ivs.has(10)) return "bb7";   // the diminished seventh
  if (iv === 2) return ivs.has(3) || ivs.has(4) ? "9" : "2";
  if (iv === 5) return ivs.has(3) || ivs.has(4) ? "11" : "4";
  return { 0: "R", 1: "b9", 3: "b3", 4: "3", 6: "b5", 7: "5", 8: "#5", 9: "6", 10: "b7", 11: "7" }[iv];
}
const BASS = { R: "root", b3: "3rd", 3: "3rd", b5: "5th", 5: "5th", "#5": "5th", 6: "6th", bb7: "7th", b7: "7th", 7: "7th", 9: "9th", b9: "9th", 2: "2nd", 4: "4th", 11: "11th" };
/** "root in the bass", "3rd in the bass": the lowest-sounding note's name in the chord */
export const bassOf = (ch, ns) => `${BASS[toneName(ch, mod12(low(ns).midi))]} in the bass`;

/**
 * positionsFor(chord, { now, before, stretch, nfrets, opens }) → { symbol, options, counts, from }
 *   now    the chord's notes as placed ([{ string, fret }]), or null when it is not placed yet
 *   before the chord before it ([{ string, fret }]), the distance's reference; null for the first chord
 *   keep   a placement that must be listed (the one the player had, before trying others): added where its kind puts it
 *          when the rules above left it out
 * options: [{ cat, tag, notes: [{ string, fret, midi, added? }], bass, moves, mean, now?, smoothest?, also: [] }]
 * in category order; Positions up the neck, every other category nearest first.
 */
export function positionsFor(chord, { now = null, before = null, keep = null, stretch = false, nfrets = NFRETS, opens = OPEN_MIDI } = {}) {
  const ch = parsed(chord), tones = distinct(ch), n = tones.length;
  const at = (s, f, extra) => ({ string: s, fret: f, midi: opens[s] + f, ...extra });
  const nowN = now && now.length ? now.map((x) => at(x.string, x.fret)) : null;
  const beforeN = before && before.length ? before.map((x) => at(x.string, x.fret)) : null;
  const ref = beforeN || nowN;
  const tryOr = (f, dflt) => { try { return f(); } catch (err) { return dflt; } };

  // every grip of the chord, every set, inside the reach (three or four tones only: a bigger chord is a shape)
  const all = n >= 3 && n <= 4 ? tryOr(() => placementsOf(ch, { sets: setsFor(n), kind: "grip", stretch, nfrets, opens }), []) : [];
  const setOf = (g) => g.set.join("-");
  const here = nowN ? all.find((g) => keyOf(g.notes) === keyOf(nowN)) : null;
  // the chord now: its own family and strings; else the top strings in drop 2 (a tetrad) or close (a triad)
  let fam = here ? here.family : n === 4 ? "drop2" : "close";
  let set = here ? setOf(here) : n === 4 ? "4-3-2-1" : "3-2-1";
  if (!here && nowN && nowN.length === n && new Set(nowN.map((x) => x.string)).size === n) {
    const own = [...nowN].sort((a, b) => b.string - a.string).map((x) => x.string).join("-");
    if (all.some((g) => setOf(g) === own)) set = own;
  }
  if (!all.some((g) => g.family === fam && setOf(g) === set) && all.length) { fam = all[0].family; set = setOf(all[0]); }
  const famName = (f) => (n === 3 && f === "close" ? "triad" : FAMILY[f] || f);

  const moves = (ns) => (ref ? Math.round(Math.abs(meanOf(ns) - meanOf(ref))) : 0);
  const near = (a, b) => moves(a.notes) - moves(b.notes) || meanOf(a.notes) - meanOf(b.notes);
  const out = [];
  const add = (cat, tag, notes, extra = {}) => out.push({ cat, tag, notes: notes.map((x) => at(x.string, x.fret, x.added ? { added: true } : {})), ...extra });
  const nearestPerSet = (gs, k) => { const by = new Map(); for (const g of [...gs].sort(near)) { const s = setOf(g); if (!by.has(s)) by.set(s, []); if (by.get(s).length < k) by.get(s).push(g); } return [...by.values()].flat(); };

  // POSITIONS
  for (const g of all.filter((g) => g.family === fam && setOf(g) === set).sort((a, b) => meanOf(a.notes) - meanOf(b.notes)))
    add("Positions", `${famName(fam)} · ${bassOf(ch, g.notes)}`, g.notes, { family: fam, set: g.set });
  // STRING SETS
  for (const g of nearestPerSet(all.filter((g) => g.family === fam && setOf(g) !== set), 2).sort(near))
    add("String sets", `strings ${setOf(g)} · ${bassOf(ch, g.notes)}`, g.notes, { family: fam, set: g.set });
  // VOICINGS
  const voic = [];
  for (const g of nearestPerSet(all.filter((g) => g.family !== fam), 1)) voic.push({ tag: `${famName(g.family)} · strings ${setOf(g)}`, notes: g.notes });
  if (n >= 3) for (const s of SHELL_SETS) {
    const sh = tryOr(() => placementsOf(ch, { sets: [s], kind: "shell", stretch, nfrets, opens }), []).sort(near)[0];
    if (sh) voic.push({ tag: `shell · ${sh.notes.map((x) => toneName(ch, mod12(x.midi))).join(", ")}`, notes: sh.notes });
  }
  if (n === 4) for (const s of SWING_SETS) {
    const sw = tryOr(() => placementsOf(ch, { sets: [s], kind: "swing", stretch, nfrets, opens }), []).sort(near)[0];
    if (sw) voic.push({ tag: `swing grip · strings ${s.join("-")}`, notes: sw.notes });
  }
  if (neoOf(ch.symbol) === ch.symbol && n >= 4) for (const s of NEO_SETS) {
    const ne = tryOr(() => placementsOf(ch, { sets: [s], kind: "neo", stretch, nfrets, opens }), []).sort(near)[0];
    if (ne) voic.push({ tag: `neo-soul stack · strings ${s.join("-")}`, notes: ne.notes });
  }
  const cf = tryOr(() => campfire(ch.symbol, { opens }), null);
  if (cf && cf.open && cf.shape.notes.some((x) => x.fret === 0)) voic.push({ tag: "open chord", notes: cf.shape.notes });
  for (const b of tryOr(() => barreForms(ch, { opens }), [])) voic.push({ tag: `${b.form}-form barre`, notes: b.notes });
  for (const f of tryOr(() => cagedForms(ch, { opens }), [])) voic.push({ tag: `${f.form} form`, notes: f.notes });
  const full = tryOr(() => chordShape(ch, { minLo: 1, opens }), null);
  if (full) voic.push({ tag: "full shape", notes: full.notes });
  for (const v of voic.sort(near)) add("Voicings", v.tag, v.notes);

  // FULLER: a grip with chord tones doubled on its free strings: the chord now first, then the other grips of its voicing
  // (a four-finger grip has no finger to spare, so the fuller one may sit elsewhere), nearest first, four at most
  const reach = REACH + (stretch ? 1 : 0);
  const fits = (ns) => spanOf(ns) <= reach && fingersOf([...ns].sort((a, b) => b.string - a.string)) <= 4;
  const fuller = (base, baseTag) => {
    const used = new Set(base.map((x) => x.string));
    const fr = base.map((x) => x.fret).filter((f) => f > 0), lo = fr.length ? Math.min(...fr) : 0, hi = fr.length ? Math.max(...fr) : 0;
    const mid = (lo + hi) / 2, has = new Set(base.map((x) => mod12(x.midi)));
    const pick = (s, ns) => {   // the chord tone on string s nearest the box that keeps the grip playable
      const cands = [];
      for (let f = Math.max(0, lo - 1); f <= Math.min(nfrets, hi + 1); f++) if (has.has(mod12(opens[s] + f))) cands.push(f);   // a doubling: a tone it already sounds
      cands.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
      for (const f of cands) { const x = at(s, f, { added: true }); if (fits([...ns, x])) return x; }
      return null;
    };
    const free = [6, 5, 4, 3, 2, 1].filter((s) => !used.has(s)), vs = [];
    const every = [...base];
    for (const s of free) { const x = pick(s, every); if (x) every.push(x); }
    if (every.length > base.length + 1) vs.push(every);
    for (const s of free) { const x = pick(s, base); if (x) vs.push([...base, x]); }
    const say = (ns) => { const ex = ns.filter((x) => x.added).sort((a, b) => b.string - a.string);
      const names = [...new Set(ex.map((x) => toneName(ch, mod12(x.midi))))];
      const said = names.length === 1 ? `${names[0]} on string${ex.length > 1 ? "s" : ""} ${ex.map((x) => x.string).join(" and ")}`
        : ex.map((x) => `${toneName(ch, mod12(x.midi))} on string ${x.string}`).join(", ").replace(/, ([^,]*)$/, " and $1");
      return `${baseTag} + ${said}`; };
    return vs.map((v) => ({ tag: say(v), notes: v }));
  };
  const bases = [];
  if (nowN && nowN.length <= 5) bases.push({ notes: nowN, tag: here ? famName(here.family) : "this one", mine: true });
  for (const o of out.filter((o) => o.cat === "Positions" || o.cat === "String sets").sort((a, b) => moves(a.notes) - moves(b.notes)))
    if (!nowN || keyOf(o.notes) !== keyOf(nowN)) bases.push({ notes: o.notes.map((x) => at(x.string, x.fret)), tag: `${famName(fam)} on ${o.set.join("-")}` });
  const full4 = [];
  for (const b of bases) { for (const v of fuller(b.notes, b.tag)) if (full4.length < 4) full4.push(v); if (full4.length >= 4) break; }
  for (const v of full4) add("Fuller", v.tag, v.notes);

  // KEEP: the one the player had stays in the list, in its own kind
  if (keep && keep.length && !out.some((o) => keyOf(o.notes) === keyOf(keep))) {
    const g = all.find((x) => keyOf(x.notes) === keyOf(keep)), kn = keep.map((x) => at(x.string, x.fret));
    const okNotes = kn.every((x) => tones.includes(mod12(x.midi))) && new Set(kn.map((x) => x.string)).size === kn.length && spanOf(kn) <= REACH + 1;
    if (g && g.family === fam && setOf(g) !== set) add("String sets", `strings ${setOf(g)} · ${bassOf(ch, g.notes)}`, g.notes, { family: fam, set: g.set });
    else if (g) add("Voicings", `${famName(g.family)} · strings ${setOf(g)}`, g.notes);
    else if (okNotes) add("Voicings", "your own grip", kn);
  }
  // one option per set of notes: the first keeps it and names the others
  const seen = new Map(), options = [];
  for (const o of out) {
    const k = keyOf(o.notes);
    if (seen.has(k)) { const first = seen.get(k), nm = o.cat === "Fuller" ? `${o.tag.split(" · ")[0]}, doubled` : o.tag.split(" · ")[0]; if (!first.also.includes(nm) && !first.tag.startsWith(nm)) first.also.push(nm); continue; }
    o.also = []; o.bass = bassOf(ch, o.notes); o.moves = moves(o.notes); o.mean = meanOf(o.notes);
    if (nowN && k === keyOf(nowN)) o.now = true;
    seen.set(k, o); options.push(o);
  }
  // the smoothest: the fewest half steps from the chord before, voice for voice (same count of notes)
  if (beforeN) {
    const from = [...beforeN].sort((a, b) => a.midi - b.midi);
    const travel = (o) => [...o.notes].sort((a, b) => a.midi - b.midi).reduce((t, x, i) => t + Math.abs(x.midi - from[i].midi), 0);
    const same = options.filter((o) => o.notes.length === from.length && !o.now);
    if (same.length) { const best = same.sort((a, b) => travel(a) - travel(b) || a.moves - b.moves)[0]; best.smoothest = true; best.travel = travel(best); }
  }
  // THE ASSERTIONS (golden rule 1): every option is the chord's own notes, one to a string, inside the reach and the neck
  const fifth = mod12(ch.root.pc + 7);
  for (const o of options) {
    const pcs = o.notes.map((x) => mod12(x.midi));
    if (pcs.some((p) => !tones.includes(p))) throw new Error(`positions: ${o.tag} sounds a note outside ${ch.symbol}`);
    if (new Set(o.notes.map((x) => x.string)).size !== o.notes.length) throw new Error(`positions: ${o.tag} puts two notes on one string`);
    if (o.notes.some((x) => x.fret < 0 || x.fret > nfrets)) throw new Error(`positions: ${o.tag} leaves the neck`);
    if (spanOf(o.notes) > REACH + 1) throw new Error(`positions: ${o.tag} spans ${spanOf(o.notes)} frets`);
    const need = tones.filter((p) => p !== fifth && !(n >= 5 && o.tag.startsWith("neo")));
    if (o.cat !== "Fuller" && need.length <= 4 && need.some((p) => !pcs.includes(p)) && !o.tag.startsWith("shell") && n <= 4)
      throw new Error(`positions: ${o.tag} leaves out a tone of ${ch.symbol} that is not its fifth`);
  }
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, options.filter((o) => o.cat === c).length]));
  return { symbol: ch.symbol, options, counts, from: beforeN ? "before" : nowN ? "now" : null, family: fam, set };
}

/* ---------------- load-time assertions ---------------- */
{
  const fail = (m) => { throw new Error(`positions self-test: ${m}`); };
  // Dm7 after Fmaj7 (drop 2, strings 4-3-2-1, fifth fret up): the mockup's case
  const fm = placementsOf("Fmaj7", { sets: [[4, 3, 2, 1]] }).filter((g) => g.family === "drop2" && Math.min(...g.notes.map((x) => x.fret)) >= 5)[0];
  if (!fm) fail("no Fmaj7 drop 2 on 4-3-2-1 at the fifth fret");
  const dmAll = placementsOf("Dm7", { sets: [[4, 3, 2, 1]] }).filter((g) => g.family === "drop2");
  const dmNow = dmAll.sort((a, b) => Math.abs(meanOf(a.notes) - meanOf(fm.notes)) - Math.abs(meanOf(b.notes) - meanOf(fm.notes)))[0];
  const p = positionsFor("Dm7", { now: dmNow.notes, before: fm.notes });
  if (p.family !== "drop2" || p.set !== "4-3-2-1") fail(`Dm7's own grip read as ${p.family} on ${p.set}`);
  if (p.counts.Positions < 4) fail(`Dm7 drop 2 on 4-3-2-1 has ${p.counts.Positions} positions`);
  if (p.options.filter((o) => o.now).length !== 1 || p.options.find((o) => o.now).cat !== "Positions") fail("the chord now is not marked once");
  if (!p.counts["String sets"] || !p.counts.Voicings || !p.counts.Fuller) fail(`Dm7 counts ${JSON.stringify(p.counts)}`);
  if (p.options.filter((o) => o.smoothest).length !== 1) fail("no single smoothest option");
  const up = p.options.filter((o) => o.cat === "Positions").map((o) => o.mean);
  if (up.some((m, i) => i && m < up[i - 1])) fail("Positions are not up the neck");
  for (const o of p.options.filter((o) => o.cat === "Fuller")) {
    if (!o.notes.some((x) => x.added) || o.notes.filter((x) => !x.added).length !== 4) fail(`${o.tag} is not the chord now plus doubled notes`);
    if (o.notes.filter((x) => x.added).some((x) => !["R", "b3", "5", "b7"].includes(toneName(parseChord("Dm7"), mod12(x.midi))))) fail(`${o.tag} doubles a non-tone`);
  }
  if (new Set(p.options.map((o) => keyOf(o.notes))).size !== p.options.length) fail("an option is shown twice");
  // a triad: its CAGED forms are among the voicings; C after nothing (no distance reference)
  const c = positionsFor("C", { now: null });
  if (c.from !== null || c.options.some((o) => o.moves !== 0)) fail("a chord with nothing before it measured a distance");
  if (!c.options.some((o) => /^[CAGED] form$/.test(o.tag) || o.also.some((a) => /^[CAGED] form$/.test(a)))) fail("C offers no CAGED form");
  if (!c.options.some((o) => o.tag === "open chord")) fail("C offers no open chord");
  // a five-tone chord: no grips (grips are three or four tones), still shapes, and no throw
  const nine = positionsFor("C9", { now: null });
  if (nine.counts.Positions !== 0 || !nine.options.length) fail(`C9 counts ${JSON.stringify(nine.counts)}`);
  // names
  if (bassOf(parseChord("Dm7"), [{ midi: 50 + 3, string: 4, fret: 3 }]) !== "3rd in the bass") fail("F under Dm7 is not read as its 3rd");
}
