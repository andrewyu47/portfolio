/**
 * Sound for the talk, all synthesized in code (nothing is a recorded file): a pad under each
 * scene and small effects on beats and transitions, from the Limits of Language deck.
 * Off until the visitor turns it on with the speaker in the masthead.
 */
import { rng, RENDER } from './core.js';

const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
/** Pads: MIDI notes, a low-pass cutoff, gain, an optional pulse (Hz) and shimmer. */
export const MUSIC = {
  dusk: { n: [38, 45, 52, 54, 61, 64], cut: 1400, g: 1 },
  build: { n: [40, 47, 52, 56, 59, 62], cut: 1500, g: 0.85, pulse: 4 },
  warm: { n: [41, 48, 52, 57, 60, 64], cut: 1500, g: 0.9 },
  cool: { n: [37, 44, 49, 52, 56, 61], cut: 1100, g: 0.85, sh: 1 },
  glass: { n: [34, 41, 46, 50, 53, 57], cut: 1200, g: 0.8 },
  tense: { n: [33, 40, 48, 52, 55, 59], cut: 950, g: 0.85, pulse: 3 },
  bloom: { n: [41, 48, 53, 57, 60, 64, 69], cut: 2300, g: 1, sh: 1 },
  night: { n: [38, 45, 50, 54, 57, 66], cut: 1000, g: 0.8, sh: 1 },
  word: { n: [36, 43, 48, 52, 55, 59, 62], cut: 1200, g: 0.9, sh: 1 },
  airy: { n: [40, 47, 54, 57, 62, 66], cut: 1900, g: 0.8, sh: 1 },
  longing: { n: [37, 44, 49, 53, 56, 60, 65], cut: 1700, g: 1, sh: 1 },
  shed: { n: [39, 46, 51, 55, 58, 62, 67], cut: 2000, g: 0.9, sh: 1 },
  roads: { n: [43, 50, 55, 59, 62, 67], cut: 1800, g: 0.95, sh: 1 },
  rosetta: { n: [43, 50, 55, 59, 62, 66], cut: 1400, g: 0.8 },
  close: { n: [38, 45, 52, 54, 61, 64, 69], cut: 2000, g: 1, sh: 1 },
};

function noiseBuf(ac, sec, seed = 9) {
  const r = rng(seed), b = ac.createBuffer(2, Math.ceil(sec * ac.sampleRate), ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; }
  return b;
}
function irBuf(ac, sec = 3.4, decay = 2.6) {
  const r = rng(77), n = Math.ceil(sec * ac.sampleRate), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { const t = i / n; d[i] = (r() * 2 - 1) * Math.pow(1 - t, decay) * (i < 80 ? i / 80 : 1); } }
  return b;
}

function makeGraph(ac, dest) {
  const g = { ac, voices: [] };
  g.master = ac.createGain(); g.master.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.008; comp.release.value = 0.3;
  comp.connect(g.master); g.master.connect(dest);
  g.bus = ac.createGain(); g.bus.connect(comp);
  g.duck = ac.createGain(); g.duck.connect(g.bus);
  const verb = ac.createConvolver(); verb.buffer = irBuf(ac);
  const ret = ac.createGain(); ret.gain.value = 0.5; verb.connect(ret); ret.connect(comp);
  g.send = ac.createGain(); g.send.connect(verb);
  g.noise = noiseBuf(ac, 3);
  g.out = (node, dry = 1, wet = 0.3, music = false) => {
    if (dry) { const d = ac.createGain(); d.gain.value = dry; node.connect(d); d.connect(music ? g.duck : g.bus); }
    if (wet) { const w = ac.createGain(); w.gain.value = wet; node.connect(w); w.connect(g.send); }
  };
  g.music = (key, t) => {
    for (const v of g.voices) {
      v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value, t); v.gain.gain.setTargetAtTime(0, t, 1.1);
      v.stops.forEach((o) => { try { o.stop(t + 7); } catch { /* already stopped */ } });
    }
    g.voices = [];
    const P = MUSIC[key];
    if (!P) return;
    const bus = ac.createGain(); bus.gain.value = 0; bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + 3.2);
    const v = { gain: bus, stops: [] };
    g.out(bus, 0.85, 0.55, true);
    let tgt = bus;
    if (P.pulse) {
      const pg = ac.createGain(); pg.gain.value = 0.75;
      const lfo = ac.createOscillator(); lfo.frequency.value = P.pulse;
      const ld = ac.createGain(); ld.gain.value = 0.25; lfo.connect(ld); ld.connect(pg.gain); lfo.start(t); v.stops.push(lfo);
      pg.connect(bus); tgt = pg;
    }
    P.n.forEach((n, i) => {
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = P.cut * (n < 45 ? 0.7 : 1); f.Q.value = 0.5;
      const lf = ac.createOscillator(); lf.frequency.value = 0.05 + i * 0.013;
      const lg = ac.createGain(); lg.gain.value = P.cut * 0.22; lf.connect(lg); lg.connect(f.frequency); lf.start(t); v.stops.push(lf);
      const pan = ac.createStereoPanner(); pan.pan.value = (i % 2 ? 1 : -1) * (0.15 + (0.5 * i) / P.n.length);
      const vg = ac.createGain(); vg.gain.value = 0.02 * P.g * (n < 45 ? 1.25 : 1);
      [-6, 6].forEach((dt) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(n); o.detune.value = dt; o.connect(f); o.start(t); v.stops.push(o); });
      f.connect(vg); vg.connect(pan); pan.connect(tgt);
      if (i === 0) { const s = ac.createOscillator(); s.frequency.value = mf(n - 12); const sg = ac.createGain(); sg.gain.value = 0.05 * P.g; s.connect(sg); sg.connect(tgt); s.start(t); v.stops.push(s); }
      if (P.sh && i > 1) {
        const s = ac.createOscillator(); s.frequency.value = mf(n + 24);
        const sg = ac.createGain(); sg.gain.value = 0;
        const tl = ac.createOscillator(); tl.frequency.value = 0.11 + i * 0.07;
        const tg = ac.createGain(); tg.gain.value = 0.006; tl.connect(tg); tg.connect(sg.gain);
        s.connect(sg); sg.connect(pan); s.start(t); tl.start(t); v.stops.push(s, tl);
      }
    });
    g.voices.push(v);
  };
  return g;
}

