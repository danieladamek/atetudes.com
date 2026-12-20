/* song-forms.mjs — THE SONG-FORM CATALOG (Daniel 2026-12-20, the song-forms plan, approved with its four rulings).
 *
 * A catalog entry is a CHORD CHART and its form: numerals in bars, never a melody or a lyric (ruling 3). The numerals are
 * written once, against the major scale of the tonic with accidentals (♭III, ♭VI, ♯iv°7), and resolved in any key through
 * chart-link's resolveRomans (chord.mjs's resolveRoman), so no chart is ever typed twelve times.
 *
 * THE TITLE RULE (rulings 1 and 2). An entry carries a song's real title only when the song is in the US public domain:
 * published no later than PD_CUTOFF (the year 96 years before this one; works enter on January 1). Such an entry names
 * its year and its source. A traditional song names `traditional`. Every other entry is a FORM, named by what it is
 * (a twelve-bar blues, a backdoor cadence), never by a song. A later standard would come in under an invented name with
 * `invented: true`, and the original title appears nowhere: not here, not on the page, not in a test. All of it is
 * asserted at load.
 *
 * The bars: `|` between bars, spaces between the chords of a bar (one to four). `sections` are written once and played
 * in `order`; `length` is the form's bar count, asserted, so a dropped bar is caught here rather than heard.
 *
 * Pure: no DOM. Load-time assertions at the foot (golden rule 1).
 */
import { resolveRomans, resolvePreset, FORMS } from "./chart-link.mjs";
import { parseRoman, parseChord } from "./chord.mjs";
import { keysHolding } from "./key-finder.mjs";

/** the last publication year in the US public domain on a given date: works enter on January 1, 95 years on */
export const pdCutoff = (date = new Date()) => date.getUTCFullYear() - 96;
export const PD_CUTOFF = pdCutoff();

export const GROUPS = [
  { id: "cadence", name: "Cadences and turnarounds" },
  { id: "jazz", name: "Jazz forms" },
  { id: "standard", name: "Standards (public domain)" },
  { id: "traditional", name: "Traditional songs" },
  { id: "rock", name: "Rock and pop forms" },
  { id: "soul", name: "Soul and neo-soul" },
];

const A_RHYTHM = "Imaj7 VI7 | ii7 V7 | iii7 VI7 | ii7 V7 | v7 I7 | IV7 #iv°7 | iii7 VI7 | ii7 V7";
const A2_RHYTHM = "Imaj7 VI7 | ii7 V7 | iii7 VI7 | ii7 V7 | v7 I7 | IV7 #iv°7 | ii7 V7 | Imaj7";
const B_RHYTHM = "III7 | III7 | VI7 | VI7 | II7 | II7 | V7 | V7";

export const SONGS = [
  // cadences and turnarounds: the pieces a bar is filled with
  { id: "cad-ii-V-I", group: "cadence", name: "ii–V–I", tonic: "C", scale: "major", length: 4, sections: { A: "ii7 | V7 | Imaj7 | Imaj7" } },
  { id: "cad-minor-ii-V-i", group: "cadence", name: "Minor ii–V–i", tonic: "C", scale: "harm", length: 4, sections: { A: "iiø7 | V7 | i7 | i7" } },
  { id: "cad-I-vi-ii-V", group: "cadence", name: "I–vi–ii–V turnaround", tonic: "C", scale: "major", length: 2, sections: { A: "Imaj7 vi7 | ii7 V7" } },
  { id: "cad-iii-VI-ii-V", group: "cadence", name: "iii–VI–ii–V turnaround", tonic: "C", scale: "major", length: 3, sections: { A: "iii7 VI7 | ii7 V7 | Imaj7" } },
  { id: "cad-tritone", group: "cadence", name: "Tritone substitution (ii–♭II–I)", tonic: "C", scale: "major", length: 3, sections: { A: "ii7 | bII7 | Imaj7" } },
  { id: "cad-backdoor", group: "cadence", name: "Backdoor ii–V (iv–♭VII–I)", tonic: "C", scale: "major", length: 3, sections: { A: "iv7 | bVII7 | Imaj7" } },
  { id: "cad-descending", group: "cadence", name: "Descending ii–Vs into I", tonic: "C", scale: "major", length: 4, sections: { A: "iii7 VI7 | biii7 bVI7 | ii7 V7 | Imaj7" } },
  { id: "cad-chromatic", group: "cadence", name: "Chromatic descent from iii", tonic: "C", scale: "major", length: 5, sections: { A: "iii7 | biii7 | ii7 | bII7 | Imaj7" } },
  { id: "cad-flat-turn", group: "cadence", name: "I–♭III–♭VI–♭II turnaround", tonic: "C", scale: "major", length: 3, sections: { A: "Imaj7 bIIImaj7 | bVImaj7 bIImaj7 | Imaj7" } },
  { id: "cad-coltrane", group: "cadence", name: "Coltrane changes into I", tonic: "C", scale: "major", length: 4, sections: { A: "ii7 bIII7 | bVImaj7 VII7 | IIImaj7 V7 | Imaj7" } },
  // jazz forms
  { id: "blues-12", group: "jazz", name: "Twelve-bar blues", tonic: "F", scale: "major", length: 12, sections: { A: "I7 | IV7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 | V7" } },
  { id: "blues-jazz", group: "jazz", name: "Jazz blues", tonic: "F", scale: "major", length: 12, sections: { A: "I7 | IV7 | I7 | v7 I7 | IV7 | #iv°7 | I7 | VI7 | ii7 | V7 | I7 VI7 | ii7 V7" } },
  { id: "blues-minor", group: "jazz", name: "Minor blues", tonic: "C", scale: "harm", length: 12, sections: { A: "i7 | i7 | i7 | i7 | iv7 | iv7 | i7 | i7 | bVI7 | V7 | i7 | V7" } },
  { id: "blues-bebop", group: "jazz", name: "Bebop blues (descending ii–Vs)", tonic: "F", scale: "major", length: 12, sections: { A: "Imaj7 | viiø7 III7 | vi7 II7 | v7 I7 | IV7 | iv7 bVII7 | iii7 VI7 | biii7 bVI7 | ii7 | V7 | I7 VI7 | ii7 V7" } },
  { id: "rhythm-changes", group: "jazz", name: "Rhythm changes (AABA, 32 bars)", tonic: "Bb", scale: "major", length: 32, sections: { A: A_RHYTHM, A2: A2_RHYTHM, B: B_RHYTHM }, order: ["A", "A2", "B", "A2"] },
  { id: "rhythm-a", group: "jazz", name: "Rhythm changes, the A section", tonic: "Bb", scale: "major", length: 8, sections: { A: A_RHYTHM } },
  // standards in the public domain, under their real titles: the changes a jam session plays
  { id: "i-got-rhythm", group: "standard", name: "I Got Rhythm", year: 1930, source: "George and Ira Gershwin, Girl Crazy (1930); the session changes, as rhythm changes", tonic: "Bb", scale: "major", length: 32, sections: { A: A_RHYTHM, A2: A2_RHYTHM, B: B_RHYTHM }, order: ["A", "A2", "B", "A2"] },
  // traditional songs
  { id: "saints", group: "traditional", traditional: true, name: "When the Saints Go Marching In", tonic: "F", scale: "major", length: 16, sections: { A: "I | I | I | I | I | I | V | V | I | I | IV | IV | I | V | I | I" } },
  { id: "amazing-grace", group: "traditional", traditional: true, name: "Amazing Grace", tonic: "G", scale: "major", length: 16, sections: { A: "I | I | IV | I | I | I | V | V | I | I | IV | I | I | V | I | I" } },
  { id: "rising-sun", group: "traditional", traditional: true, name: "House of the Rising Sun", tonic: "A", scale: "harm", length: 8, sections: { A: "i bIII | IV bVI | i bIII | V | i bIII | IV bVI | i V | i V" } },
  // rock and pop forms
  { id: "rock-I-IV-V", group: "rock", name: "Three-chord rock (I–IV–V)", tonic: "G", scale: "major", length: 4, sections: { A: "I | IV | I | V" } },
  { id: "rock-12", group: "rock", name: "Twelve-bar rock and roll", tonic: "A", scale: "major", length: 12, sections: { A: "I | I | I | I | IV | IV | I | I | V | IV | I | V" } },
  { id: "pop-50s", group: "rock", name: "The '50s progression (I–vi–IV–V)", tonic: "C", scale: "major", length: 4, sections: { A: "I | vi | IV | V" } },
  { id: "pop-four", group: "rock", name: "Four-chord pop (I–V–vi–IV)", tonic: "C", scale: "major", length: 4, sections: { A: "I | V | vi | IV" } },
  { id: "andalusian", group: "rock", name: "Andalusian cadence (i–♭VII–♭VI–V)", tonic: "A", scale: "harm", length: 4, sections: { A: "i | bVII | bVI | V" } },
  // soul
  { id: "soul-IV-iii-vi", group: "soul", name: "Neo-soul vamp (IVmaj7–iii7–vi7)", tonic: "C", scale: "major", length: 4, sections: { A: "IVmaj7 | iii7 | vi7 | vi7" } },
  { id: "soul-dorian", group: "soul", name: "Minor soul vamp (i7–IV7)", tonic: "A", scale: "harm", length: 2, sections: { A: "i7 | IV7" } },
];

