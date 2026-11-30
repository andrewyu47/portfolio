/**
 * Sound, off until the visitor turns it on with the speaker in the masthead.
 *
 * Everything is made here with the Web Audio API: no files to download, nothing anyone
 * else wrote. The graph is built once, on the first click that turns sound on, and then
 * only its settings move:
 *
 *   pad       three banks of three soft voices through one low-pass filter. Each scene has a
 *             chord and a filter setting; between scenes one bank fades out while another
 *             fades in. A new scene takes the quietest bank, and a bank is only retuned once
 *             it is silent, so a pitch never slides while it can be heard
 *   room      brown-ish noise, low-passed: the tone of a warm room (Dojo)
 *   shimmer   three high sines with a slow tremolo and the odd tiny blip (Salesforce)
 *   pulse     a low tone that swells gently, a little faster than every two seconds (Pinecone)
 *   paper     band-passed noise in short rustles, and soft clicks (Splunk)
 *   hush      almost nothing: one held tone that breathes (the essay)
 *   murmur    noise through three moving vowel-like filters, like a room of voices (workshop)
 *   melody    the thread's tune: soft plucks through a short echo, one pattern a scene over
 *             that scene's chord, a little busier at each stop, all of it at the overview
 *             (whole), and a three-note chime each time the thread reaches a new stop. It
 *             leads; the pads and textures sit under it (Andrew chose it Nov 29 2026)
 *   cues      one-shot sounds the world asks for as one thing turns into the next: a paper
 *             fold (a crisp crease and a soft thump), a drip (a falling sine into the echo),
 *             a whoosh (noise through a sweeping filter) and a swell (a low fifth that
 *             rises and fades, for the camera's climb to the whole tree). Each is a handful
 *             of nodes made for that one sound
 *
 * The page tells the engine which two scenes it is between and how far (mix), from its own
 * scroll loop. Changes go out as setTargetAtTime, so nothing ever jumps, and a mix that has
 * not moved is not sent again. Nothing is allocated per frame. The rustles, clicks and blips
 * come from a timer a few times a second, each one an envelope on a node that already
 * exists. The master level fades out when the tab is hidden, when a video plays, or when
 * sound is turned off, and the audio context is suspended once it is silent, so a page with
 * sound off costs nothing.
 *
 * With reduced motion sound is still offered, but calm: slower changes, no clicks or blips.
 */

export const SCENES = ['paper', 'dojo', 'sales', 'pine', 'splunk', 'essay', 'workshop', 'more', 'whole'] as const;
export type Scene = (typeof SCENES)[number];

type Preset = {
  chord: [number, number, number];
  cutoff: number;
  pad: number;
  room: number;
  shimmer: number;
  pulse: number;
  paper: number;
  hush: number;
  murmur: number;
};

// Note frequencies, Hz.
const N = {
  E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0,
  A3: 220.0, B3: 246.94, C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.0, A4: 440.0,
};

const PRESETS: Record<Scene, Preset> = {
  paper: { chord: [N.D3, N.A3, N.Fs4], cutoff: 700, pad: 0.45, room: 0.25, shimmer: 0, pulse: 0, paper: 0, hush: 0, murmur: 0 },
  dojo: { chord: [N.A2, N.E3, N.Cs4], cutoff: 1000, pad: 0.65, room: 0.75, shimmer: 0, pulse: 0, paper: 0, hush: 0, murmur: 0.12 },
  sales: { chord: [N.D3, N.A3, N.E4], cutoff: 2400, pad: 0.6, room: 0.15, shimmer: 1, pulse: 0, paper: 0, hush: 0, murmur: 0 },
  pine: { chord: [N.E2, N.B2, N.G3], cutoff: 620, pad: 0.65, room: 0.1, shimmer: 0, pulse: 1, paper: 0, hush: 0, murmur: 0 },
  splunk: { chord: [N.F2, N.C3, N.A3], cutoff: 1300, pad: 0.6, room: 0.2, shimmer: 0, pulse: 0, paper: 1, hush: 0, murmur: 0 },
  essay: { chord: [N.E3, N.B3, N.E4], cutoff: 520, pad: 0.25, room: 0.05, shimmer: 0, pulse: 0, paper: 0, hush: 1, murmur: 0 },
  workshop: { chord: [N.G2, N.D3, N.B3], cutoff: 1100, pad: 0.6, room: 0.2, shimmer: 0, pulse: 0, paper: 0, hush: 0, murmur: 1 },
  more: { chord: [N.C3, N.G3, N.E4], cutoff: 1800, pad: 0.6, room: 0.15, shimmer: 0.35, pulse: 0, paper: 0.35, hush: 0, murmur: 0 },
  // The overview: home (the paper's D) but open and bright, the whole tune over it.
  whole: { chord: [N.D3, N.A3, N.Fs4], cutoff: 2800, pad: 0.75, room: 0, shimmer: 0.5, pulse: 0, paper: 0, hush: 0, murmur: 0 },
};

