/* progression.test.mjs — child 7's laws, asserted on the values themselves.
 *
 * THE CASE RULE is asserted ABSOLUTELY — "Cm7 F7 Bbmaj7", the strings — not
 * through resolveRoman (a circle: the code checking itself). THE BAR COUNT
 * is witnessed as the OUTPUT of the walk across every cycle and every start.
 * THE CHART ROUND TRIP is byte equality across the whole structure catalog
 * and all twelve keys — nearly-clean is the silent-failure class in a bow
 * tie, so the assertion is ===, never a normalised comparison.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { progressionOf, cycleDegreesWalk, beatsOf, chartBodyOf, chordAt, walkSchedule } from "../progression.mjs";
import { CYCLES } from "../tetrad-sequence.mjs";
import { STRUCTURES, chartBody } from "../structures.mjs";
import { objectTones, fieldPartition, objectOffsets, diatonicTones } from "../selection.mjs";
import { parseChord } from "../chord.mjs";
import { field } from "../field.mjs";

test("THE CASE RULE, absolutely: ii–V–I in B♭ is Cm7 F7 B♭maj7 — the minor seventh, never the dominant", () => {
  const p = progressionOf({ source: "form", form: "ii-V-I" }, "Bb");
  assert.equal(p.chords.map((c) => c.symbol).join(" "), "Cm7 F7 Bbmaj7");
  assert.notEqual(p.chords[0].symbol, "C7", "ii7 read as a dominant is the project's signature defect");
  // and the parsed qualities agree with the symbols (the parser is the law)
  assert.equal(p.chords[0].parsed.seventh, "m7");
  assert.equal(p.chords[2].parsed.seventh, "maj7");
  // the form keeps its own bars: | Cm7 F7 | Bbmaj7 |
  assert.deepEqual(p.bars, [[0, 1], [2]]);
});

test("THE DERIVED COUNT: every cycle from every start walks home in eight bars, each degree visited once", () => {
  let walked = 0;
  for (const cy of Object.keys(CYCLES))
    for (let start = 0; start < 7; start++) {
      const seq = cycleDegreesWalk(cy, start);
      assert.equal(seq.length, 8, `${cy} from ${start}: seven moves plus the bar that lands home`);
      assert.equal(seq[0], start); assert.equal(seq[7], start);
      assert.equal(new Set(seq).size, 7, `${cy} from ${start}: every degree exactly once`);
      walked++;
    }
  assert.equal(walked, 35, "the corpus must actually run");
});

test("THE CHART ROUND TRIP IS BYTE-CLEAN: every structure, all twelve keys, through the file's own parser", () => {
  const KEYS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  let looped = 0;
  for (const st of STRUCTURES)
    for (const key of KEYS) {
      const body = chartBody(st.id, key);            // what the palette inserts
      const p = progressionOf({ source: "custom", custom: body }, key);
      assert.equal(p.err, null, `${st.id} in ${key}: the palette's own chart must read back clean`);
      const back = chartBodyOf(p.chords, p.bars);    // what the progression writes
      assert.equal(back, body, `${st.id} in ${key}: the round trip must be byte-identical`);
      looped++;
    }
  assert.equal(looped, STRUCTURES.length * 12, "the corpus must actually run");
});

test("typed changes: romans resolve by the case rule, symbols parse, and a bad token refuses BY NAME", () => {
  const r = progressionOf({ source: "custom", custom: "ii7 V7 Imaj7" }, "Bb");
  assert.equal(r.chords.map((c) => c.symbol).join(" "), "Cm7 F7 Bbmaj7");
  const mixed = progressionOf({ source: "custom", custom: "Cm7 F7 Imaj7" }, "Bb");
  assert.equal(mixed.err, null);
  assert.equal(mixed.chords[2].symbol, "Bbmaj7");
  const bad = progressionOf({ source: "custom", custom: "Cm7 Qx7 F7" }, "Bb");
  assert.ok(bad.err && bad.err.includes('"Qx7"'),
    "the refusal must carry the token — v0.9 dropped it silently");
  assert.equal(bad.chords.length, 1, "the fallback keeps a board alive on the tonic bar");
  const empty = progressionOf({ source: "custom", custom: "  " }, "Bb");
  assert.equal(empty.err, null, "empty is a block, not an error");
  assert.equal(empty.bars.length, 1);
});

test("beatsOf: a matching split's slots ARE the beats; otherwise the meter partitions, front-loaded, summing exactly", () => {
  const p = progressionOf({ source: "form", form: "ii-V-I" }, "Bb");
  assert.deepEqual(beatsOf(p.bars, 4), [[2, 2], [4]]);
  assert.deepEqual(beatsOf(p.bars, 4, [3, 1]), [[3, 1], [3]],
    "a two-slot split serves the two-chord bar whole; the one-chord bar takes the cycle's next slot " +
    "(corrected 260902 — the old pin asserted the behaviour Daniel heard doing nothing)");
  assert.deepEqual(beatsOf([[0, 1, 2]], 4), [[2, 1, 1]], "4 into 3, remainder to the front");
});

test("NOT IN THE KEY is a different absence from NOT IN THIS FRAME — B♭7's own 7th is off its key's field", () => {
  const fld = field({ key: "Bb", scale: "major" });
  const p = progressionOf({ source: "form", form: "blues-12" }, "Bb");
  const bb7 = p.chords[0];
  assert.equal(bb7.symbol, "Bb7");
  const { tones, absent } = objectTones(bb7.parsed, "tetrad");
  assert.equal(absent.length, 0);
  const { inKey, offKey } = fieldPartition(tones, fld);
  assert.deepEqual(offKey.map((t) => t.role), ["7"],
    "the b7 (Ab) is not in the B♭ major collection — the field cannot carry it");
  assert.equal(inKey.length, 3);
  // and the diatonic path is untouched: the key's own tetrad has no off-key tone
  const dia = diatonicTones(fld, 0, objectOffsets("tetrad"));
  assert.equal(fieldPartition(dia, fld).offKey.length, 0);
});

test("a slot the chord cannot fill is ABSENT BY NAME — the coreTetrad lesson holds on the typed path", () => {
  const c = parseChord("C");
  const tet = objectTones(c, "tetrad");
  assert.deepEqual(tet.absent, ["7"], "a tetrad on a plain triad is missing its 7, and says so");
  const dy = objectTones(c, "dyad", [3, 7]);
  assert.deepEqual(dy.absent, ["7"]);
  assert.deepEqual(dy.tones.map((t) => t.role), ["3"]);
  assert.throws(() => objectTones(c, "scale"), /scale is not a chord object/);
});

test("THE CHIP LINE, identified not counted: cycling 4ths in B\u266d, every symbol and its roman", () => {
  const fld = field({ key: "Bb", scale: "major" });
  const p = progressionOf({ source: "cycle", cycle: "fourths", start: 0 }, "Bb");
  const line = p.chords.map((_, i) => { const c = chordAt(p, i, fld, "tetrad");
    return c.symbol + ":" + c.roman; }).join(" ");
  assert.equal(line,
    "Bbmaj7:I Ebmaj7:IV Am7b5:vii\u00b0 Dm7:iii Gm7:vi Cm7:ii F7:V Bbmaj7:I",
    "eight bars, each named and analysed — a count-only pin let a wrong chord boot for two nights");
  /* THE FIFTH HAS ITS OWN READING (261008c): ° for a diminished fifth, + for an augmented one,
   * independent of the third. Until tonight the ° came only under a minor third and the + never —
   * so C harmonic minor's Ebmaj7#5 read "III", a major triad, on the live face (reproduced
   * before the fix, shots-261008c). Measured: a major third over a diminished fifth arises on no
   * degree of the three scales, so that half is latent; the augmented is live on degree 3 of both
   * minors, one chord in seven. */
  const fh = field({ key: "C", scale: "harm" });
  const ph = progressionOf({ source: "cycle", cycle: "fourths", start: 0 }, "C", "harm");
  assert.equal(ph.chords.map((_, i) => { const c = chordAt(ph, i, fh, "tetrad"); return c.symbol + ":" + c.roman; }).join(" "),
    "CmMaj7:i Fm7:iv Bdim7:vii\u00b0 Ebmaj7#5:III+ Abmaj7:VI Dm7b5:ii\u00b0 G7:V CmMaj7:i",
    "C harmonic minor, chip for chip — the augmented third degree spelled III+");
  const fm = field({ key: "C", scale: "mel" });
  const pm = progressionOf({ source: "cycle", cycle: "fourths", start: 0 }, "C", "mel");
  assert.equal(chordAt(pm, 3, fm, "tetrad").roman, "III+", "C melodic minor's third degree too");
  // an off-key-rooted typed chord analyses as em-dash, never a wrong numeral
  const e7 = progressionOf({ source: "custom", custom: "E7" }, "Bb");
  assert.equal(chordAt(e7, 0, fld, "tetrad").roman, "\u2014");
});

