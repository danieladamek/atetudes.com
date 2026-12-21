/* timeline-strip.mjs — v0.9's CHART LINE, LIVE (child 7).
 *
 * Bars of chips, one per chord, widths from the chord's beats — so the split
 * is visible rather than prose (PRD §3). The current chip is red and its bar
 * shaded, exactly v0.9's classes. Every chip derives through the ONE
 * derivation (engine/progression.mjs's chordAt); nothing here spells a
 * chord.
 *
 * THE POSITION OWNER. The étude's place — which chord sounds — lives here:
 * chips and the boards ask with STEP_CHANGED {request:true, index}; this
 * strip clamps into the derived length, wraps ⏮/⏭ around the ends the way a
 * practice loop should, and echoes STEP_CHANGED {index}. Every board renders
 * the echo (§4.2.3). A strip summons the transport; it never owns a timer —
 * and since night 55 (261012) this strip carries no summoner at all: the
 * ⏮ ▶ ⏹ ⏭ that floated over the scroller's right end (position:absolute,
 * z-index 5) was a second copy of the neck's own cluster (#fdMini, the 260919
 * clock row) and it covered the last chord of a long progression — Daniel,
 * 261009. The transport is the neck's, once; the chart line is chips only.
 *
 * THE BASS SUB-LINE: with a reference chosen, each chip carries what its
 * stack becomes over it — compositeOver's read-back name and the slash —
 * v0.9's upperStructureOf line, derived per bar through the same module
 * child 5 landed.
 *
 * THE DRAWING IS THE FAMILY'S (night 43, 261007 — Daniel, 260907: "can we get
 * this standard across the etudes"): engine/chart-line.mjs renders the strip
 * this module used to draw, from DATA this host derives — the chips, their
 * degrees, romans, beats and, because Multetudes HAS a chosen reference, the
 * sub-line. Every other chart line in the family draws through the same
 * module; only the data differs. The position stays HERE: a chip click comes
 * back through onPick and is announced as the same request every board makes.
 */
import { field } from "../../engine/field.mjs";
import { progressionOf, chordAt, beatsOf, keyAt } from "../../engine/progression.mjs";
import { placeReference, compositeOver, REF_OFFSET } from "../../engine/reference.mjs";
import { positionOf } from "../../engine/position.mjs";
import { diatonicTones, objectOffsets } from "../../engine/selection.mjs";
import { CONFIG_CHANGED, STEP_CHANGED, CLOCK_STATE, listen, announce } from "../bus.mjs";
// 260917 item 1: the pick, and the ONE alias site for saved études' `dyad`
import { tonePick, pickOf } from "../../engine/selection.mjs";
import { renderChartLine, chartLineStyles } from "../../engine/chart-line.mjs";
import { objectFollowsTones } from "../object-of-tones.mjs";

