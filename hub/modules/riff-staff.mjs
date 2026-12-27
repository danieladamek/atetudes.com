/* riff-staff.mjs — THE STAFF CARD (RiffRaft Too v0.7.0, Daniel 2026-12-27: "make sure that riffraft too incorporates the
 * staff representation consistent with the rest of the apps").
 *
 * The picked track written on the family's staff, under the roll: a grand staff for keys and synth (the right hand from
 * middle C up on the treble, the left under it on the bass clef), one bass clef for a bass, written an octave above where
 * it sounds with the 8 under the clef. Four bars to a row (two on a phone), the riff's chords over their bars, bar numbers
 * in gray. Every notehead wears its degree color in the riff's key with the degree inside, a note outside the key is the
 * roll's mark — outlined in the color of the degree it alters, faint stripes inside, the altered degree in its label
 * (Daniel's pick, 2026-12-27) — and there is no key signature: every note carries its own
 * accidental, spelled as the riff spells it (Multetudes' score and Substitute Teacher's staff do the same). A riff with no
 * key is written in ink. The playhead rides the staff as it rides the roll.
 *
 * Nothing here derives music: the written values, ties, rests, beams, degrees and spellings come from the engine's
 * writeStaff, asserted there; this card only places them. Colors read from the page's --ink, --gray and --card, so the
 * staff is right on the dark stage and in the light theme without a stage rule.
 */
import { writeStaff, TICKS } from "../../engine/riff-staff.mjs";
import { barsOf } from "../../engine/riff-comp.mjs";
import { trackName } from "../../engine/riff-edit.mjs";
import { FAM_COLOR, FAM_TEXT } from "../palette.mjs";
import { listen } from "../bus.mjs";
import { listenRiff, riffUi, listenRiffUi, RIFF_HEAD } from "../riff-bus.mjs";

const SVGNS = "http://www.w3.org/2000/svg";
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const ACC = { "-2": "\u{1D12B}", "-1": "\u266D", 1: "\u266F", 2: "\u{1D12A}" };
const HS = 5;                                     // half a staff space: one step of pitch
const TREBLE_TOP = 38, BASS_TOP = 26;             // F5 and A3, the top lines (step = octave * 7 + letter)
const MID = { treble: 34, bass: 22 };             // B4 and D3, the middle lines: the stems turn here
const STEM = 30;