test("THE TIME DIMENSION: a six-step figure divides a four-beat chord's span evenly — order AND times", () => {
  const sel = [{ midi: 60 }, { midi: 64 }, { midi: 55 }, { midi: 67 }];
  const order = [50, 55, 52, 57, 59, 64].map((m) => ({ midi: m }));
  const { events, span } = walkSchedule(sel, order, 4, 60);
  assert.equal(span, 4);                                  // 4 beats at 60bpm = 4 s, derived
  assert.deepEqual(events.map((e) => e.midi), [50, 55, 52, 57, 59, 64],
    "the figure's ORDER is the schedule's order — the take chose the material, the figure the time");
  const step = span / 6;
  events.forEach((e, k) => assert.ok(Math.abs(e.at - k * step) < 1e-9,
    `step ${k} must sound at ${k}·span/6 — a pin that counts is not a pin that identifies`));
  assert.ok(events[events.length - 1].at < span, "the last step never spills into the next chord");
});

test("no figure: a voicing sounds together; an arpeggio (and a scale) runs low → high across the span", () => {
  const sel = [{ midi: 60 }, { midi: 64 }, { midi: 55 }, { midi: 67 }];
  const v = walkSchedule(sel, null, 4, 120);
  assert.ok(v.events.every((e) => e.at === 0), "a voicing is one attack");
  const a = walkSchedule(sel, null, 4, 120, { spread: true });
  assert.deepEqual(a.events.map((e) => e.midi), [55, 60, 64, 67], "low to high");
  assert.deepEqual(a.events.map((e) => e.at), [0, 0.5, 1, 1.5], "evenly across 2 s (4 beats at 120)");
  const r = walkSchedule(sel, null, 4, 120, { refMidi: 43 });
  // updated 260906: the reference event now names its role, so audio can
  // route it to the bass bus (Daniel: the bass slider controlled nothing)
  assert.deepEqual(r.events[0], { midi: 43, at: 0, role: "bass" },
    "the reference sounds under the chord, at 0, wearing the bass role");
});