/** an entry's bars, played in order: [[roman, …], …] */
export function barsOf(song) {
  const order = song.order || Object.keys(song.sections);
  return order.flatMap((name) => {
    const text = song.sections[name];
    if (typeof text !== "string") throw new Error(`song-forms: ${song.id} plays a section ${name} it does not have`);
    return text.split("|").map((b) => b.trim().split(/\s+/).filter(Boolean));
  });
}

/**
 * songChart(id, tonic, chords) → [{ symbol, roman, key, join, bar }]: the entry resolved in a key (its own by default).
 * `join` marks a chord that shares the bar of the chord before (Substitute Teacher's bars); `chords` is "sevenths" (as
 * written), "triads" (the seventh left off) or "shells" (as written; the board places the shell).
 */
export function songChart(id, tonic = null, chords = "sevenths", level = 0) {
  const song = SONGS.find((s) => s.id === id);
  if (!song) throw new Error(`song-forms: no entry "${id}"`);
  return barsChart(barsOf(song), song.scale, tonic || song.tonic, chords, level);
}
/** a short form (chart-link's FORMS: one chord to a bar) as a chart at a reharmonization level; level 0 is resolvePreset's */
export function formChart(form, tonic, chords = "sevenths", level = 0) {
  return barsChart(form.romans.map((r) => [r]), form.scale, tonic, chords, level);
}
/** bars of numerals, reharmonized to `level` (reharmBars), resolved in a key and heard toward their targets; a chord the
 * reharmonization put there carries `why` */
function barsChart(romanBars, scale, tonic, chords, level) {
  const bars = reharmBars(romanBars, level), romans = bars.flat().map((x) => x.roman);
  const read = resolveRomans({ scale, read: "major", romans }, tonic, chords);
  let k = 0;
  const out = bars.flatMap((b, bar) => b.map((x, j) => {
    const r = read[k++];
    if (!x.why) return { ...r, join: j > 0, bar };
    const sym = plainRoot(r.symbol), key = sym === r.symbol ? r.key : keysHolding(sym).find((kk) => kk.kind === "seven" && kk.scale === "major") || null;
    return { ...r, symbol: sym, key, join: j > 0, bar, why: x.why };
  }));
  return heardToward(out, scale);
}

/**
 * THE KEY A CHORD IS HEARD IN, off the home key (the tonicization rule): a chord the home key does not hold is heard in
 * the key it leads into, read backwards from the end — a dominant seventh is V7 of the key a fourth above its root (minor
 * there when the chord it resolves to is minor), and a minor seventh or half-diminished chord that goes to that dominant
 * is ii of the same key, a major seventh its own dominant led to is Imaj7 there, and a diminished seventh is vii°7 of the minor key a half step above its root. Anything else keeps resolveRomans' reading. A chord the home key holds is never moved.
 */
const mod12 = (n) => ((n % 12) + 12) % 12;
function heardToward(list, homeScale) {
  const home = list.length ? list[list.length - 1].key : null;
  const inHome = (x) => x.key && home && x.key.tonic === home.tonic && x.key.scale === home.scale;
  const keyAt = (sym, tonicPc, scale) => keysHolding(sym).find((k) => k.kind === "seven" && mod12(parseChord(k.tonic).root.pc) === tonicPc && k.scale === scale) || null;
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i], ch = parseChord(x.symbol), nx = list[i + 1] ? parseChord(list[i + 1].symbol) : null;
    if (inHome(x)) continue;
    const q = ch.symbol.slice(ch.root.name.length);
    if (q === "7" || q === "9") {
      const t = mod12(ch.root.pc + 5), minor = nx && mod12(nx.root.pc) === t && /^m(?!aj)/.test(nx.symbol.slice(nx.root.name.length));
      const kk = keyAt(x.symbol, t, minor ? "harm" : "major");
      if (kk) x.key = kk;
    } else if (q === "maj7" && i > 0 && parseChord(list[i - 1].symbol).symbol.endsWith("7") && mod12(parseChord(list[i - 1].symbol).root.pc - ch.root.pc) === 7) {
      const kk = keyAt(x.symbol, ch.root.pc, "major");   // a major seventh its own dominant led to: Imaj7, a key of its own
      if (kk) x.key = kk;
    } else if (q === "dim7") {   // a diminished seventh leads up a half step: vii°7 of the (harmonic) minor key there
      const kk = keyAt(x.symbol, mod12(ch.root.pc + 1), "harm");
      if (kk) x.key = kk;
    } else if ((q === "m7" || q === "m7b5") && nx && mod12(nx.root.pc - ch.root.pc) === 5 && list[i + 1].key) {
      const kk = keyAt(x.symbol, mod12(parseChord(list[i + 1].key.tonic).root.pc), list[i + 1].key.scale);
      if (kk) x.key = kk;
    }
  }
  return list;
}