export const timelineStrip = {
  id: "timeline-strip",
  layer: "surface",
  requires: { surface: ["multetudes", "player"] },   // 261120: the player door walks the étude too
  mount_point: "boards",
  order: 16,
  controls: ["tlScroll"],

  /* THE HEADER BAND (night 85 — the shell rule: the chevron's only seat is a panel's header, so every panel has one).
   * The words are the board's own collapse summary, shown — not new copy (PO ruling 261053 §8). */
  markup: `
  <div class="bh"><span>The chart line</span></div>
  <span class="clpsum">the chart line</span>
  <div id="tlScroll" data-control="tlScroll"></div>
  <!-- the ⓘ (261013): what this card is for and how to use it — the review sheet is the run note -->
  <div class="hint info">The whole progression in one row: one chip per chord, as wide as the beats it lasts. The dot is the root's degree color in the key (no dot means the root is outside the key), and the numeral under the symbol is its function. Click a chip to jump there; the row scrolls to keep the current bar in view. When a reference tone sits under a chord, a second line names the chord that stack makes.</div>`,

  /* the strip's rules are the family's, scoped under this strip; the sub-line rules
   * because this host derives a sub-line. This module owns no rules of its own: the
   * mini that floated here (position:absolute, top right, z-index 5) is gone — see
   * the header — and the scroller is a scroller, reserving nothing at its end. */
  styles: chartLineStyles("#tlScroll", { subline: true }),
  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;

    /* mirrors of the owners' halves; `index` is MINE (the position) */
    let cfg = { key: "Bb", scale: "major", ref: 0, tuning: null,
      source: "cycle", cycle: "fourths", form: "ii-V-I", custom: "", start: 0,
      object: "tetrad", tones: [1, 3, 5, 7], bass: "root",
      strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3, split: null,
      chartModes: false, chartKeys: null };   // 2026-12-21: modes from the chart — each chip reads against its own key
    let meter = 4;
    let index = 0;

    const render = () => {
      const host = byId("tlScroll");
      const home = field({ key: cfg.key, scale: cfg.scale, ref: cfg.ref, tuning: cfg.tuning });   // night 47
      const prog = progressionOf(cfg, cfg.key, cfg.scale);
      /* MODES FROM THE CHART (2026-12-21): a chip's roman and dot read against the key the chart gives its chord */
      const fieldAt = (ci) => { const k = keyAt(cfg, ci, prog); return k.chart ? field({ key: k.key, scale: k.scale, ref: cfg.ref, tuning: cfg.tuning }) : home; };
      const beats = beatsOf(prog.bars, meter, cfg.split);
      if (index >= prog.chords.length) index = 0;
      const flat = prog.bars.flat();   // the chord index at each chip position
      const bars = prog.bars.map((bar, bi) => bar.map((ci, k) => {
        const fld = fieldAt(ci);
        const c = chordAt(prog, ci, fld, cfg.object, pickOf(cfg));
        /* BOTH LINES (260913, item 5 — the ruling): the roman ALWAYS —
         * it is the only thing on the chip naming function against the
         * key, which is what the whole colour system encodes — and the
         * slash spelling ONLY when a reference is set AND it changes the
         * spelling (a root reference under its own chord adds nothing).
         * Everything derived: the root's name from the field at the
         * chord's own degree, the bass from the same placeReference /
         * compositeOver derivation child 5 landed — never parsed from
         * the symbol, never tabled. The DOT (260918, item 2) is drawn by
         * chart-line.mjs from the degree handed here — an off-key root
         * wears none, honestly. */
        const chip = { symbol: c.symbol, degree: c.degree, roman: c.roman, beats: beats[bi][k] };
        if (cfg.bass !== "none" && cfg.object !== "scale" && c.degree >= 0 && c.tones) {
          const pos = positionOf({ field: home, anchorString: Math.max(...cfg.strings),
            startDegree: cfg.startDeg, nearFret: cfg.nearFret, strings: cfg.strings });
          const rp = placeReference(cfg.bass, c.degree, fld, cfg.strings, pos, pickOf(cfg));
          if (rp.note) {
            const comp = compositeOver(fld, rp.note.keyDeg, c.tones.map((t) => t.pc));
            /* the UPPER-STRUCTURE name under the same principle as the slash
             * (night 43, item 3 — confirmed on the face: the boot étude read
             * "Bbmaj7 / I / Bbmaj7" on every bar, the chord printed twice,
             * because the root reference's composite IS the chord): a name
             * that repeats the chord's own symbol adds nothing. */
            if (comp.name && comp.name !== c.symbol) chip.us = comp.name;
            const rootName = fld.notes[c.degree].name;
            if (comp.bassName !== rootName) chip.slash = `${c.symbol}/${comp.bassName}`;
          }
        }
        return chip;
      }));
      /* the owner's own chips ASK like every other surface (260910,
       * item 1): a click is a request, answered by the same listener
       * that answers the boards'. One grammar — and the walk's audition
       * can tell a click's echo from a config consequence's. */
      renderChartLine(host, { doc: d, bars, index: flat.indexOf(index),
        onPick: (i) => announce(d, STEP_CHANGED, { index: flat[i], request: true }) });
    };

    /* the position: clamp-and-wrap into the DERIVED length, echo the truth */
    const lengthNow = () =>
      progressionOf(cfg, cfg.key, cfg.scale).chords.length;
    const setIndex = (i) => {
      const n = lengthNow();
      index = ((i % n) + n) % n;
      render();
      /* ATTACK-BORNE (260905, item 3's cause): audio-card sounds plain step
       * echoes through its tetrad pass — legitimate in the tetrad doors,
       * WRONG here, where it played a disconnected four-voice chord on every
       * bar's downbeat (and on every chip click), straight into WebAudio and
       * invisible to the NOTE stream. In THIS door every step sound travels
       * on the walk's schedule, so every echo carries the family's own flag
       * for exactly that: the sound already travelled. */
      announce(d, STEP_CHANGED, { index, attack: true });
    };

    objectFollowsTones(d);   // the object is the name the tones make, whatever this door mounts (261121)
    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m !== "object") return;
      let changed = false;
      for (const k of Object.keys(cfg))
        if (k in m && JSON.stringify(m[k]) !== JSON.stringify(cfg[k])) {
          cfg = { ...cfg, [k]: Array.isArray(m[k]) ? [...m[k]] : m[k] }; changed = true;
        }
      if (changed) {
        const n = lengthNow();
        /* the one echo that skipped the flag (260910, measured): parked on a
         * high bar, a shrinking progression reset the index and announced
         * PLAIN — audio-card's tetrad pass sounded a foreign chord on it,
         * the exact 260905 signature. The reset is a renumbering, not a
         * click: attack-borne (no second sounding path), and no request
         * precedes it (no audition). The comment on setIndex is the law;
         * this line now obeys it. */
        if (index >= n) { index = 0; announce(d, STEP_CHANGED, { index, attack: true }); }
        render();
      }
    });
    listen(d, STEP_CHANGED, (m) => {
      if (!m || typeof m.index !== "number") return;
      if (m.request === true) { setIndex(m.index); return; }   // the owner answers
      if (m.index !== index) { index = m.index; render(); }     // adopt an echo (the walk's)
    });
    listen(d, CLOCK_STATE, (m) => {
      if (m && typeof m.meter === "number" && m.meter !== meter) { meter = m.meter; render(); }
    });

    render();
    announce(d, STEP_CHANGED, { index, attack: true });   // boot echo — attack-borne too
  },
};