test("THE SPLIT CYCLE: a one-chord bar takes the next slot — 1+1+1+1 makes a cycle change chords every beat", () => {
  assert.deepEqual(beatsOf([[0], [1], [2], [3]], 4, [1, 1, 1, 1]), [[1], [1], [1], [1]]);
  assert.deepEqual(beatsOf([[0], [1], [2]], 4, [2, 2]), [[2], [2], [2]]);
  assert.deepEqual(beatsOf([[0], [1], [2]], 4, [2, 1, 1]), [[2], [1], [1]],
    "the cycle walks the slots in order across the bars");
  assert.deepEqual(beatsOf([[0, 1], [2]], 4, [3, 1]), [[3, 1], [3]],
    "a matching bar takes the slots whole; the single-chord bar cycles");
  assert.deepEqual(beatsOf([[0], [1]], 4, null), [[4], [4]], "no split: the bar's meter, as before");
});

// ---------------------------------------------------------------------------
// 260915 item 3b — THE BARE ROOT SAYS IT IS UNNAMED, AND WHY (ruled)
// ---------------------------------------------------------------------------

test("260915-3b: a diatonic stack the vocabulary cannot name carries the honest refusal; a named one carries null", () => {
  const fld = field({ key: "Bb", scale: "major" });
  const prog = progressionOf({ source: "cycle" }, "Bb", "major");
  let unnamedSeen = 0, namedSeen = 0;
  for (const obj of ["triad", "tetrad", "ninth", "eleventh", "thirteenth"])
    for (let i = 0; i < prog.chords.length; i++) {
      const c = chordAt(prog, i, fld, obj);
      if (c.unnamed) {
        unnamedSeen++;
        assert.equal(c.symbol, fld.notes[c.degree].name,
          "unnamed fires exactly on the bare-root fallback");
        assert.ok(c.unnamed.includes("honestly unnamed")
          && c.unnamed.includes(obj) && c.unnamed.startsWith(c.symbol),
          `the sentence names the root, the object and the refusal: ${c.unnamed}`);
      } else {
        namedSeen++;
        assert.notEqual(c.symbol, undefined);
        if (obj === "triad" || obj === "tetrad")
          assert.equal(c.unnamed, null, "the four-tone stacks always name");
      }
    }
  assert.ok(unnamedSeen >= 8, `the corpus really exercises the refusal (${unnamedSeen})`);
  assert.ok(namedSeen >= 20, `and the named path (${namedSeen})`);
});