/**
 * The thread's tune: sixteen eighth notes a bar at 84 beats a minute. A digit is a note of
 * the scene's chord, two octaves of it (0 to 2 the chord an octave up, 3 to 5 two up); a dot
 * is a rest. Each stop is a little fuller than the paper; the overview plays every step.
 */
const PATTERNS: Record<Scene, string> = {
  paper: '0.......2.......',
  dojo: '0...2...1...3...',
  sales: '0.2.1...3.2.4...',
  pine: '0...1...0...2...',
  splunk: '0.1.2.1.3.2.1.2.',
  essay: '2.......1.......',
  workshop: '0.2.4.2.1.3.5.3.',
  more: '0.2.3.4.2.3.5.4.',
  whole: '0.2.3.4.5.4.3.2.',
};
const STEP_S = 60 / 84 / 2;
const PRESET_LIST = SCENES.map((s) => PRESETS[s]);
const LAYERS = ['room', 'shimmer', 'pulse', 'paper', 'hush', 'murmur'] as const;
// Each layer's full level, balanced by ear against the pad so no one texture leads.
// Turned down when the melody came in, so the textures sit under it, and down again after
// Andrew found the humming hard on the ears (Nov 29 2026): the high shimmer is gone (its held
// sines and its blips), and the low pulse and the essay's held tone are barely there.
const LAYER_GAIN: Record<(typeof LAYERS)[number], number> = { room: 0.07, shimmer: 0, pulse: 0.025, paper: 0.22, hush: 0.025, murmur: 0.12 };
/** No pad filter opens past this: above it a held chord starts to whine. */
const MAX_CUTOFF = 1200;

// Master, at full. Rendered offline for 30 s each, every held scene averages between about
// -37.5 (the paper) and -33 dBFS (Dojo, Pinecone), so neighbours sit within a few dB of
// each other: a quiet bed under the page, never a soundtrack. The essay's slow breath and
// the pad's filter drift move a scene by at most about 5 dB over half a minute.
export const VOLUME = 0.16;
const KEY = 'sound';
// A pentatonic ladder for the interaction tones (A minor pentatonic, two octaves up from A3).
const LADDER = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];

/**
 * A pad bank. Its gain follows setTargetAtTime curves only, so where it is at any moment can
 * be worked out from the last one sent (from, to, at, k) without reading the audio thread.
 * `ready` is when it may next fade in: after a retune that had to wait for it to go silent.
 * Nothing is ever scheduled ahead on a bank's gain, so that working-out stays exact.
 */
type Bank = { oscs: OscillatorNode[]; gain: GainNode; scene: number; from: number; to: number; at: number; k: number; ready: number };
/** Below this a bank counts as silent (about -40 dB under its full level). */
const SILENT = 0.01;

/** The graph. Exported so a test can render it offline; pages use initSound(). */
export class Engine {
  ctx: BaseAudioContext;
  master: GainNode;
  filter: BiquadFilterNode;
  banks: Bank[];
  layers: Record<(typeof LAYERS)[number], GainNode>;
  shimmerOscs: OscillatorNode[];
  rustleEnv: GainNode;
  clickEnv: GainNode;
  blipEnv: GainNode;
  blipOsc: OscillatorNode;
  bellEnv: GainNode;
  bellOsc: OscillatorNode;
  tapEnv: GainNode;
  melodyBus: GainNode;
  noiseBuf: AudioBuffer;
  /** The sequencer: the next step's number and when it plays (audio clock), and the scene last heard. */
  nextStep = 0;
  stepTime = 0;
  lastScene = -1;
  calm: boolean;
  /** Last values sent, so a mix that has not moved is not sent again. */
  sent = new Float32Array(16).fill(-1);
  a = -1;
  b = 0;
  t = 0;

