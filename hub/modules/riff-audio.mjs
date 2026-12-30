/* riff-audio.mjs — OPEN AUDIO: a sound file, or a recording, turned into a riff (RiffRaft Too v0.8.0, v0.9.0; Daniel 2026-12-29 on
 * the mockup: "Looks pretty good. Let's build it so I can use it and we can modify it from there.").
 *
 * A page over the page, in three steps, as the mockup draws them:
 *   BRING IN   choose a file (or drop one), or record from the microphone. An instrument, a voice, or a beatbox.
 *   MARK       the clip's waveform with a start and an end. The section is said to be a number of bars, and its tempo
 *              follows. A drag across the sound marks one, and each end drags on its own; close to a struck note it lands
 *              there, or the end lands on bar lines, or both are free.
 *   CHECK      the notes heard in the section on a roll under its waveform, a chord a bar with the next best guesses a tap
 *              away. The clip, the notes or both play; a wrong note is tapped out. Then it opens as the page's riff. A bar
 *              where no chord is played is given none. A beatbox has a row for each drum, and opens as a drum track.
 * Undo and Redo, at the top, take back whatever was last changed, on whichever step (v0.9.0; Daniel: "no undo and needs to
 * include beatboxing and chord ID").
 *
 * NOTHING LEAVES THE DEVICE (charter §6): the file is decoded by the browser, listened to by engine/pitch-net.mjs in this
 * page and never stored. Closing keeps the clip and the work on it until the page itself is closed.
 *
 * ALL THE MUSIC IS THE ENGINE'S: the section, the notes on their grid and the riff come from engine/riff-listen.mjs,
 * the chords from engine/chord-listen.mjs and the drums from engine/beat-listen.mjs; this module draws and plays them. The clip is slowed ahead of time (engine/stretch.mjs), so it
 * loops to the sample and the notes stay with it at every speed. One thing moves: the playhead.
 */
import { NET_RATE, hearFrames, notesHeard } from "../../engine/pitch-net.mjs";
import { strikesIn, loudestOf, restsIn, guessSection, peaksOf, tempoOf, lineOf, guessGrid, riffFrom, sungOn, guessChords, FAINT, LONGEST, MOST_BARS } from "../../engine/riff-listen.mjs";
import { hitsIn, drumsHeard } from "../../engine/beat-listen.mjs";
import { barChords, soundingFrames } from "../../engine/chord-listen.mjs";
import { stretchTime } from "../../engine/stretch.mjs";
import { parseChord } from "../../engine/chord.mjs";
import { fracValue, frac, notesOf, parseSig } from "../../engine/midi-loop.mjs";
import { spellerFor } from "../../engine/riff-edit.mjs";
import { instVoice, levelOf, drumSpec, drumName, drumRowOf, DRUM_ROWS } from "../../engine/riff-voices.mjs";
import { FAM_COLOR } from "../../engine/degree-palette.mjs";
import { keyReadOf, keyLabel } from "../riff-colors.mjs";
import { CLOCK, announce, listen } from "../bus.mjs";
import { setRiff, riffOf, RIFF_AUDIO, RIFF_FILE } from "../riff-bus.mjs";
import { voiceOut } from "../voice-out.mjs";
import { spacePlays } from "../space-play.mjs";
import { keepAwake } from "../wake-lock.mjs";