/* ---------------- night 57: the walk's schedule carries a SOUNDED bass, stringless on purpose ---------------- */
test("NIGHT 57 — walkSchedule: the sounded bass is a bass-role event flagged unfretted, beside the fretted reference; the same pitch is not doubled", () => {
  const sel = [{ midi: 60 }, { midi: 64 }, { midi: 55 }, { midi: 67 }];
  const both = walkSchedule(sel, null, 4, 120, { refMidi: 43, soundedMidi: 31 });
  assert.deepEqual(both.events[0], { midi: 43, at: 0, role: "bass" }, "the fretted reference, as before");
  assert.deepEqual(both.events[1], { midi: 31, at: 0, role: "bass", unfretted: true }, "the sounded bass — no string, flagged so");
  assert.equal(both.events.length, 6, "every note it was given, both basses counted");
  const only = walkSchedule(sel, null, 4, 120, { soundedMidi: 31 });
  assert.deepEqual(only.events[0], { midi: 31, at: 0, role: "bass", unfretted: true }, "a sounded bass with no reference at all — the six-string set");
  assert.equal(only.events.length, 5);
  const same = walkSchedule(sel, null, 4, 120, { refMidi: 43, soundedMidi: 43 });
  assert.equal(same.events.filter((e) => e.role === "bass").length, 1, "the same pitch sounds once — the reference's event, which the saved étude already meant");
  const none = walkSchedule(sel, null, 4, 120, {});
  assert.equal(none.events.filter((e) => e.role === "bass").length, 0, "absent means silent");
});

/* NIGHT 84 (item 6 — "a custom chart shows no chord roles"): a form's and a custom chart's chords are kind "abs", and
 * chordAt's abs branch built their tones from objectTones/fieldPartition, which carry no key degree — so the chip row
 * (harmony-card's roleAt, which labels a chip by its tone's keyDeg) went blank on every chart that was not a cycle. The
 * law, asserted chord by chord: the SAME chord carries the SAME key degrees whichever source names it, in-key tones
 * only (an off-key tone has no chip, and so no keyDeg). Major, harmonic minor, tetrad and triad. */