  constructor(calm: boolean, given?: BaseAudioContext) {
    this.calm = calm;
    const Ctx: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = (this.ctx = given ?? new Ctx({ latencyHint: 'playback' }));
    const now = ctx.currentTime;
    const gain = (v: number, to?: AudioNode | AudioParam) => {
      const g = ctx.createGain();
      g.gain.value = v;
      if (to instanceof AudioParam) g.connect(to);
      else if (to) g.connect(to);
      return g;
    };
    const osc = (type: OscillatorType, f: number, to: AudioNode, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(to);
      o.start(now);
      return o;
    };
    /** A slow wobble on a parameter: an oscillator at `rate` Hz, scaled to +/- depth. */
    const lfo = (rate: number, depth: number, param: AudioParam) => {
      const d = gain(depth, param);
      osc('sine', calm ? rate * 0.6 : rate, d);
    };

    // A soft limiter in front of the speakers keeps any sum of layers gentle.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = gain(0, comp);

    // Noise: two seconds of it, made once, looped by every source that needs some.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    this.noiseBuf = buf;
    let brown = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Mostly white, with a little integrated (brown) noise mixed in for body.
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = white * 0.6 + brown * 3;
    }
    const noise = (offset: number) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.start(now, offset);
      return s;
    };

    // Pad
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.6;
    this.filter.frequency.value = 800;
    // Under the melody, not over it: the pads were the hum.
    const padBus = gain(0.045, this.master);
    this.filter.connect(padBus);
    lfo(0.05, 120, this.filter.frequency);
    this.banks = [0, 1, 2].map(() => {
      const g = gain(0, this.filter);
      const chord = PRESETS.paper.chord;
      const oscs = chord.map((f, i) => osc(i === 0 ? 'triangle' : 'sine', f, g, (i - 1) * 4));
      return { oscs, gain: g, scene: -1, from: 0, to: 0, at: 0, k: 1, ready: 0 };
    });

    // Layers
    const layer = () => gain(0, this.master);
    this.layers = { room: layer(), shimmer: layer(), pulse: layer(), paper: layer(), hush: layer(), murmur: layer() };

    // Room tone: low noise.
    {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      lp.Q.value = 0.4;
      noise(0).connect(lp);
      lp.connect(this.layers.room);
    }
    // Shimmer: high sines, a tremolo, and blips.
    {
      const trem = gain(0.6, this.layers.shimmer);
      lfo(0.31, 0.4, trem.gain);
      this.shimmerOscs = [N.D4 * 8, N.A4 * 6, N.E4 * 10].map((f, i) => osc('sine', f, trem, i * 7));
      this.blipEnv = gain(0, this.layers.shimmer);
      this.blipOsc = osc('sine', 2000, this.blipEnv);
    }
    // Pulse: a low tone, swelling gently (about 0.6 Hz, 0.15 up and down, a breath rather than a throb).
    {
      const amp = gain(0.5, this.layers.pulse);
      lfo(0.6, 0.15, amp.gain);
      osc('sine', N.E2, amp);
      osc('triangle', N.E2 * 2, gain(0.25, amp));
    }
    // Paper: rustles and soft clicks, from one noise source.
    {
      const src = noise(0.7);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 0.9;
      src.connect(bp);
      this.rustleEnv = gain(0, this.layers.paper);
      bp.connect(this.rustleEnv);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      src.connect(hp);
      this.clickEnv = gain(0, this.layers.paper);
      hp.connect(this.clickEnv);
      // Interaction taps share the same click, straight to the master.
      this.tapEnv = gain(0, this.master);
      hp.connect(this.tapEnv);
    }
    // Hush: one held tone that breathes.
    {
      const breath = gain(0.6, this.layers.hush);
      lfo(0.07, 0.2, breath.gain);
      osc('sine', N.E4 * 2, breath);
    }
    // Murmur: noise through three moving vowel-like bands, each rising and falling on its own.
    {
      const src = noise(1.3);
      [
        [420, 0.37, 90],
        [1150, 0.53, 220],
        [2450, 0.71, 300],
      ].forEach(([f, rate, sweep], i) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = 5;
        src.connect(bp);
        const g = gain(0.5 / (i + 1), this.layers.murmur);
        bp.connect(g);
        lfo(rate, 0.3 / (i + 1), g.gain);
        lfo(rate * 0.61, sweep, bp.frequency);
      });
    }
    // Interaction tone: one bell-ish sine, retuned for each note.
    this.bellEnv = gain(0, this.master);
    this.bellOsc = osc('sine', 440, this.bellEnv);

    // Melody: soft plucks through a gentle low-pass and a short echo.
    {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      lp.Q.value = 0.3;
      lp.connect(this.master);
      this.melodyBus = gain(0.55, lp);
      const delay = ctx.createDelay(1);
      delay.delayTime.value = STEP_S * 1.5;
      const feedback = gain(0.3, delay);
      delay.connect(feedback);
      delay.connect(gain(0.26, this.master));
      this.melodyBus.connect(delay);
    }

    this.schedule();
  }

  /** Between scene a and scene b, t of the way (0 to 1). */
  mix(a: number, b: number, t: number) {
    if (b === a) t = 0;
    t = Math.round(t * 50) / 50;
    if (a === this.a && b === this.b && t === this.t) return;
    if (t >= 1) {
      a = b;
      t = 0;
    }
    this.a = a;
    this.b = b;
    this.t = t;
    this.apply();
  }

  apply() {
    const { ctx, a, b, t } = this;
    const now = ctx.currentTime;
    const tc = this.calm ? 1.1 : 0.45;
    const pa = PRESET_LIST[a];
    const pb = PRESET_LIST[b];
    const lerp = (x: number, y: number) => x + (y - x) * t;
    const send = (slot: number, param: AudioParam, v: number, k = tc) => {
      if (Math.abs(this.sent[slot] - v) < 1e-4) return;
      this.sent[slot] = v;
      param.setTargetAtTime(v, now, k);
    };

    // Pad banks: a scene keeps its bank while it has one; a new scene takes the quietest bank
    // not holding the other scene. If even that one can still be heard (a fast flick across
    // several scenes), it fades out first and is retuned only once silent, so no pitch ever
    // slides under the ear; the new chord then fades in from there.
    const bankOf = (scene: number, other: number) => {
      let bank = this.banks.find((x) => x.scene === scene);
      if (bank) return bank;
      let best = -1;
      let quiet = Infinity;
      this.banks.forEach((x, i) => {
        const v = this.bankLevel(x, now);
        if (x.scene !== other && v < quiet) {
          quiet = v;
          best = i;
        }
      });
      bank = this.banks[best];
      bank.scene = scene;
      let when = now;
      if (quiet > SILENT) {
        this.bankSend(bank, 0, now, 0.04);
        // e^-5 of the way back from where it was: well under SILENT by then.
        when = now + 0.2;
      }
      bank.ready = when;
      const chord = PRESET_LIST[scene].chord;
      bank.oscs.forEach((o, i) => {
        o.frequency.cancelScheduledValues(now);
        o.frequency.setValueAtTime(chord[i], when);
      });
      return bank;
    };
    const ba = bankOf(a, b);
    const bb = a === b ? ba : bankOf(b, a);
    this.waiting = false;
    for (const bank of this.banks) {
      const level = bank === ba && bank === bb ? pa.pad : bank === ba ? pa.pad * (1 - t) : bank === bb ? pb.pad * t : 0;
      // A bank still going silent for its retune waits; settle() sends it once it is ready.
      if (now < bank.ready) this.waiting = true;
      else if (Math.abs(bank.to - level) >= 1e-4) this.bankSend(bank, level, now, tc);
    }
    send(0, this.filter.frequency, Math.min(MAX_CUTOFF, lerp(pa.cutoff, pb.cutoff)));
    LAYERS.forEach((name, i) => send(1 + i, this.layers[name].gain, lerp(pa[name], pb[name]) * LAYER_GAIN[name]));
  }

  /** True while a retuned bank waits to fade in. */
  waiting = false;
  /** Sends what had to wait for a bank to go silent. The timer calls it; so can a test. */
  settle() {
    if (this.waiting && this.a >= 0) this.apply();
  }

  /** Where a bank's gain is at time `when`, from the last curve sent to it. */
  bankLevel(bank: Bank, when: number) {
    if (when <= bank.at) return bank.from;
    return bank.to + (bank.from - bank.to) * Math.exp(-(when - bank.at) / bank.k);
  }

  /** Sends a bank's gain toward `to` from time `at`, and remembers the curve. */
  bankSend(bank: Bank, to: number, at: number, k: number) {
    bank.from = this.bankLevel(bank, at);
    bank.to = to;
    bank.at = at;
    bank.k = k;
    bank.gain.gain.setTargetAtTime(to, at, k);
  }

  level(name: (typeof LAYERS)[number]) {
    return LAYER_GAIN[name] ? this.sent[1 + LAYERS.indexOf(name)] / LAYER_GAIN[name] : 0;
  }

  /** Rustles, clicks and blips, a few times a second, only while their layer is heard. */
  timer = 0;
  schedule() {
    const tickMs = 110;
    const step = () => {
      this.timer = window.setTimeout(step, tickMs);
      this.settle();
      if (this.ctx.state !== 'running' || this.master.gain.value < 0.002) return;
      const now = this.ctx.currentTime + 0.02;
      const paper = this.level('paper');
      if (paper > 0.05 && Math.random() < (this.calm ? 0.05 : 0.12) * paper) {
        const g = this.rustleEnv.gain;
        g.cancelScheduledValues(now);
        g.setTargetAtTime(0.5 + Math.random() * 0.5, now, 0.03);
        g.setTargetAtTime(0, now + 0.08 + Math.random() * 0.12, 0.09);
      }
      if (!this.calm && paper > 0.3 && Math.random() < 0.09 * paper) {
        const g = this.clickEnv.gain;
        g.cancelScheduledValues(now);
        g.setTargetAtTime(0.9, now, 0.002);
        g.setTargetAtTime(0, now + 0.006, 0.012);
      }
      const scene = this.a < 0 ? -1 : this.t < 0.5 ? this.a : this.b;
      if (scene >= 0) this.sequence(scene);
      const shimmer = this.level('shimmer');
      if (!this.calm && shimmer > 0.2 && Math.random() < 0.1 * shimmer) {
        this.blipOsc.frequency.setValueAtTime(1800 + Math.floor(Math.random() * 6) * 320, now);
        const g = this.blipEnv.gain;
        g.cancelScheduledValues(now);
        g.setTargetAtTime(0.35, now, 0.004);
        g.setTargetAtTime(0, now + 0.02, 0.05);
      }
    };
    step();
  }

  /** One soft pluck at `when` (audio clock): a triangle with a quiet octave, a quick attack and a long fall. */
  pluck(f: number, when: number, vel: number) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(this.melodyBus);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.connect(g);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    o2.connect(g2);
    g2.connect(g);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vel, when + 0.006);
    g.gain.setTargetAtTime(0, when + 0.012, this.calm ? 0.6 : 0.42);
    o.start(when);
    o2.start(when);
    o.stop(when + 3.5);
    o2.stop(when + 3.5);
  }

  /** Plays the scene's pattern a quarter second ahead, and a chime when the thread reaches a new stop. */
  sequence(scene: number) {
    const now = this.ctx.currentTime;
    // Back from silence or a hidden tab: start again on the next step instead of catching up.
    if (this.stepTime < now) this.stepTime = now + 0.05;
    const chord = PRESET_LIST[scene].chord;
    const tones = [chord[0] * 2, chord[1] * 2, chord[2] * 2, chord[0] * 4, chord[1] * 4, chord[2] * 4];
    if (scene !== this.lastScene) {
      if (this.lastScene >= 0 && scene > 0) [3, 4, 5].forEach((n, i) => this.pluck(tones[n], this.stepTime + i * 0.09, 0.06));
      this.lastScene = scene;
    }
    const pattern = PATTERNS[SCENES[scene]];
    while (this.stepTime < now + 0.25) {
      const i = this.nextStep % 16;
      const c = pattern[i];
      // Calm (reduced motion): half the notes, on the beat only.
      if (c !== '.' && !(this.calm && i % 4 !== 0)) this.pluck(tones[Number(c)], this.stepTime, i === 0 ? 0.13 : 0.1);
      this.stepTime += STEP_S;
      this.nextStep++;
    }
  }

  /** A soft note, higher for a bigger value (0 to 100). */
  tone(value: number) {
    const now = this.ctx.currentTime + 0.01;
    const f = LADDER[Math.max(0, Math.min(LADDER.length - 1, Math.round((value / 100) * (LADDER.length - 1))))];
    this.bellOsc.frequency.setValueAtTime(f, now);
    const g = this.bellEnv.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.09, now, 0.008);
    g.setTargetAtTime(0, now + 0.05, this.calm ? 0.5 : 0.32);
  }

  /** A one-shot sound for a change in the world (see "cues" above). */
  cue(kind: Cue) {
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;
    const k = this.calm ? 0.6 : 1;
    const env = (to: AudioNode, peak: number, attack: number, decay: number, end: number) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(peak * k, now + attack);
      g.gain.setTargetAtTime(0, now + attack, decay);
      g.connect(to);
      setTimeout(() => g.disconnect(), (end + 0.5) * 1000);
      return g;
    };
    const noise = (end: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.start(now, Math.random() * 1.5);
      s.stop(now + end);
      return s;
    };
    if (kind === 'fold') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 1.4;
      noise(0.3).connect(bp);
      bp.connect(env(this.master, 0.32, 0.004, 0.035, 0.3));
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(140, now);
      o.frequency.exponentialRampToValueAtTime(70, now + 0.12);
      o.connect(env(this.master, 0.22, 0.006, 0.05, 0.3));
      o.start(now);
      o.stop(now + 0.3);
    } else if (kind === 'drip') {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(1500, now);
      o.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      o.connect(env(this.melodyBus, 0.16, 0.003, 0.07, 0.6));
      o.start(now);
      o.stop(now + 0.6);
    } else if (kind === 'whoosh') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(500, now + 1.1);
      noise(1.4).connect(lp);
      const g = env(this.master, 0.2, 0.35, 0.3, 1.4);
      lp.connect(g);
    } else {
      // swell: a low fifth that rises over a second and a half and fades slowly.
      for (const f of [65.4, 98]) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.16 * k, now + 1.5);
        g.gain.setTargetAtTime(0, now + 1.6, 1.1);
        o.connect(g);
        g.connect(this.master);
        o.start(now);
        o.stop(now + 7);
        setTimeout(() => g.disconnect(), 7500);
      }
    }
  }

  /** A tiny paper tap, for a control changing. */
  tap() {
    const now = this.ctx.currentTime + 0.01;
    const g = this.tapEnv.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.18, now, 0.002);
    g.setTargetAtTime(0, now + 0.008, 0.015);
  }
}

