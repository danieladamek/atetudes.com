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
import { resolveRomans } from "./chart-link.mjs";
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
export function songChart(id, tonic = null, chords = "sevenths") {
  const song = SONGS.find((s) => s.id === id);
  if (!song) throw new Error(`song-forms: no entry "${id}"`);
  const bars = barsOf(song), romans = bars.flat();
  const read = resolveRomans({ scale: song.scale, read: "major", romans }, tonic || song.tonic, chords);
  let k = 0;
  const out = bars.flatMap((b, bar) => b.map((roman, j) => ({ ...read[k++], join: j > 0, bar })));
  return heardToward(out, song.scale);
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
  const eb = fillsToward({ symbol: "Ebmaj7", key: null }, 2).find((f) => f.id === "ii-subV").chords.map((c) => c.symbol).join(" ");
  if (eb !== "Fm7 E7") fail(`the tritone sub into E♭ is written E7, not F♭7: ${eb}`);
}