function env(ac, t, a, d, peak = 1) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d); return g; }
function noiseSrc(g, t, dur, rate = 1) { const s = g.ac.createBufferSource(); s.buffer = g.noise; s.loop = true; s.playbackRate.value = rate; s.start(t, (t * 7.13) % 1.5, dur + 0.1); return s; }
function tone(g, t, f, type, a, d, peak, dry = 1, wet = 0.3, len) {
  const ac = g.ac, o = ac.createOscillator(); o.type = type; o.frequency.value = f;
  const e = env(ac, t, a, d, peak); o.connect(e); g.out(e, dry, wet); o.start(t); o.stop(t + (len || a + d * 7));
  return o;
}
function pianoNote(g, t, n, v = 1, dur = 3.5) {
  const ac = g.ac, f0 = mf(n), out = ac.createGain(); out.gain.value = 0.05 * v; g.out(out, 1, 0.35);
  for (let k = 1; k <= 6; k++) {
    const f = f0 * k * Math.sqrt(1 + 0.0004 * k * k); if (f > 9000) break;
    const o = ac.createOscillator(); o.frequency.value = f;
    const tau = (dur * Math.pow(220 / f0, 0.35)) / (k * 0.8);
    const e = env(ac, t, 0.004, tau, 1 / Math.pow(k, 1.25)); o.connect(e); e.connect(out); o.start(t); o.stop(t + tau * 7 + 0.1);
  }
}