export type Cue = 'fold' | 'drip' | 'whoosh' | 'swell';

export type SoundApi = {
  /** True while sound is on and running, so a page can skip its scene math otherwise. */
  readonly live: boolean;
  /** Between scenes a and b, t of the way. Cheap to call every frame: nothing is sent unless it moved. */
  mix(a: Scene, b: Scene, t: number): void;
  /** A soft note for a value (0 to 100). With `rest`, only once the pointer has rested ~120 ms. */
  tone(value: number, rest?: boolean): void;
  tap(): void;
  /** A one-shot sound for a change in the world; nothing when sound is off. */
  cue(kind: Cue): void;
};

let api: SoundApi | null = null;

/**
 * Wires the masthead's speaker button (Page.astro, data-sound-toggle) and returns the page's
 * handle on sound. Safe to call more than once.
 */
export function initSound(): SoundApi {
  if (api) return api;
  const button = document.querySelector<HTMLButtonElement>('[data-sound-toggle]');
  const supported = typeof window.AudioContext === 'function' || 'webkitAudioContext' in window;
  const calm = !document.documentElement.classList.contains('motion');
  let engine: Engine | null = null;
  let on = false;
  try {
    on = localStorage.getItem(KEY) === 'on';
  } catch {}
  let hidden = document.hidden;
  let media = false;
  let started = false; // the audio context exists and a click has allowed it
  let suspendTimer = 0;
  let scene = { a: 0, b: 0, t: 0 };
  let toneTimer = 0;

  const audible = () => on && started && !hidden && !media;

  /** Fade the master toward where it should be; once silent, suspend the context. */
  function settle() {
    if (!engine) return;
    const master = engine.master;
    const ctx = engine.ctx as AudioContext;
    const now = ctx.currentTime;
    clearTimeout(suspendTimer);
    if (audible()) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(VOLUME, now, calm ? 1.4 : 0.9);
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, hidden ? 0.15 : 0.35);
      suspendTimer = window.setTimeout(() => {
        if (engine && !audible() && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 1800);
    }
    if (button) button.dataset.live = String(audible());
  }

  /** Build the graph (inside a click, so the browser lets it play) and fade in. */
  function start() {
    if (!supported || started) return;
    try {
      engine = engine ?? new Engine(calm);
      engine.mix(scene.a, scene.b, scene.t);
      started = true;
      settle();
    } catch (err) {
      console.warn('sound unavailable:', err);
      engine = null;
    }
  }

  function render() {
    if (!button) return;
    button.setAttribute('aria-pressed', String(on));
  }

  if (button) {
    if (!supported) button.hidden = true;
    render();
    button.addEventListener('click', () => {
      on = !on;
      try {
        localStorage.setItem(KEY, on ? 'on' : 'off');
      } catch {}
      render();
      if (on) {
        start();
        engine?.tap();
      }
      settle();
    });
  }
  // Remembered as on: the first click or key press on the page lets it start (browsers do
  // not let a page make sound before the visitor has done something).
  if (on && supported) {
    const first = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('[data-sound-toggle]')) return;
      window.removeEventListener('pointerdown', first, true);
      window.removeEventListener('keydown', first, true);
      if (on) start();
    };
    window.addEventListener('pointerdown', first, true);
    window.addEventListener('keydown', first, true);
  }

  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    settle();
  });
  // Any video (the rap included) playing: the bed steps aside until it stops.
  const checkMedia = () => {
    const playing = [...document.querySelectorAll<HTMLMediaElement>('video, audio')].some((m) => !m.paused && !m.ended);
    if (playing !== media) {
      media = playing;
      settle();
    }
  };
  for (const type of ['play', 'playing', 'pause', 'ended', 'emptied']) document.addEventListener(type, checkMedia, true);
  // The color control (Page.astro) fires palettechange: a tap.
  document.addEventListener('palettechange', () => audible() && engine?.tap());

  api = {
    get live() {
      return audible();
    },
    mix(a, b, t) {
      const ia = SCENES.indexOf(a);
      const ib = SCENES.indexOf(b);
      scene.a = ia;
      scene.b = ib;
      scene.t = t;
      if (engine && started) engine.mix(ia, ib, t);
    },
    tone(value, rest = false) {
      clearTimeout(toneTimer);
      if (!audible()) return;
      if (rest) toneTimer = window.setTimeout(() => audible() && engine?.tone(value), 120);
      else engine?.tone(value);
    },
    tap() {
      if (audible()) engine?.tap();
    },
    cue(kind) {
      if (audible()) engine?.cue(kind);
    },
  };
  return api;
}