/** the number of tones in each chord of an entry, as written: 3 for a chart of triads, 4 for sevenths */
export const arityOf = (id, tonic = null) => Math.max(...songChart(id, tonic).map((x) => new Set(parseChord(x.symbol).pcs.map((p) => ((p % 12) + 12) % 12)).size));

/* ---------------- THE BAR FILLS (v1.14, plan "Fill this bar") ---------------- */
/**
 * A bar filled with two or four chords leading into its TARGET, the chord after it. Each fill is a named cadence written
 * once as numerals against the target as I (its major ladder; a minor target takes the minor ii–V, iiø7 and iiiø7, and no backdoor),
 * resolved by resolveRomans and heard toward the target by the tonicization rule above. A root spelled F♭, C♭, E♯ or B♯
 * (a tritone sub in a flat key) is written as players write it: E, B, F, C.
 */
export const FILLS = [
  { id: "ii-V", n: 2, name: "the ii–V into it", romans: ["ii7", "V7"] },
  { id: "ii-subV", n: 2, name: "ii, then the tritone sub", romans: ["ii7", "bII7"] },
  { id: "sub-ii-V", n: 2, name: "the tritone sub's own ii–V", romans: ["bvi7", "bII7"] },
  { id: "backdoor", n: 2, name: "the backdoor ii–V", romans: ["iv7", "bVII7"], major: true },
  { id: "ii-V-of-ii", n: 4, name: "the ii–V of ii, then the ii–V", romans: ["iii7", "VI7", "ii7", "V7"] },
  { id: "half-step", n: 4, name: "ii–Vs falling a half step", romans: ["biii7", "bVI7", "ii7", "V7"] },
  { id: "subs-falling", n: 4, name: "each V as its tritone sub, falling by half steps", romans: ["iii7", "bIII7", "ii7", "bII7"] },
  { id: "flat-turnaround", n: 4, name: "the I–♭III–♭VI–♭II turnaround", romans: ["Imaj7", "bIII7", "bVI7", "bII7"], major: true },
];
const PLAIN = { Fb: "E", Cb: "B", "E#": "F", "B#": "C" };
const plainRoot = (sym) => sym.replace(/^([A-G](?:bb|##|b|#)?)/, (r) => PLAIN[r] || r);
/** fillsToward({ symbol, key }, n) → [{ id, name, romans, chords: [{ symbol, key }] }] for the fills of n chords */
export function fillsToward(target, n) {
  const t = parseChord(target.symbol), q = t.symbol.slice(t.root.name.length), minor = /^m(?!aj)/.test(q);
  const out = [];
  for (const f of FILLS) {
    if (f.n !== n || (minor && f.major)) continue;
    const romans = f.romans.map((r) => (minor && (r === "ii7" || r === "iii7") ? r.replace("7", "ø7") : r));
    const read = resolveRomans({ scale: "major", read: "major", romans }, t.root.name, "sevenths");
    // a chord the target's key holds is heard there (its home key, or the target's own major or harmonic minor when it
    // has none) unless the tonicization rule hears it toward a chord of its own; else resolveRomans' reading stands
    const home = target.key || { tonic: t.root.name, scale: minor ? "harm" : "major" };
    const homeOf = (sym) => keysHolding(sym).find((k) => k.kind === "seven" && mod12(parseChord(k.tonic).root.pc) === mod12(parseChord(home.tonic).root.pc) && k.scale === home.scale) || null;
    const list = read.map((x) => { const sym = plainRoot(x.symbol); return { symbol: sym, key: homeOf(sym) || (sym === x.symbol ? x.key : null) }; })
      .concat([{ symbol: t.symbol, key: homeOf(t.symbol) || target.key || null }]);
    heardToward(list);
    out.push({ id: f.id, name: f.name, romans, chords: list.slice(0, -1) });
  }
  return out;
}

/**
 * spanSubs(symbols, target) → [{ id, name, keep, chords: [{ symbol, key }] }]
 * SUBSTITUTE A SPAN (v1.15, plan "Substitute this span"): options that start and land where the span does. The span's
 * last two or four chords give way to a bar fill of the same count into the span's target (the chord after it); the
 * chords before them stay (keep). An option the span already is is not offered.
 */
export function spanSubs(symbols, target) {
  const out = [], n = symbols.length, have = symbols.join(" ");
  for (const m of [4, 2]) {
    if (n < m) continue;
    for (const f of fillsToward(target, m)) {
      const keep = n - m, next = [...symbols.slice(0, keep), ...f.chords.map((x) => x.symbol)].join(" ");
      if (next !== have && !out.some((o) => o.chords.map((x) => x.symbol).join(" ") === f.chords.map((x) => x.symbol).join(" ") && o.keep === keep))
        out.push({ id: f.id, name: f.name, keep, chords: f.chords });
    }
  }
  return out;
}

/**
 * simplifySpan(symbols, next) → [{ id, name, keep: [indices] }]
 * SIMPLIFY A SPAN (plan "Simplify this span": "collapse a span back to its centres", a ii–V–I becomes V–I, then just I):
 * first each ii goes (a minor seventh or half-diminished chord whose next chord is a dominant a fourth up), then each
 * dominant that resolves (to the chord a fourth up or a half step down, the next in the span or the chord after it).
 * Each level is offered only when it leaves fewer chords than the one before, and never none: the first chord stays.
 */
export function simplifySpan(symbols, next = null) {
  const P = symbols.map((x) => parseChord(x)), N = next ? parseChord(next) : null;
  const q = (c) => c.symbol.slice(c.root.name.length);
  const after = (i, live) => { for (let j = i + 1; j < P.length; j++) if (live.includes(j)) return P[j]; return N; };
  const dom = (c) => /^(7|9|13)(b9|#9|#11|b13)?$/.test(q(c));
  const isII = (i, live) => { const a = after(i, live); return /^(m7|m7b5|m9)$/.test(q(P[i])) && a && dom(a) && mod12(a.root.pc - P[i].root.pc) === 5; };
  const isV = (i, live) => { const a = after(i, live); return dom(P[i]) && a && [5, 11].includes(mod12(a.root.pc - P[i].root.pc)); };
  const out = [];
  let live = P.map((_, i) => i);
  const l1 = live.filter((i) => !isII(i, live));
  if (l1.length < live.length) { out.push({ id: "no-ii", name: "without the ii chords", keep: l1.length ? l1 : [0] }); live = l1.length ? l1 : [0]; }
  const l2 = live.filter((i) => !isV(i, live));
  if (l2.length < live.length) out.push({ id: "centres", name: "the chords it resolves to", keep: l2.length ? l2 : [live[0]] });
  return out;
}

/* ---------------- REHARMONIZE (v1.18, the preset explorer's Advanced mode; Daniel 2026-12-20) ----------------
 * Five levels, each a named rule on the numerals, applied in order to the form as written; every chord a rule adds or
 * changes says which rule put it there (`why`). The rules read the numerals as offsets from the tonic (the major scale's
 * steps, with accidentals) and write their chords back as numerals, so the key is chosen after, as for any form. A rule
 * decides on the chart the level before it left, never on its own output, so nothing cascades within a level. The form
 * repeats: the last bar leads into the first. */
export const REHARM_LEVELS = [
  { level: 0, name: "As written", say: "the form as players learn it" },
  { level: 1, name: "+ ii–Vs", say: "a bar that holds the chord before it becomes the ii–V into the next bar's chord, and a dominant on its own gets its ii" },
  { level: 2, name: "+ tritone subs", say: "the V of every ii–V that resolves down a fifth trades places with its tritone sub" },
  { level: 3, name: "+ ii–Vs of ii–Vs", say: "a bar on one chord before a ii hands over, halfway, to that ii's own V" },
  { level: 4, name: "Everything", say: "each ii before a tritone sub becomes the sub's own ii (♭vi7), so both chords fall by half steps" },
];
const MAJ_STEPS = [0, 2, 4, 5, 7, 9, 11];
const OFF_NUM = ["I", "bII", "II", "bIII", "III", "IV", "bV", "V", "bVI", "VI", "bVII", "VII"];
/** a numeral as { off, kind }: kind dom (V7), min (ii7), hd (iiø7) or other */
const readNum = (roman) => {
  const p = parseRoman(roman);
  if (!p) throw new Error(`song-forms: "${roman}" is not a numeral`);
  const kind = p.halfDim ? "hd" : p.caseQuality === "maj" && p.seventh === "7" ? "dom" : p.caseQuality === "min" && p.seventh === "7" ? "min" : "other";
  return { off: mod12(MAJ_STEPS[p.degree] + p.accidental), kind, minor: p.caseQuality === "min" || p.caseQuality === "dim" };
};
/** a chord written back as a numeral against the major scale: flats for the steps between (♭II, ♭VI) */
const writeNum = (off, kind) => {
  const n = OFF_NUM[mod12(off)];
  return kind === "dom" ? n + "7" : kind === "hd" ? n.toLowerCase() + "ø7" : n.toLowerCase() + "7";
};
/** reharmBars([[roman, …], …], level) → [[{ roman, why }], …] */
export function reharmBars(romanBars, level = 0) {
  let bars = romanBars.map((b) => b.map((x) => (typeof x === "string" ? { roman: x, why: null } : x)));
  const N = (x) => ({ ...readNum(x.roman), ...x });
  const iiOf = (t, why) => ({ roman: writeNum(t.off + 2, t.minor ? "hd" : "min"), why });
  const VOf = (t, why) => ({ roman: writeNum(t.off + 7, "dom"), why });
  const flat = (bs) => bs.flatMap((b, bi) => b.map((x, j) => ({ ...N(x), bi, j })));
  const isIIof = (p, c) => p && (p.kind === "min" || p.kind === "hd") && mod12(c.off - p.off) === 5;
  if (level >= 1) {   // + ii–Vs
    const src = bars, n = src.length;
    bars = src.map((b, i) => {
      if (b.length !== 1) return b;
      const it = N(b[0]), nx = N(src[(i + 1) % n][0]), pv = i > 0 ? N(src[i - 1][src[i - 1].length - 1]) : null;
      if (nx.roman === it.roman) return b;
      const intoNext = `the ii–V into ${nx.roman}`;
      if (pv && pv.roman === it.roman) {   // a held bar
        if (it.kind === "dom" && mod12(it.off - nx.off) === 7) return [iiOf(nx, `the ii of ${it.roman}`), b[0]];
        return [iiOf(nx, intoNext), VOf(nx, intoNext)];
      }
      if (it.kind === "dom" && it.off !== 0 && mod12(nx.off - it.off) === 5 && !isIIof(pv, it)) return [iiOf(nx, `the ii of ${it.roman}`), b[0]];
      return b;
    });
  }
  if (level >= 2) {   // + tritone subs
    const f = flat(bars), L = f.length;
    const out = bars.map((b) => b.slice());
    f.forEach((c, k) => {
      const p = k > 0 ? f[k - 1] : f[L - 1], nx = f[(k + 1) % L];
      if (c.kind === "dom" && mod12(nx.off - c.off) === 5 && isIIof(p, c)) out[c.bi][c.j] = { roman: writeNum(c.off + 6, "dom"), why: `the tritone sub for ${c.roman}` };
    });
    bars = out;
  }
  if (level >= 3) {   // + ii–Vs of ii–Vs
    const f = flat(bars), L = f.length, out = bars.map((b) => b.slice());
    f.forEach((c, k) => {
      const nx = f[(k + 1) % L];
      const leads = (c.kind === "min" || c.kind === "hd") && nx.kind === "dom" && [5, 11].includes(mod12(nx.off - c.off));
      if (!leads || c.j !== 0) return;
      const pb = (c.bi - 1 + bars.length) % bars.length;
      if (pb === c.bi || bars[pb].length !== 1) return;
      const P = N(bars[pb][0]);
      if (P.off === c.off || (P.kind === "dom" && mod12(P.off - c.off) === 7)) return;
      out[pb] = [bars[pb][0], { roman: writeNum(c.off + 7, "dom"), why: `the V of ${c.roman}` }];
    });
    bars = out;
  }
  if (level >= 4) {   // everything: the sub's own ii
    const f = flat(bars), L = f.length, out = bars.map((b) => b.slice());
    f.forEach((c, k) => {
      const nx = f[(k + 1) % L], pv = f[(k - 1 + L) % L];
      if (!((c.kind === "min" || c.kind === "hd") && nx.kind === "dom" && nx.why && mod12(nx.off - c.off) === 11)) return;
      const ii = writeNum(c.off + 6, "min");
      out[c.bi][c.j] = { roman: ii, why: `the tritone sub's own ii, for ${c.roman}` };
      // the V that level 3 put before the old ii now leads into the new one: it moves with it, a half step above
      if (pv.why && pv.why.startsWith("the V of") && mod12(pv.off - c.off) === 7) out[pv.bi][pv.j] = { roman: writeNum(c.off + 1, "dom"), why: `the V of ${ii}` };
    });
    bars = out;
  }
  return bars;
}

/* ---------------- PLAYER STYLES (v1.19, Daniel 2026-12-20: "once the basic framework is there we can have fun adding
 * style as we go") ----------------
 * A style is a set of named rules on the numerals, like the levels above, applied to the form as written. Each rule's
 * words are shown with it, and every chord a rule writes names the rule. A style needs phrases: it applies to forms of
 * eight bars or more, read in four-bar phrases.
 *
 * CHARLIE PARKER (the Bird blues, his own reharmonization of the twelve-bar blues, is the worked case, asserted below):
 *   P1 the opening tonic is a major seventh, not a dominant
 *   P2 back-cycling: in every phrase but the last (and but one that ends a section, which keeps its cadence), the first bar stays and the other three become a chain of ii–Vs, a bar
 *      each, aimed at the next phrase's first chord. Into a major or dominant chord the chain walks the cycle (each ii–V
 *      leads to the next one's ii); into a minor chord it slides down by half steps, ending on the tritone sub's ii–V
 *   P3 the last phrase: a V7 followed by IV7 becomes ii7–V7, a bar on one chord before the last bar takes the next ii's
 *      V in its second half, and the last bar is the ii–V back to the top, unless the form comes home to the tonic there
 *   The ii chords take the key's own quality where the key has one (♭5 on vii), else minor seventh. */
export const STYLES = [
  { id: "parker", name: "Charlie Parker", short: "back-cycled ii–Vs and the chromatic slide, as in his blues",
    rules: [
      "The opening tonic is a major seventh chord, not a dominant.",
      "Back-cycling: in each four-bar phrase but the last, and but one that ends a section, the first bar stays and the other three become ii–Vs, one a bar, aimed at the next phrase's first chord. Into a major or dominant chord they walk the cycle, each ii–V leading to the next one's ii; into a minor chord they slide down by half steps.",
      "The last phrase turns around: V7–IV7 becomes ii7–V7, the bar before the last takes the ii's own V in its second half, and the last bar is the ii–V back to the top, unless the form comes home to the tonic there.",
    ] },
];
const DIATONIC_II = { 2: "min", 4: "min", 9: "min", 11: "hd" };
export function styleBars(romanBars, styleId, scale = "major", sectionEnds = []) {
  if (styleId !== "parker") throw new Error(`song-forms: no style "${styleId}"`);
  const n = romanBars.length;
  if (n < 8 || n % 4) throw new Error("a style reads four-bar phrases: it needs a form of eight bars or more, in fours");
  const src = romanBars.map((b) => b.map((roman) => ({ roman, why: null })));
  const bars = src.map((b) => b.slice());
  const N = (x) => ({ ...readNum(x.roman), ...x });
  const iiAt = (off) => writeNum(off, scale === "major" ? DIATONIC_II[mod12(off)] || "min" : "min");
  const first = (i) => N(bars[i % n][0]);
  // P1
  const o = N(src[0][0]);
  if (scale === "major" && o.off === 0 && o.kind === "dom") bars[0] = [{ roman: "Imaj7", why: "Parker: the opening tonic as a major seventh" }, ...src[0].slice(1)];
  // P3 first: the last phrase's ii7–V7 can change what the phrase before it aims at
  const p = n - 4;
  for (let b = p; b < n - 1; b++) {
    const x = src[b], y = src[b + 1];
    if (x.length === 1 && y.length === 1) {
      const X = N(x[0]), Y = N(y[0]);
      if (X.kind === "dom" && X.off === 7 && Y.kind === "dom" && Y.off === 5) { bars[b] = [{ roman: "ii7", why: "Parker: V7–IV7 becomes ii7–V7" }]; bars[b + 1] = [{ roman: "V7", why: "Parker: V7–IV7 becomes ii7–V7" }]; b++; }
    }
  }
  // P2
  for (let p = 0; p + 4 < n; p += 4) {
    if (sectionEnds.includes(p + 3)) continue;   // a phrase that ends a section keeps its cadence
    const T = first(p + 4);   // read after P1 and P3, so it is the chord the phrase now lands on
    let x = T;
    for (let k = 0; k < 3; k++) {
      const b = p + 3 - k;
      if (!T.minor) {   // the cycle: the ii–V into x, then x becomes that ii
        const ii = iiAt(x.off + 2), why = `Parker: back-cycling, the ii–V into ${x.roman}`;
        bars[b] = [{ roman: ii, why }, { roman: writeNum(x.off + 7, "dom"), why }];
        x = { ...readNum(ii), roman: ii };
      } else {          // the slide: the tritone sub's ii–V, then each ii–V a half step higher
        const why = `Parker: the chromatic slide into ${T.roman}`;
        bars[b] = [{ roman: writeNum(T.off + 1 + k, "min"), why }, { roman: writeNum(T.off + 6 + k, "dom"), why }];
      }
    }
  }
  const top = first(0), ii = iiAt(top.off + 2), why = "Parker: the turnaround, the ii–V back to the top";
  const end = N(src[n - 1][0]);
  if (src[n - 1].length === 1 && end.off === top.off && end.kind !== "dom") return unmarked(bars, src);   // a form that comes home to the tonic keeps it
  bars[n - 1] = [{ roman: ii, why }, { roman: writeNum(top.off + 7, "dom"), why }];
  if (bars[n - 2].length === 1) bars[n - 2] = [bars[n - 2][0], { roman: writeNum(readNum(ii).off + 7, "dom"), why: `Parker: the V of ${ii}, into the turnaround` }];
  return unmarked(bars, src);
}
/** a chord a style writes where the form already has it is the form's own: it names no rule */
function unmarked(bars, src) {
  return bars.map((b, i) => b.map((x, j) => (x.why && src[i].length === b.length && readNum(src[i][j].roman).off === readNum(x.roman).off && readNum(src[i][j].roman).kind === readNum(x.roman).kind ? src[i][j] : x)));
}
/** a catalog entry in a player's style, resolved in a key: songChart's shape, each written chord with its rule */
export function styleChart(id, styleId, tonic = null, chords = "sevenths") {
  const song = SONGS.find((s) => s.id === id);
  if (!song) throw new Error(`song-forms: no entry "${id}"`);
  const order = song.order || Object.keys(song.sections);
  const ends = order.map((name) => song.sections[name].split("|").length).map((len, i, a) => a.slice(0, i + 1).reduce((x, y) => x + y, 0) - 1);
  return spellIIs(barsChart(styleBars(barsOf(song), styleId, song.scale, ends), song.scale, tonic || song.tonic, chords, 0));
}
/** a written ii takes the letter a fifth above its V's (C#m7–F#7, never D♭m7–F#7), as players spell a ii–V */
const LETTERS = "CDEFGAB", LETTER_PC = [0, 2, 4, 5, 7, 9, 11], ACC = { "-1": "b", 0: "", 1: "#" };
function spellIIs(list) {
  return list.map((x, i) => {
    const v = list[i + 1];
    if (!x.why || !v) return x;
    const c = parseChord(x.symbol), d = parseChord(v.symbol), q = c.symbol.slice(c.root.name.length);
    if (!/^m(?!aj)/.test(q) || d.symbol.slice(d.root.name.length) !== "7" || mod12(c.root.pc - d.root.pc) !== 7) return x;
    const li = (LETTERS.indexOf(d.root.name[0]) + 4) % 7, a = mod12(c.root.pc - LETTER_PC[li] + 6) - 6;
    if (!(a in ACC)) return x;
    const sym = LETTERS[li] + ACC[a] + q;
    if (sym === x.symbol) return x;
    return { ...x, symbol: sym, key: keysHolding(sym).find((kk) => kk.kind === "seven" && kk.scale === "major") || x.key };
  });
}

/* ---------------- ABOUT EACH PRESET (v1.18, the explorer's details) ----------------
 * Words, not music: where a form comes from and the key players usually call it in. Every catalog entry and short form
 * has one (asserted). The title rule holds here too: no song is named unless it is in the US public domain. */
export const ABOUT = {
  "I-vi-ii-V": { key: "any; C and F are common", from: "the swing-era turnaround", text: "Four chords that walk home by fifths: I to vi, then ii–V back to I. It closes countless swing and bebop tunes and opens rhythm changes. Jazz players practice it in every key." },
  "ii-V-I": { key: "any key", from: "functional harmony, the backbone of jazz", text: "The subdominant ii, the dominant V7 and the tonic I, each root a fifth below the last. Most standards are strings of ii–V–Is moving through keys, so it is the first progression jazz players learn in all twelve." },
  "I-IV-V": { key: "any; E, A, G and D on guitar", from: "folk, gospel, the blues and rock", text: "The three primary chords of a major key. Hymns, folk songs, the blues and early rock and roll are built from them." },
  "I-vi-IV-V": { key: "C and G are common", from: "1950s doo-wop", text: "The \u201cdoo-wop changes\u201d: the tonic, its relative minor, the subdominant and the dominant, a bar each. It ran under a great many 1950s ballads." },
  "minor-ii-V-i": { key: "any; C minor and D minor are common", from: "minor-key jazz harmony", text: "The minor key's cadence: a half-diminished ii, a dominant V7 (from harmonic minor, for its leading tone) and a minor i. It is how standards turn to a minor key." },
  cycle: { key: "any key", from: "Baroque sequences and jazz practice", text: "Every degree of the key, each root a fourth above the last. Baroque composers used the diatonic circle as a sequence; jazz players drill it because it holds every chord of the key and voice-leads smoothly." },
  blues: { key: "F and B\u266d in jazz; E and A in blues and rock", from: "African-American blues, early 1900s", text: "Twelve bars on I, IV and V, all dominant sevenths. It took shape in the American South around the turn of the twentieth century and became the most played form in jazz, R&B and rock." },
  "cad-ii-V-I": { key: "any key", from: "functional harmony", text: "The ii–V–I over four bars, with the I held for two: the shape it takes at the end of a phrase." },
  "cad-minor-ii-V-i": { key: "any; C minor is common", from: "minor-key jazz harmony", text: "The minor ii–V–i over four bars: half-diminished ii, V7, then the minor i held for two." },
  "cad-I-vi-ii-V": { key: "any key", from: "the swing-era turnaround", text: "I–vi–ii–V in two bars, two chords a bar: the turnaround at the end of a chorus that leads back to the top." },
  "cad-iii-VI-ii-V": { key: "any key", from: "jazz turnarounds", text: "iii stands in for I and VI7, a secondary dominant, points at ii: each chord is the dominant or the ii of the next. A common way to dress up I–vi–ii–V." },
  "cad-tritone": { key: "any key", from: "bebop", text: "The V7 swapped for the dominant a tritone away (\u266dII7). The two share their 3rd and 7th, so the guide tones stay put while the bass falls by half steps. Bebop players made it routine." },
  "cad-backdoor": { key: "any key", from: "standards, gospel and soul", text: "iv–\u266dVII7–I: the cadence borrowed from the parallel minor. \u266dVII7 resolves up a whole step to I, a softer arrival than V7–I." },
  "cad-descending": { key: "any key", from: "bebop", text: "ii–Vs falling by half steps (iii–VI, \u266diii–\u266dVI, ii–V) into I: a bebop way to fill the bars before a cadence." },
  "cad-chromatic": { key: "any key", from: "jazz reharmonization", text: "iii, \u266diii, ii, \u266dII, I: a line falling by half steps, each chord leading to the next, the \u266diii and \u266dII standing in for dominants." },
  "cad-flat-turn": { key: "any key", from: "bebop turnarounds", text: "I–\u266dIII–\u266dVI–\u266dII: the turnaround with each dominant a tritone away from the usual one (VI7, II7, V7). It closes many bebop tunes." },
  "cad-coltrane": { key: "any key", from: "John Coltrane, late 1950s", text: "Coltrane's substitution for ii–V–I: dominants carry the key down by major thirds (\u266dVI, III) before landing on I, three key centres a major third apart. Players call them Coltrane changes." },
  "blues-12": { key: "F and B\u266d in jazz; E and A in blues and rock", from: "African-American blues, early 1900s", text: "The plain twelve-bar blues on I7, IV7 and V7: the form every other blues here dresses up." },
  "blues-jazz": { key: "F, also B\u266d", from: "swing and bebop", text: "The twelve-bar blues as swing-era bands reharmonized it: a ii–V into the IV, a passing diminished chord in bar 6, a VI7 into ii, and a turnaround at the end. By the 1940s it was the blues every jazz player expects to be called." },
  "blues-minor": { key: "C minor is common", from: "hard bop and modal jazz", text: "The blues in a minor key on i, iv and a V7 with its \u266dVI7 lead-in. It was a favorite of hard bop and modal players in the late 1950s and 1960s." },
  "blues-bebop": { key: "F", from: "Charlie Parker, 1950s", text: "Parker's blues: the first bars descend in ii–Vs (vii–III, vi–II, v–I) to the IV, and the second half falls by half steps. Players call it the Bird blues." },
  "rhythm-changes": { key: "B\u266d, nearly always", from: "George Gershwin, 1930", text: "The chords of Gershwin's I Got Rhythm in the form jazz players adopted: AABA, 32 bars, the A sections on I–vi–ii–V turnarounds and the bridge a chain of dominants around the cycle (III7, VI7, II7, V7). After the blues it is the most used form in jazz; bebop players wrote dozens of new melodies over it." },
  "rhythm-a": { key: "B\u266d", from: "George Gershwin, 1930", text: "The A section of rhythm changes: I–vi–ii–V turnarounds, a move to IV and back. The eight bars most players practice first." },
  "i-got-rhythm": { key: "B\u266d", from: "George and Ira Gershwin, 1930", text: "From the musical Girl Crazy (1930), in the US public domain since January 1, 2026. Its changes became rhythm changes." },
  saints: { key: "F, also B\u266d and G", from: "traditional, American South", text: "A spiritual that became a New Orleans brass band standard: sixteen bars on I, IV and V." },
  "amazing-grace": { key: "G, also F and D", from: "John Newton's hymn, 1779", text: "Newton's hymn text, sung to the American tune New Britain since the 1830s: sixteen bars on I, IV and V." },
  "rising-sun": { key: "A minor", from: "traditional American folk song", text: "A folk song collected in the 1930s; the chords here are the minor-key arrangement that has been popular since the 1960s, a bass line falling through i, \u266dIII, IV and \u266dVI." },
  "rock-I-IV-V": { key: "G, A, E and D", from: "1950s rock and roll", text: "Rock and roll's three chords, a bar each." },
  "rock-12": { key: "A and E", from: "1950s rock and roll", text: "The twelve-bar blues as 1950s rock and roll played it, usually with plain triads or power chords and a driving shuffle." },
  "pop-50s": { key: "C and G", from: "1950s doo-wop", text: "I–vi–IV–V, the doo-wop changes, a bar each: the sound of the 1950s ballad." },
  "pop-four": { key: "C, G and D", from: "pop since the 1980s", text: "I–V–vi–IV: the four chords under a great many pop songs. Its rotations (vi–IV–I–V, IV–I–V–vi) are just as common." },
  andalusian: { key: "A minor, also E minor", from: "Andalusian flamenco, with roots in the Renaissance", text: "Four chords stepping down from the minor tonic, i–\u266dVII–\u266dVI–V, named for the flamenco of Andalusia in southern Spain. It turns up in rock, pop and film music." },
  "soul-IV-iii-vi": { key: "any; C is common", from: "1990s neo-soul", text: "A major seventh on IV falling to iii7 and vi7, with no dominant to pull it home: the floating vamp of 1990s and 2000s neo-soul." },
  "soul-dorian": { key: "A minor, also D and E minor", from: "funk and soul, 1960s on", text: "i7 to IV7: the Dorian minor vamp of funk and soul (the major IV brings in the Dorian mode's natural 6). It can ride one groove for minutes." },
};

/* ---------------- load-time assertions (golden rule 1) ---------------- */
{
  const fail = (m) => { throw new Error("song-forms: " + m); };
  if (pdCutoff(new Date(Date.UTC(2026, 5, 1))) !== 1930) fail("in 2026 the public domain reaches works published in 1930");
  if (pdCutoff(new Date(Date.UTC(2027, 0, 1))) !== 1931) fail("on January 1, 2027, works published in 1931 enter");
  const ids = new Set(), groups = new Set(GROUPS.map((g) => g.id));
  for (const s of SONGS) {
    if (ids.has(s.id)) fail(`${s.id} is listed twice`);
    ids.add(s.id);
    if (!groups.has(s.group)) fail(`${s.id} is in no group`);
    // THE TITLE RULE: a real title only in the public domain, with its year and source; else a form or an invented name
    if (s.group === "standard") {
      if (!Number.isInteger(s.year) || !s.source) fail(`${s.name} needs its publication year and source`);
      if (s.year > PD_CUTOFF) fail(`${s.name} (${s.year}) is not in the US public domain until January 1, ${s.year + 96}: it needs an invented name`);
    } else if (s.year != null) fail(`${s.id} names a year but is not a public-domain standard`);
    if (s.group === "traditional" && s.traditional !== true) fail(`${s.id} must say it is traditional`);
    const bars = barsOf(s);
    if (bars.length !== s.length) fail(`${s.name} should be ${s.length} bars, its sections make ${bars.length}`);
    for (const b of bars) {
      if (b.length < 1 || b.length > 4) fail(`${s.name} has a bar of ${b.length} chords (one to four)`);
      for (const r of b) if (!parseRoman(r)) fail(`${s.name}: "${r}" is not a numeral`);
    }
    const chart = songChart(s.id);
    if (chart.length !== bars.flat().length || chart.some((x) => !x.symbol)) fail(`${s.name} did not resolve whole`);
  }
  // the worked cases: the bebop blues' second bar and rhythm changes' bridge, in their home keys
  const bb = songChart("blues-bebop").filter((x) => x.bar === 1).map((x) => x.symbol).join(" ");
  if (bb !== "Em7b5 A7") fail(`the bebop blues' bar 2 in F is Em7♭5 A7, found ${bb}`);
  const br = songChart("rhythm-changes").filter((x) => x.bar >= 16 && x.bar < 24).map((x) => x.symbol).join(" ");
  if (br !== "D7 D7 G7 G7 C7 C7 F7 F7") fail(`rhythm changes' bridge in B♭ is D7 G7 C7 F7, two bars each; found ${br}`);
  const rk = songChart("rhythm-a").map((x) => `${x.symbol}:${x.key ? x.key.roman + "/" + x.key.tonic + (x.key.scale === "major" ? "" : "m") : "-"}`).slice(0, 12).join(" ");
  if (rk !== "Bbmaj7:Imaj7/Bb G7:V7/Cm Cm7:ii7/Bb F7:V7/Bb Dm7:iii7/Bb G7:V7/Cm Cm7:ii7/Bb F7:V7/Bb Fm7:ii7/Eb Bb7:V7/Eb Eb7:V7/Ab Edim7:vii°7/Fm")
    fail(`rhythm changes' A section heard toward its targets: ${rk}`);
  const co = songChart("cad-coltrane").map((x) => x.symbol).join(" ");
  if (co !== "Dm7 Eb7 Abmaj7 B7 Emaj7 G7 Cmaj7") fail(`Coltrane changes into C: Dm7 E♭7 A♭maj7 B7 Emaj7 G7 Cmaj7, found ${co}`);
  // the bar fills: into Cmaj7 in C major, and into a minor target
  const fl = (t, k, n) => fillsToward({ symbol: t, key: k }, n).map((f) => f.id + ":" + f.chords.map((c) => c.symbol + (c.key ? "/" + c.key.tonic + (c.key.scale === "major" ? "" : c.key.scale) : "")).join(" ")).join(" · ");
  const CM = keysHolding("Cmaj7").find((k) => k.tonic === "C" && k.scale === "major");
  const f2 = fl("Cmaj7", CM, 2), f4 = fl("Cmaj7", CM, 4);
  if (f2 !== "ii-V:Dm7/C G7/C · ii-subV:Dm7/C Db7/Gb · sub-ii-V:Abm7/Gb Db7/Gb · backdoor:Fm7/Eb Bb7/Eb") fail(`the two-chord fills into Cmaj7: ${f2}`);
  if (f4 !== "ii-V-of-ii:Em7/C A7/Dharm Dm7/C G7/C · half-step:Ebm7/Db Ab7/Db Dm7/C G7/C · subs-falling:Em7/C Eb7/Ab Dm7/C Db7/Gb · flat-turnaround:Cmaj7/C Eb7/Ab Ab7/Db Db7/Gb") fail(`the four-chord fills into Cmaj7: ${f4}`);
  const fm = fl("Cm7", null, 2);
  if (fm !== "ii-V:Dm7b5/Charm G7/Charm · ii-subV:Dm7b5/Charm Db7/Gb · sub-ii-V:Abm7/Gb Db7/Gb") fail(`the fills into Cm7: ${fm}`);
  const fm4 = fillsToward({ symbol: "Cm7", key: null }, 4)[0].chords.map((c) => c.symbol).join(" ");
  if (fm4 !== "Em7b5 A7 Dm7b5 G7") fail(`the ii–V of ii into Cm7 is minor all the way: ${fm4}`);
  // span tools: I–vi–ii–V into C may become the chromatic descent from iii (Daniel's example); a ii–V–I simplifies to
  // V–I, then I
  const ss = spanSubs(["Cmaj7", "Am7", "Dm7", "G7"], { symbol: "Cmaj7", key: CM }).map((o) => o.chords.map((x) => x.symbol).join(" ") + "/" + o.keep);
  if (!ss.includes("Em7 Eb7 Dm7 Db7/0") || !ss.includes("Em7 A7 Dm7 G7/0") || !ss.includes("Cmaj7 Eb7 Ab7 Db7/0") || ss.includes("Dm7 G7/2")) fail(`I–vi–ii–V's substitutes: ${ss.join(" · ")}`);
  const sm = simplifySpan(["Dm7", "G7", "Cmaj7"]).map((o) => o.keep.join("")).join(" ");
  if (sm !== "12 2") fail(`ii–V–I simplifies to V–I, then I: ${sm}`);
  const sm2 = simplifySpan(["Cmaj7", "Am7", "Dm7", "G7"], "Cmaj7").map((o) => o.keep.join("")).join(" ");
  if (sm2 !== "013 01") fail(`I–vi–ii–V into I simplifies to I–vi–V, then I–vi: ${sm2}`);
  // the reharmonizer: every level of the jazz blues and the plain blues in F, chord by chord
  const lv = (id, n) => songChart(id, null, "sevenths", n).map((x) => (x.join ? "" : "| ") + x.symbol + (x.why ? "*" : "")).join(" ").trim();
  const jb = [0, 1, 2, 3, 4].map((n) => lv("blues-jazz", n));
  if (jb[0] !== "| F7 | Bb7 | F7 | Cm7 F7 | Bb7 | Bdim7 | F7 | D7 | Gm7 | C7 | F7 D7 | Gm7 C7") fail(`the jazz blues as written: ${jb[0]}`);
  if (jb[1] !== "| F7 | Bb7 | F7 | Cm7 F7 | Bb7 | Bdim7 | F7 | Am7b5* D7 | Gm7 | C7 | F7 D7 | Gm7 C7") fail(`the jazz blues + ii–Vs: ${jb[1]}`);
  if (jb[2] !== "| F7 | Bb7 | F7 | Cm7 B7* | Bb7 | Bdim7 | F7 | Am7b5* Ab7* | Gm7 | Gb7* | F7 D7 | Gm7 Gb7*") fail(`the jazz blues + tritone subs: ${jb[2]}`);
  if (jb[3] !== "| F7 | Bb7 | F7 G7* | Cm7 B7* | Bb7 | Bdim7 | F7 E7* | Am7b5* Ab7* | Gm7 | Gb7* | F7 D7 | Gm7 Gb7*") fail(`the jazz blues + ii–Vs of ii–Vs: ${jb[3]}`);
  if (jb[4] !== "| F7 | Bb7 | F7 Db7* | Gbm7* B7* | Bb7 | Bdim7 | F7 Bb7* | Ebm7* Ab7* | Dbm7* | Gb7* | F7 D7 | Dbm7* Gb7*") fail(`the jazz blues, everything: ${jb[4]}`);
  const pb = lv("blues-12", 1);
  if (pb !== "| F7 | Bb7 | F7 | Cm7* F7 | Bb7 | Gm7* C7* | F7 | Dm7* G7* | C7 | Bb7 | F7 | Gm7* C7") fail(`the plain blues + ii–Vs: ${pb}`);
  for (const id of SONGS.map((x) => x.id)) for (const n of [1, 2, 3, 4]) songChart(id, null, "sevenths", n);   // every entry reharmonizes whole
  for (const f of FORMS) {
    if (formChart(f, "C").map((x) => x.symbol).join(" ") !== resolvePreset(f.id, "C").map((x) => x.symbol).join(" ")) fail(`${f.name} as written is resolvePreset's chart`);
    for (const n of [1, 2, 3, 4]) formChart(f, "F", "sevenths", n);
  }
  // Parker: the jazz blues and the plain blues both become the Bird blues, chord for chord; spelled as players spell
  const bird = lv("blues-bebop", 0).replace(/\*/g, "");
  const pk = (id) => styleChart(id, "parker").map((x) => (x.join ? "" : "| ") + x.symbol + (x.why ? "*" : "")).join(" ").trim();
  for (const id of ["blues-jazz", "blues-12"]) if (pk(id).replace(/\*/g, "") !== bird) fail(`${id} in Parker's style is the Bird blues: ${pk(id)}`);
  if (pk("blues-bebop") !== lv("blues-bebop", 0)) fail(`the Bird blues in Parker's style is itself, unmarked: ${pk("blues-bebop")}`);
  if (pk("blues-jazz") !== "| Fmaj7* | Em7b5* A7* | Dm7* G7* | Cm7 F7 | Bb7 | Bbm7* Eb7* | Am7* D7* | Abm7* Db7* | Gm7 | C7 | F7 D7 | Gm7 C7") fail(`Parker marks only what he changed: ${pk("blues-jazz")}`);
  if (!pk("amazing-grace").includes("C#m7* F#7*") || !pk("rhythm-a").includes("F#m7* B7*")) fail(`a written ii takes the letter a fifth above its V: ${pk("amazing-grace")} · ${pk("rhythm-a")}`);
  if (pk("rhythm-a") !== "| Bbmaj7 G7 | Abm7* Db7* | Gm7* C7* | F#m7* B7* | Fm7 Bb7 | Eb7 Edim7 | Dm7 G7 | Cm7 F7") fail(`rhythm changes' A in Parker's style slides into iv, and the A keeps its cadence: ${pk("rhythm-a")}`);
  if (!pk("rhythm-changes").endsWith("| Cm7 F7 | Bbmaj7") || !pk("rhythm-changes").includes("| D7 | F#m7* B7* | Em7* A7* | Dm7* G7* | C7 | C7 | F7 | F7 |")) fail(`rhythm changes in Parker's style: ${pk("rhythm-changes")}`);
  for (const id of SONGS.filter((x) => barsOf(x).length >= 8 && barsOf(x).length % 4 === 0).map((x) => x.id)) styleChart(id, "parker");
  for (const id of [...SONGS.map((x) => x.id), ...FORMS.map((f) => f.id)]) if (!ABOUT[id] || !ABOUT[id].text || !ABOUT[id].key || !ABOUT[id].from) fail(`${id} has no details for the explorer`);
  const eb = fillsToward({ symbol: "Ebmaj7", key: null }, 2).find((f) => f.id === "ii-subV").chords.map((c) => c.symbol).join(" ");
  if (eb !== "Fm7 E7") fail(`the tritone sub into E♭ is written E7, not F♭7: ${eb}`);
}