export const riffStaff = {
  id: "riff-staff",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-staff-card",
  order: 3,
  controls: ["rfStaff", "rfStaffSay"],

  markup: `
  <h2>Staff</h2>
  <p class="rf-staffsay" id="rfStaffSay" data-control="rfStaffSay" role="status"></p>
  <svg id="rfStaff" data-control="rfStaff" role="img" aria-label="the picked track on the staff"></svg>
  <div class="hint info">The picked track written on the staff, four bars to a row (two on a phone), under the riff's chords. Keys and synth are written on a grand staff, the notes from middle C up on the treble and the rest on the bass clef; a bass is written an octave above where it sounds, the 8 under the clef. Each note wears the color of its degree in the riff's key, with the degree inside; a note outside the key is outlined in the color of the degree it alters, with faint stripes inside and that degree in it, as on the roll. There is no key signature: every note carries its own accidental. The staff writes each start and length to the nearest 32nd, or in a beat played in triplets to the nearest 16th triplet with a 3 over the beat; notes that start together as one chord, and a note held past the next one up to where that one starts (the roll keeps its true length). Drums are not written on the staff.</div>`,

  styles: `
#rfStaff{width:100%;height:auto;display:block}
.rf-staffsay{margin:0 56px 8px 0;font-size:13px;color:var(--gray);min-height:18px}`,

  mount(ctx) {
    const d = ctx.doc, w = d.defaultView, byId = ctx.byId;
    const svg = byId("rfStaff"), say = byId("rfStaffSay");
    const el = (t, a, p) => { const e = d.createElementNS(SVGNS, t); for (const k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; };
    const txt = (a, s, p) => { const t = el("text", a, p); t.textContent = s; return t; };
    let riff = null, geo = null, head = null, raf = null, heads = [];

    let made = {};
    /* one stripe pattern a family and weight, made when first needed (the svg is drawn afresh each time) */
    const stripes = (fam, open) => {
      const id = `rfSt${fam}${open ? "o" : ""}`;
      if (!made[id]) {
        const defs = svg.querySelector("defs") || el("defs", {});
        const pat = el("pattern", { id, width: 4, height: 4, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
        el("rect", { width: 4, height: 4, style: "fill:var(--card)" }, pat);
        el("rect", { width: 1.6, height: 4, style: `fill:${fam === "5" ? "var(--ink)" : FAM_COLOR[fam]};opacity:${open ? 0.4 : 0.7}` }, pat);
        made[id] = true;
      }
      return `url(#${id})`;
    };
    const draw = () => {
      svg.textContent = ""; geo = null; heads = []; made = {};
      if (!riff) return;
      const ti = Math.min(riffUi(d).track, riff.tracks.length - 1), t = riff.tracks[ti];
      const written = writeStaff(riff, ti);
      const name = trackName(t);
      if (!written) {
        say.textContent = `${name} is a drum track: drums are not written on the staff. Pick a track with pitches.`;
        svg.setAttribute("viewBox", "0 0 10 1"); return;
      }
      say.textContent = `${name}${name === t.inst ? "" : ` (${t.inst})`}${riff.key ? "" : ", in ink: give the riff a key to color its notes"}`;
      const { staves, bars, bar } = written;
      const narrow = w.innerWidth < 640, PER = narrow ? 2 : 4;
      /* drawn at the size of Substitute Teacher's staff: a riff shorter than a row spreads its bars across it */
      const W = narrow ? 400 : 820, X0 = 70, BW = (W - X0 - 8) / Math.min(PER, bars.length), PADL = 22, PADR = 12;
      const ink = "var(--ink)", gray = "var(--gray)";
      const stepOf = (n) => n.oct * 7 + LETTERS.indexOf(n.letter);
      const chords = barsOf(riff);
      const rows = [];
      for (let r = 0; r * PER < bars.length; r++) rows.push({ first: r * PER, bars: bars.slice(r * PER, r * PER + PER) });

      /* each row as tall as its notes: room above for the chords and high stems, between the staves for both, below */
      let y = 4;
      for (const row of rows) {
        const range = staves.map((_, si) => {
          const st = row.bars.flatMap((b) => b[si].flatMap((p) => p.notes.map(stepOf)));
          return st.length ? [Math.min(...st), Math.max(...st)] : null;
        });
        const top = (_, si) => (staves[si].clef === "treble" ? TREBLE_TOP : BASS_TOP);
        row.ys = []; row.top = y;
        staves.forEach((st, si) => {
          const r = range[si], t0 = top(null, si);
          const above = Math.max(0, r ? (r[1] - t0) * HS + STEM - 6 : 0) + (si === 0 ? 46 : 26);
          const prevBelow = si === 0 ? 0 : Math.max(0, range[si - 1] ? (top(null, si - 1) - 8 - range[si - 1][0]) * HS : 0) + 4;
          y += si === 0 ? above : Math.max(above, prevBelow + 30);
          row.ys.push(y); y += 8 * HS;
        });
        const last = range[staves.length - 1], lt = top(null, staves.length - 1);
        y += Math.max(0, last ? (lt - 8 - last[0]) * HS : 0) + 36;
        row.bottom = y;
      }
      svg.setAttribute("viewBox", `0 0 ${W} ${y}`);
      /* SPACING: the staves of a bar share one time line, and each stretch between two starts is as wide as the square root
       * of its length (a 16th is not crowded to a quarter of a quarter's room), the whole bar justified to its width */
      const COLS = Math.min(PER, bars.length);
      const spacing = bars.map((row) => {
        const ats = [...new Set([0, bar, ...row.flatMap((ps) => ps.map((p) => p.at))])].sort((a, c) => a - c);
        const wts = ats.slice(1).map((a, i) => 0.8 + Math.sqrt((a - ats[i]) / 24));
        const sum = wts.reduce((q, v) => q + v, 0), xs = [0];
        wts.forEach((v) => xs.push(xs[xs.length - 1] + v / sum));
        return { ats, xs };
      });
      const xAt = (bi, at) => {
        const { ats, xs } = spacing[bi], left = X0 + (bi % COLS) * BW + PADL, room = BW - PADL - PADR;
        let i = 0; while (i < ats.length - 2 && ats[i + 1] <= at) i++;
        const f = Math.min(1, Math.max(0, (at - ats[i]) / (ats[i + 1] - ats[i])));
        return left + (xs[i] + f * (xs[i + 1] - xs[i])) * room;
      };
      geo = { rows, PER, xAt, bar, X0, BW };

      rows.forEach((row, ri) => {
        const yOf = (si, step) => row.ys[si] - (step - (staves[si].clef === "treble" ? TREBLE_TOP : BASS_TOP)) * HS;
        const xEnd = X0 + row.bars.length * BW;
        /* the staves, the clefs, the meter on the first row, the barlines */
        staves.forEach((st, si) => {
          const TY = row.ys[si];
          for (let k = 0; k < 5; k++) el("line", { x1: 8, y1: TY + k * 2 * HS, x2: xEnd, y2: TY + k * 2 * HS, style: `stroke:${gray};opacity:.55`, "stroke-width": 1 });
          if (st.clef === "treble") txt({ x: 10, y: yOf(si, 30 + 2) + HS * 2.1, "font-size": String(HS * 8), "font-family": "serif", style: `fill:${ink}` }, "\u{1D11E}");
          else {
            txt({ x: 12, y: yOf(si, 24) + HS * 2.4, "font-size": String(HS * 5.4), "font-family": "serif", style: `fill:${ink}` }, "\u{1D122}");
            if (st.octave) txt({ x: 24, y: TY + 8 * HS + 13, "text-anchor": "middle", "font-size": "11", style: `fill:${gray}` }, "8");
          }
          if (ri === 0) for (const [v, k] of [[riff.sig.n, 2], [riff.sig.d, 6]])
            txt({ x: X0 - 16, y: TY + k * HS + 6, "text-anchor": "middle", "font-size": "17", "font-weight": "bold", style: `fill:${ink}` }, String(v));
        });
        const yTop = row.ys[0], yBot = row.ys[staves.length - 1] + 8 * HS;
        el("line", { x1: 8, y1: yTop, x2: 8, y2: yBot, style: `stroke:${gray}`, "stroke-width": 1.2 });
        row.bars.forEach((_, b) => {
          const bi = row.first + b, x1 = X0 + (b + 1) * BW, end = bi === bars.length - 1;
          el("line", { x1: end ? x1 - 4 : x1, y1: yTop, x2: end ? x1 - 4 : x1, y2: yBot, style: `stroke:${gray}`, "stroke-width": 1 });
          if (end) el("line", { x1: x1 - 1, y1: yTop, x2: x1 - 1, y2: yBot, style: `stroke:${ink}`, "stroke-width": 2.6 });
          txt({ x: X0 + b * BW + 3, y: row.top + 10, "font-size": "10", style: `fill:${gray}` }, String(bi + 1));
          const ch = chords[bi] || [];
          ch.map((c) => c.replace(/^([A-G])b/, "$1\u266D").replace(/^([A-G])#/, "$1\u266F").replace(/\/([A-G])b/, "/$1\u266D").replace(/\/([A-G])#/, "/$1\u266F"))
            .forEach((c, j) => txt({ x: X0 + b * BW + PADL - 6 + j * ((BW - PADL) / ch.length), y: row.top + 26, "font-size": "14", "font-weight": "bold", style: `fill:${ink}` }, c));
        });

        /* the notes, staff by staff */
        staves.forEach((st, si) => {
          const TY = row.ys[si], mid = MID[st.clef];
          const ledgers = (x, step) => {
            const t0 = st.clef === "treble" ? TREBLE_TOP : BASS_TOP, b0 = t0 - 8;
            for (let s = t0 + 2; s <= step; s += 2) el("line", { x1: x - 10, y1: yOf(si, s), x2: x + 10, y2: yOf(si, s), style: `stroke:${gray}`, "stroke-width": 1 });
            for (let s = b0 - 2; s >= step; s -= 2) el("line", { x1: x - 10, y1: yOf(si, s), x2: x + 10, y2: yOf(si, s), style: `stroke:${gray}`, "stroke-width": 1 });
          };
          const groups = new Map();   // beam id → the stems' tips, settled after every head of the group is placed
          const tuplets = new Map();  // triplet beat → the x of each piece under its 3, and the highest head
          row.bars.forEach((pieces, b) => {
            const bi = row.first + b;
            pieces[si].forEach((p, pi) => {
              const x = xAt(bi, p.at);
              if (p.tuplet) {
                const tp = tuplets.get(p.tuplet) || { xs: [], top: TY };
                tp.xs.push(x); for (const n of p.notes) tp.top = Math.min(tp.top, yOf(si, stepOf(n)) - STEM);
                tuplets.set(p.tuplet, tp);
              }
              if (p.rest) { rest(x, p, TY, b); return; }
              const steps = p.notes.map(stepOf);
              const avg = steps.reduce((s, v) => s + v, 0) / steps.length;
              const up = avg < mid;
              const open = p.written >= 48;   // a half (dotted or not) or a whole: an open head
              /* a second (two notes a step apart) sets one head beside the stem, as a chord is written */
              const ns = p.notes.map((n) => ({ n, step: stepOf(n) })).sort((a, c) => a.step - c.step);
              let prev = null, side = false;
              const accCols = [];
              const order = up ? ns : [...ns].reverse();
              for (const it of order) {
                side = prev && Math.abs(it.step - prev.step) === 1 ? !side : false;
                it.x = x + (side ? (up ? 12.4 : -12.4) : 0); prev = it;
              }
              for (const it of ns) {
                const yy = yOf(si, it.step), n = it.n;
                ledgers(it.x, it.step);
                const col = n.fam ? FAM_COLOR[n.fam] : ink;
                /* an open head is the card's color inside its degree's outline (ink for the 5 and for no key); the 5's filled
                 * black head keeps the white ring it wears on the stage */
                const style = open ? `fill:var(--card);stroke:${n.fam === "5" || !n.fam ? ink : col};stroke-width:2`
                  : `fill:${col}${n.fam === "5" ? ";stroke:var(--ring5,none);stroke-width:1.2" : ""}`;
                /* A NOTE OUTSIDE THE KEY is the roll's mark (Daniel 261227, his pick on the card): outlined in the color of the
                 * degree it alters (ink for the 5), faint stripes of that color inside — fainter in an open head, so a half note
                 * outside the key still reads lighter than a quarter */
                const line = n.fam === "5" ? ink : col;
                const outStyle = n.out ? `fill:${stripes(n.fam, open)};stroke:${line};stroke-width:${open ? 2 : 1.6}` : null;
                const attrs = { style: outStyle || style, "data-pitch": n.pitch, "data-bar": bi + 1, "data-at": p.at, "data-len": p.len, ...(n.out ? { "data-out": "1" } : {}) };
                el("ellipse", { ...attrs, cx: it.x, cy: yy, rx: 6.6, ry: 5.1, transform: `rotate(-14 ${it.x} ${yy})` });
                if (n.label) txt({ x: it.x, y: yy + 2.4, "text-anchor": "middle", "font-size": n.label.length > 1 ? "6" : "7", "font-weight": "bold",
                  style: n.out ? `fill:${line};paint-order:stroke;stroke:var(--card);stroke-width:2.5px;pointer-events:none`
                    : `fill:${open ? (n.fam === "5" ? ink : col) : FAM_TEXT[n.fam]};pointer-events:none` }, n.label);
                if (n.acc) {
                  let c = 0; while (accCols.some((a) => a.c === c && Math.abs(a.step - it.step) < 6)) c++;
                  accCols.push({ c, step: it.step });
                  txt({ x: Math.min(...ns.map((q) => q.x)) - 14 - c * 9, y: yy + 4.5, "text-anchor": "middle", "font-size": "14", style: `fill:${ink}` }, ACC[n.acc]);
                }
                if (p.dots) {
                  const dy = it.step % 2 === 0 ? -HS : 0;   // a dot on a line moves up into the space
                  el("circle", { cx: Math.max(...ns.map((q) => q.x)) + 11, cy: yy + dy, r: 1.8, style: `fill:${ink}` });
                }
                heads.push({ bi, at: p.at, len: p.len, x: it.x, y: yy, ri, si, tie: p.tie, midi: n.midi, up, pi });
              }
              if (p.written >= 96) return;   // a whole note has no stem
              const lo = yOf(si, ns[0].step), hi = yOf(si, ns[ns.length - 1].step);
              const sx = up ? x + 6.2 : x - 6.2;
              if (p.beam) {
                const g = groups.get(p.beam) || { items: [] };
                g.items.push({ p, x, lo, hi, avg }); groups.set(p.beam, g);
              } else {
                const tip = up ? hi - STEM : lo + STEM;
                el("line", { x1: sx, y1: up ? lo : hi, x2: sx, y2: tip, style: `stroke:${ink}`, "stroke-width": 1.2 });
                for (let f = 0; f < p.beams; f++) {
                  const fy = tip + (up ? f * 6 : -f * 6);
                  el("path", { d: up ? `M${sx} ${fy} c1 5 8 7 7 15` : `M${sx} ${fy} c1 -5 8 -7 7 -15`, style: `fill:none;stroke:${ink}`, "stroke-width": 1.8 });
                }
              }
            });
          });
          /* a 3 over each triplet beat, in a bracket open at the number, above its highest stem */
          for (const [id, { xs, top }] of tuplets) {
            const xa = Math.min(...xs) - 7, xb = Math.max(...xs) + 7, xm = (xa + xb) / 2, yb = Math.min(TY - 6, top - 8);
            const g = el("g", { style: `stroke:${ink};fill:none`, "stroke-width": 1, "data-tuplet": id });
            el("path", { d: `M${xa} ${yb + 4}V${yb}H${xm - 6}M${xm + 6} ${yb}H${xb}V${yb + 4}` }, g);
            txt({ x: xm, y: yb + 4, "text-anchor": "middle", "font-size": "11", "font-style": "italic", "font-weight": "bold", style: `fill:${ink};stroke:none` }, "3", g);
          }
          /* beams: one direction a group, the beam flat past its farthest head */
          for (const { items } of groups.values()) {
            const avg = items.reduce((s, i) => s + i.avg, 0) / items.length, up = avg < mid;
            const tip = up ? Math.min(...items.map((i) => i.hi)) - STEM : Math.max(...items.map((i) => i.lo)) + STEM;
            for (const i of items) {
              i.sx = up ? i.x + 6.2 : i.x - 6.2;
              el("line", { x1: i.sx, y1: up ? i.lo : i.hi, x2: i.sx, y2: tip, style: `stroke:${ink}`, "stroke-width": 1.2 });
            }
            const th = 4, gap = 6.5;
            for (let k = 0; k < 3; k++) {
              const yb = up ? tip + k * gap : tip - k * gap - th;
              items.forEach((i, j) => {
                if (i.p.beams <= k) return;
                const nx = items[j + 1], pv = items[j - 1];
                if (nx && nx.p.beams > k) el("rect", { x: i.sx, y: yb, width: nx.sx - i.sx, height: th, style: `fill:${ink}` });
                else if (!(pv && pv.p.beams > k) && k > 0) {   // a stub, toward the neighbor
                  const toward = nx ? 1 : -1;
                  el("rect", { x: toward > 0 ? i.sx : i.sx - 8, y: yb, width: 8, height: th, style: `fill:${ink}` });
                }
              });
            }
          }
        });
      });

      /* ties: from each tied head to the same pitch's next head on its staff */
      for (const h of heads) {
        if (!h.tie) continue;
        const nx = heads.find((q) => q.si === h.si && q.midi === h.midi && (q.bi > h.bi || (q.bi === h.bi && q.at > h.at)));
        if (!nx) continue;
        const dir = h.up ? 1 : -1, x1 = h.x + 5, y1 = h.y + dir * 6;
        const x2 = nx.ri === h.ri ? nx.x - 5 : X0 + Math.min(PER, bars.length) * BW - 4, y2 = y1;
        el("path", { d: `M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + dir * 7} ${x2} ${y2}`, style: `fill:none;stroke:${ink}`, "stroke-width": 1.4 });
        if (nx.ri !== h.ri) { const xa = X0 + 6, xb = nx.x - 5, yy = nx.y + dir * 6;
          el("path", { d: `M${xa} ${yy} Q${(xa + xb) / 2} ${yy + dir * 7} ${xb} ${yy}`, style: `fill:none;stroke:${ink}`, "stroke-width": 1.4 }); }
      }
      geo.head = el("line", { style: "stroke:var(--mark,#212126);stroke-width:1.5px;pointer-events:none;display:none", x1: 0, x2: 0, y1: 0, y2: 0 });

      /* a rest, in ink: a whole bar's rest hangs from the fourth line in the bar's middle */
      function rest(x, p, TY, b) {
        const m = TY + 4 * HS;
        if (p.len === bar && p.at === 0) { const cx = X0 + b * BW + BW / 2; el("rect", { x: cx - 7, y: TY + 2 * HS, width: 14, height: HS, style: `fill:${ink}`, "data-rest": p.len }); return; }
        const plain = p.written;
        let g;
        if (plain >= 96) g = el("rect", { x: x - 7, y: TY + 2 * HS, width: 14, height: HS, style: `fill:${ink}` });
        else if (plain === 48) g = el("rect", { x: x - 7, y: m - HS, width: 14, height: HS, style: `fill:${ink}` });
        else if (plain === 24) g = el("path", { d: `M${x - 2} ${m - 12} l5 6 l-4 5 l5 6 c-4 -2 -7 0 -3 5`, style: `fill:none;stroke:${ink};stroke-linejoin:round`, "stroke-width": 2.4 });
        else {
          const k = plain === 12 ? 1 : plain === 6 ? 2 : 3;
          g = el("g", { style: `fill:${ink};stroke:${ink}` });
          el("line", { x1: x + 3 + k, y1: m - 6 - (k - 1) * 3, x2: x - 2, y2: m + 9 + (k > 1 ? 4 : 0), "stroke-width": 1.4 }, g);
          for (let j = 0; j < k; j++) el("circle", { cx: x - 1 + j * 1.5, cy: m - 5 + j * 6, r: 2.2, style: "stroke:none" }, g);
        }
        g.setAttribute("data-rest", p.len);
        if (p.dots) el("circle", { cx: x + 10, cy: m - HS, r: 1.8, style: `fill:${ink}` });
      }
    };

    const paint = () => { if (riff) { draw(); } };
    listenRiff(d, (r) => { riff = r; paint(); });
    listenRiffUi(d, () => paint());
    let narrow = w.innerWidth < 640;
    w.addEventListener("resize", () => { const n = w.innerWidth < 640; if (n !== narrow) { narrow = n; paint(); } });

    /* the playhead, carried between beats by the frame clock, as the roll carries it */
    listen(d, RIFF_HEAD, (m) => {
      if (!m || !m.playing) { head = null; if (raf) { w.cancelAnimationFrame(raf); raf = null; } if (geo && geo.head) geo.head.style.display = "none"; return; }
      head = { at: m.at, t: w.performance.now() / 1000 + m.lead, wholeSec: m.wholeSec };
      if (!raf) raf = w.requestAnimationFrame(tick);
    });
    const tick = () => {
      raf = null;
      if (!head || !geo || !riff || !geo.head) return;
      const barWhole = riff.sig.n / riff.sig.d, loop = riff.bars * barWhole;
      let pos = head.at + Math.max(0, w.performance.now() / 1000 - head.t) / head.wholeSec;
      pos = ((pos % loop) + loop) % loop;
      const bi = Math.floor(pos / barWhole), row = geo.rows[Math.floor(bi / geo.PER)];
      if (row) {
        const X = geo.xAt(bi, ((pos - bi * barWhole) * TICKS));
        const l = geo.head;
        l.setAttribute("x1", X); l.setAttribute("x2", X);
        l.setAttribute("y1", row.ys[0] - 10); l.setAttribute("y2", row.ys[row.ys.length - 1] + 8 * HS + 10);
        l.style.display = "";
      }
      raf = w.requestAnimationFrame(tick);
    };
  },
};
