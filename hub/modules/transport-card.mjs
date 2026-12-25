/* transport-card.mjs — the reference page's Transport card, ported.
 *
 * `static/studies/triadetudes/study.html` is the layout specification, and this
 * is its second card, in its form and order: ◀ Play ▶, the BPM row, Time sig
 * and Bar split, and the hint. Every control id is the reference's own where a
 * twin exists. THE MIXER LEFT THIS CARD (night 58, 261012 — Daniel's 261009 mockup,
 * ruled 261010 as a family-standard decision): the voice and the two level rows
 * were a mixer under the clock's name — rows 3–5 of five — and are now
 * `mixer-card.mjs`, a card of its own beside this one. A TRANSPORT CARD IS THE
 * CLOCK: play · BPM · time signature (with the bar split), three row groups;
 * the reference page carries the same split. The clock still ARMS audio on Play
 * (MIXER { on: true }) — that is the clock's business, not a level.
 *
 * ONE GRID, AND THIS CARD IS NOT ITS OWNER. `metronome-card` owns the clock;
 * this card subscribes to `BEAT`, walks `engine/transport.mjs` along it, and
 * announces the step. To change tempo or meter it announces a `CLOCK` request
 * and renders whatever `CLOCK_STATE` comes back — two views of one clock that
 * cannot drift apart. The mixer is announced the same way (`MIXER`), so the
 * card that realises audio needs to know nothing about this one (§4.2.3).
 *
 * NO PLAYHEAD STRIP. Shell 1 added a pip-per-step row the reference never had;
 * Shell 4 cut it (Daniel, playing the build: "not sure what the value is of the
 * chord tracking lines"). It was a fourth indicator of one fact the timeline
 * (with roman numerals), the score bar highlight and the neck's "4 of 8"
 * already carry — and the "position at a glance" it offered is exactly what
 * this shell's strip mini-transports provide properly.
 */
import { createTransportCore, patternOf, SPLITS } from "../../engine/transport.mjs";
import { CONFIG_CHANGED, CLOCK, CLOCK_STATE, BEAT, STEP_CHANGED, MIXER, PLAY, ATTACK, listen, announce, announceAfter } from "../bus.mjs";
import { DEFAULT_BPM } from "../tempo.mjs";
import { bpmField } from "../bpm-field.mjs";
import { STAGE } from "../stage.mjs";
import { spacePlays } from "../space-play.mjs";

const METERS = Object.keys(SPLITS).map(Number).sort((a, b) => a - b);

