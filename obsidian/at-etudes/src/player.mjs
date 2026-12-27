/* player.mjs — THE ONE PLAYER. Nothing exists until the first press; starting an étude stops the last one; at rest there is no
 * timer and the sound engine sleeps. Levels and lengths are the audio card's own (hub/modules/audio-card.mjs, its NOTE listener). */
import { voiceOut } from "../../../hub/voice-out.mjs";
import { voiceFor, PAD_LEVEL } from "../../../engine/voices.mjs";
import { SUB_OFFSETS } from "../../../engine/metronome.mjs";

const AHEAD = 0.25, TICK = 40, NOTE_S = 0.7, SLEEP_MS = 3000;

/** chord i of an étude as things to sound, in beats from its downbeat; clicks fall on the étude's own bar lines */
export function soundsOf(model, i) {
  const b = model.bars[i], out = b.events.map((e) => ({ at: e.onset, note: e }));
  if (model.click) for (let k = 0; k < b.beats - 1e-9; k++) {
    out.push({ at: k, click: Math.abs((b.at + k) % model.meter) < 1e-9 ? 2 : 0 });
    for (const o of SUB_OFFSETS[model.click.sub] || []) if (k + o < b.beats) out.push({ at: k + o, click: -1 });
  }
  return out.sort((x, y) => x.at - y.at);
}

export class Player {
  constructor(win) { this.win = win; this.host = null; this.out = null; this.ac = null; this.timer = 0; this.sleep = 0; }

  /** host: { onChord(i), onNote(event), onStop() } */
  start(host, model, from = 0) {
    this.stop();
    this.win.clearTimeout(this.sleep);
    this.out = this.out || voiceOut(this.win.document);
    this.ac = this.out.audio();
    if (!this.ac) return false;
    this.host = host; this.model = model;
    this.next(from, this.ac.currentTime + 0.06);
    this.timer = this.win.setInterval(() => this.tick(), TICK);
    this.tick();
    return true;
  }
  /** show and play from another chord while playing */
  jump(i) { this.seen = []; this.next(i, this.ac.currentTime + 0.03); }

  next(i, t) { this.i = i; this.t = t; this.k = 0; this.list = soundsOf(this.model, i); this.seen = this.seen || []; this.seen.push({ t, chord: i }); }

  tick() {
    const { ac, out, model } = this, now = ac.currentTime, spb = 60 / model.bpm;
    if (now > this.t + model.bars[this.i].beats * spb + 1) { this.seen = []; this.next(this.i, now + 0.05); }   // the computer slept: pick up here, never a burst of late notes
    for (;;) {
      while (this.k < this.list.length) {
        const s = this.list[this.k], at = this.t + s.at * spb;
        if (at >= now + AHEAD) break;
        this.k++;
        if (s.note) this.sound(s.note, at, spb);
        else { const c = model.click; out.click({ level: s.click, voice: c.voice, vol: c.vol, accents: c.accents, lead: at - now }); }
      }
      const end = this.t + model.bars[this.i].beats * spb;
      if (this.k < this.list.length || end >= now + AHEAD) break;
      this.next(model.repeat ? this.i : (this.i + 1) % model.bars.length, end);
    }
    while (this.seen.length && this.seen[0].t <= now) { const s = this.seen.shift(); if (s.note) this.host.onNote(s.note); else this.host.onChord(s.chord); }
  }
  sound(e, at, spb) {
    const bus = e.role === "bass" ? "bass" : e.role === "pad" ? "pad" : "chord", vol = this.model.levels[bus];
    if (vol > 0) this.out.note(voiceFor(bus, this.model.voice), e.midi, at, bus === "pad" ? e.dur * spb : NOTE_S, vol * (bus === "bass" ? 0.3 : bus === "pad" ? PAD_LEVEL : 0.24));
    if (e.string) { this.seen.push({ t: at, note: e }); this.seen.sort((a, b) => a.t - b.t); }
  }
  stop() {
    if (!this.host) return;
    const host = this.host; this.host = null; this.seen = [];
    this.win.clearInterval(this.timer); this.timer = 0;
    host.onStop();
    this.sleep = this.win.setTimeout(() => { if (!this.host && this.ac) this.ac.suspend(); }, SLEEP_MS);
  }
  close() { this.stop(); this.win.clearTimeout(this.sleep); const { ac } = this; this.ac = this.out = null; if (ac) ac.resume().then(() => ac.close(), () => {}); }   // a wake still under way ends first
}
