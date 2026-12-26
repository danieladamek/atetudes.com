/* voice-out.mjs — THE RIFF'S SPEAKER: the family's voice descriptions realised as Web Audio nodes (RiffRaft Too,
 * step 2, Daniel 261225).
 *
 * The realisation is the audio card's, line for line in what it does: one context made on the first gesture and never
 * before, every source counted and disconnected when it ends (a ceiling of 240 live sources), a voice's filter fixed or
 * following the note, a detuned source as one oscillator per cent offset into one filter. It is a separate file because
 * the audio card is built into every published app, and this door must not change their bytes to get a speaker. When
 * those apps are next rebuilt, the audio card can call this file instead of its own copy (ROADMAP item 8).
 *
 * Everything takes a time in the context's seconds, so a caller schedules ahead and the sound lands on time.
 */
import { pluckSamples, SUSTAIN_PARTIALS, envelopeOf, hzOf, cutoffOf, oscillatorsOf, clickSpec, CLICK_VOICE_NAMES } from "../engine/voices.mjs";

export function voiceOut(doc) {
  let ac = null, out = null, live = 0;
  const buffers = new Map(), waves = new Map();
  let noise = null;

  /** the context, made on a gesture; null where there is no Web Audio */
  const audio = () => {
    if (!ac) {
      const view = doc.defaultView;
      const Ctor = view && (view.AudioContext || view.webkitAudioContext);
      if (!Ctor) return null;
      try { ac = new Ctor(); } catch { return null; }
      out = ac.createGain(); out.gain.value = 1; out.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  };
  const now = () => (ac ? ac.currentTime : 0);
  const ready = () => !!ac;

  const pluckBuffer = (midi, source) => {
    let b = buffers.get(midi);
    if (b) return b;
    const s = pluckSamples(midi, ac.sampleRate, 1.2, source);
    b = ac.createBuffer(1, s.length, ac.sampleRate);
    b.getChannelData(0).set(s);
    buffers.set(midi, b);
    return b;
  };
  const waveFor = (partials) => {
    let w = waves.get(partials);
    if (!w) { const amps = Float32Array.from(partials); w = ac.createPeriodicWave(new Float32Array(amps.length), amps); waves.set(partials, w); }
    return w;
  };
  const noiseBuffer = () => {
    if (noise) return noise;
    const len = Math.floor(ac.sampleRate * 1.0);
    noise = ac.createBuffer(1, len, ac.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return noise;
  };
  const track = (src, nodes) => {
    live++;
    src.onended = () => { live--; src.disconnect(); for (const n of nodes) n.disconnect(); };
  };

  /** one pitched note, from a voice description (voices.mjs) */
  const note = (spec, midi, at, dur, vel, ch = null) => {
    if (!ac || live > 240) return;
    const { points, start, stop } = envelopeOf(spec, at, dur, vel);
    const f = ac.createBiquadFilter();
    f.type = spec.filter.type; f.frequency.value = cutoffOf(spec.filter, midi); f.Q.value = spec.filter.q;
    const g = ac.createGain();
    let srcs, k = 1;
    if (spec.source.kind === "pluck") {
      const src = ac.createBufferSource(); src.buffer = pluckBuffer(midi, spec.source); srcs = [src];
    } else {
      const o = oscillatorsOf(spec.source); k = o.level;
      srcs = o.cents.map((c) => {
        const src = ac.createOscillator();
        if (spec.source.kind === "wave") src.setPeriodicWave(waveFor(spec.source.partials || SUSTAIN_PARTIALS));
        else src.type = spec.source.type;
        src.frequency.value = hzOf(midi); src.detune.value = c;
        return src;
      });
    }
    for (const p of points) {
      if (p.kind === "set") g.gain.setValueAtTime(p.value * k, p.at);
      else if (p.kind === "linear") g.gain.linearRampToValueAtTime(p.value * k, p.at);
      else g.gain.exponentialRampToValueAtTime(Math.max(1e-5, p.value * k), p.at);
    }
    f.connect(g).connect(strip(ch));
    let running = srcs.length;
    for (const src of srcs) {
      src.connect(f); src.start(start); src.stop(stop);
      live++;
      src.onended = () => { live--; src.disconnect(); if (--running === 0) { f.disconnect(); g.disconnect(); } };
    }
  };

  /** one drum hit, from a drum description (riff-voices.mjs drumSpec) */
  const drum = (d, at, level, ch = null) => {
    if (!ac || live > 240) return;
    const g = ac.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0005, at + d.dur);
    g.connect(strip(ch));
    if (d.sine) {
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(d.sine.from, at);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, d.sine.to), at + d.dur * 0.6);
      o.connect(g); o.start(at); o.stop(at + d.dur + 0.02);
      track(o, [g]);
    }
    if (d.noise) {
      const src = ac.createBufferSource(); src.buffer = noiseBuffer();
      const f = ac.createBiquadFilter();
      f.type = d.noise.hp ? "highpass" : "bandpass"; f.frequency.value = d.noise.hp || d.noise.bp;
      const ng = ac.createGain(); ng.gain.value = d.body ? 0.6 : 1;
      src.connect(f).connect(ng).connect(g); src.start(at); src.stop(at + d.dur + 0.02);
      track(src, [f, ng, g]);
    }
    if (d.body) {
      const o = ac.createOscillator(); o.type = "triangle";
      const bg = ac.createGain(); bg.gain.value = 0.5;
      o.frequency.setValueAtTime(d.body.from, at); o.frequency.exponentialRampToValueAtTime(d.body.to, at + d.dur);
      o.connect(bg).connect(g); o.start(at); o.stop(at + d.dur + 0.02);
      track(o, [bg]);
    }
  };

  /** the metronome's click, as its BEAT describes it (level, voice, accents, vol), `lead` seconds ahead */
  const click = (m) => {
    if (!ac) return;
    const spec = clickSpec(m.voice || CLICK_VOICE_NAMES[0], m.level ?? 0, { accents: m.accents !== false, vol: m.vol ?? 1 });
    const t = ac.currentTime + Math.max(0, m.lead || 0);
    const g = ac.createGain();
    g.gain.setValueAtTime(spec.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + spec.dur);
    g.connect(ac.destination);
    let src;
    if (spec.noise) {
      src = ac.createBufferSource(); src.buffer = noiseBuffer();
      const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = spec.hp;
      src.connect(f).connect(g);
      track(src, [f, g]);
    } else {
      src = ac.createOscillator(); src.type = spec.type; src.frequency.value = spec.freq;
      src.connect(g);
      track(src, [g]);
    }
    src.start(t); src.stop(t + spec.dur + 0.01);
  };

  /** THE MIXER'S STRIPS (step 3): one per track, a level and a pan between the track's notes and the speaker. A note
   * played with no track goes straight out. A change glides over 20 ms, so a fader moved while it plays never clicks. */
  const strips = new Map();
  const strip = (ch) => {
    if (ch === null || ch === undefined) return out;
    let s = strips.get(ch);
    if (!s) {
      const g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
      g.gain.value = 0.8;
      if (p) g.connect(p).connect(out); else g.connect(out);
      s = { g, p }; strips.set(ch, s);
    }
    return s.g;
  };
  /** set a track's strip: level 0..1 (what is heard, mute and solo already applied), pan −1..1 */
  const mix = (ch, level, pan = 0) => {
    if (!ac) return;
    const s = strips.get(ch) || (strip(ch), strips.get(ch));
    s.g.gain.setTargetAtTime(level, ac.currentTime, 0.02);
    if (s.p) s.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ac.currentTime, 0.02);
  };
  const levelOfStrip = (ch) => { const s = strips.get(ch); return s ? s.g.gain.value : null; };

  /** how many sources are sounding or waiting: what a test counts to know a note was scheduled */
  const sounding = () => live;

  return { audio, now, ready, note, drum, click, sounding, mix, levelOfStrip };
}
