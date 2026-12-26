/* riff-transport.mjs — PLAY AND RECORD (RiffRaft Too, step 2, Daniel 261225 — docs/riffraft-door.md §5).
 *
 * THE LOOP RIDES THE FAMILY'S CLOCK. Play asks the metronome card to run (CLOCK, owner "riff") at the riff's tempo and
 * meter, and every BEAT it announces is where the loop is: the notes that start inside that beat are scheduled ahead
 * by the beat's own lead, so the riff and the click are one grid and never drift. The riff's tempo and the metronome's
 * are one fact: open a riff and the metronome takes its tempo and meter; move the metronome and the riff's tempo moves
 * (one undo per run of changes). The metronome's own Stop stops the riff too; a metronome started by hand keeps going
 * when the riff stops.
 *
 * RECORD plays the loop and writes what is played into the chosen track: from the computer's keys (A to ; is a piano
 * octave and a bit, Z and X move it) or from a MIDI keyboard (Connect MIDI). A take may count in a bar first, may add to
 * the track (overdub) or replace it, and lands on the quantize grid. Each note is written into the riff as it is let go,
 * so the roll fills as you play; the whole take is one undo.
 *
 * Every change to the riff goes through engine/riff-edit.mjs; every sound through the family's voices (hub/voice-out.mjs).
 */
import { eventsOf, eventsBetween, wholeSeconds, loopLength, addNote, clearTrack, setShape, snap, gridOf, fcmp, GRID_NAMES,
  KEY_SEMITONES, OCTAVE_KEYS, heardLevels, mixOf, fadd, stepBack, GRIDS, startFrac, removeNotes } from "../../engine/riff-edit.mjs";
import { fracValue, frac, notesOf } from "../../engine/midi-loop.mjs";
import { instVoice, levelOf, drumSpec, DRUM_KEYS } from "../../engine/riff-voices.mjs";
import { CLOCK, CLOCK_STATE, BEAT, announce, listen } from "../bus.mjs";
import { setRiff, riffOf, listenRiff, undoRiff, redoRiff, canUndo, canRedo, riffUi, setRiffUi, listenRiffUi, RIFF_HEAD } from "../riff-bus.mjs";
import { voiceOut } from "../voice-out.mjs";
import { channelsOf } from "../../engine/smf.mjs";
import { spacePlays } from "../space-play.mjs";
import { bpmField } from "../bpm-field.mjs";
import { describeRiff } from "../../engine/riff.mjs";
import { parseSig } from "../../engine/midi-loop.mjs";

const GRID_LABEL = { off: "off", "1/4": "quarters", "1/8": "8ths", "1/16": "16ths", "1/8T": "8th triplets", "1/16T": "16th triplets" };
const SIGS = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8", "12/8"];