/**
 * Turns a position along the page into a mix of scenes. Each part of the page holds its
 * scene across its middle; between two parts the sound crossfades from one to the next.
 * set() takes the parts in page order, with the scroll positions where they start and end.
 */
export class SceneTrack {
  private scenes: Scene[] = [];
  private from = new Float64Array(0);
  private to = new Float64Array(0);

  set(parts: { scene: Scene; start: number; end: number }[], lead: number, tail: number) {
    this.scenes = parts.map((p) => p.scene);
    this.from = new Float64Array(parts.length);
    this.to = new Float64Array(parts.length);
    parts.forEach((p, i) => {
      let a = p.start + lead;
      let b = p.end - tail;
      if (b < a) a = b = (p.start + p.end) / 2;
      this.from[i] = a;
      this.to[i] = b;
    });
  }

  /** Sends the mix at position `at` to the sound. */
  at(sound: SoundApi, at: number) {
    const n = this.scenes.length;
    if (!n) return;
    if (at <= this.to[0]) return sound.mix(this.scenes[0], this.scenes[0], 0);
    for (let i = 0; i < n - 1; i++) {
      if (at <= this.to[i]) return sound.mix(this.scenes[i], this.scenes[i], 0);
      if (at < this.from[i + 1]) {
        const x = (at - this.to[i]) / Math.max(1, this.from[i + 1] - this.to[i]);
        return sound.mix(this.scenes[i], this.scenes[i + 1], x * x * (3 - 2 * x));
      }
    }
    sound.mix(this.scenes[n - 1], this.scenes[n - 1], 0);
  }
}