test("NIGHT 84: a chord from a form or a custom chart carries the key degrees the same chord carries from a cycle", () => {
  let compared = 0;
  for (const scale of ["major", "harm"]) for (const object of ["tetrad", "triad"]) {
    const fld = field({ key: "Bb", scale });
    const cyc = progressionOf({ source: "cycle", cycle: "scale", start: 0 }, "Bb", scale);
    const bySym = new Map();
    cyc.chords.forEach((_, i) => { const c = chordAt(cyc, i, fld, object, null); bySym.set(c.symbol, c); });
    const typed = [...bySym.keys()].filter((s) => { try { return parseChord(s) && true; } catch { return false; } });
    for (const src of [{ source: "custom", custom: typed.join(" ") }, { source: "form", form: "ii-V-I" }]) {
      const p = progressionOf(src, "Bb", scale);
      p.chords.forEach((_, i) => {
        const c = chordAt(p, i, fld, object, null), d = bySym.get(c.symbol);
        if (!d) return;
        const deg = (x) => x.tones.filter((t) => !t.offKey).map((t) => [t.pc, t.keyDeg]).sort((a, b) => a[0] - b[0]);
        assert.deepEqual(deg(c), deg(d), `${scale} ${object}, ${src.source}: ${c.symbol} carries the cycle's key degrees`);
        compared++;
      });
    }
  }
  assert.ok(compared >= 20, `the comparison ran on real chords, not on nothing: ${compared}`);
});

// ---------------------------------------------------------------------------
// 261010 — THE BAR SPLIT IGNORED TWO-CHORD BARS (Daniel: "everything plays at 2+2 no matter [what] is set").
// Ruled: one law — every chord takes the next slot of the split, the cycle carrying across bars; "as charted"
// (AS_CHARTED, stored "chart") is the chart's own barring: a bar's chords divide its meter evenly, remainder front.
import { AS_CHARTED } from "../progression.mjs";
import { SPLITS as ALL_SPLITS } from "../drill.mjs";

test("261010 THE DEFECT: [Dm, G] under 1+1+1+1 sounds a beat each — [1,1], not [2,2]", () => {
  assert.deepEqual(beatsOf([[0, 1]], 4, [1, 1, 1, 1]), [[1, 1]]);
});

test("261010 ONE LAW: every meter × every split × bars of 1, 2 and 3 chords — each chord takes the next slot, carried across bars", () => {
  let n = 0;
  for (const [m, list] of Object.entries(ALL_SPLITS)) for (const split of list)
    for (const shape of [[1], [2], [3], [2, 1], [1, 2], [3, 2, 1], [2, 2, 2], [1, 3, 2]]) {
      let c = 0; const bars = shape.map((k) => Array.from({ length: k }, () => c++));
      const got = beatsOf(bars, +m, split).flat();
      got.forEach((b, i) => assert.equal(b, split[i % split.length], `meter ${m}, ${split.join("+")}, shape ${shape}: chord ${i}`));
      n++;
    }
  assert.ok(n >= 26 * 8, `the sweep ran (${n} cases)`);
});

test("261010 AS CHARTED is the chart's barring — a bar's chords divide its meter evenly, remainder to the front; null reads the same", () => {
  assert.equal(AS_CHARTED, "chart");
  for (const m of Object.keys(ALL_SPLITS).map(Number))
    for (const k of [1, 2, 3, 4]) {
      const bar = Array.from({ length: k }, (_, i) => i);
      const base = Math.floor(m / k), extra = m - base * k;
      const want = bar.map((_, i) => base + (i < extra ? 1 : 0));
      assert.deepEqual(beatsOf([bar], m, AS_CHARTED), [want]);
      assert.deepEqual(beatsOf([bar], m, null), [want], "a mirror that has not heard the split yet reads as charted");
    }
});

test("261010 the 'does nothing' class: a two-chord bar under every split other than 2+2 sounds differently from 2+2", () => {
  const twoTwo = JSON.stringify(beatsOf([[0, 1]], 4, [2, 2]));
  for (const s of ALL_SPLITS[4]) {
    if (s.join("+") === "2+2") continue;
    assert.notEqual(JSON.stringify(beatsOf([[0, 1]], 4, s)), twoTwo, `${s.join("+")} must not sound 2+2`);
  }
});

/* ---------------- MODES FROM THE CHART (2026-12-21): each chord in the key the chart gives it ---------------- */
import { keyAt, chartKeysFrom } from "../progression.mjs";
import { parseAtchart, serializeAtchart, writeApp, readApp } from "../atchart.mjs";
import { barAt, ETUDE_DEFAULTS } from "../etude-timeline.mjs";

