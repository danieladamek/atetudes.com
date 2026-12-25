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
  KEY_SEMITONES, OCTAVE_KEYS } from "../../engine/riff-edit.mjs";
import { fracValue, frac } from "../../engine/midi-loop.mjs";
import { instVoice, levelOf, drumSpec } from "../../engine/riff-voices.mjs";
import { CLOCK, CLOCK_STATE, BEAT, announce, listen } from "../bus.mjs";
import { setRiff, riffOf, listenRiff, undoRiff, redoRiff, canUndo, canRedo, riffUi, setRiffUi, listenRiffUi, RIFF_HEAD } from "../riff-bus.mjs";
import { voiceOut } from "../voice-out.mjs";
import { spacePlays } from "../space-play.mjs";

const GRID_LABEL = { off: "off", "1/4": "quarters", "1/8": "8ths", "1/16": "16ths", "1/8T": "8th triplets", "1/16T": "16th triplets" };

export const riffTransport = {
  id: "riff-transport",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-play",
  order: 2,
  controls: ["rfPlayBtn", "rfRecBtn", "rfUndoBtn", "rfRedoBtn", "rfTrackSel", "rfTakeSel", "rfQuantSel", "rfCountChk",
    "rfBars", "rfMidiBtn", "rfOct", "rfPlaySay"],

  markup: `
  <h2>Play</h2>
  <div class="transport">
    <button id="rfPlayBtn" data-control="rfPlayBtn" class="primary" title="play the loop">Play</button>
    <button id="rfRecBtn" data-control="rfRecBtn" aria-pressed="false" title="record into the chosen track">Record</button>
    <button id="rfUndoBtn" data-control="rfUndoBtn" title="undo (Ctrl or ⌘ Z)" disabled>Undo</button>
    <button id="rfRedoBtn" data-control="rfRedoBtn" title="redo (Shift Ctrl or ⌘ Z)" disabled>Redo</button>
  </div>
  <div class="rf-grid">
    <label>Into <select id="rfTrackSel" data-control="rfTrackSel"></select></label>
    <label>Take <select id="rfTakeSel" data-control="rfTakeSel"><option value="overdub" selected>add to the track</option><option value="replace">replace the track</option></select></label>
    <label>Quantize <select id="rfQuantSel" data-control="rfQuantSel">${GRID_NAMES.map((g) => `<option value="${g}"${g === "1/8" ? " selected" : ""}>${GRID_LABEL[g]}</option>`).join("")}</select></label>
    <label>Bars <input type="number" id="rfBars" data-control="rfBars" min="1" max="16" step="1" value="2"></label>
  </div>
  <div class="rf-grid transport">
    <label class="rf-chk"><input type="checkbox" id="rfCountChk" data-control="rfCountChk" checked> count in a bar</label>
    <button id="rfMidiBtn" data-control="rfMidiBtn" title="play and record from a MIDI keyboard">Connect MIDI</button>
    <span class="rf-oct" id="rfOct" data-control="rfOct">keys A–; play C4 up · Z X move the octave</span>
  </div>
  <div class="rf-psay" id="rfPlaySay" data-control="rfPlaySay" role="status"></div>
  <div class="hint info">Play loops the riff on the metronome's clock, at the riff's tempo: move the metronome's tempo and the riff follows. Record plays the loop and writes what you play into the track chosen in Into, from the computer's keys (the row A S D F G H J K is the white keys from C, the row above the black keys) or from a MIDI keyboard. Quantize puts each note you play or draw on that grid. The space bar plays and stops.</div>`,

  styles: `
.rf-grid{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:10px;font-size:12.5px;color:var(--gray)}
.rf-grid label{display:flex;gap:6px;align-items:center}
.rf-grid input[type=number]{font:inherit;color:var(--ink);background:var(--field,#fff);border:1px solid var(--line);border-radius:6px;padding:3px 6px}
.rf-grid input[type=number]{width:56px}
.rf-grid.transport button{font-size:12.5px;padding:4px 10px}
.rf-oct{font-size:12px}
.rf-psay{font-size:12px;color:var(--gray);margin-top:8px;min-height:16px}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId, w = d.defaultView;
    const out = voiceOut(d);
    const say = (msg) => { byId("rfPlaySay").textContent = msg; };

    /* the audio context waits for a gesture: the first press anywhere makes it */
    const arm = () => out.audio();
    d.addEventListener("pointerdown", arm, true);
    d.addEventListener("keydown", arm, true);

    let riff = null, events = [];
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
    const syncHistory = () => { byId("rfUndoBtn").disabled = !canUndo(d); byId("rfRedoBtn").disabled = !canRedo(d); };
    const paintTracks = () => {
      const sel = byId("rfTrackSel"), ui = riffUi(d);
      sel.textContent = "";
      riff.tracks.forEach((t, i) => {
        const o = d.createElement("option");
        o.value = String(i); o.textContent = `track ${i + 1} · ${t.inst}`;
        sel.appendChild(o);
      });
      const track = Math.min(ui.track, riff.tracks.length - 1);
      sel.value = String(track);
      if (track !== ui.track) setRiffUi(d, { track });
    };
    listenRiff(d, (r) => {
      const first = !riff;
      riff = r; events = eventsOf(r);
      byId("rfBars").value = String(r.bars);
      paintTracks(); syncHistory();
      /* the metronome takes the riff's tempo and meter (it echoes CLOCK_STATE, which equals the riff then) */
      if (first || clock.bpm !== r.tempo || clock.meter !== r.sig.n) announce(d, CLOCK, { bpm: r.tempo, meter: r.sig.n });
    });
    listenRiffUi(d, (ui) => {
      if (byId("rfQuantSel").value !== ui.grid) byId("rfQuantSel").value = ui.grid;
      if (riff && byId("rfTrackSel").value !== String(ui.track)) byId("rfTrackSel").value = String(ui.track);
    });

    /* ---------- the clock, heard: the metronome is the tempo's other face ---------- */
    listen(d, CLOCK_STATE, (m) => {
      if (!m) return;
      const was = clock.running;
      clock = { ...clock, ...m };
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
      p.textContent = playing ? "Stop" : "Play";
      r.setAttribute("aria-pressed", String(recording));
      r.textContent = recording ? "● Recording" : "Record";
      /* recording is shown in weight and neutral ink, never in a degree color (golden rule 8): the button inverts, like
       * a pressed primary, written on the button (a state the empty page never shows) */
      r.style.background = recording ? "var(--ink)" : "";
      r.style.color = recording ? "var(--onink,#fff)" : "";
      r.style.borderColor = recording ? "var(--ink)" : "";
      r.style.fontWeight = recording ? "bold" : "";
    };
    const start = ({ record = false } = {}) => {
      if (!riff) return;
      out.audio();
      playing = true; recording = record; waiting = true; anchor = null; beatsSinceAnchor = -1; takeOpen = false;
      counting = record && byId("rfCountChk").checked ? 1 : 0;
      say(counting ? "Counting in a bar…" : "");                    // said first: the clock's first beat may arrive inside the ask
      paintButtons();
      announce(d, CLOCK, { bpm: riff.tempo, meter: riff.sig.n, run: true, owner: "riff" });
    };
    const stop = (askClock = true) => {
      flushHeld();
      playing = false; recording = false; waiting = false; anchor = null; held.clear();
      if (askClock) announce(d, CLOCK, { run: false, owner: "riff" });
      announce(d, RIFF_HEAD, { playing: false });
      say("");
      paintButtons();
    };
    listen(d, BEAT, (m) => {
      if (!m) return;
      if (clock.click !== false) out.click(m);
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
        if (e.inst === "drums") out.drum(drumSpec(e.midi), when, levelOf("drums", e.vel));
        else out.note(instVoice(e.inst), e.midi, when, Math.max(0.05, e.dur * ws), levelOf(e.inst, e.vel));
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
      if (recording) { const p = posAt(out.now()); if (p !== null) held.set(midi, { at: p, vel }); }
    };
    const noteOff = (midi) => {
      const h = held.get(midi);
      if (!h) return;
      held.delete(midi);
      const p = posAt(out.now());
      if (recording && p !== null) commit(h.at, p, midi, h.vel);
    };

    /* the computer's keys: never while typing in a box, never with a modifier (those are the browser's and undo's) */
    let octave = 4;
    const typing = (t) => t && t.closest && t.closest('input:not([type="checkbox"],[type="radio"],[type="range"]), textarea, select, [contenteditable]');
    const paintOct = () => { byId("rfOct").textContent = `keys A–; play C${octave} up · Z X move the octave`; };
    const down = new Set(), keyMidi = new Map();
    d.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev.target)) return;
      if (ev.code in OCTAVE_KEYS) { octave = Math.max(0, Math.min(8, octave + OCTAVE_KEYS[ev.code])); paintOct(); ev.preventDefault(); return; }
      if (!(ev.code in KEY_SEMITONES)) return;
      ev.preventDefault();
      if (ev.repeat || down.has(ev.code)) return;
      const midi = 12 * (octave + 1) + KEY_SEMITONES[ev.code];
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
        access.onstatechange = hook;
        hook();
      } catch { say("MIDI was not allowed. The computer's keys still play and record."); }
    });

    /* ---------- the loop's shape and the take's choices ---------- */
    byId("rfBars").addEventListener("change", (e) => {
      const n = Math.round(+e.target.value);
      if (!riff || !(n >= 1 && n <= 16)) { e.target.value = String(riff ? riff.bars : 2); return; }
      if (n === riff.bars) return;
      const r = setShape(riff, { bars: n });
      setRiff(d, r.riff); lastTempoPush = false;
      say(r.dropped ? `${r.dropped} note${r.dropped === 1 ? "" : "s"} past bar ${n} left out (Undo brings them back).` : "");
      ctx.changed();
    });
    byId("rfTrackSel").addEventListener("change", (e) => setRiffUi(d, { track: +e.target.value }));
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
    paintButtons(); paintOct();
  },
};