export const riffTransport = {
  id: "riff-transport",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-bar-card",
  order: 1,
  controls: ["rfPlayBtn", "rfRecBtn", "rfLamp", "rfTempo", "rfSig", "rfBars", "rfCountChk", "rfQuantSel", "rfTakeSel",
    "rfClickChk", "rfUndoBtn", "rfRedoBtn", "rfMidiBtn", "rfMidiOut", "rfOct", "rfPlaySay", "rfReadout"],

  /* THE RECORDER'S BAR (Daniel, 261226, the Recorder layout on his card): everything that runs the take on one line —
   * Play and Record, the beat, the tempo, time and bars, then how a take lands — with the metronome folded into it. The
   * metronome card itself is hidden on this door; its clock still runs, and this bar is a view of it. */
  markup: `
  <h2>Play</h2>
  <div class="rf-tb">
    <div class="rf-tb-main">
      <button id="rfPlayBtn" data-control="rfPlayBtn" class="primary" title="play the loop">▶ Play</button>
      <button id="rfRecBtn" data-control="rfRecBtn" aria-pressed="false" title="record into the chosen track">● Record</button>
      <span class="rf-lamp" id="rfLamp" data-control="rfLamp" aria-hidden="true"></span>
      <label class="rf-f">Tempo ${bpmField({ id: "rfTempo", value: 120 })}</label>
      <label class="rf-f">Time <select id="rfSig" data-control="rfSig">${SIGS.map((g) => `<option value="${g}"${g === "4/4" ? " selected" : ""}>${g}</option>`).join("")}</select></label>
      <label class="rf-f">Bars <input type="number" id="rfBars" data-control="rfBars" min="1" max="64" step="1" value="2"></label>
    </div>
    <div class="rf-tb-more">
      <label class="rf-f rf-chk"><input type="checkbox" id="rfCountChk" data-control="rfCountChk" checked> Count in</label>
      <label class="rf-f">Quantize <select id="rfQuantSel" data-control="rfQuantSel">${GRID_NAMES.map((g) => `<option value="${g}"${g === "1/8" ? " selected" : ""}>${GRID_LABEL[g]}</option>`).join("")}</select></label>
      <label class="rf-f">Take <select id="rfTakeSel" data-control="rfTakeSel"><option value="overdub" selected>adds</option><option value="replace">replaces</option></select></label>
      <label class="rf-f rf-chk"><input type="checkbox" id="rfClickChk" data-control="rfClickChk" checked> Click</label>
      <button id="rfUndoBtn" data-control="rfUndoBtn" title="undo (Ctrl or ⌘ Z)" disabled>Undo</button>
      <button id="rfRedoBtn" data-control="rfRedoBtn" title="redo (Shift Ctrl or ⌘ Z)" disabled>Redo</button>
    </div>
  </div>
  <div class="rf-tb-foot">
    <span class="rf-readout" id="rfReadout" data-control="rfReadout"></span>
    <span class="rf-oct" id="rfOct" data-control="rfOct"></span>
    <button id="rfMidiBtn" data-control="rfMidiBtn" title="play and record from a MIDI keyboard">Connect MIDI</button>
    <select id="rfMidiOut" data-control="rfMidiOut" hidden aria-label="send the riff to a MIDI output" title="send the riff to a synth or a music program as it plays, each track on its own channel (the drums on 10)"><option value="">Send MIDI: off</option></select>
    <span class="rf-psay" id="rfPlaySay" data-control="rfPlaySay" role="status"></span>
  </div>
  <div class="hint info">Play loops the riff; the click is the family metronome, at the riff's tempo. Record plays the loop and writes what you play into the track picked beside the roll, from the computer's keys (the row A S D F G H J K is the white keys from C, the row above the black keys; Z and X move the octave) or from a MIDI keyboard. Count in gives a bar of clicks first. Quantize puts each note you play or draw on that grid; a take adds to the track or replaces it. The space bar plays and stops.</div>`,

  styles: `
.rf-bar-card{position:sticky;top:0;z-index:50}
.rf-tb{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}
.rf-tb-main,.rf-tb-more{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
.rf-tb button{font:inherit;font-size:13.5px;padding:6px 12px;border:1px solid var(--line);border-radius:8px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
.rf-tb button.primary{background:var(--ink);border-color:var(--ink);color:var(--onink,#fff);font-weight:bold;min-width:84px}
.rf-tb button:disabled{opacity:.45;cursor:default}
.rf-f{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--gray)}
.rf-f select,.rf-f input[type=number]{font:inherit;font-size:13.5px;color:var(--ink);background:var(--field,#fff);border:1px solid var(--line);border-radius:7px;padding:4px 6px}
#rfBars{width:52px}
.rf-lamp{display:flex;gap:5px}
.rf-lamp i{width:9px;height:9px;border-radius:50%;background:var(--line);display:block}
.rf-tb-foot{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;margin-top:8px;font-size:12px;color:var(--gray);min-height:26px}
.rf-readout{color:var(--ink)}
.rf-tb-foot select{font:inherit;font-size:12px;padding:2px 6px;border:1px solid var(--line);border-radius:7px;background:var(--field,#fff);color:var(--ink)}
.rf-tb-foot button{font:inherit;font-size:12px;padding:3px 9px;border:1px solid var(--line);border-radius:7px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
@media (max-width:600px){
  .rf-bar-card{position:fixed;top:auto;bottom:0;left:0;right:0;margin:0!important;border-radius:14px 14px 0 0!important;padding:10px 12px!important}
  .rf-tb-more,.rf-tb-foot,.rf-lamp,.rf-bar-card>.infoBtn{display:none!important}
  .rf-bar-card>h2{font-size:11px;margin:0 0 6px;line-height:20px}
  .rf-tb-main{flex-wrap:nowrap;gap:8px}
  .rf-tb-main .rf-f:nth-of-type(n+2){display:none}
  .rf-tb button{padding:9px 12px}
  .rf-f .clk-bpm{width:58px}
}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId, w = d.defaultView;
    const out = voiceOut(d);
    const say = (msg) => { byId("rfPlaySay").textContent = msg; };

    /* the audio context waits for a gesture: the first press anywhere makes it */
    const arm = () => out.audio();
    d.addEventListener("pointerdown", arm, true);
    d.addEventListener("keydown", arm, true);

    let riff = null, events = [], mounted = false;   // mounted: the keys' line can be painted (it is declared below)
    let clock = { running: false, bpm: 120, meter: 4, click: true, owner: null };
    let playing = false, recording = false;
    let anchor = null;        // { k, t }: the loop's beat k (counted from the loop's first downbeat) sounds at context time t
    let counting = 0;         // bars of count-in still to hear before the loop starts
    let beatsSinceAnchor = -1;
    let waiting = false;      // Play pressed, the next downbeat not yet heard
    let takeOpen = false;     // the take has written its first change (so the rest of it continues that undo)
    let lastTempoPush = false;
    const held = new Map();   // midi → { at: loop position in whole notes when pressed, vel }

    /* ---------- the riff, heard ---------- */
    /* THE MIXER (step 3): each track's strip takes what is heard of it — mute and solo applied — and its pan */
    const applyMix = () => {
      if (!riff || !out.ready()) return;
      const lv = heardLevels(riff);
      riff.tracks.forEach((t, i) => out.mix(i, lv[i], mixOf(t).pan / 50));
    };
    const syncHistory = () => { byId("rfUndoBtn").disabled = !canUndo(d); byId("rfRedoBtn").disabled = !canRedo(d); };
    listenRiff(d, (r) => {
      const first = !riff;
      riff = r; events = eventsOf(r);
      applyMix();
      byId("rfBars").value = String(r.bars);
      byId("rfSig").value = `${r.sig.n}/${r.sig.d}`;
      byId("rfReadout").textContent = describeRiff(r);
      if (mounted) paintOct();   // the keys' line follows the picked track's instrument
      syncHistory();
      /* the metronome takes the riff's tempo and meter (it echoes CLOCK_STATE, which equals the riff then) */
      if (first || clock.bpm !== r.tempo || clock.meter !== r.sig.n) announce(d, CLOCK, { bpm: r.tempo, meter: r.sig.n });
    });
    listenRiffUi(d, (ui) => {
      if (byId("rfQuantSel").value !== ui.grid) byId("rfQuantSel").value = ui.grid;
      if (mounted) paintOct();
    });

    /* the beat lamp: one dot a beat of the bar, the beat sounding lit in ink (emphasis is ink, never a degree color) */
    const paintLamp = (n) => {
      const w0 = byId("rfLamp");
      if (w0.children.length === n) return;
      w0.textContent = "";
      for (let i = 0; i < n; i++) w0.appendChild(d.createElement("i"));
    };
    const lightLamp = (beat) => { [...byId("rfLamp").children].forEach((dot, i) => { dot.style.background = i === beat ? "var(--ink)" : ""; }); };
    paintLamp(4);

    /* ---------- the clock, heard: the metronome is the tempo's other face ---------- */
    listen(d, CLOCK_STATE, (m) => {
      if (!m) return;
      const was = clock.running;
      clock = { ...clock, ...m };
      if (typeof m.bpm === "number" && d.activeElement !== byId("rfTempo")) byId("rfTempo").value = String(m.bpm);
      if (typeof m.click === "boolean") byId("rfClickChk").checked = m.click;
      if (typeof m.meter === "number") paintLamp(m.meter);
      if (riff && typeof m.bpm === "number" && m.bpm !== riff.tempo && m.bpm >= 20) {
        setRiff(d, setShape(riff, { tempo: m.bpm }).riff, { undo: !lastTempoPush });
        lastTempoPush = true;
      }
      if (riff && typeof m.meter === "number" && m.meter !== riff.sig.n) {
        const r = setShape(riff, { sig: { n: m.meter, d: riff.sig.d } });
        setRiff(d, r.riff);
        if (r.dropped) say(`The loop is shorter in ${m.meter}/${riff.sig.d}: ${r.dropped} note${r.dropped === 1 ? "" : "s"} past its end left out (Undo brings them back).`);
      }
      if (was && !m.running && playing) stop(false);   // the metronome's own Stop stops the riff
    });

    /* ---------- playing ---------- */
    const paintButtons = () => {
      const p = byId("rfPlayBtn"), r = byId("rfRecBtn");
      p.textContent = playing ? "■ Stop" : "▶ Play";
      r.setAttribute("aria-pressed", String(recording));
      r.textContent = recording ? "● Recording" : "● Record";
      /* recording is shown in weight and neutral ink, never in a degree color (golden rule 8): the button inverts, like
       * a pressed primary, written on the button (a state the empty page never shows) */
      r.style.background = recording ? "var(--ink)" : "";
      r.style.color = recording ? "var(--onink,#fff)" : "";
      r.style.borderColor = recording ? "var(--ink)" : "";
      r.style.fontWeight = recording ? "bold" : "";
    };
    const start = ({ record = false } = {}) => {
      if (!riff) return;
      out.audio(); applyMix();
      playing = true; recording = record; waiting = true; anchor = null; beatsSinceAnchor = -1; takeOpen = false;
      counting = record && byId("rfCountChk").checked ? 1 : 0;
      say(counting ? "Counting in a bar…" : "");                    // said first: the clock's first beat may arrive inside the ask
      paintButtons();
      announce(d, CLOCK, { bpm: riff.tempo, meter: riff.sig.n, run: true, owner: "riff" });
    };
    const stop = (askClock = true) => {
      flushHeld();
      playing = false; recording = false; waiting = false; anchor = null; held.clear();
      allOff();
      if (askClock) announce(d, CLOCK, { run: false, owner: "riff" });
      lightLamp(-1);
      announce(d, RIFF_HEAD, { playing: false });
      say("");
      paintButtons();
    };
    listen(d, BEAT, (m) => {
      if (!m) return;
      if (clock.click !== false) out.click(m);
      if (!m.sub) { const t0 = Math.max(0, (m.lead || 0) * 1000); w.setTimeout(() => lightLamp(clock.running ? m.beat : -1), t0); }
      if (!playing || m.sub || !riff) return;
      if (waiting) {
        if (m.beat !== 0) return;                                   // the loop starts on a downbeat
        if (counting > 0) { counting--; return; }                  // the count-in bar: heard, not played
        waiting = false; beatsSinceAnchor = -1;
        if (recording) say("Recording.");
      }
      beatsSinceAnchor++;
      const loopBeats = riff.bars * riff.sig.n;
      const k = beatsSinceAnchor % loopBeats;
      const at = out.now() + Math.max(0, m.lead || 0);
      anchor = { k: beatsSinceAnchor, t: at, spb: 60 / clock.bpm };
      const from = k / riff.sig.d, to = (k + 1) / riff.sig.d, ws = wholeSeconds({ tempo: clock.bpm, sig: riff.sig });
      for (const e of eventsBetween(events, from, to)) {
        const when = at + (e.start - from) * ws;
        if (e.inst === "drums") out.drum(drumSpec(e.midi), when, levelOf("drums", e.vel), e.track);
        else out.note(instVoice(e.inst), e.midi, when, Math.max(0.05, e.dur * ws), levelOf(e.inst, e.vel), e.track);
        if (midiOut) send(e.track, e.midi, e.vel, when, Math.max(0.05, e.dur * ws));
      }
      announce(d, RIFF_HEAD, { playing: true, at: from, lead: Math.max(0, m.lead || 0), wholeSec: ws });
    });

    /** the loop position (whole notes, 0 ≤ p < loop) at context time t; null before the loop has started */
    const posAt = (t) => {
      if (!anchor || !riff) return null;
      const beats = anchor.k + (t - anchor.t) / anchor.spb;
      if (beats < 0) return null;
      const L = riff.bars * riff.sig.n;
      return (((beats % L) + L) % L) / riff.sig.d;
    };

    byId("rfPlayBtn").addEventListener("click", () => { if (playing) stop(); else start(); ctx.changed(); });
    byId("rfRecBtn").addEventListener("click", () => {
      if (!playing) start({ record: true });
      else if (!recording) { recording = true; takeOpen = false; say("Recording."); paintButtons(); }
      else { flushHeld(); recording = false; say("Recording stopped; the loop plays on."); paintButtons(); }
      ctx.changed();
    });
    spacePlays(d, () => byId("rfPlayBtn"));

    /* ---------- the take: notes in ---------- */
    const target = () => Math.min(riffUi(d).track, riff.tracks.length - 1);
    const commit = (startW, endW, midi, vel) => {
      const grid = gridOf(riffUi(d).grid), loop = loopLength(riff);
      let s = snap(startW, grid);
      if (fcmp(s, loop) >= 0) s = frac(0);                         // a note snapped onto the loop's end starts the next pass
      let lenW = endW - startW;
      if (lenW <= 0) lenW += fracValue(loop);                      // let go after the loop came round
      let len = snap(lenW, grid);
      if (fcmp(len, grid) < 0) len = grid;
      let base = riff;
      if (!takeOpen && byId("rfTakeSel").value === "replace") base = clearTrack(base, target()).riff;
      const r = addNote(base, target(), { midi, start: s, dur: len, vel });
      setRiff(d, r.riff, { undo: !takeOpen });
      takeOpen = true; lastTempoPush = false;
    };
    const flushHeld = () => {
      if (!recording) return;
      const t = out.now();
      for (const [midi, h] of held) { const p = posAt(t); if (p !== null) commit(h.at, p, midi, h.vel); }
      held.clear();
    };
    const noteOn = (midi, vel) => {
      if (!riff) return;
      out.audio();
      const inst = riff.tracks[target()].inst;
      if (inst === "drums") out.drum(drumSpec(midi), out.now() + 0.005, levelOf("drums", vel));
      else out.note(instVoice(inst), midi, out.now() + 0.005, 0.6, levelOf(inst, vel));
      if (midiOut) send(target(), midi, vel, out.now(), 0.6);
      if (recording) { const p = posAt(out.now()); if (p !== null) held.set(midi, { at: p, vel }); }
      else if (riffUi(d).step) stepIn(midi, vel);
    };
    const noteOff = (midi) => {
      stepOut(midi);
      const h = held.get(midi);
      if (!h) return;
      held.delete(midi);
      const p = posAt(out.now());
      if (recording && p !== null) commit(h.at, p, midi, h.vel);
    };

    /* ---------- STEP INPUT (step 3): with no clock, each note or chord played lands at the step cursor ----------
     * Keys held together are one chord at one step (one undo); when the last is let go the cursor moves a step on.
     * The step is the quantize grid (a 16th when quantize is off). → adds a rest, ← steps back, Backspace takes back the
     * step before the cursor. */
    const stepLen = () => (riffUi(d).grid === "off" ? GRIDS["1/16"] : gridOf(riffUi(d).grid));
    let chord = null;                                              // { at, down: Set } while a chord is held
    const stepIn = (midi, vel) => {
      const ui = riffUi(d);
      if (!chord) chord = { at: ui.stepAt, down: new Set(), first: true };
      chord.down.add(midi);
      const r = addNote(riff, target(), { midi, start: chord.at, dur: stepLen(), vel });
      if (!r.picked.length) return;
      setRiff(d, r.riff, { undo: chord.first }); chord.first = false; lastTempoPush = false;
    };
    const stepOut = (midi) => {
      if (!chord || !chord.down.delete(midi) || chord.down.size) return;
      moveCursor(fadd(chord.at, stepLen()));
      chord = null;
    };
    const moveCursor = (at) => {
      if (!riff) return;
      if (fcmp(at, loopLength(riff)) >= 0) at = frac(0);
      setRiffUi(d, { stepAt: at });
    };
    const stepKey = (ev) => {
      if (!riffUi(d).step || recording || ev.defaultPrevented) return false;
      const ui = riffUi(d), len = stepLen();
      if (ev.key === "ArrowRight") moveCursor(fadd(ui.stepAt, len));
      else if (ev.key === "ArrowLeft") moveCursor(stepBack(riff, ui.stepAt, len));
      else if (ev.key === "Backspace") {
        const back = stepBack(riff, ui.stepAt, len), t = target();
        const picks = notesOf(riff.tracks[t]).map((n, index) => ({ track: t, index, n }))
          .filter((p) => fcmp(startFrac(p.n, riff.sig), back) === 0);
        if (picks.length) { setRiff(d, removeNotes(riff, picks).riff); lastTempoPush = false; }
        moveCursor(back);
      } else return false;
      ev.preventDefault();
      return true;
    };

    /* the computer's keys: never while typing in a box, never with a modifier (those are the browser's and undo's) */
    let octave = 4;
    const typing = (t) => t && t.closest && t.closest('input:not([type="checkbox"],[type="radio"],[type="range"]), textarea, select, [contenteditable]');
    const paintOct = () => {
      const drums = riff && riff.tracks[target()] && riff.tracks[target()].inst === "drums";
      byId("rfOct").textContent = drums ? "keys: A kick · S snare · D hat · F open hat · G tom · H cymbal · W stick"
        : `keys A to ; play C${octave} up · Z X move the octave`;
    };
    const down = new Set(), keyMidi = new Map();
    d.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev.target)) return;
      if (stepKey(ev)) return;
      if (ev.code in OCTAVE_KEYS) { octave = Math.max(0, Math.min(8, octave + OCTAVE_KEYS[ev.code])); paintOct(); ev.preventDefault(); return; }
      /* with the drum track picked the keys are drums (A kick, S snare, D hat…), else the piano layout */
      const drums = riff && riff.tracks[target()].inst === "drums";
      if (!(ev.code in (drums ? DRUM_KEYS : KEY_SEMITONES))) return;
      ev.preventDefault();
      if (ev.repeat || down.has(ev.code)) return;
      const midi = drums ? DRUM_KEYS[ev.code] : 12 * (octave + 1) + KEY_SEMITONES[ev.code];
      if (midi > 127) return;
      down.add(ev.code); keyMidi.set(ev.code, midi);
      noteOn(midi, 96);
    });
    d.addEventListener("keyup", (ev) => {
      if (!down.has(ev.code)) return;
      down.delete(ev.code);
      noteOff(keyMidi.get(ev.code));
    });
    w.addEventListener("blur", () => { for (const c of [...down]) { down.delete(c); noteOff(keyMidi.get(c)); } });

    /* a MIDI keyboard: asked for on a press (the browser asks the player first), every input heard */
    byId("rfMidiBtn").addEventListener("click", async () => {
      const nav = w.navigator;
      if (!nav.requestMIDIAccess) { say("This browser has no MIDI. Chrome, Edge and Firefox do; the computer's keys work everywhere."); return; }
      try {
        const access = await nav.requestMIDIAccess();
        const hook = () => {
          const names = [];
          for (const input of access.inputs.values()) {
            names.push(input.name);
            input.onmidimessage = (e) => {
              const [st, n, v] = e.data, cmd = st & 0xf0;
              if (cmd === 0x90 && v > 0) noteOn(n, v);
              else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) noteOff(n);
            };
          }
          say(names.length ? `MIDI: ${names.join(", ")}.` : "MIDI is on, but no keyboard is plugged in. Plug one in and it is heard at once.");
          byId("rfMidiBtn").textContent = names.length ? "MIDI on" : "Connect MIDI";
        };
        midiAccess = access;
        const outs = byId("rfMidiOut");
        const fill = () => {
          outs.textContent = "";
          outs.appendChild(new w.Option("Send MIDI: off", ""));
          for (const o of access.outputs ? access.outputs.values() : []) outs.appendChild(new w.Option(`Send to ${o.name}`, o.id));
          outs.value = [...outs.options].some((o) => o.value === (midiOut && midiOut.id)) ? midiOut.id : "";
          outs.hidden = outs.options.length < 2;          // shown only when there is somewhere to send
        };
        access.onstatechange = () => { hook(); fill(); };
        fill();
        hook();
      } catch { say("MIDI was not allowed. The computer's keys still play and record."); }
    });

    /* ---------- MIDI OUT (Daniel 261226: "if it doesn't cost too much"): the riff, as it plays, to a synth or a program.
     * Off until an output is chosen, and the chooser appears only after Connect MIDI finds one. Each track on its own
     * channel (engine/smf.mjs channelsOf, the MIDI file's rule), a muted or unsoloed track not sent, the browser's own
     * timestamps carrying the timing; Stop sends all-notes-off on every channel used. ---------- */
    let midiAccess = null, midiOut = null;
    const chans = () => (riff ? channelsOf(riff) : []);
    const send = (track, midi, vel, when, dur) => {
      if (!midiOut || !riff || !riff.tracks[track] || heardLevels(riff)[track] === 0) return;
      const ch = chans()[track], t = w.performance.now() + Math.max(0, (when - out.now()) * 1000);
      try { midiOut.send([0x90 | ch, midi, vel], t); midiOut.send([0x80 | ch, midi, 0], t + dur * 1000); } catch { /* a port that went away */ }
    };
    const allOff = () => {
      if (!midiOut) return;
      for (const ch of new Set(chans())) try { midiOut.send([0xb0 | ch, 123, 0]); } catch { /* gone */ }
    };
    byId("rfMidiOut").addEventListener("change", (e) => {
      allOff();
      midiOut = e.target.value && midiAccess && midiAccess.outputs ? midiAccess.outputs.get(e.target.value) || null : null;
      say(midiOut ? `Sending to ${midiOut.name}: each track on its own channel, the drums on 10.` : "MIDI out is off.");
    });

    /* ---------- the loop's shape and the take's choices ---------- */
    byId("rfBars").addEventListener("change", (e) => {
      const n = Math.round(+e.target.value);
      if (!riff || !(n >= 1 && n <= 64)) { e.target.value = String(riff ? riff.bars : 2); return; }
      if (n === riff.bars) return;
      const r = setShape(riff, { bars: n });
      setRiff(d, r.riff); lastTempoPush = false;
      say(r.dropped ? `${r.dropped} note${r.dropped === 1 ? "" : "s"} past bar ${n} left out (Undo brings them back).` : "");
      ctx.changed();
    });
    byId("rfSig").addEventListener("change", (e) => {
      const sig = parseSig(e.target.value);
      if (!riff || !sig) return;
      const r = setShape(riff, { sig });
      setRiff(d, r.riff); lastTempoPush = false;
      say(r.dropped ? `${r.dropped} note${r.dropped === 1 ? "" : "s"} past the end of the loop left out (Undo brings them back).` : "");
      ctx.changed();
    });
    /* the tempo field and the click are views of the clock: they ask, and paint what the clock says back */
    byId("rfTempo").addEventListener("change", (e) => {
      const v = e.target.value === "" ? NaN : +e.target.value;
      if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v });
      e.target.value = String(clock.bpm);   // the owner's answer (its clamp), painted even while the box keeps focus
    });
    byId("rfClickChk").addEventListener("change", (e) => announce(d, CLOCK, { click: e.target.checked }));
    byId("rfQuantSel").addEventListener("change", (e) => setRiffUi(d, { grid: e.target.value }));
    setRiffUi(d, { grid: byId("rfQuantSel").value });

    /* ---------- undo, from the buttons and the keys ---------- */
    const undo = () => { if (undoRiff(d)) { lastTempoPush = false; syncHistory(); } };
    const redo = () => { if (redoRiff(d)) { lastTempoPush = false; syncHistory(); } };
    byId("rfUndoBtn").addEventListener("click", undo);
    byId("rfRedoBtn").addEventListener("click", redo);
    d.addEventListener("keydown", (ev) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || typing(ev.target)) return;
      const k = ev.key.toLowerCase();
      if (k === "z" && !ev.shiftKey) { ev.preventDefault(); undo(); }
      else if ((k === "z" && ev.shiftKey) || k === "y") { ev.preventDefault(); redo(); }
    });
    paintButtons(); mounted = true; paintOct();

    /* ON A PHONE THE BAR DOCKS AT THE BOTTOM, like a recorder's buttons; the page keeps room under its last card for it */
    const bar = byId("rfPlayBtn").closest(".card"), mq = w.matchMedia ? w.matchMedia("(max-width:600px)") : null;
    const room = () => { d.body.style.paddingBottom = mq && mq.matches && bar ? `${bar.offsetHeight + 16}px` : ""; };
    if (mq) { (mq.addEventListener ? mq.addEventListener("change", room) : mq.addListener(room)); w.addEventListener("resize", room); room(); }
    if (bar && w.ResizeObserver) new w.ResizeObserver(room).observe(bar);   // a collapsed bar is shorter: the room follows it
  },
};