export const transportCard = {
  id: "transport-card",
  layer: "surface",
  requires: { transport: true },
  mount_point: "cards",
  order: 1,
  controls: ["prevBtn", "playBtn", "nextBtn", "bpmRange2", "bpmVal2", "meterSel2", "splitSel",
    "clickChk2", "countChk"],

  markup: `
  <h2>Transport</h2>
  <div class="transport">
    <button id="prevBtn" data-control="prevBtn" title="previous chord">&#9664;</button>
    <button id="playBtn" data-control="playBtn" class="trPlay primary">Play</button>
    <button id="nextBtn" data-control="nextBtn" title="next chord">&#9654;</button>
    <span class="trLoop" id="trLoop"></span>
    <span class="trEnd">
      <label class="chk" title="metronome click sound on/off">
        <input type="checkbox" id="clickChk2" data-control="clickChk2" checked> metronome</label>
      <label class="chk"><input type="checkbox" id="countChk" data-control="countChk"> count-in</label>
    </span>
  </div>
  <div class="bpmrow">
    <span class="trLab">BPM</span>
    <input type="range" id="bpmRange2" data-control="bpmRange2" min="15" max="300" value="${DEFAULT_BPM}">
    ${bpmField({ id: "bpmVal2", value: DEFAULT_BPM })}
  </div>
  <div class="row2 alignEnd trSig">
    <div><label>Time sig</label>
      <select id="meterSel2" data-control="meterSel2"></select></div>
    <div><label>Bar split<br>(beats per chord)</label>
      <select id="splitSel" data-control="splitSel"></select></div>
  </div>
  <div class="clpsum">The étude's walk — Play joins the grid at the next bar.</div>
  <div class="hint info">Plays the étude: the arrows step a chord back or forward, and the middle button plays from the first chord — or from the chord you stepped to while stopped. Chords take the bar's slots in order — e.g. 5/4 split 2+3: first chord 2 beats, next chord 3, new bar. If the metronome is running, Play joins it at the next bar — the click you already hear is your count-in. If it isn't, Play starts it (count-in adds one clicked bar first). Sound starts on your first click. What sounds — the voice and each level — lives in the Mixer card beside this one; the click's own level lives in the Metronome card — the metronome owns its sound.</div>`,

  /* Play is red, as the reference's is (until 2026-10-01 through the shell's `.primary`; now by its own rule below) — Daniel reversed
   * the earlier retire-the-red call in the 2026-08-19 side-by-side ("more
   * obvious that it is a play button", shell parity N2). The playing state
   * reads from the button text (Play/Pause), the triad app's own idiom; the
   * trLit class stays on the element as state the gate reads, with no look of
   * its own. */
  styles: `
.trSig{align-items:flex-end}
.trPlay{font-weight:bold}
/* PLAY KEEPS THE ROOT'S RED, BY ROLE (Spec v1.5 §7 rule 8, borrowing 1 — Daniel, 2026-08-19, N2: "more obvious that
 * it is a play button"). Until 2026-10-01 the red rode the shell's .transport button.primary, an APPEARANCE selector that
 * also painted the notepad's Save red on five pages — "nobody decided Save should be red; a selector did" (Daniel,
 * 2026-10-01, narrowing it). The grant now reaches Play by its address and nothing else; .primary is ink. */
#playBtn{background:var(--red);border-color:var(--red)}
${STAGE} #playBtn{color:#FFFFFF}
.trLoop{font-size:12px;color:var(--gray);margin-left:4px}
.trLab{font-size:12px;color:var(--gray)}
.trSig select{width:auto;padding:3px 6px;margin-left:4px}
/* only this module puts a row-end group inside a .transport row (the Play
 * row's metronome + count-in), so the anchor is its own: the .row2>.rowEnd
 * form is shell grammar — two modules use that one */
.trEnd{margin-left:auto;display:flex;gap:9px;align-items:center}
.trEnd .chk{margin:0}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    const present = ctx.door.present || {};

    let steps = 8, meter = 4, splitIdx = 0, bpm = DEFAULT_BPM, running = false;
    let core = createTransportCore({ meter, splitIdx, steps, countIn: false });
    let armed = false, position = 0;
    let armFrom = null, armAt = 0;   // metroOwner: see setPlaying

    const fillMeters = () => {
      const sel = byId("meterSel2"); sel.textContent = "";
      for (const m of METERS) {
        const o = d.createElement("option");
        o.value = String(m); o.textContent = m + "/4";
        if (m === meter) o.selected = true;
        sel.appendChild(o);
      }
    };
    const fillSplits = () => {
      const sel = byId("splitSel"); sel.textContent = "";
      (SPLITS[meter] || []).forEach((p, i) => {
        const o = d.createElement("option");
        o.value = String(i); o.textContent = p.join("+");
        if (i === splitIdx) o.selected = true;
        sel.appendChild(o);
      });
    };
    const showLoop = () => { byId("trLoop").textContent = armed ? "loop " + (core.loop + 1) : ""; };

    /* the click's on/off is NOT here any more (260820.2): it is the clock
     * owner's state (CLOCK_STATE.click) and this card's checkbox is a VIEW of
     * it — changes go out as a CLOCK request, renders come back from the
     * state, so the metronome's own Sound button and this checkbox can never
     * disagree. The levels and the voice are mixer-card's (night 58). */

    /* metroOwner — the reference's rule, carried by name (side-by-side triage
     * 2026-08-19). Play STARTS the clock as "transport" if it is not already
     * running; Pause STOPS it only if the transport owns it (a metronome the
     * user started by hand survives), by naming itself in the stop request —
     * the clock owner honours or ignores that by ownership. The pre-fix path
     * was asymmetric (Play announced run:true, Pause announced nothing), so the
     * clock free-ran after Pause, the next Play armed mid-bar (a partial bar
     * plus a full count-in bar — "two measures"), and a stale `position` meant
     * the first chord never sounded. One defect, three symptoms.
     *
     * POSITION ON PLAY: the étude restarts from STEP 0 — the reference's own
     * rule (etudeToggle sets runStep=0 on every start), so Play after Pause
     * sounds chord 1, not wherever the last run happened to stop. The one case
     * the item flags: the user stepped with prev/next WHILE STOPPED to rehearse
     * from a chosen chord. That is a deliberate act, so it is honoured — a
     * manual step while disarmed sets the arm point; Play from a plain Pause
     * (no step in between) goes back to chord 1. `armFrom` records it. */
    const setPlaying = (want) => {
      byId("playBtn").textContent = want ? "Pause" : "Play";
      byId("playBtn").classList.toggle("trLit", want);
      if (want) {
        const from = armFrom === null ? 0 : armFrom;
        core.setCountIn(byId("countChk").checked);
        core.start(0, { fromStep: from });
        // ARM BEFORE STARTING THE CLOCK. The metronome's start pumps its first
        // BEAT synchronously, inside this announce — so if `armed` is still
        // false at that moment the downbeat (index 0, beat 0) is skipped and the
        // arm lands on beat 1, mid-bar: a 3-beat wait to the next bar line PLUS
        // the full count-in bar, seven beats of count-in for a one-bar request —
        // Daniel's "two measures", and it happened on a COLD first Play too. The
        // pre-fix order (announce first, arm after) hid that under the pause
        // asymmetry; once the clock stopped correctly it stood on its own.
        armed = "pending"; armAt = from;
        announce(d, CLOCK, { run: true, owner: "transport" });
        // sound on, arm audio through the same message the mixer uses
        announce(d, MIXER, { on: true });
      } else {
        armed = false; core.stop(); armFrom = null;
        // stop the clock ONLY IF the transport started it — the owner decides
        announce(d, CLOCK, { run: false, owner: "transport" });
      }
      showLoop();
    };

    fillMeters(); fillSplits(); showLoop();

    /* THE BAR SPLIT AND THE COUNT-IN ARE SAID (night 83 — found by the bench gate, which drives every control of the
     * cards that speak for the bench: the scoping's census was Multetudes', and this door's two were orphans as well).
     * The split went out only on the step request, an event a record cannot keep; the count-in went out nowhere. Both
     * now ride the config, as Multetudes' split ({split}, clock.mjs) and the repeat ({repeat}, night 63) already do, in
     * the same shape — so a saved étude carries them, and restore brings them home through the listener below. Said at
     * boot too: a setting said only when it moves is never recorded at its default. */
    const sayBar = () => announce(d, CONFIG_CHANGED,
      { split: [...((SPLITS[meter] || [])[splitIdx] || [])], countIn: byId("countChk").checked });
    /* the last split HEARD, applied once this meter offers it — a restore says the split before the meter (the config
     * goes first), and a meter change resets the split; clock.mjs keeps its split the same way */
    let wantSplit = null;
    const applySplit = () => {
      const i = wantSplit === null ? -1 : (SPLITS[meter] || []).findIndex((p) => p.join("+") === wantSplit);
      if (i < 0 || i === splitIdx) return false;
      splitIdx = i; core.setSplit(i); byId("splitSel").value = String(i);
      // after the message that moved it has reached everyone — the chord line resets its own split on a meter change
      announceAfter(d, STEP_CHANGED, { index: position, request: true, meter, splitIdx });
      return true;
    };
    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m !== "object") return;
      if (typeof m.countIn === "boolean" && m.countIn !== byId("countChk").checked) {
        byId("countChk").checked = m.countIn; core.setCountIn(m.countIn);
      }
      if (Array.isArray(m.split)) { wantSplit = m.split.join("+"); applySplit(); }
    });

    byId("playBtn").addEventListener("click", () => setPlaying(!armed));
    spacePlays(d, () => byId("playBtn"));   // 2026-12-22: the space bar is this button
    byId("prevBtn").addEventListener("click", () => announce(d, STEP_CHANGED, { index: position - 1, request: true }));
    byId("nextBtn").addEventListener("click", () => announce(d, STEP_CHANGED, { index: position + 1, request: true }));
    /* THE TEMPO IS THE CLOCK'S (night 77, rule 10): the slider and the field (#bpmVal2, hub/bpm-field.mjs's one bpm field)
     * ask; neither paints itself — both are painted from the owner's echo below, so they cannot disagree. */
    byId("bpmRange2").addEventListener("input", (e) => announce(d, CLOCK, { bpm: Number(e.target.value) }));
    byId("bpmVal2").addEventListener("change", (e) => {
      const v = e.target.value === "" ? NaN : +e.target.value;
      if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v });
      else byId("bpmVal2").value = bpm;   // an emptied box asks nothing; the clock's tempo is painted back
    });
    byId("meterSel2").addEventListener("change", (e) => announce(d, CLOCK, { meter: Number(e.target.value) }));
    byId("splitSel").addEventListener("change", (e) => {
      splitIdx = Number(e.target.value); core.setSplit(splitIdx);
      // the timeline draws bars from this split — announce it as a plain value
      announce(d, STEP_CHANGED, { index: position, request: true, meter, splitIdx });
      sayBar();   // night 83: and as the étude's setting
    });
    byId("countChk").addEventListener("change", (e) => { core.setCountIn(e.target.checked); sayBar(); });
    byId("clickChk2").addEventListener("change", (e) => announce(d, CLOCK, { click: e.target.checked }));
    /* a strip mini summoned Play — arm (or disarm) the walk exactly as our own
     * Play button does; setPlaying takes it from there (grid + audio) */
    listen(d, PLAY, (m) => {
      if (!m || typeof m.run !== "boolean") return;
      if (m.run !== !!armed) setPlaying(m.run);
    });

    listen(d, CLOCK_STATE, (m) => {
      if (!m) return;
      running = !!m.running;
      /* painted on EVERY echo, not only on a change: a typed 999 while the clock already runs at 300 must come back
       * as the owner's 300, and a change-only paint would leave the 999 in the box */
      if (typeof m.bpm === "number") { bpm = m.bpm; byId("bpmRange2").value = bpm; byId("bpmVal2").value = bpm; }
      if (typeof m.meter === "number" && m.meter !== meter) {
        core.setMeter(m.meter); meter = m.meter; splitIdx = core.splitIdx; fillMeters(); fillSplits();
        applySplit();   // night 83: the split a restore asked for, once this meter offers it
        sayBar();       // the split the bar now has is the étude's
      }
      if (typeof m.click === "boolean") byId("clickChk2").checked = m.click;
      if (!running && armed) setPlaying(false);
    });

    listen(d, STEP_CHANGED, (m) => {
      if (!m || m.request === true) return;
      if (typeof m.total === "number" && m.total !== steps) { steps = m.total; core.setSteps(steps); }
      if (typeof m.index === "number") {
        position = m.index;
        // a step taken WHILE STOPPED is the user choosing where to rehearse from —
        // Play honours it (see setPlaying); a step during play is just the walk
        if (!armed) armFrom = m.index;
      }
    });

    listen(d, BEAT, (ev) => {
      if (!ev || typeof ev.index !== "number") return;
      if (ev.sub) return;   // a SUBDIVISION click (260929): the grid the étude walks is the beat's
      // JOIN AT THE NEXT BAR: hand start() the beat's place in its bar (ev.beat)
      // so it can find the next bar line rather than joining on this arming beat
      if (armed === "pending") { core.start(ev.index, { fromStep: armAt, beatInBar: ev.beat }); armed = true; }
      if (!armed) return;
      const w = core.beat(ev);
      if (w.countingIn) { byId("trLoop").textContent = "count-in " + w.beatsLeft; return; }
      if (!w.attack) return;
      showLoop();
      const beats = patternOf(meter, splitIdx)[w.step % patternOf(meter, splitIdx).length];
      // THE SOUND travels on its own event (ATTACK, straight to the audio card);
      // the POSITION travels on the request, which the step owner may rightly
      // swallow when nothing moved (0 -> 0 on a cold Play, a length-1 pass on a
      // loop wrap). `attack: true` on the request lets the owner's echo say it
      // was attack-borne, so audio does not sound that echo a second time.
      announce(d, ATTACK, { index: w.step, lead: ev.lead, level: w.level, beats });
      announce(d, STEP_CHANGED, { index: w.step, request: true, attack: true, lead: ev.lead, level: w.level, meter, splitIdx, beats });
    });
    /* the boot announce of the levels and the voice is mixer-card's (night 58) */
    sayBar();   // night 83: the split and the count-in, said at boot
  },
};