const SVG = "http://www.w3.org/2000/svg";
const WAVE_H = 190, WTOP = 24, WBOT = 172, ROLL_TOP = 66, MIN_BAR = 84;
const LONGEST_FILE = 12 * 60, LONGEST_TAKE = 180, PAD = 0.25;
const DARK_LABEL = new Set(["4", "6", "7"]);
/* what each kind of sound is listened for: the lowest and highest MIDI note, and whether more than one can sound at once */
const KINDS = { instrument: { low: 28, high: 96 }, voice: { low: 38, high: 84 } };
/** a chord symbol as it is read: flats and sharps as signs */
const glyphs = (s) => s.replace(/([A-G])b/g, "$1♭").replace(/([A-G])#/g, "$1♯").replace(/b(?=\d)/g, "♭").replace(/#(?=\d)/g, "♯");
/** a decoded sound as a WAV file: 16 bits, up to two channels */
function wavOf(buffer) {
  const ch = Math.min(2, buffer.numberOfChannels), n = buffer.length, v = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const word = (at, s) => { for (let i = 0; i < 4; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  word(0, "RIFF"); v.setUint32(4, 36 + n * ch * 2, true); word(8, "WAVE"); word(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buffer.sampleRate, true); v.setUint32(28, buffer.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, n * ch * 2, true);
  for (let c = 0; c < ch; c++) { const x = buffer.getChannelData(c); for (let i = 0; i < n; i++) v.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); }
  return v.buffer;
}
const secs = (t) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}` : t.toFixed(2));

export const riffAudio = {
  id: "riff-audio",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "hidden",
  order: 97,
  controls: ["raClose", "raStepIn", "raStepMark", "raStepCheck", "raPick", "raFile", "raRec", "raKind", "raWave", "raStartBack", "raStartOn",
    "raEndBack", "raEndOn", "raZoom", "raFewer", "raMore", "raSig", "raBpm", "raSnap", "raSpeed", "raHear", "raLane", "raChord", "raDrums", "raHitGone", "raRoll",
    "raFaint", "raUndo", "raRedo", "raKeep", "raMany", "raGrid", "raPlay", "raLoop", "raClick", "raNext"],

  markup: `
  <div id="raBox" role="dialog" aria-modal="true" aria-labelledby="raTitle" tabindex="-1" hidden>
    <div class="ra-head">
      <div><h2 id="raTitle">Open audio</h2><p class="ra-q">RiffRaft Too</p></div>
      <div class="ra-row ra-top">
      <button type="button" class="ra-b" id="raUndo" data-control="raUndo" title="undo (Ctrl or ⌘ Z)" disabled>Undo</button>
      <button type="button" class="ra-b" id="raRedo" data-control="raRedo" title="redo (Shift Ctrl or ⌘ Z)" disabled>Redo</button>
      <button type="button" class="ra-b" id="raClose" data-control="raClose" aria-label="Close">✕</button>
      </div>
    </div>
    <nav class="ra-steps" aria-label="Steps">
      <button type="button" id="raStepIn" data-control="raStepIn" aria-current="step">Bring in</button>
      <button type="button" id="raStepMark" data-control="raStepMark" disabled>Mark</button>
      <button type="button" id="raStepCheck" data-control="raStepCheck" disabled>Check</button>
    </nav>
    <div class="ra-body" id="raBody">
      <section id="raIn" aria-label="Bring in a sound">
        <div class="ra-card ra-drop" id="raDrop">
          <h3>Bring in a sound</h3>
          <p class="ra-q">MP3, WAV or M4A. It stays on this device.</p>
          <div class="ra-row">
            <button type="button" class="ra-b ra-go" id="raPick" data-control="raPick">Choose a file</button>
            <button type="button" class="ra-b" id="raRec" data-control="raRec">● Record</button>
            <input type="file" id="raFile" data-control="raFile" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.webm" hidden>
          </div>
          <p class="ra-q ra-wide">or drop a file here</p>
        </div>
        <div class="ra-card ra-row">
          <span class="ra-lab">What's on it? <span class="ra-seg" id="raKind" data-control="raKind" role="group" aria-label="What's on it"><button type="button" data-v="instrument" aria-pressed="true">Instrument</button><button type="button" data-v="voice" aria-pressed="false">Voice</button><button type="button" data-v="beat" aria-pressed="false">Beatbox</button></span></span>
          <span class="ra-q" id="raKindSay">One instrument on its own is heard best.</span>
        </div>
      </section>
      <section id="raMark" aria-label="Mark the section" hidden>
        <div class="ra-card">
          <div class="ra-row ra-sp"><h3 id="raName">The clip</h3><span class="ra-seg" id="raZoom" data-control="raZoom" role="group" aria-label="Show"><button type="button" data-v="all" aria-pressed="true">Whole clip</button><button type="button" data-v="section" aria-pressed="false">Section</button></span></div>
          <svg id="raWave" data-control="raWave" height="${WAVE_H}" role="group" aria-label="The clip's waveform and the marked section"></svg>
          <div class="ra-row ra-sp ra-fine">
            <span class="ra-num"><button type="button" id="raStartBack" data-control="raStartBack" aria-label="Start 10 milliseconds earlier">‹</button><span>Start <b id="raStartSay">0.00</b></span><button type="button" id="raStartOn" data-control="raStartOn" aria-label="Start 10 milliseconds later">›</button></span>
            <span class="ra-num"><button type="button" id="raEndBack" data-control="raEndBack" aria-label="End 10 milliseconds earlier">‹</button><span>End <b id="raEndSay">0.00</b></span><button type="button" id="raEndOn" data-control="raEndOn" aria-label="End 10 milliseconds later">›</button></span>
          </div>
          <p class="ra-q" id="raMarkSay" role="status"></p>
        </div>
        <div class="ra-card ra-row">
          <span class="ra-lab">This section is <span class="ra-num"><button type="button" id="raFewer" data-control="raFewer" aria-label="One bar fewer">−</button><b id="raBars">4</b><button type="button" id="raMore" data-control="raMore" aria-label="One bar more">+</button></span> bars of <select id="raSig" data-control="raSig" aria-label="Time signature"><option>2/4</option><option>3/4</option><option selected>4/4</option><option>5/4</option><option>6/8</option><option>12/8</option></select></span>
          <label class="ra-lab"><input type="number" id="raBpm" data-control="raBpm" min="20" max="400" step="1" value="120" inputmode="numeric"> bpm</label>
        </div>
        <div class="ra-card ra-row">
          <span class="ra-lab">Ends snap to <span class="ra-seg" id="raSnap" data-control="raSnap" role="group" aria-label="Ends snap to"><button type="button" data-v="notes" aria-pressed="true">Notes</button><button type="button" data-v="bars" aria-pressed="false">Bars</button><button type="button" data-v="off" aria-pressed="false">Off</button></span></span>
          <span class="ra-lab">Speed <span class="ra-seg" id="raSpeed" data-control="raSpeed" role="group" aria-label="Speed"><button type="button" data-v="0.5" aria-pressed="false">50%</button><button type="button" data-v="0.75" aria-pressed="false">75%</button><button type="button" data-v="1" aria-pressed="true">100%</button></span></span>
          <button type="button" class="ra-b" id="raKeep" data-control="raKeep" title="save this take as a WAV file" hidden>Save the recording</button>
        </div>
      </section>
      <section id="raCheck" aria-label="Check the notes" hidden>
        <div class="ra-card">
          <div class="ra-row ra-sp"><h3 id="raFound">Notes</h3><span class="ra-seg" id="raHear" data-control="raHear" role="group" aria-label="Play"><button type="button" data-v="clip" aria-pressed="true">Clip</button><button type="button" data-v="notes" aria-pressed="false">Notes</button><button type="button" data-v="both" aria-pressed="false">Both</button></span></div>
          <p class="ra-q" id="raLaneSay">Chords</p>
          <div class="ra-scroll" id="raScroll">
            <div id="raLane" data-control="raLane" role="group" aria-label="A chord for each bar"></div>
            <svg id="raRoll" data-control="raRoll" height="270" role="group" aria-label="The notes found, under the clip's waveform"></svg>
          </div>
          <div class="ra-pick" id="raGuess" hidden>
            <b id="raGuessBar">Bar 1</b> <span class="ra-q" id="raGuessSay">best guesses first</span>
            <div class="ra-row" id="raGuessList"></div>
            <form class="ra-row" id="raChordForm"><input type="text" id="raChord" data-control="raChord" placeholder="or type one: Dm7 G7" aria-label="Type this bar's chord" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit" class="ra-b">Set</button></form>
            <p class="ra-q" id="raChordSay" role="status"></p>
          </div>
          <div class="ra-pick" id="raHit" hidden>
            <b id="raHitName">Kick</b> <span class="ra-q">similar hits change too</span>
            <div class="ra-row"><span class="ra-row" id="raDrums" data-control="raDrums" role="group" aria-label="What this hit is"></span><button type="button" class="ra-b" id="raHitGone" data-control="raHitGone">Remove the hit</button></div>
          </div>
          <div class="ra-row ra-sp ra-fix"><span class="ra-q" id="raFaintSay" role="status"></span><button type="button" class="ra-b" id="raFaint" data-control="raFaint">Remove faint notes</button></div>
        </div>
        <div class="ra-card ra-row">
          <span class="ra-lab" id="raWrite">Write <span class="ra-seg" id="raMany" data-control="raMany" role="group" aria-label="Write"><button type="button" data-v="one" aria-pressed="true">One note at a time</button><button type="button" data-v="many" aria-pressed="false">Chords too</button></span></span>
          <label class="ra-lab">Snap notes to <select id="raGrid" data-control="raGrid"><option value="1/4">4ths</option><option value="1/8" selected>8ths</option><option value="1/8T">8th triplets</option><option value="1/16">16ths</option><option value="1/16T">16th triplets</option></select></label>
        </div>
      </section>
      <p class="ra-q" id="raSay" role="status"></p>
      <p class="ra-q ra-credit">Note finding: Basic Pitch by Spotify (Apache 2.0). Chords learned from Guitar-TECHS and GuitarSet recordings (CC BY 4.0), drum sounds from BaDumTss (MIT). All of it runs on this device.</p>
    </div>
    <div class="ra-bar" id="raBar" hidden>
      <button type="button" class="ra-b" id="raPlay" data-control="raPlay" title="play the section">▶ Play</button>
      <button type="button" class="ra-b" id="raLoop" data-control="raLoop" aria-pressed="true">Loop on</button>
      <button type="button" class="ra-b" id="raClick" data-control="raClick" aria-pressed="false" title="a click on every beat, to hear whether the bars fit">Click off</button>
      <button type="button" class="ra-b ra-go" id="raNext" data-control="raNext">Find the notes</button>
    </div>
  </div>`,

  styles: `
#raBox{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;background:var(--ground);color:var(--ink);font-size:16px;line-height:1.45;outline:none}
#raBox[hidden]{display:none}
#raBox [hidden]{display:none!important}
.ra-head,.ra-steps,.ra-body>*,.ra-bar{width:100%;max-width:1080px;margin-left:auto;margin-right:auto;box-sizing:border-box}
.ra-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:16px 20px 10px}
.ra-head h2{font-size:24px;line-height:1.1;margin:0;text-transform:none;letter-spacing:0;color:var(--ink)}
.ra-q{color:var(--gray);margin:4px 0 0;font-size:14px}
.ra-steps{display:flex;gap:4px;padding:0 20px}
.ra-steps button{flex:1;font:inherit;font-size:15px;min-height:42px;background:none;border:0;border-bottom:3px solid var(--line);color:var(--gray);cursor:pointer}
.ra-steps button[aria-current="step"]{color:var(--ink);border-bottom-color:var(--ink);font-weight:bold}
.ra-steps button:disabled{cursor:default}
.ra-body{flex:1 1 auto;min-height:0;overflow:auto;padding:14px 20px 20px;-webkit-overflow-scrolling:touch}
.ra-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:12px}
.ra-card h3{font-size:17px;margin:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ra-row{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}
.ra-sp{justify-content:space-between}
.ra-drop{border:2px dashed var(--line);text-align:center;padding:40px 20px}
.ra-drop h3{font-size:22px}
.ra-drop .ra-row{justify-content:center;margin:18px 0 12px}
.ra-b,#raBox select,#raBox input[type="number"],#raBox input[type="text"]{font:inherit;font-size:15px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);color:var(--ink)}
.ra-b{cursor:pointer;white-space:nowrap}
.ra-b:disabled{opacity:.45;cursor:default}
.ra-go{background:var(--ink);border-color:var(--ink);color:var(--onink,#fff);font-weight:bold}
#raBpm{width:78px;padding:0 8px;text-align:center;font-weight:bold}
#raChord{flex:1 1 150px;min-width:0;max-width:260px;font-size:16px}
.ra-lab{display:flex;flex-wrap:wrap;align-items:center;gap:8px;color:var(--gray);font-size:14px}
.ra-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}
.ra-seg button{font:inherit;font-size:15px;min-height:42px;padding:0 13px;border:0;background:var(--field,#fff);color:var(--gray);cursor:pointer}
.ra-seg button+button{border-left:1px solid var(--line)}
.ra-seg button[aria-pressed="true"]{background:var(--ink);color:var(--onink,#fff);font-weight:bold}
.ra-num{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);color:var(--gray);font-size:14px}
.ra-num button{font:inherit;font-size:20px;width:42px;min-height:42px;padding:0;border:0;background:none;color:var(--ink);cursor:pointer}
.ra-num b{display:inline-block;min-width:24px;text-align:center;color:var(--ink);font-size:16px;font-variant-numeric:tabular-nums}
#raWave,#raRoll{display:block;width:100%;user-select:none;-webkit-user-select:none}
#raWave{touch-action:none;margin:10px 0;cursor:crosshair}
.ra-top{flex:none;flex-wrap:nowrap;gap:8px}
.ra-scroll{overflow-x:auto;margin-top:12px;-webkit-overflow-scrolling:touch}
#raLane{display:grid;gap:4px;margin-bottom:6px}
.ra-pick{background:var(--field,#fff);border-radius:10px;padding:12px;margin:10px 0 0}
.ra-pick .ra-row{gap:8px;margin-top:8px}
.ra-pick .ra-row .ra-row{margin-top:0}
.ra-fix{margin-top:12px}
#raSay,.ra-credit{margin:8px auto 0}
.ra-credit{font-size:12.5px}
.ra-bar{display:flex;gap:10px;align-items:center;padding:10px max(20px,calc(50% - 520px)) calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--line);max-width:none;background:var(--card)}
#raNext{margin-left:auto}
@media (max-width:600px){
  .ra-head{padding:12px 12px 6px}
  .ra-head h2{font-size:21px}
  .ra-steps{padding:0 12px}
  .ra-top{gap:6px}
  .ra-top .ra-b{padding:0 11px}
  .ra-body{padding:10px 12px 14px}
  .ra-card{padding:12px;margin-bottom:10px}
  .ra-wide{display:none}
  .ra-drop{padding:30px 12px}
  .ra-seg button{padding:0 11px}
  .ra-lab{gap:6px}
  .ra-num button{width:36px}
  #raSig{padding:0;width:52px;text-align:center;-webkit-appearance:none;appearance:none}
  .ra-bar{gap:7px;padding:9px 12px calc(9px + env(safe-area-inset-bottom))}
  .ra-bar .ra-b{padding:0 10px;font-size:14px}
}`,

  mount(ctx) {
    const d = ctx.doc, w = d.defaultView, byId = ctx.byId;
    const box = byId("raBox");
    d.body.appendChild(box);                               // over the page, not inside a card
    const out = voiceOut(d), awake = keepAwake(d);
    const el = (tag, attrs, parent, text) => {
      const e = d.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text !== undefined) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    };
    const say = (msg) => { byId("raSay").textContent = msg || ""; };
    const pressed = (group, v) => { for (const b of byId(group).children) b.setAttribute("aria-pressed", String(b.dataset.v === String(v))); };
    const choose = (group, fn) => byId(group).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { pressed(group, b.dataset.v); fn(b.dataset.v); } });

    // ---------------- what the page holds ----------------
    let step = "in", kind = "instrument";
    let clip = null;                 // { name, buffer, mono (at NET_RATE), total, rests }
    let a = 0, b = 0, bars = 4, sig = { n: 4, d: 4 };
    let snapTo = "notes", zoom = "all", speed = 1, hear = "clip", loop = true, click = false;
    let heard = null;                // { key, notes: [{ start, end, midi, amp, gone, hush }] } for the section it was heard in
    let chosen = {}, openBar = -1, openHit = -1, single = true, grid = "1/8";
    let job = 0;                     // the work under way; a newer number makes an older one stop
    /* UNDO AND REDO: one history for the whole page, whichever step the change was made in; a sound brought in over another
     * is a change too. A step back shows the step it was made on */
    let past = [], ahead = [];
    const asItIs = () => ({ step, clip, a, b, bars, sig, kind, heard: heard && { ...heard, notes: heard.notes.map((n) => ({ ...n })) }, chosen: { ...chosen }, single, grid });
    const syncHistory = () => { byId("raUndo").disabled = !past.length; byId("raRedo").disabled = !ahead.length; };
    const keep = (was) => { past.push(was); if (past.length > 200) past.shift(); ahead = []; syncHistory(); };
    const remember = () => keep(asItIs());
    const travel = (from, to) => {
      const s = from.pop();
      if (!s) return;
      job++; to.push({ ...asItIs(), step: s.step });
      const here = step === s.step;
      ({ clip, a, b, bars, sig, heard, chosen, single, grid } = s); kind = s.kind; openBar = openHit = -1; slowed = null;
      byId("raSig").value = `${sig.n}/${sig.d}`; byId("raGrid").value = grid; pressed("raMany", single ? "one" : "many"); pressed("raKind", kind); kindSay();
      if (here && step === "check") restart(drawCheck); else if (here) { stop(); byId("raName").textContent = clip.name; byId("raKeep").hidden = !clip.take; setView(); drawWave(); byId("raNext").textContent = findWord(); } else show(s.step);
      syncHistory();
    };
    const undo = () => travel(past, ahead), redo = () => travel(ahead, past);
    let shown = null;                // { line, riff, chords } as last drawn on Check

    const findWord = () => (kind === "beat" ? "Find the hits" : "Find the notes");
    const secKey = () => `${kind}:${a.toFixed(3)}:${b.toFixed(3)}`;
    const barSecs = () => (b - a) / bars;
    const bpm = () => tempoOf(b - a, bars, sig);
    const wrong = () => {
      if (b - a < 0.4) return "The section is too short to listen to.";
      if (b - a > LONGEST + 0.01) return `A section can be ${LONGEST} seconds long at most. Bring the ends closer together.`;
      if (bpm() < 20 || bpm() > 400) return `${bars} bars here would be ${Math.round(bpm())} bpm. Change the number of bars.`;
      return "";
    };

    // ---------------- bringing a sound in ----------------
    const load = async (bytes, name, take = false) => {
      const me = ++job;
      stop(); say("Opening the sound…");
      const ac = out.audio();
      if (!ac) { say("This browser can't play sound, so it can't open one."); return; }
      let buffer;
      try { buffer = await ac.decodeAudioData(bytes); }
      catch { if (me === job) say(`${name} couldn't be opened as a sound. MP3, WAV and M4A files work in every browser.`); return; }
      if (me !== job) return;
      if (buffer.duration < 0.5) { say("That sound is under half a second long. Bring in a longer one."); return; }
      if (buffer.duration > LONGEST_FILE) { say(`That sound is ${Math.round(buffer.duration / 60)} minutes long. ${LONGEST_FILE / 60} minutes is the most this page opens.`); return; }
      const mono = await listenable(buffer);
      if (me !== job) return;
      if (clip) keep({ ...asItIs(), step: "mark" });
      clip = { name, buffer, mono, take, total: buffer.duration, rests: restsIn(mono, NET_RATE), top: loudestOf(mono, NET_RATE) };
      const g = guessSection(mono.subarray(0, NET_RATE * 30), NET_RATE, sig);
      a = g.from; b = Math.min(g.to, clip.total); bars = g.bars;
      heard = null; chosen = {}; openBar = openHit = -1; slowed = null;
      zoom = "all"; pressed("raZoom", zoom);
      say("");
      show("mark");
    };
    /** the clip as the note finder hears it: one channel at its rate, resampled by the browser */
    const listenable = async (buffer) => {
      const oc = new w.OfflineAudioContext(1, Math.max(1, Math.ceil(buffer.duration * NET_RATE)), NET_RATE), s = oc.createBufferSource();
      s.buffer = buffer; s.connect(oc.destination); s.start();
      return (await oc.startRendering()).getChannelData(0);
    };
    const takeFile = (f) => {
      if (!f) return;
      if (f.size > 200e6) { say("That file is too big to open here."); return; }
      f.arrayBuffer().then((x) => load(x, f.name), () => say(`${f.name} couldn't be read.`));
    };
    byId("raPick").addEventListener("click", () => { out.audio(); byId("raFile").click(); });
    byId("raFile").addEventListener("change", (e) => { takeFile(e.target.files && e.target.files[0]); e.target.value = ""; });
    box.addEventListener("dragover", (e) => { e.preventDefault(); });
    box.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) takeFile(e.dataTransfer.files[0]); });
    const kindSay = () => { byId("raKindSay").textContent = kind === "voice" ? "Hum, sing or whistle a line, one note at a time." : kind === "beat" ? "Kicks, snares and hats, made with the mouth. They open as a drum track." : "One instrument on its own is heard best."; };
    choose("raKind", (v) => {
      kind = v; kindSay();
    });

    /* RECORD: the microphone as it is (the browser's call-quality cleaning is off: it eats held notes) */
    let rec = null;
    const recSay = () => { byId("raRec").textContent = rec ? `■ Stop ${secs((Date.now() - rec.t) / 1000).replace(/\.\d+$/, "")} s` : "● Record"; };
    const stopRec = () => { if (rec && rec.m.state !== "inactive") rec.m.stop(); };
    byId("raRec").addEventListener("click", async () => {
      if (rec) { stopRec(); return; }
      out.audio(); stop();
      const nav = w.navigator;
      if (!nav.mediaDevices || !nav.mediaDevices.getUserMedia || !w.MediaRecorder) { say("This page can't use the microphone here. Record with your phone's or computer's own recorder and choose the file instead."); return; }
      let stream;
      try { stream = await nav.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch { say("The microphone wasn't allowed or wasn't found. You can record with your phone's or computer's own recorder and choose the file instead."); return; }
      const m = new w.MediaRecorder(stream), parts = [];
      const mine = { m, t: Date.now(), timer: 0, drop: false };
      rec = mine;
      m.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      m.onstop = () => {
        w.clearInterval(mine.timer);
        stream.getTracks().forEach((t) => t.stop());
        rec = null; recSay();
        if (!mine.drop) new w.Blob(parts, { type: m.mimeType }).arrayBuffer().then((x) => load(x, "Recording", true));
      };
      mine.timer = w.setInterval(() => { recSay(); if (Date.now() - mine.t > LONGEST_TAKE * 1000) stopRec(); }, 250);
      m.start(); recSay(); say("Recording. Leave a moment of quiet at each end.");
    });
    byId("raKeep").addEventListener("click", () => {
      const at = new Date(), two = (v) => String(v).padStart(2, "0"), t = d.createElement("a"), url = w.URL.createObjectURL(new w.Blob([wavOf(clip.buffer)], { type: "audio/wav" }));
      t.href = url; t.download = `Recording ${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}${two(at.getMinutes())}.wav`;
      d.body.appendChild(t); t.click(); t.remove(); w.setTimeout(() => w.URL.revokeObjectURL(url), 4000);
    });

    // ---------------- marking the section ----------------
    let view = [0, 1];               // the seconds the waveform shows
    const waveX = (t) => ((t - view[0]) / (view[1] - view[0])) * byId("raWave").clientWidth;
    const waveT = (x) => view[0] + (x / Math.max(1, byId("raWave").clientWidth)) * (view[1] - view[0]);
    const setView = () => {
      const pad = (b - a) * 0.12 + 0.05;
      view = zoom === "all" ? [0, clip.total] : [Math.max(0, a - pad), Math.min(clip.total, b + pad)];
    };
    const peakScale = () => { let m = 0.02; const p = peaksOf(clip.mono, NET_RATE, 0, clip.total, 200); for (const v of p) m = Math.max(m, v); return 1 / m; };
    const drawWave = () => {
      const s = byId("raWave"), W = s.clientWidth, mid = (WTOP + WBOT) / 2, half = (WBOT - WTOP) / 2 - 6;
      if (!W || !clip) return;
      s.textContent = "";
      el("rect", { x: waveX(a), y: WTOP, width: Math.max(0, waveX(b) - waveX(a)), height: WBOT - WTOP, style: "fill:var(--field,#eee)" }, s);
      const n = Math.max(20, Math.floor(W / 3)), p = peaksOf(clip.mono, NET_RATE, view[0], view[1], n), k = (clip.scale ||= peakScale());
      let on = "", off = "";
      p.forEach((v, i) => {
        const x = ((i + 0.5) / n) * W, t = waveT(x), y = Math.max(1, v * k * half), seg = `M${x.toFixed(1)} ${(mid - y).toFixed(1)}V${(mid + y).toFixed(1)}`;
        if (t >= a && t <= b) on += seg; else off += seg;
      });
      el("path", { d: off || "M0 0", style: "stroke:var(--line);stroke-width:2" }, s);
      el("path", { d: on || "M0 0", style: "stroke:var(--ink);stroke-width:2" }, s);
      const gapBars = (waveX(b) - waveX(a)) / bars, every = gapBars > 16 ? 1 : gapBars > 5 ? 4 : 16;
      for (let i = 0; i < bars; i += every) {
        const x = waveX(a + barSecs() * i);
        if (i) el("path", { d: `M${x} ${WTOP}V${WBOT}`, style: "stroke:var(--gray);stroke-width:1" }, s);
        el("text", { x: x + 5, y: 16, style: "fill:var(--ink);font-size:13px;font-weight:bold" }, s, String(i + 1));
      }
      for (const r of clip.rests) { const x = waveX((r.from + r.to) / 2); if (x > 0 && x < W) el("text", { x, y: WAVE_H - 3, "text-anchor": "middle", style: "fill:var(--gray);font-size:13px" }, s, "▾"); }
      for (const [k2, t, name] of [["a", a, "Start"], ["b", b, "End"]]) {
        /* landing on bar lines, the held end is drawn under the pointer and the section shows where it will land */
        const x = Math.max(7, Math.min(W - 7, drag && drag.moved && snapTo === "bars" && drag.which === k2 ? drag.x - drag.off : waveX(t)));
        const g = el("g", { "data-h": k2, tabindex: "0", role: "slider", "aria-label": `${name} of the section`, "aria-valuemin": "0", "aria-valuemax": clip.total.toFixed(2), "aria-valuenow": t.toFixed(2), "aria-valuetext": `${t.toFixed(2)} seconds`, style: `cursor:ew-resize${byHand ? ";outline:none" : ""}` }, s);
        el("rect", { x: x - 22, y: WTOP - 6, width: 44, height: WBOT - WTOP + 12, style: "fill:transparent" }, g);
        el("path", { d: `M${x} ${WTOP - 2}V${WBOT + 2}`, style: "stroke:var(--ink);stroke-width:3" }, g);
        el("rect", { x: x - 7, y: mid - 17, width: 14, height: 34, rx: 5, style: "fill:var(--ink)" }, g);
        el("path", { d: `M${x - 2} ${mid - 7}V${mid + 7}M${x + 2} ${mid - 7}V${mid + 7}`, style: "stroke:var(--ground);stroke-width:1.2" }, g);
      }
      el("path", { id: "raHeadA", d: `M0 ${WTOP}V${WBOT}`, style: "stroke:var(--ink);stroke-width:2", visibility: "hidden" }, s);
      byId("raStartSay").textContent = secs(a); byId("raEndSay").textContent = secs(b);
      byId("raBars").textContent = String(bars);
      if (d.activeElement !== byId("raBpm")) byId("raBpm").value = String(Math.round(bpm()));
      const bad = wrong();
      byId("raMarkSay").textContent = bad || `Drag across the sound to mark a section, or drag either end. ${snapTo === "bars" ? "The end lands on a bar line." : snapTo === "notes" ? "An end near a struck note lands on it." : "The ends stay where you leave them."}`;
      byId("raNext").disabled = !!bad;
    };
    /* AN END FOLLOWS THE HAND (Daniel, 2026-12-29: "I cant select or drag anything here"). It used to move a bar at a time
     * and carry the other end with it, so on a short clip neither moved. Now the end that is held goes where the pointer
     * goes and the other stays; what is close by (a struck note, a rest, a bar line) only draws it in. */
    const NEAR = 10;                 // how close, in points on the screen, a landing place has to be
    /** the played attack nearest `t`, when there is one within reach; otherwise `t` */
    const onStrike = (t, reach) => {
      const from = Math.max(0, t - 0.8), x = clip.mono.subarray(Math.floor(from * NET_RATE), Math.floor((t + 0.8) * NET_RATE));
      let best = t, gap = reach;
      for (const q of strikesIn(x, NET_RATE, clip.top)) { const at = Math.max(0, from + q - 0.01), g = Math.abs(at - t); if (g < gap) { gap = g; best = at; } }
      return best;
    };
    const onRest = (t, reach) => { let best = t, gap = reach; for (const r of [...clip.rests.map((r) => r.from), clip.total]) if (Math.abs(r - t) < gap) { gap = Math.abs(r - t); best = r; } return best; };
    const LEAST = 0.4;
    /** the bars that fit a span at the bar length there was when the drag began */
    const fit = (len, bar) => Math.max(1, Math.min(MOST_BARS, Math.round(len / bar)));
    /** put the two ends at p and q (p before q), the held one (`by`) landing by the snap in force */
    const mark = (p, q, by, bar) => {
      const T = clip.total, reach = Math.min(0.3, ((view[1] - view[0]) / Math.max(1, wave.clientWidth)) * NEAR);
      p = Math.max(0, Math.min(T - LEAST, p)); q = Math.max(LEAST, Math.min(T, q));
      if (snapTo !== "off") {
        if (by !== "b") p = Math.min(onStrike(p, reach), q - LEAST);
        if (snapTo === "bars" && q - p > bar / 2) { let n = fit(q - p, bar); while (n > 1 && p + n * bar > T + bar * 0.03) n--; q = Math.min(T, p + n * bar); }
        else if (by !== "a") { const at = onStrike(q, reach); q = at !== q ? at : onRest(q, reach); }
      }
      if (q - p < LEAST) { if (by === "a") p = Math.max(0, q - LEAST); q = Math.min(T, Math.max(q, p + LEAST)); }
      a = p; b = q; bars = fit(b - a, bar);
      drawWave();
    };
    const marked = () => { stop(); drawWave(); };
    const nudge = (which, by) => {
      remember();
      if (which === "a") a = Math.max(0, Math.min(b - LEAST, a + by)); else b = Math.max(a + LEAST, Math.min(clip.total, b + by));
      marked(); if (zoom === "section") { setView(); drawWave(); }
    };
    for (const [id, which, by] of [["raStartBack", "a", -0.01], ["raStartOn", "a", 0.01], ["raEndBack", "b", -0.01], ["raEndOn", "b", 0.01]]) byId(id).addEventListener("click", () => nudge(which, by));
    let drag = null;                 // { which: "a" | "b" | "new", x, x0, off, bar, was, a, b, t0, moved, timer }
    let byHand = false;              // the last end was moved by hand, not by a key: no ring is drawn round it
    const wave = byId("raWave"), xOf = (e) => e.clientX - wave.getBoundingClientRect().left;
    const pull = () => {
      const t = waveT(drag.x - drag.off);
      if (drag.which === "a") mark(Math.min(t, drag.b - LEAST), drag.b, "a", drag.bar);
      else if (drag.which === "b") mark(drag.a, Math.max(t, drag.a + LEAST), "b", drag.bar);
      else mark(Math.min(t, drag.t0), Math.max(t, drag.t0), "new", drag.bar);
    };
    wave.addEventListener("pointerdown", (e) => {
      if (!clip || drag || e.button) return;
      const x = xOf(e), h = e.target.closest("[data-h]"), near = Math.abs(waveX(a) - x) <= Math.abs(waveX(b) - x) ? "a" : "b";   // two handles close together: the nearer one is meant
      drag = { which: h ? near : "new", id: e.pointerId, x, x0: x, off: h ? x - waveX(near === "a" ? a : b) : 0, bar: barSecs(), was: asItIs(), a, b, t0: waveT(x), moved: false, timer: 0 };
      byHand = true;
      wave.setPointerCapture(e.pointerId); e.preventDefault();
    });
    wave.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.x = xOf(e);
      if (!drag.moved) {
        if (Math.abs(drag.x - drag.x0) < (drag.which === "new" ? 6 : 2)) return;
        drag.moved = true; stop();
        /* held at the picture's edge, the picture goes on that way: a section shown on its own can still grow */
        drag.timer = w.setInterval(() => {
          const W = wave.clientWidth, by = (view[1] - view[0]) * 0.02, back = drag.x < 14 && view[0] > 0, on = drag.x > W - 14 && view[1] < clip.total;
          if (!back && !on) return;
          view = back ? [Math.max(0, view[0] - by), view[1]] : [view[0], Math.min(clip.total, view[1] + by)];
          pull();
        }, 40);
      }
      pull();
    });
    const letGo = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const g = drag; drag = null; w.clearInterval(g.timer);
      if (e.type === "pointercancel" && g.moved) { ({ a, b, bars } = g.was); drawWave(); return; }
      if (g.moved) { if (a !== g.was.a || b !== g.was.b) keep(g.was); }
      else if (g.which === "new") {
        /* a tap: inside the section, play from there; outside, the nearer end reaches out to it */
        if (g.t0 >= a && g.t0 <= b) { stop(); start((g.t0 - a) / (b - a)); return; }
        stop(); mark(g.t0 < a ? g.t0 : a, g.t0 > b ? g.t0 : b, g.t0 < a ? "a" : "b", g.bar); keep(g.was);
      }
      if (zoom === "section") setView();
      drawWave();
      const h = wave.querySelector(`[data-h="${g.which === "a" ? "a" : "b"}"]`); if (h) h.focus({ preventScroll: true });
    };
    wave.addEventListener("pointerup", letGo); wave.addEventListener("pointercancel", letGo);
    wave.addEventListener("keydown", (e) => {
      const h = e.target.closest("[data-h]"), dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!h || !dir) return;
      e.preventDefault(); byHand = false;
      const k = h.dataset.h, was = asItIs();
      if (k === "b" && snapTo === "bars") { const bar = barSecs(); stop(); mark(a, b + dir * bar, "b", bar); keep(was); } else nudge(k, dir * 0.01);
      const g = wave.querySelector(`[data-h="${k}"]`); if (g) g.focus({ preventScroll: true });
    });
    choose("raZoom", (v) => { zoom = v; setView(); drawWave(); });
    choose("raSnap", (v) => { snapTo = v; drawWave(); });
    byId("raFewer").addEventListener("click", () => { if (bars < 2) return; remember(); bars--; marked(); });
    byId("raMore").addEventListener("click", () => { if (bars >= MOST_BARS) return; remember(); bars++; marked(); });
    byId("raSig").addEventListener("change", (e) => { remember(); sig = parseSig(e.target.value); marked(); });
    /* a tempo someone knows: the bars keep their number, or as many of them as the clip still holds */
    byId("raBpm").addEventListener("change", (e) => {
      const v = +e.target.value;
      if (v >= 20 && v <= 400) {
        const bar = (60 / v) * sig.n;
        remember();
        bars = Math.max(1, Math.min(bars, Math.floor((clip.total - a) / bar + 0.03)));
        b = Math.min(clip.total, a + bars * bar);
      }
      e.target.blur(); marked();
    });

    // ---------------- finding the notes ----------------
    const pause = () => new Promise((r) => { const c = new w.MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
    const find = async () => {
      if (wrong()) return;
      if (heard && heard.key === secKey()) { show("check"); return; }
      const me = ++job, key = secKey();
      stop();
      const next = byId("raNext");
      next.disabled = true; next.textContent = "Listening… 0%";
      if (kind === "beat") {
        next.textContent = "Listening…"; await pause();
        if (me !== job) return;
        const from = Math.max(0, a - 0.05), lead = a - from;
        const hits = hitsIn(clip.mono.slice(Math.floor(from * NET_RATE), Math.ceil(b * NET_RATE))).map((h) => ({ ...h, start: h.start - lead, end: h.end - lead })).filter((h) => h.start > -0.04 && h.start < b - a);
        heard = { key, beat: true, notes: drumsHeard(hits) }; chosen = {}; openBar = openHit = -1;
        grid = guessGrid(heard.notes, { seconds: b - a, bars, sig }); byId("raGrid").value = grid;
        show("check"); return;
      }
      const from = Math.max(0, a - PAD), lead = a - from;
      const run = hearFrames(clip.mono.slice(Math.floor(from * NET_RATE), Math.ceil(Math.min(clip.total, b + PAD) * NET_RATE)));
      let r, t = w.performance.now();
      try {
        for (r = run.next(); !r.done; r = run.next()) {
          if (w.performance.now() - t < 24) continue;
          next.textContent = `Listening… ${Math.round(r.value * 100)}%`;
          await pause();
          if (me !== job) return;                          // closed, or another sound, meanwhile
          t = w.performance.now();
        }
      } catch (e) {
        next.disabled = false; next.textContent = findWord(); say(`The notes could not be found (${e.message}).`); return;
      }
      const notes = notesHeard(r.value, KINDS[kind]).map((n) => ({ ...n, start: n.start - lead, end: n.end - lead }))
        .filter((n) => n.start > -0.08 && n.start < b - a);   // one already ringing at the top belongs to what came before
      heard = { key, net: soundingFrames(r.value), lead, notes: kind === "voice" ? sungOn(notes) : notes }; chosen = {}; openBar = openHit = -1;
      grid = guessGrid(notes, { seconds: b - a, bars, sig }); byId("raGrid").value = grid;
      /* where most of the playing is chords, they are written whole; a line is written one note at a time */
      const bar = barSecs(), full = Array.from({ length: bars }, (_, i) => barChords(heard.net, lead + i * bar, lead + (i + 1) * bar).chords.length > 0).filter(Boolean).length;
      single = kind === "voice" || full * 2 < bars; pressed("raMany", single ? "one" : "many");
      show("check");
    };

    // ---------------- checking them ----------------
    const alive = () => heard.notes.filter((n) => !n.gone && !(single && n.hush));
    /** the riff as it stands: the line, a chord a bar (picked, or the likeliest), and the key they fit */
    const read = () => {
      const seconds = b - a, notes = alive(), line = lineOf(notes, { seconds, bars, sig, grid, single: single && !heard.beat });
      if (heard.beat) return { line, notes, guesses: [], chords: [], riff: riffFrom(line, { bars, sig, bpm: bpm(), inst: "drums" }) };
      const low = line.length ? line.map((n) => n.midi).sort((x, y) => x - y)[line.length >> 1] < 43 : false;
      const base = { bars, sig, bpm: bpm(), inst: low ? "bass" : "piano" };
      const key = riffFrom(line, base).key, bar = barSecs();
      const bySound = Array.from({ length: bars }, (_, i) => barChords(heard.net, heard.lead + i * bar, heard.lead + (i + 1) * bar, { key }));
      const sung = heard.notes.filter((n) => !n.gone);
      const guesses = bySound.map((g, i) => (g.played ? g.guesses : guessChords(sung, i * bar, (i + 1) * bar, { key }))), chords = bySound.map((g, i) => (i in chosen ? chosen[i] : g.chords.join(" ")));
      const riff = riffFrom(line, { ...base, key, chords: held(chords) });
      return { line, notes, guesses, chords, lasting: held(chords), riff };
    };
    /** the lane as the riff writes it: a bar with nothing named holds the chord before it */
    const held = (chords) => (chords.some(Boolean) ? chords.map((c, i) => { const before = chords.slice(0, i).reverse().find(Boolean); return c || (before ? before.split(" ").pop() : chords.find(Boolean).split(" ")[0]); }) : []);
    const drawCheck = () => {
      shown = read();
      const { line, riff, chords, lasting = [], notes } = shown, seconds = b - a;
      const wrapW = byId("raScroll").clientWidth, W = Math.max(wrapW, bars * MIN_BAR);
      if (!wrapW) return;
      const G = (shown.gutter = heard.beat ? 68 : 0), whole = (bars * sig.n) / sig.d, XW = (x) => G + (x / whole) * (W - G);   // the drums' names stand in a gutter
      /* the chords */
      const lane = byId("raLane");
      lane.style.width = `${W}px`; lane.style.gridTemplateColumns = `repeat(${bars},minmax(0,1fr))`; lane.textContent = "";
      chords.forEach((c, i) => {
        const x = d.createElement("button"), many = c.includes(" ");
        x.type = "button"; x.className = "ra-b"; x.dataset.bar = String(i);
        x.setAttribute("aria-pressed", String(openBar === i)); x.setAttribute("aria-label", `Bar ${i + 1}: ${c ? glyphs(c) : lasting[i] ? `no chord heard, ${glyphs(lasting[i])} goes on` : "no chord"}. ${c ? "Change it" : "Add one"}`);
        x.style.cssText = `padding:0 8px;text-align:left;font-weight:bold;font-size:${W / bars > (many ? 170 : 130) ? 17 : many ? 13 : 15}px;overflow:hidden;text-overflow:ellipsis;${openBar === i ? "border-color:var(--ink)" : ""}`;
        x.textContent = c || lasting[i] ? glyphs(c || lasting[i]) : "+"; if (!c) { x.style.color = "var(--gray)"; x.style.fontWeight = "normal"; }
        lane.appendChild(x);
      });
      byId("raLaneSay").textContent = chords.some(Boolean) ? `Chords heard. Tap one to hear it or change it.${chords.every(Boolean) ? "" : " A gray one goes on from its neighbor."}` : "One note at a time, so no chords are named. Tap + to add one to a bar.";
      lane.hidden = byId("raLaneSay").hidden = !!heard.beat; byId("raWrite").hidden = !!heard.beat;
      for (const x of byId("raHear").children) if (x.dataset.v === "notes") x.textContent = heard.beat ? "Drums" : "Notes";
      /* the roll, the clip over it on the same clock */
      const s = byId("raRoll"), mids = heard.beat ? [] : line.map((n) => n.midi);
      let lo = mids.length ? Math.min(...mids) - 2 : 55, hi = mids.length ? Math.max(...mids) + 2 : 72;
      while (hi - lo < 15) { lo--; hi++; }
      /* a beatbox has a row for each drum, as the drum strip on the page has */
      const rows = heard.beat ? DRUM_ROWS.length : hi - lo + 1;
      const rh = heard.beat ? 28 : Math.max(7, Math.min(12, 210 / rows)), H = ROLL_TOP + rh * rows, Y = (m) => ROLL_TOP + (heard.beat ? drumRowOf(m) : hi - m) * rh;
      s.style.width = `${W}px`; s.setAttribute("height", String(Math.ceil(H))); s.textContent = "";
      const defs = el("defs", {}, s), pat = el("pattern", { id: "raOut", width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
      el("path", { d: "M0 0V5", style: "stroke:var(--ink);stroke-opacity:.3;stroke-width:2" }, pat);
      if (heard.beat) DRUM_ROWS.forEach((r, i) => { if (i % 2 === 0) el("rect", { x: 0, y: ROLL_TOP + i * rh, width: W, height: rh, style: "fill:var(--edge);opacity:.55" }, s); });
      else for (let m = lo; m <= hi; m++) if ([1, 3, 6, 8, 10].includes(m % 12)) el("rect", { x: 0, y: Y(m), width: W, height: rh, style: "fill:var(--edge);opacity:.55" }, s);
      for (let i = 0; i <= bars * sig.n; i++) { const top = i % sig.n === 0; el("path", { d: `M${XW(i / sig.d)} ${top ? 0 : ROLL_TOP}V${H}`, style: `stroke:var(--${top ? "line" : "edge"});stroke-width:${top ? 1.5 : 1}` }, s); }
      const n = Math.floor((W - G) / 3), p = peaksOf(clip.mono, NET_RATE, a, b, n), k = (clip.scale ||= peakScale());
      let path = "";
      p.forEach((v, i) => { const y = Math.max(1, v * k * 26); path += `M${(G + (i + 0.5) * (W - G) / n).toFixed(1)} ${(31 - y).toFixed(1)}V${(31 + y).toFixed(1)}`; });
      el("path", { d: path, style: "stroke:var(--gray);stroke-width:2" }, s);
      const famOf = keyReadOf(riff), spell = spellerFor(riff);
      let faint = 0;
      if (heard.beat) line.forEach((o, i) => {
        const x = XW(fracValue(o.start)) + 1, wd = Math.max(10, ((W - G) / whole / 16) * 0.9), y = Y(o.midi) + 4, name = drumName(o.midi);
        const g = el("g", { "data-n": i, tabindex: "0", role: "button", "aria-pressed": String(openHit === o.top), "aria-label": `${name}, bar ${Math.floor(fracValue(o.start) / (sig.n / sig.d) + 1e-9) + 1}. Change it`, style: "cursor:pointer" }, s);
        el("rect", { x: x - 2, y: y - 4, width: wd + 4, height: rh, style: "fill:transparent" }, g);
        el("rect", { x, y, width: wd, height: rh - 8, rx: 3, style: `fill:var(--ink);opacity:${(0.45 + 0.55 * Math.min(1, o.vel / 120)).toFixed(2)};stroke:var(--ink);stroke-width:${openHit === o.top ? 6 : 0};stroke-opacity:.45` }, g);
      });
      else line.forEach((o, i) => {
        const pitch = spell(o.midi), f = famOf ? famOf({ midi: o.midi, pitch }) : { fam: null, out: false }, soft = o.vel < FAINT;
        if (soft) faint++;
        const x = XW(fracValue(o.start)) + 1, wd = Math.max(4, (fracValue(o.dur) / whole) * (W - G) - 2), y = Y(o.midi) - 1, h = rh + 2;
        const col = f.fam ? FAM_COLOR[f.fam] : "var(--ink)", edge = f.fam === "5" ? "var(--ring5,#212126)" : col;
        const g = el("g", { "data-n": i, tabindex: "0", role: "button", "aria-label": `${glyphs(pitch)}, bar ${Math.floor(fracValue(o.start) / (sig.n / sig.d) + 1e-9) + 1}${soft ? ", faint" : ""}. Remove it`, style: "cursor:pointer" }, s);
        el("rect", { x: x - 2, y: y - 5, width: wd + 4, height: h + 10, style: "fill:transparent" }, g);
        el("rect", { x, y, width: wd, height: h, rx: 3, style: `fill:${f.out ? "var(--card)" : col};stroke:${f.out || f.fam === "5" ? edge : "none"};stroke-width:1.5` }, g);
        if (f.out) el("rect", { x, y, width: wd, height: h, rx: 3, fill: "url(#raOut)" }, g);
        if (wd > 26 && rh >= 9) el("text", { x: x + 5, y: y + h - 2.5, style: `font-size:10.5px;fill:${f.out ? "var(--ink)" : !f.fam ? "var(--ground)" : DARK_LABEL.has(f.fam) ? "#0B0B0E" : "#fff"}` }, g, glyphs(pitch));
        if (soft) el("text", { x: x + wd / 2, y: y - 3, "text-anchor": "middle", style: "font-size:14px;font-weight:bold;fill:var(--ink)" }, g, "?");
      });
      if (heard.beat) DRUM_ROWS.forEach((r, i) => el("text", { x: 2, y: ROLL_TOP + i * rh + rh / 2 + 4, style: "font-size:12.5px;fill:var(--gray)" }, s, r.name));
      el("path", { id: "raHeadB", d: `M0 0V${H}`, style: "stroke:var(--ink);stroke-width:2", visibility: "hidden" }, s);
      /* the words */
      byId("raFound").textContent = heard.beat ? (line.length ? `${line.length} hit${line.length === 1 ? "" : "s"}` : "No hits") : line.length ? `${line.length} note${line.length === 1 ? "" : "s"}${riff.key ? ` in ${keyLabel(riff.key)}` : ""}` : "No notes";
      byId("raFaintSay").textContent = heard.beat ? (line.length ? "Tap a hit to change its drum or remove it." : "No hits were heard here. Try a louder clip.") : !line.length ? "No notes were heard here. Try a louder clip, or one instrument on its own."
        : faint ? `? marks ${faint} faint note${faint === 1 ? "" : "s"}. Tap any note to remove it.` : "Tap any note to remove it.";
      byId("raFaint").hidden = !faint;
      byId("raNext").disabled = !line.length;
      const hit = heard.beat && openHit >= 0 ? line.find((o) => o.top === openHit) : null;
      byId("raHit").hidden = !hit;
      if (hit) {
        const list = byId("raDrums"); list.textContent = "";
        byId("raHitName").textContent = `${drumName(hit.midi)[0].toUpperCase()}${drumName(hit.midi).slice(1)}`;
        for (const r of DRUM_ROWS) {
          const x = d.createElement("button"), on = r.name === drumName(hit.midi);
          x.type = "button"; x.className = "ra-b"; x.dataset.drum = String(r.midi); x.setAttribute("aria-pressed", String(on));
          x.style.cssText = on ? "border-color:var(--ink);font-weight:bold" : ""; x.textContent = r.name;
          list.appendChild(x);
        }
      }
      const g = byId("raGuess");
      g.hidden = openBar < 0 || openBar >= bars;
      if (!g.hidden) {
        byId("raGuessBar").textContent = `Bar ${openBar + 1}`;
        byId("raGuessSay").textContent = chords[openBar] ? "best guesses first; each sounds when tapped" : "chords that would fit these notes";
        const list = byId("raGuessList"); list.textContent = "";
        for (const c of [...new Set([chords[openBar], ...shown.guesses[openBar], ""])]) {
          const x = d.createElement("button"), on = c === chords[openBar];
          x.type = "button"; x.className = "ra-b"; x.dataset.chord = c; x.setAttribute("aria-pressed", String(on));
          x.style.cssText = on ? "border-color:var(--ink);font-weight:bold" : "";
          x.textContent = c ? glyphs(c) : "No chord";
          list.appendChild(x);
        }
      }
    };
    /** take written notes out: each the loudest heard at its place; what sounded under it still counts toward the chord */
    const remove = (list) => {
      if (!list.length) return;
      remember();
      const notes = shown.notes;
      for (const o of list) { for (const i of o.of) notes[i].hush = true; notes[o.top].gone = true; if (!single) for (const i of o.of) notes[i].gone = true; }
      restart(drawCheck);
    };
    /* a hit taken for another drum: tapped, it sounds and offers the rest */
    const strike = (midi, vel = 100) => out.drum(drumSpec(midi), out.now() + 0.02, levelOf("drums", vel) * 1.4);
    const press = (o) => {
      if (!heard.beat) { remove([o]); return; }
      openHit = openHit === o.top ? -1 : o.top;
      if (openHit >= 0 && out.audio() && !play) strike(o.midi, o.vel);
      drawCheck();
      if (openHit >= 0) byId("raHit").scrollIntoView({ block: "nearest" });
    };
    byId("raDrums").addEventListener("click", (e) => {
      const t = e.target.closest("[data-drum]"), n = t && shown.notes[openHit];
      if (!n) return;
      remember();
      n.byHand = +t.dataset.drum; heard.notes = drumsHeard(heard.notes);
      if (out.audio() && !play) strike(+t.dataset.drum);
      restart(drawCheck);
    });
    byId("raHitGone").addEventListener("click", () => { const o = shown.line.find((x) => x.top === openHit); openHit = -1; if (o) remove([o]); });
    byId("raRoll").addEventListener("click", (e) => { const g = e.target.closest("[data-n]"); if (g) press(shown.line[+g.dataset.n]); });
    byId("raRoll").addEventListener("keydown", (e) => {
      const g = e.target.closest("[data-n]");
      if (!g || !["Enter", "Delete", "Backspace"].includes(e.key)) return;
      e.preventDefault();
      const i = +g.dataset.n; if (e.key === "Enter") press(shown.line[i]); else { openHit = -1; remove([shown.line[i]]); }
      const next = byId("raRoll").querySelector(`[data-n="${Math.min(i, shown.line.length - 1)}"]`); if (next) next.focus();
    });
    byId("raFaint").addEventListener("click", () => remove(shown.line.filter((o) => o.vel < FAINT)));
    byId("raUndo").addEventListener("click", undo);
    byId("raRedo").addEventListener("click", redo);
    byId("raLane").addEventListener("click", (e) => {
      const t = e.target.closest("[data-bar]");
      if (!t) return;
      openBar = openBar === +t.dataset.bar ? -1 : +t.dataset.bar;
      byId("raChord").value = ""; byId("raChordSay").textContent = "";
      if (openBar >= 0) sound(shown.chords[openBar]);
      drawCheck();
      if (openBar >= 0) byId("raGuess").scrollIntoView({ block: "nearest" });
    });
    /** a bar's chords, sounded one after another while nothing plays: the root low, the rest over it */
    const sound = (text) => {
      if (play || !text || !out.audio()) return;
      text.split(" ").forEach((c, i) => {
        const { root, intervals } = parseChord(c), at = out.now() + 0.03 + i * 0.7;
        for (const m of [36 + root.pc + (root.pc < 4 ? 12 : 0), ...intervals.map((iv) => 55 + ((root.pc + iv - 7 + 12) % 12))]) out.note(instVoice("piano"), m, at, 1.1, levelOf("piano", 78));
      });
    };
    const setChord = (text) => {
      const syms = text.trim().split(/\s+/).filter(Boolean);
      if (syms.length > 4) { byId("raChordSay").textContent = "A bar holds at most four chords."; return; }
      for (const c of syms) { try { parseChord(c); } catch { byId("raChordSay").textContent = `"${c}" isn't a chord symbol this app reads.`; return; } }
      remember(); chosen[openBar] = syms.join(" "); byId("raChord").value = ""; byId("raChordSay").textContent = ""; sound(chosen[openBar]);   // the bar stays open, so several can be tried
      drawCheck();
    };
    byId("raGuessList").addEventListener("click", (e) => { const t = e.target.closest("[data-chord]"); if (t) setChord(t.dataset.chord); });
    byId("raChordForm").addEventListener("submit", (e) => { e.preventDefault(); if (byId("raChord").value.trim()) setChord(byId("raChord").value); });
    choose("raMany", (v) => { remember(); single = v === "one"; restart(drawCheck); });
    byId("raGrid").addEventListener("change", (e) => { remember(); grid = e.target.value; restart(drawCheck); });

    // ---------------- playing ----------------
    let slowed = null;               // { key, buffer }: the section at the speed picked
    const sectionBuffer = () => {
      const ac = out.audio(), key = `${a.toFixed(4)}:${b.toFixed(4)}:${speed}`;
      if (slowed && slowed.key === key) return slowed.buffer;
      const r = clip.buffer.sampleRate, i = Math.floor(a * r), j = Math.min(clip.buffer.length, Math.round(b * r)), cut = [];
      for (let c = 0; c < Math.min(2, clip.buffer.numberOfChannels); c++) cut.push(clip.buffer.getChannelData(c).slice(i, j));
      const x = stretchTime(cut, speed, r), len = x[0].length, fade = Math.min(len >> 1, Math.round(r * 0.004));
      for (const c of x) for (let q = 0; q < fade; q++) { c[q] *= q / fade; c[len - 1 - q] *= q / fade; }   // the loop's seam makes no click
      const buffer = ac.createBuffer(x.length, len, r);
      x.forEach((c, q) => buffer.copyToChannel(c, q));
      slowed = { key, buffer };
      return buffer;
    };
    let play = null;                 // { src, gain, t0, len, upTo, timer, raf }
    const clipLevel = () => (step === "check" && hear === "notes" ? 0 : 1);
    const start = (at = 0) => {
      const ac = out.audio();
      if (!ac || !clip || b - a < 0.05) return;
      announce(d, CLOCK, { run: false, owner: "riff" });              // the page's own loop stops first
      const buffer = sectionBuffer(), src = ac.createBufferSource(), gain = ac.createGain(), len = buffer.duration;
      src.buffer = buffer; src.loop = loop; gain.gain.value = clipLevel();
      src.connect(gain).connect(ac.destination);
      const t = ac.currentTime + 0.06, me = { src, gain, len, t0: t - at * len, upTo: at * len - 1e-6, timer: 0, raf: 0 };
      src.start(t, at * len);
      play = me;
      src.onended = () => { if (play === me && !loop) stop(); };
      const ahead = () => {
        /* everything due in the next fifth of a second: the notes, and the click when it is on */
        const till = ac.currentTime - me.t0 + 0.2, bpmNow = bpm() * speed;
        if (till <= me.upTo) return;
        const due = (x) => { const list = []; for (let k = Math.max(0, Math.floor(me.upTo / len) - 1); k * len + x <= till; k++) { if (k && !loop) break; const q = k * len + x; if (q > me.upTo) list.push(me.t0 + q); } return list; };
        if (step === "check" && hear !== "clip" && shown) {
          const whole = (bars * sig.n) / sig.d, inst = shown.riff.tracks[0].inst;
          for (const o of shown.line) for (const when of due((fracValue(o.start) / whole) * len)) if (inst === "drums") out.drum(drumSpec(o.midi), when, levelOf(inst, o.vel) * 1.4); else out.note(instVoice(inst), o.midi, when, Math.max(0.06, (fracValue(o.dur) / whole) * len * 0.96), levelOf(inst, o.vel) * 1.4);
        }
        if (click) for (let q = 0; q < bars * sig.n; q++) for (const when of due((q * 60) / bpmNow)) out.click({ level: q % sig.n === 0 ? 1 : 0, lead: when - ac.currentTime });
        me.upTo = till;
      };
      ahead(); me.timer = w.setInterval(ahead, 40);
      const tick = () => {
        if (play !== me) return;
        const at2 = (ac.currentTime - me.t0) / len, pos = loop ? ((at2 % 1) + 1) % 1 : Math.min(1, Math.max(0, at2));
        const h = byId(step === "check" ? "raHeadB" : "raHeadA");
        if (h) {
          const W = step === "check" ? byId("raRoll").clientWidth : 0, G = shown ? shown.gutter : 0, x = step === "check" ? G + pos * (W - G) : waveX(a + pos * (b - a));
          h.setAttribute("visibility", "visible"); h.setAttribute("transform", `translate(${x.toFixed(1)})`);
          const sc = byId("raScroll");
          if (step === "check" && sc.scrollWidth > sc.clientWidth && (x < sc.scrollLeft || x > sc.scrollLeft + sc.clientWidth - 24)) sc.scrollLeft = Math.max(0, x - 24);
        }
        me.raf = w.requestAnimationFrame(tick);
      };
      tick();
      byId("raPlay").textContent = "■ Stop"; awake("audio", true);
    };
    const stop = () => {
      if (!play) return;
      const me = play; play = null;
      w.clearInterval(me.timer); w.cancelAnimationFrame(me.raf);
      try { me.src.stop(); } catch { /* it had ended */ }
      me.src.disconnect(); me.gain.disconnect();
      for (const id of ["raHeadA", "raHeadB"]) if (byId(id)) byId(id).setAttribute("visibility", "hidden");
      byId("raPlay").textContent = "▶ Play"; awake("audio", false);
    };
    /** where the section is, 0..1, while it plays; null when it doesn't */
    const place = () => (play ? ((((out.now() - play.t0) / play.len) % 1) + 1) % 1 : null);
    /** change what is drawn and played without losing the place */
    const restart = (fn) => { const at = place(); stop(); fn(); if (at !== null) start(at); };
    byId("raPlay").addEventListener("click", () => { if (play) stop(); else start(); });
    spacePlays(d, () => byId("raPlay"));
    byId("raLoop").addEventListener("click", () => restart(() => { loop = !loop; byId("raLoop").textContent = loop ? "Loop on" : "Loop off"; byId("raLoop").setAttribute("aria-pressed", String(loop)); }));
    const setClick = (on) => { click = on; byId("raClick").textContent = click ? "Click on" : "Click off"; byId("raClick").setAttribute("aria-pressed", String(click)); };
    byId("raClick").addEventListener("click", () => setClick(!click));
    choose("raSpeed", (v) => restart(() => { speed = +v; }));
    choose("raHear", (v) => { hear = v; if (play) play.gain.gain.setTargetAtTime(clipLevel(), out.now(), 0.01); });

    // ---------------- the steps, open and close ----------------
    const show = (v) => {
      stop(); step = v;
      for (const [k, sec, tab] of [["in", "raIn", "raStepIn"], ["mark", "raMark", "raStepMark"], ["check", "raCheck", "raStepCheck"]]) {
        byId(sec).hidden = k !== v;
        if (k === v) byId(tab).setAttribute("aria-current", "step"); else byId(tab).removeAttribute("aria-current");
      }
      byId("raStepMark").disabled = !clip; byId("raStepCheck").disabled = !clip;
      byId("raBar").hidden = v === "in"; byId("raClick").hidden = v === "check";   // the bars are settled by then
      if (v === "check") setClick(false);
      byId("raNext").textContent = v === "check" ? "Open in RiffRaft Too" : findWord();
      byId("raNext").disabled = false;
      byId("raBody").scrollTop = 0;
      if (v === "mark") { byId("raName").textContent = clip.name; byId("raKeep").hidden = !clip.take; setView(); drawWave(); }
      if (v === "check") {
        drawCheck();
        const r = riffOf(d), n = r ? r.tracks.reduce((q, t) => q + notesOf(t).length, 0) : 0;
        say(n ? `Opening this replaces the riff on the page (${n} note${n === 1 ? "" : "s"}). Undo there brings it back.` : "");
      } else say("");
    };
    byId("raStepIn").addEventListener("click", () => { job++; show("in"); });
    byId("raStepMark").addEventListener("click", () => { job++; show("mark"); });
    byId("raStepCheck").addEventListener("click", () => { if (step !== "check") { if (step === "in") show("mark"); find(); } });
    const finish = () => {
      const { riff } = read(), base = clip.name.replace(/\.[^.]+$/, "") || "clip";
      close();
      setRiff(d, riff);
      announce(d, RIFF_FILE, { name: base, said: `Made from ${clip.name}, ${secs(a)} to ${secs(b)} seconds.` });
      ctx.changed();
    };
    byId("raNext").addEventListener("click", () => { if (step === "mark") find(); else finish(); });

    let back = null;                 // what had the keyboard before the page opened
    const others = () => [...d.body.children].filter((x) => x !== box && !["SCRIPT", "STYLE"].includes(x.tagName));
    let stilled = [];
    const open = (file) => {
      if (box.hidden) {
        back = d.activeElement;
        announce(d, CLOCK, { run: false, owner: "riff" });
        stilled = others().filter((x) => !x.inert); for (const x of stilled) x.inert = true;   // the page underneath takes no key and no tap
        box.hidden = false; box.focus({ preventScroll: true });
        d.documentElement.style.overflow = "hidden";
        show(clip ? step : "in");
      }
      if (file) takeFile(file);
    };
    const close = () => {
      job++; stop(); if (rec) { rec.drop = true; stopRec(); }
      box.hidden = true; for (const x of stilled) x.inert = false; stilled = [];
      d.documentElement.style.overflow = "";
      if (back && back.focus) back.focus({ preventScroll: true });
    };
    byId("raClose").addEventListener("click", close);
    listen(d, RIFF_AUDIO, (m) => open(m && m.file));
    /* the page's own keys (its piano, its undo) rest while this one is open */
    box.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if ((e.ctrlKey || e.metaKey) && ["z", "y"].includes(e.key.toLowerCase()) && !(e.target.closest("input") && e.target.type === "text" && e.target.value)) { e.preventDefault(); if (e.shiftKey || e.key.toLowerCase() === "y") redo(); else undo(); }
    });
    if (w.ResizeObserver) new w.ResizeObserver(() => { if (box.hidden || drag) return; if (step === "mark" && clip) drawWave(); else if (step === "check" && heard && !play) drawCheck(); }).observe(byId("raBody"));
  },
};
