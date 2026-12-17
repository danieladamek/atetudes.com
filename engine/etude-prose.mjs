/* etude-prose.mjs — THE ÉTUDE AS ONE PARAGRAPH (261217, Daniel: "a real paragraph description of the étude … derived so
 * it'll require boilerplate material"). etude-describe.mjs says the étude as a list of settings; this says it as prose,
 * for the first section of a focus journal.
 *
 * THE PHRASES ARE BOILERPLATE, THE FACTS ARE NOT. The tables below hold words only. Every musical fact a sentence states
 * — the chords, the strings and frets, the order, which tones hold through the changes, what lies under them — is read
 * off etudeTimeline (the notes the étude sounds) or chordAt, so the paragraph cannot describe something the étude does
 * not play. A fact that is not the same in every bar is not stated as if it were. Pure: no DOM. */
import { etudeTimeline, etudeOf } from "./etude-timeline.mjs";
import { tonePick, objectOf } from "./selection.mjs";
import { describeTuning } from "./tunings.mjs";
import { field } from "./field.mjs";
import { progressionOf, chordAt } from "./progression.mjs";
import { pickOf } from "./selection.mjs";

const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const num = (n) => NUM[n] ?? String(n);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
const pretty = (s) => String(s).replace(/([A-G])b/g, "$1♭").replace(/([A-G])#/g, "$1♯").replace(/b(\d)/g, "♭$1").replace(/#(\d)/g, "♯$1");
const ORD = { R: "root", 1: "root", 2: "2nd", 3: "3rd" };
const tone = (r) => { const m = String(r).match(/^([b#♭♯]*)(\w+)$/); return (m[1] ? pretty(m[1] + m[2]).replace(/\d+$/, "") : "") + (ORD[m[2]] ?? `${m[2]}th`); };
const rank = (r) => (r === "R" ? 1 : Number(String(r).replace(/\D/g, "")));
const pc = (m) => ((m % 12) + 12) % 12;

const SCALE = { major: "major", harm: "harmonic minor", mel: "melodic minor" };
const CYCLE = { scale: "up the scale, one step at a time", thirds: "around a cycle of thirds", fourths: "around a cycle of fourths",
  fifths: "around a cycle of fifths", sixths: "around a cycle of sixths" };
const FORM = { "ii-V-I": "through a ii–V–I", "ii-V-i": "through a minor ii–V–i", turnaround: "through the I–vi–ii–V turnaround",
  "blues-12": "through a twelve-bar blues", "rhythm-a": "through the A section of rhythm changes", "cycle-4ths": "around a cycle of fourths" };
const OBJECT = { dyad: "dyad", triad: "triad", tetrad: "seventh chord", ninth: "ninth chord", eleventh: "eleventh chord", thirteenth: "thirteenth chord", shell: "shell voicing" };
const article = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;

/** what is the same at every change: { from → to } role pairs on a held pitch class, or null when the changes differ */
export function heldThrough(bars) {
  const sets = bars.map((b) => new Map(b.events.filter((e) => !["bass", "pad", "approach"].includes(e.role) && e.role != null).map((e) => [pc(e.midi), e.role])));
  let same = null;
  for (let i = 1; i < sets.length; i++) {
    const held = [...sets[i - 1]].filter(([p]) => sets[i].has(p)).map(([p, r]) => `${r}>${sets[i].get(p)}`).sort();
    const k = held.join(" ");
    if (same === null) same = k; else if (same !== k) return null;
  }
  return same ? same.split(" ").map((x) => x.split(">")).sort((a, b) => rank(a[0]) - rank(b[0])) : null;
}

export function prose(saved) {
  const cfg = etudeOf(saved), t = etudeTimeline(saved), bars = t.bars, pick = tonePick(saved);
  const scale = cfg.object === "scale", S = [];
  const key = `${pretty(cfg.key)} ${SCALE[cfg.scale] || cfg.scale}`;
  // 1 · where it goes
  const fld = field({ key: cfg.key, scale: cfg.scale, tuning: cfg.tuning }), prog = progressionOf(cfg, cfg.key, cfg.scale);
  const chords = bars.map((_, i) => chordAt(prog, i, fld, cfg.object, pickOf(cfg)));
  const roots = scale || chords.some((c) => c.unnamed);   // a stack with no taught name gives its root, and says so
  const names = bars.map((b, i) => pretty(roots && chords[i].degree >= 0 ? fld.notes[chords[i].degree].name : b.symbol)), home = names.length > 1 && names[0] === names.at(-1);
  const way = cfg.source === "custom" ? "through changes of your own" : cfg.source === "form" ? FORM[cfg.form] || `through ${cfg.form}` : CYCLE[cfg.cycle];
  S.push(`This étude ${scale ? "plays" : "moves"} ${scale ? `the ${key} scale ` : ""}${way}${scale ? "" : ` in ${key}`}. ` +
    `${roots ? "The roots are" : "The chords are"} ${list(names)}${home ? `, so it ends where it began` : ""}.`);
  if (scale && Array.isArray(cfg.gamut)) S.push(`The scale is narrowed to degrees ${list(cfg.gamut.map(String))}.`);
  // 2 · what is played, and where: read off the sounding notes
  const heard = bars.map((b) => b.events.filter((e) => e.role !== "bass" && e.role !== "pad" && e.string));
  const own = heard.filter((es) => es.length), silent = heard.flatMap((es, i) => (es.length ? [] : [i + 1]));
  const all = own.flat(), strs = [...new Set(all.map((e) => e.string))].sort((a, b) => b - a), frets = all.map((e) => e.fret);
  const run = strs.every((s, i) => !i || strs[i - 1] - s === 1);
  const where = strs.length === 1 ? `on string ${strs[0]}` : run ? `on strings ${strs[0]} to ${strs.at(-1)}` : `on strings ${list(strs)}`;
  const lo = Math.min(...frets), hi = Math.max(...frets), at = lo === hi ? `at fret ${lo}` : `between frets ${lo} and ${hi}`;
  const onePer = own.every((es) => new Set(es.map((e) => e.string)).size === es.length);
  const together = own.every((es) => new Set(es.map((e) => e.onset)).size <= 1);
  const rising = own.every((es) => es.every((e, i) => !i || e.midi >= es[i - 1].midi));
  const fig = String(cfg.figure || "").replace(/\s+/g, "");
  let obj = null; try { obj = objectOf(pick); } catch (_) {}
  const how = fig ? `in the order of the figure ${fig}, which counts by ${cfg.address === "tones" ? "chord tone" : "string"}`
    : own.every((es) => es.length === 1) ? "as a single note" : together ? "with all its notes struck together" : rising ? "one note at a time, from low to high" : "one note at a time";
  if (own.length) S.push(scale ? `Every bar runs the scale ${how}, ${where}, ${at}.`
    : `Each one is ${article(OBJECT[obj] || "chord")} (${list(pick.map(tone))}) played ${how}${onePer && !fig && own.some((es) => es.length > 1) ? ", one note to a string" : ""}, ${where}, ${at}.`);
  if (silent.length) S.push(silent.length === bars.length ? "Nothing sounds yet: these strings hold none of its notes."
    : `${silent.length === 1 ? "Bar" : "Bars"} ${list(silent.map(String))} ${silent.length === 1 ? "is" : "are"} silent, because the notes cannot be placed there.`);
  if (!scale && !fig && pick && own.length) {   // a stack deeper than the hand: say what is left out, never imply it sounds
    const name = (r) => (String(r) === "1" ? "R" : String(r)), plays = own.map((es) => new Set(es.map((e) => name(e.role).replace(/[b#♭♯]/g, ""))));
    const out = pick.map(name).filter((r) => plays.every((p) => !p.has(r.replace(/[b#♭♯]/g, ""))));
    const some = plays.some((p) => pick.some((r) => !out.includes(name(r)) && !p.has(name(r).replace(/[b#♭♯]/g, ""))));
    if (out.length) S.push(`This placement cannot hold every tone, so the ${list(out.map(tone))} ${out.length === 1 ? "is" : "are"} left out.`);
    else if (some) S.push("This placement cannot hold every tone in every bar, so some bars leave one out.");
  }
  if (all.some((e) => e.role === "approach")) S.push("Some chord tones are approached by neighbours from outside the chord, which resolve into them.");
  // 3 · what to hear: the tones every change holds
  const held = scale || fig || silent.length || bars.length < 2 ? null : heldThrough(bars);
  const size = pick ? pick.length : 0;
  if (held && held.length === size) S.push("Every chord here holds every note of the scale, so nothing moves but the root: what changes is the part each note plays.");
  else if (held && held.length > 3) S.push(`${cap(num(held.length))} of the ${num(size)} tones hold through every change, so listen for the ${size - held.length === 1 ? "one that moves" : "ones that move"}.`);
  else if (held) S.push(held.length === 1
    ? `One tone holds through every change: the ${tone(held[0][0])} of each chord becomes the ${tone(held[0][1])} of the next.`
    : `${cap(num(held.length))} tones hold through every change: the ${list(held.map((h) => tone(h[0])))} of each chord become the ${list(held.map((h) => tone(h[1])))} of the next. Listen for them while the others move.`);
  // 4 · under it
  const low = bars.flatMap((b) => b.events.filter((e) => e.role === "bass" && e.string)), under = [];
  if (low.length) {   // which tone it is, read off its pitch: the same tone of every chord, or one note throughout
    const lows = bars.map((b, i) => ({ e: b.events.find((x) => x.role === "bass" && x.string), c: chords[i] })).filter((x) => x.e);
    const roles = new Set(lows.map(({ e, c }) => (c.tones || []).find((x) => pc(x.pc) === pc(e.midi))?.role ?? null));
    const pcs = new Set(lows.map(({ e }) => pc(e.midi))), name = fld.notes.find((n) => pc(n.pc) === [...pcs][0]);
    const what = roles.size === 1 && [...roles][0] != null ? `the ${tone([...roles][0])} of each chord`
      : pcs.size === 1 && name ? `the same ${pretty(name.name)}` : "a reference tone";
    const on = [...new Set(low.map((e) => e.string))].sort((a, b) => b - a);
    under.push(`${what} is fretted underneath${pcs.size === 1 && what.startsWith("the same") ? " throughout," : ""} on ${on.length > 1 ? "strings" : "string"} ${list(on)}`);
  }
  if (bars.some((b) => b.events.some((e) => e.unfretted))) under.push("a bass sounds below");
  if (bars.some((b) => b.events.some((e) => e.role === "pad"))) under.push("a pad holds the harmony");
  if (under.length) S.push(cap(under.length > 1 ? under.slice(0, -1).join(", ") + ", and " + under.at(-1) : under[0]) + ".");
  // 5 · the clock and the instrument
  const beats = [...new Set(bars.map((b) => b.beats))];
  const tuning = saved.tuning == null ? "" : `, in ${describeTuning(saved.tuning) || "a tuning of its own"}`;
  S.push(`It is set at ${saved.bpm ?? 120} beats a minute in ${t.meter}/4, ${beats.length === 1 ? `${num(beats[0])} beat${beats[0] === 1 ? "" : "s"} to a chord` : `the chords taking ${list(bars.map((b) => num(b.beats)))} beats`}${tuning}.`);
  return S.join(" ");
}