const CHART = { ...ETUDE_DEFAULTS, key: "C", scale: "major", source: "custom", custom: "| Dm7 G7 | Cmaj7 | A7 | Bdim7 | E7 |",
  chartModes: true, chartKeys: chartKeysFrom(["Dm7", "G7", "Cmaj7", "A7", "Bdim7", "E7"], [
    { tonic: "C", scale: "major" }, { tonic: "C", scale: "major" }, { tonic: "C", scale: "major" },
    { tonic: "D", scale: "harm" }, { tonic: "C", scale: "octatonic-hw" }, null]) };

test("modes from the chart: each chord's mode is DERIVED from the key the file gives it", () => {
  const said = [0, 1, 2, 3].map((i) => keyAt(CHART, i));
  assert.deepEqual(said.map((k) => k.mode), ["D Dorian", "G Mixolydian", "C Ionian", "A Phrygian dominant"]);
  assert.deepEqual(said.map((k) => k.keyName), ["C major", "C major", "C major", "D harmonic minor"]);
  assert.ok(said.every((k) => k.chart && k.why === null));
});

test("modes from the chart: a chord the file's key cannot reach falls back to the home key BY NAME", () => {
  const dim = keyAt(CHART, 4), bare = keyAt(CHART, 5);
  assert.equal(dim.chart, false); assert.equal(dim.key, "C"); assert.match(dim.why, /^Bdim7's key, C half–whole diminished, is not a seven-note key/);
  assert.equal(bare.chart, false); assert.equal(bare.why, "E7 came without a key");
  // edited by hand: the chord the file named is gone, and that chord alone falls back, naming both
  const edited = keyAt({ ...CHART, custom: "| Dm7 Db7 | Cmaj7 | A7 | Bdim7 | E7 |" }, 1);
  assert.equal(edited.chart, false); assert.equal(edited.why, "chord 2 is Db7 now, not the G7 the file gave a key");
  assert.equal(keyAt({ ...CHART, custom: "| Dm7 Db7 | Cmaj7 | A7 | Bdim7 | E7 |" }, 3).mode, "A Phrygian dominant");
});

test("modes from the chart: off, or another source, every chord plays in the home key (why null)", () => {
  for (const cfg of [{ ...CHART, chartModes: false }, { ...CHART, source: "cycle" }, { ...CHART, chartKeys: null }]) {
    const k = keyAt(cfg, 3);
    assert.deepEqual([k.key, k.scale, k.chart, k.why], ["C", "major", false, null]);
  }
});

test("modes from the chart: the keys travel through the file and back unchanged (format §2.6, an app's own entry)", () => {
  const doc = parseAtchart("---\natchart: 1\n---\n\n```chart\n| Dm7 G7 | Cmaj7 | A7 | Bdim7 | E7 |\n```\n");
  const text = serializeAtchart(writeApp(doc, "multetudes", { v: 1, chartKeys: CHART.chartKeys }));
  assert.deepEqual(readApp(parseAtchart(text), "multetudes").chartKeys, CHART.chartKeys);
  assert.equal(serializeAtchart(parseAtchart(text)), text, "a fixed point");
});

test("modes from the chart: the walk SOUNDS the chord's own key — A7 in D harmonic minor carries C#, never C", () => {
  const cfg = { ...CHART, object: "scale", tones: null };
  const pcs = (i) => new Set(barAt(cfg, i).events.map((e) => ((e.midi % 12) + 12) % 12));
  const a7 = pcs(3), dm7 = pcs(0);
  assert.ok(a7.has(1) && !a7.has(0), "A7's bar holds C# (pc 1) and no C");
  assert.ok(a7.has(10), "D harmonic minor's 6th, B-flat, sounds");
  assert.ok(dm7.has(0) && !dm7.has(1), "Dm7's bar is C major: C, no C#");
  const off = new Set(barAt({ ...cfg, chartModes: false }, 3).events.map((e) => ((e.midi % 12) + 12) % 12));
  assert.ok(off.has(0) && !off.has(1), "off, A7's bar is C major");
});