export const SFX = {
  tick(g, t, o) { const s = noiseSrc(g, t, 0.03, 1.6), f = g.ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500; const e = env(g.ac, t, 0.001, 0.012, o.soft ? 0.045 : 0.11); s.connect(f); f.connect(e); g.out(e, 1, 0.15); },
  key(g, t, o) { const s = noiseSrc(g, t, 0.03, 1 + ((o.i || 0) % 3) * 0.2), f = g.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + ((o.i || 0) % 5) * 300; const e = env(g.ac, t, 0.001, 0.01, 0.12); s.connect(f); f.connect(e); g.out(e, 1, 0.1); },
  click(g, t) { SFX.tick(g, t, {}); SFX.tick(g, t + 0.07, {}); },
  pop(g, t, o) { const ac = g.ac, x = ac.createOscillator(); const f = o.hi ? 980 : 720; x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.05); const e = env(ac, t, 0.003, 0.06, 0.08); x.connect(e); g.out(e, 1, 0.25); x.start(t); x.stop(t + 0.5); },
  type(g, t, o) { const n = o.n || 30, D = o.dur || 3; for (let i = 0; i < n; i++) { const u = i / n; SFX.key(g, t + D * (u * 0.55 + u * u * 0.45), { i }); } },
  shutter(g, t) { const ac = g.ac; [0, 0.085].forEach((dt, i) => { const s = noiseSrc(g, t + dt, 0.06, 1.2), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = i ? 1800 : 3200; f.Q.value = 1.2; const e = env(ac, t + dt, 0.001, 0.025, 0.4); s.connect(f); f.connect(e); g.out(e, 1, 0.3); }); tone(g, t, 140, 'sine', 0.002, 0.06, 0.22, 1, 0.2); },
  whoosh(g, t, o) { const ac = g.ac, D = o.dur || 1.6, s = noiseSrc(g, t, D + 0.5, 0.8), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(2600, t + D * 0.55); f.frequency.exponentialRampToValueAtTime(500, t + D); const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.13, t + D * 0.5); e.gain.linearRampToValueAtTime(0, t + D + 0.3); s.connect(f); f.connect(e); g.out(e, 0.8, 0.6); },
  boom(g, t) { const ac = g.ac, o = ac.createOscillator(); o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.4); const e = env(ac, t, 0.01, 0.9, 0.5); o.connect(e); g.out(e, 1, 0.5); o.start(t); o.stop(t + 6); },
  bell(g, t, o) { const f = mf(o.n || 81); [[1, 0.5], [2.0, 0.2], [2.76, 0.14], [5.4, 0.05]].forEach(([k, a]) => tone(g, t, f * k, 'sine', 0.004, 1.6 / k, a * 0.2, 0.6, 0.9)); },
  chime(g, t, o) { (o.notes || [76, 79, 83]).forEach((n, i) => SFX.bell(g, t + i * (o.gap || 0.12), { n })); },
  rise(g, t, o) { const ac = g.ac, D = o.dur || 3, s = noiseSrc(g, t, D, 1), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5200, t + D); const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.12, t + D * 0.9); e.gain.linearRampToValueAtTime(0, t + D + 0.4); s.connect(f); f.connect(e); g.out(e, 0.7, 0.7); const x = ac.createOscillator(); x.type = 'triangle'; x.frequency.setValueAtTime(110, t); x.frequency.exponentialRampToValueAtTime(440, t + D); const xe = ac.createGain(); xe.gain.setValueAtTime(0, t); xe.gain.linearRampToValueAtTime(0.045, t + D); xe.gain.linearRampToValueAtTime(0, t + D + 0.5); x.connect(xe); g.out(xe, 1, 0.6); x.start(t); x.stop(t + D + 1); },
  swell(g, t, o) { const ac = g.ac, D = o.dur || 4; SFX.rise(g, t, { dur: D }); [62, 69, 74, 78, 81].forEach((n) => { const x = ac.createOscillator(); x.frequency.value = mf(n); const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.026, t + D); e.gain.setTargetAtTime(0, t + D + 0.2, 2.5); x.connect(e); g.out(e, 0.6, 1); x.start(t); x.stop(t + D + 14); }); SFX.boom(g, t + D); },
  glitch(g, t) { const r = rng(5); for (let i = 0; i < 14; i++) { const tt = t + r() * 0.8; tone(g, tt, 200 + r() * 1800, 'square', 0.001, 0.02, 0.035, 1, 0.1, 0.12); } },
  pencil(g, t, o) { const ac = g.ac, r = rng(12), D = o.dur || 3; for (let i = 0; i < 18; i++) { const tt = t + (i * D) / 18 + r() * 0.05, s = noiseSrc(g, tt, 0.25, 1.4), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600 + r() * 2200; f.Q.value = 1.5; const e = env(ac, tt, 0.03, 0.06, 0.045 + r() * 0.035); s.connect(f); f.connect(e); g.out(e, 1, 0.2); } },
  piano(g, t, o) { (o.notes || [57, 60, 64, 69]).forEach((n, i) => pianoNote(g, t + i * (o.gap ?? 0.18), n, o.v ?? 0.7)); },
  count(g, t, o) { const n = o.n || 8, D = o.dur || 1.2; for (let i = 0; i < n; i++) SFX.tick(g, t + (i / n) * D, { soft: i % 4 !== 0 }); },
};

export class Sound {
  constructor() { this.ac = null; this.g = null; this.on = false; this.key = null; }
  /** Start (or resume) audio. Must run inside a click or key press. */
  enable() {
    if (RENDER) return;
    try {
      if (!this.ac) {
        this.ac = new (window.AudioContext || window.webkitAudioContext)();
        this.g = makeGraph(this.ac, this.ac.destination);
      }
      if (this.ac.state !== 'running') this.ac.resume();
      this.on = true;
      this.g.master.gain.setTargetAtTime(0.85, this.ac.currentTime, 0.08);
      const k = this.key; this.key = null; this.music(k);
    } catch (e) { console.warn('talk: audio', e); }
  }
  disable() {
    this.on = false;
    if (this.g) { this.g.master.gain.setTargetAtTime(0, this.ac.currentTime, 0.08); this.g.music(null, this.ac.currentTime + 0.3); }
  }
  sfx(name, o = {}) { if (!this.on || !this.g || !SFX[name]) return; try { SFX[name](this.g, this.ac.currentTime + 0.01, o); } catch (e) { console.warn('talk: sfx', name, e); } }
  music(key) {
    if (key === this.key) return;
    this.key = key;
    if (this.on && this.g) this.g.music(key, this.ac.currentTime + 0.02);
  }
  /** Lower the music while a video plays. */
  duck(on) { if (this.g) this.g.duck.gain.setTargetAtTime(on ? 0.15 : 1, this.ac.currentTime, 0.4); }
}
