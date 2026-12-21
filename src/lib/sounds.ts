import { SOUND_IDS, type SoundId, type SoundsSettings } from '@/stores/settings';

/**
 * Background sounds played through Web Audio:
 *   - Nature & ambient channels load real MP3 field recordings from `/sounds/*.mp3`, decoded via
 *     `decodeAudioData` with an in-place equal-power loop crossfade for gapless, click-free loops.
 *     If a recording fails to load (or in environments without `decodeAudioData`), the channel falls
 *     back to its procedural Web Audio builder.
 *   - Pure noise channels (`pink`, `brown`, `white`) are synthesised live from seamless stereo noise.
 *
 *   channel graph → channel gain (slider) → master gain (pause, headroom) → destination
 *
 * Every level change goes through setTargetAtTime, so nothing ever jumps (no clicks).
 */

export interface SoundEngine {
  setMix(mix: SoundsSettings): void;
  pauseAll(): void;
  resume(): void;
  isRunning(): boolean;
  dispose(): void;
}

export const SAMPLE_URLS: Partial<Record<SoundId, string>> = {
  rain: '/sounds/rain.mp3',
  tent: '/sounds/tent.mp3',
  thunder: '/sounds/thunder.mp3',
  waves: '/sounds/waves.mp3',
  waterfall: '/sounds/waterfall.mp3',
  wind: '/sounds/wind.mp3',
  fire: '/sounds/fire.mp3',
  forest: '/sounds/forest.mp3',
  night: '/sounds/night.mp3',
  chimes: '/sounds/chimes.mp3',
  fan: '/sounds/fan.mp3',
};

export const SOUND_NAMES: Record<SoundId, string> = {
  rain: 'Rain',
  tent: 'Rain on tent',
  thunder: 'Thunder',
  waves: 'Waves',
  waterfall: 'Waterfall',
  wind: 'Wind',
  fire: 'Fire',
  forest: 'Forest',
  night: 'Night',
  chimes: 'Wind chimes',
  fan: 'Fan',
  pink: 'Pink noise',
  brown: 'Brown noise',
  white: 'White noise',
};

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** The slider value of a channel: vol × master when it's on, 0 when it's off. */
export function channelGain(mix: SoundsSettings, id: SoundId): number {
  const c = mix.channels[id];
  return c?.on ? clamp01(c.vol) * clamp01(mix.master) : 0;
}

/** "Rain + Waves": the audible channels (on, with volume and master above 0), in channel order; null when none are. */
export function soundsLabel(mix: SoundsSettings): string | null {
  const on = SOUND_IDS.filter((id) => channelGain(mix, id) > 0);
  return on.length ? on.map((id) => SOUND_NAMES[id]).join(' + ') : null;
}

/**
 * Per-channel trim, calibrated so real recordings and synthesised noise beds sit at a comfortable,
 * comparable listening level at the same slider position.
 */
const TRIM: Record<SoundId, number> = {
  rain: 0.72,
  tent: 0.72,
  thunder: 0.78,
  waves: 0.7,
  waterfall: 0.65,
  wind: 0.75,
  fire: 0.78,
  forest: 0.7,
  night: 0.68,
  chimes: 0.62,
  fan: 0.65,
  pink: 0.36,
  brown: 0.54,
  white: 0.24,
};

/**
 * The gain a channel's slider sets: channelGain on a gentle curve (so the lower half of the slider
 * is usable, not just the top), times the channel's trim.
 */
export function channelLevel(mix: SoundsSettings, id: SoundId): number {
  return Math.pow(channelGain(mix, id), 1.3) * TRIM[id];
}

// ---------------------------------------------------------------------------------------------
// Noise buffers
// ---------------------------------------------------------------------------------------------

export type NoiseKind = 'white' | 'pink' | 'brown';

/** RMS every noise buffer is normalised to. */
const NOISE_RMS = 0.25;
/** Long, prime-like lengths so no two loops line up and repetition is imperceptible. */
const LOOP_SECONDS: Record<NoiseKind, number> = { white: 11.3, pink: 13.7, brown: 17.3 };

/**
 * Stereo noise (two independent channels) that loops seamlessly: `seconds` long, normalised to
 * NOISE_RMS. The loop point is hidden by an equal-power crossfade of the buffer's head with the
 * noise that would have followed its tail, so wrapping from the end to the start is an ordinary step.
 */
export function loopNoise(kind: NoiseKind, sampleRate: number, seconds: number, rnd: () => number = Math.random): Float32Array[] {
  const n = Math.max(2, Math.round(seconds * sampleRate));
  const fade = Math.max(1, Math.min(Math.round(0.25 * sampleRate), Math.floor(n / 4)));
  // Warm the filters up first, so the buffer doesn't start with their settling transient.
  const warm = Math.round(0.5 * sampleRate);
  // Brown: white noise through a leaky integrator (−6 dB/octave above ~35 Hz, flat below, so it
  // can't drift off).
  const leak = Math.exp((-2 * Math.PI * 35) / sampleRate);
  return [0, 1].map(() => {
    const raw = new Float32Array(n + fade);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let brown = 0;
    for (let i = -warm; i < n + fade; i++) {
      const w = rnd() * 2 - 1;
      let x = w;
      if (kind === 'pink') {
        // Paul Kellet's refined pink filter (−3 dB/octave, within ±0.05 dB above 9 Hz at 44.1 kHz).
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        x = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
      } else if (kind === 'brown') {
        brown = leak * brown + (1 - leak) * w;
        x = brown;
      }
      if (i >= 0) raw[i] = x;
    }
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (i < fade) {
        const a = (i / fade) * (Math.PI / 2);
        out[i] = raw[i] * Math.sin(a) + raw[n + i] * Math.cos(a);
      } else {
        out[i] = raw[i];
      }
    }
    // Remove any DC offset, then normalise.
    let mean = 0;
    for (let i = 0; i < n; i++) mean += out[i];
    mean /= n;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      out[i] -= mean;
      sum += out[i] * out[i];
    }
    const k = NOISE_RMS / Math.sqrt(sum / n || 1);
    for (let i = 0; i < n; i++) out[i] *= k;
    return out;
  });
}

// ---------------------------------------------------------------------------------------------
// The engine
// ---------------------------------------------------------------------------------------------

/** Time constants (s) for setTargetAtTime: fade in, fade out, slider moves, pause/resume. */
const TC_ON = 0.2;
const TC_OFF = 0.15;
const TC_SLIDE = 0.06;
const TC_PAUSE = 0.15;
/** The burst scheduler: how often it runs and how far ahead it schedules. */
const TICK_MS = 100;
const LOOKAHEAD = 0.3;
/** Hidden tabs may only run timers once a second; schedule further ahead there. */
const LOOKAHEAD_HIDDEN = 1.5;
/**
 * Headroom: the summed level of all channels is kept under this, so six channels at full can't
 * clip (each graph puts out about NOISE_RMS at level 1).
 */
const MAX_TOTAL_LEVEL = 0.9;
/**
 * A channel turned off (or everything, after Pause all) is torn down once its fade has settled,
 * so nothing silent keeps running on the audio thread: well past 6τ of TC_OFF / TC_PAUSE.
 */
const TEARDOWN_MS = 1000;

interface Voice {
  /** The channel gain the slider drives; the voice's graph feeds into it. */
  out: GainNode;
  /** Long-running sources (noise loops, LFOs), stopped on teardown. */
  sources: AudioScheduledSourceNode[];
  /** Schedules bursts / random walks in [now, until). Present only on channels that need it. */
  schedule?: (now: number, until: number) => void;
}

interface Kit {
  ctx: AudioContext;
  noise: (k: NoiseKind) => AudioBuffer;
  rnd: () => number;
}

/** Roughly normal, mean 0, sd 1. */
const gauss = (rnd: () => number) => (rnd() + rnd() + rnd() - 1.5) * 2;

function makeFilter(ctx: AudioContext, type: BiquadFilterType, freq: number, q: number, gain = 0): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  if (gain !== 0) f.gain.value = gain;
  return f;
}

function makeGain(ctx: AudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** A stereo panner where the browser has one; otherwise a plain pass-through gain. */
function makePan(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner !== 'function') return makeGain(ctx, 1);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  return p;
}

/** Connects nodes in a row and returns the last one. */
function chain(...nodes: AudioNode[]): AudioNode {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes[nodes.length - 1];
}

/** A looping noise source, started now at `offset` seconds into the buffer. */
function loopSource(kit: Kit, kind: NoiseKind, offset: number, sources: AudioScheduledSourceNode[]): AudioBufferSourceNode {
  const buf = kit.noise(kind);
  const s = kit.ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.start(kit.ctx.currentTime, offset % (buf.duration || 1));
  sources.push(s);
  return s;
}

/** Slow sine LFO modulating one or more AudioParams, tracked in `sources` for clean teardown. */
function addLfo(
  ctx: AudioContext,
  freq: number,
  targets: { param: AudioParam; depth: number }[],
  sources: AudioScheduledSourceNode[],
  wave?: PeriodicWave,
) {
  const lfo = ctx.createOscillator();
  if (wave) lfo.setPeriodicWave(wave);
  else lfo.type = 'sine';
  lfo.frequency.value = freq;
  for (const { param, depth } of targets) lfo.connect(makeGain(ctx, depth)).connect(param);
  lfo.start();
  sources.push(lfo);
}

/**
 * One short, enveloped noise burst (water splash, crackle, or distant thunder) at time `t`.
 * Its nodes disconnect themselves when the source ends.
 */
function burst(
  kit: Kit,
  out: AudioNode,
  t: number,
  o: {
    kind?: NoiseKind;
    filter?: BiquadFilterType;
    freq: number;
    q: number;
    peak: number;
    attack: number;
    decay: number;
    pan: number;
  },
) {
  const { ctx } = kit;
  const buf = kit.noise(o.kind ?? 'pink');
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const env = makeGain(ctx, 0);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(o.peak, t + o.attack);
  env.gain.setTargetAtTime(0, t + o.attack, o.decay);
  const nodes = [src, makeFilter(ctx, o.filter ?? 'bandpass', o.freq, o.q), env, makePan(ctx, o.pan)];
  chain(...nodes, out);
  src.onended = () => {
    for (const n of nodes) n.disconnect();
  };
  const dur = o.attack + o.decay * 8;
  const span = Math.max(0, (buf.duration || 1) - Math.min(buf.duration || 1, dur + 0.1));
  src.start(t, kit.rnd() * span);
  // Eight time constants: the tail is down by ~70 dB, so stopping there is silent.
  src.stop(t + dur);
}

/** Soft, enveloped pitched burst (Minnaert water-bubble drop, distant bird note, or cricket pulse). */
function toneBurst(
  kit: Kit,
  out: AudioNode,
  t: number,
  o: {
    type?: OscillatorType;
    freqFrom: number;
    freqTo: number;
    glide: number;
    cutoff: number;
    q?: number;
    peak: number;
    attack: number;
    decay: number;
    pan: number;
  },
) {
  const { ctx } = kit;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.freqFrom), t);
  if (o.freqTo !== o.freqFrom && o.glide > 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo), t + o.glide);
  }
  const env = makeGain(ctx, 0);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(o.peak, t + o.attack);
  env.gain.setTargetAtTime(0, t + o.attack, o.decay);
  const nodes = [osc, makeFilter(ctx, 'lowpass', o.cutoff, o.q ?? 0.7), env, makePan(ctx, o.pan)];
  chain(...nodes, out);
  osc.onended = () => {
    for (const n of nodes) n.disconnect();
  };
  osc.start(t);
  osc.stop(t + o.attack + o.decay * 8);
}

/** Rain: warm stereo rainfall curtain with slow intensity breathing, soft splashes, and gentle water drops. */
function buildRain(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const lp = makeFilter(ctx, 'lowpass', 3000, 0.55);
  const bedGain = makeGain(ctx, 0.92);
  chain(
    loopSource(kit, 'pink', rnd() * 11, sources),
    makeFilter(ctx, 'highpass', 220, 0.5),
    makeFilter(ctx, 'peaking', 2700, 0.8, -4.5),
    lp,
    bedGain,
    out,
  );
  addLfo(ctx, 0.055, [{ param: bedGain.gain, depth: 0.12 }, { param: lp.frequency, depth: 380 }], sources);
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 480, 0.5), makeGain(ctx, 0.45), out);

  const DROPS_PER_SEC = 12;
  let next = 0;
  const schedule = (now: number, until: number) => {
    if (next < now) next = now + 0.02 + rnd() * 0.06;
    while (next < until) {
      const pan = rnd() * 1.5 - 0.75;
      if (rnd() < 0.22) {
        // Gentle water-drop bubble plink (Minnaert resonance).
        const base = 420 + rnd() * 520;
        toneBurst(kit, out, next, {
          freqFrom: base,
          freqTo: base * (1.35 + rnd() * 0.3),
          glide: 0.022,
          cutoff: base * 2.2,
          peak: 0.028 + 0.03 * rnd(),
          attack: 0.002,
          decay: 0.022 + rnd() * 0.02,
          pan,
        });
      } else {
        const heavy = rnd() < 0.16;
        burst(kit, out, next, {
          kind: 'pink',
          freq: heavy ? 680 + rnd() * 480 : 1050 + rnd() * 950,
          q: heavy ? 1.1 : 0.9 + rnd() * 0.7,
          peak: (heavy ? 1.6 : 1.05) * (0.4 + 0.6 * rnd()),
          attack: 0.004,
          decay: heavy ? 0.022 + rnd() * 0.02 : 0.01 + rnd() * 0.014,
          pan,
        });
      }
      next += -Math.log(1 - rnd()) / DROPS_PER_SEC;
    }
  };
  return { out, sources, schedule };
}

/** Thunder: deep distant storm air with rolling, echoing stereo thunder swells. */
function buildThunder(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 155, 0.6), makeGain(ctx, 0.58), out);
  chain(
    loopSource(kit, 'pink', rnd() * 11, sources),
    makeFilter(ctx, 'highpass', 180, 0.5),
    makeFilter(ctx, 'lowpass', 620, 0.5),
    makeGain(ctx, 0.14),
    out,
  );

  let next = 0;
  const schedule = (now: number, until: number) => {
    if (next < now) next = now + 0.06 + rnd() * 0.14;
    while (next < until) {
      const pan = rnd() * 1.2 - 0.6;
      const intensity = 0.7 + rnd() * 0.55;
      // Initial distant boom + 2–3 overlapping echoes rolling across the sky.
      burst(kit, out, next, {
        kind: 'brown',
        filter: 'lowpass',
        freq: 140 + rnd() * 95,
        q: 0.65,
        peak: 1.45 * intensity,
        attack: 0.12 + rnd() * 0.16,
        decay: 1.1 + rnd() * 0.8,
        pan,
      });
      let echoAt = next;
      const echoes = 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < echoes; i++) {
        echoAt += 0.45 + rnd() * 0.75;
        burst(kit, out, echoAt, {
          kind: 'brown',
          filter: 'lowpass',
          freq: 85 + rnd() * 60,
          q: 0.6,
          peak: (0.95 - i * 0.2) * intensity,
          attack: 0.25 + rnd() * 0.25,
          decay: 1.5 + rnd() * 1.1,
          pan: Math.max(-0.85, Math.min(0.85, pan + (rnd() - 0.5) * 0.7)),
        });
      }
      next += 8 + rnd() * 10;
    }
  };
  return { out, sources, schedule };
}

/** Waves: wide stereo surf swells with a soft receding foam wash over a deep ocean undertone. */
function buildWaves(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  // Asymmetrical wave shape: gentle surge in, long smooth draw back.
  const shape = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.35, 0.12]));
  const layer = (rate: number, pan: number, offset: number) => {
    const lp = makeFilter(ctx, 'lowpass', 580, 0.45);
    const swell = makeGain(ctx, 0.45);
    chain(loopSource(kit, 'pink', offset, sources), lp, swell, makePan(ctx, pan), out);

    // Soft surf foam that opens up gently as each wave crests.
    const foamGain = makeGain(ctx, 0.14);
    chain(
      loopSource(kit, 'pink', (offset + 5.3) % 13.7, sources),
      makeFilter(ctx, 'highpass', 700, 0.5),
      makeFilter(ctx, 'lowpass', 2300, 0.5),
      foamGain,
      makePan(ctx, pan * 0.8),
      out,
    );
    addLfo(
      ctx,
      rate,
      [
        { param: swell.gain, depth: 0.35 },
        { param: lp.frequency, depth: 340 },
        { param: foamGain.gain, depth: 0.12 },
      ],
      sources,
      shape,
    );
  };
  layer(0.068, -0.4, rnd() * 11);
  layer(0.091, 0.4, rnd() * 11);
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 195, 0.5), makeGain(ctx, 0.5), out);
  return { out, sources };
}

/** Stream: babbling woodland brook with flowing water beds and soft Minnaert water bubbles. */
function buildStream(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const waterLayer = (rate: number, pan: number, offset: number) => {
    const lp = makeFilter(ctx, 'lowpass', 1550, 0.6);
    const g = makeGain(ctx, 0.52);
    chain(loopSource(kit, 'pink', offset, sources), makeFilter(ctx, 'highpass', 260, 0.5), lp, g, makePan(ctx, pan), out);
    addLfo(ctx, rate, [{ param: g.gain, depth: 0.12 }, { param: lp.frequency, depth: 260 }], sources);
  };
  waterLayer(0.14, -0.45, rnd() * 11);
  waterLayer(0.19, 0.45, rnd() * 11);
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 360, 0.5), makeGain(ctx, 0.45), out);

  const BUBBLES_PER_SEC = 9.5;
  let next = 0;
  const schedule = (now: number, until: number) => {
    if (next < now) next = now + 0.02 + rnd() * 0.05;
    while (next < until) {
      const pan = rnd() * 1.4 - 0.7;
      if (rnd() < 0.65) {
        const base = 310 + rnd() * 680;
        toneBurst(kit, out, next, {
          freqFrom: base,
          freqTo: base * (1.35 + rnd() * 0.35),
          glide: 0.018 + rnd() * 0.016,
          cutoff: base * 2.1,
          peak: 0.024 + 0.032 * rnd(),
          attack: 0.003,
          decay: 0.022 + rnd() * 0.022,
          pan,
        });
      } else {
        burst(kit, out, next, {
          kind: 'pink',
          freq: 520 + rnd() * 750,
          q: 1.0,
          peak: 0.55 + 0.5 * rnd(),
          attack: 0.007,
          decay: 0.022 + rnd() * 0.025,
          pan,
        });
      }
      next += -Math.log(1 - rnd()) / BUBBLES_PER_SEC;
    }
  };
  return { out, sources, schedule };
}

/** Wind: warm air gusts sweeping smoothly across stereo trees, plus soft leaf rustle (no whistle). */
function buildWind(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const layers = [-0.55, 0.55].map((pan) => {
    const freq = 320 + rnd() * 200;
    const lp = makeFilter(ctx, 'lowpass', freq, 0.55);
    const level = 0.6;
    const g = makeGain(ctx, level);
    chain(loopSource(kit, 'pink', rnd() * 11, sources), makeFilter(ctx, 'highpass', 110, 0.5), lp, g, makePan(ctx, pan), out);
    const rustle = makeGain(ctx, 0.09);
    chain(
      loopSource(kit, 'pink', rnd() * 11, sources),
      makeFilter(ctx, 'highpass', 950, 0.5),
      makeFilter(ctx, 'lowpass', 2400, 0.5),
      rustle,
      makePan(ctx, pan * 0.7),
      out,
    );
    return { lp, g, rustle, freq, level, next: 0 };
  });
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 180, 0.5), makeGain(ctx, 0.42), out);

  const schedule = (now: number, until: number) => {
    for (const l of layers) {
      if (l.next < now) l.next = now;
      while (l.next < until) {
        l.freq = Math.min(760, Math.max(220, l.freq * Math.pow(2, gauss(rnd) * 0.3)));
        l.level = Math.min(0.9, Math.max(0.26, l.level + gauss(rnd) * 0.2));
        l.lp.frequency.setTargetAtTime(l.freq, l.next, 2.2);
        l.g.gain.setTargetAtTime(l.level, l.next, 2.5);
        l.rustle.gain.setTargetAtTime(0.04 + (l.level - 0.25) * 0.22, l.next, 2.2);
        l.next += 1.6 + rnd() * 2.2;
      }
    }
  };
  return { out, sources, schedule };
}

/** Fire: cozy low-brown hearth rumble that flickers gently, with warm wood crackles and pops. */
function buildFire(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const bed = makeGain(ctx, 0.9);
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 260, 0.55), bed, out);
  chain(loopSource(kit, 'pink', rnd() * 11, sources), makeFilter(ctx, 'bandpass', 480, 0.6), makeGain(ctx, 0.16), out);

  const CRACKLES_PER_SEC = 3.2;
  let nextCrackle = 0;
  let nextFlicker = 0;
  const crackle = (t: number) => {
    if (rnd() < 0.18) {
      // A soft woody pop.
      burst(kit, out, t, {
        kind: 'brown',
        freq: 220 + rnd() * 220,
        q: 0.95,
        peak: 0.35 + rnd() * 0.22,
        attack: 0.0025,
        decay: 0.018 + rnd() * 0.018,
        pan: rnd() * 1.1 - 0.55,
      });
    } else {
      burst(kit, out, t, {
        kind: 'pink',
        freq: 850 + rnd() * 1450,
        q: 0.85,
        peak: 0.24 + 0.4 * rnd() * rnd(),
        attack: 0.0015,
        decay: 0.004 + rnd() * 0.007,
        pan: rnd() * 1.1 - 0.55,
      });
    }
  };
  const schedule = (now: number, until: number) => {
    if (nextCrackle < now) nextCrackle = now + 0.04 + rnd() * 0.12;
    while (nextCrackle < until) {
      crackle(nextCrackle);
      if (rnd() < 0.28) {
        let t = nextCrackle;
        for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) crackle((t += 0.016 + rnd() * 0.055));
      }
      nextCrackle += -Math.log(1 - rnd()) / CRACKLES_PER_SEC;
    }
    if (nextFlicker < now) nextFlicker = now;
    while (nextFlicker < until) {
      bed.gain.setTargetAtTime(0.75 + rnd() * 0.3, nextFlicker, 0.35);
      nextFlicker += 0.45 + rnd() * 0.65;
    }
  };
  return { out, sources, schedule };
}

/** Forest: quiet woodland canopy sway with sparse, distant songbird phrases. */
function buildForest(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const canopy = (rate: number, pan: number, offset: number) => {
    const g = makeGain(ctx, 0.48);
    chain(
      loopSource(kit, 'pink', offset, sources),
      makeFilter(ctx, 'highpass', 340, 0.5),
      makeFilter(ctx, 'peaking', 1200, 0.8, -3),
      makeFilter(ctx, 'lowpass', 1950, 0.55),
      g,
      makePan(ctx, pan),
      out,
    );
    addLfo(ctx, rate, [{ param: g.gain, depth: 0.16 }], sources);
  };
  canopy(0.072, -0.45, rnd() * 11);
  canopy(0.108, 0.45, rnd() * 11);
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 240, 0.5), makeGain(ctx, 0.32), out);

  let next = 0;
  const schedule = (now: number, until: number) => {
    if (next < now) next = now + 0.06 + rnd() * 0.14;
    while (next < until) {
      const pan = rnd() * 1.4 - 0.7;
      const base = 1950 + rnd() * 1350;
      const notes = 1 + Math.floor(rnd() * 3);
      let t = next;
      for (let i = 0; i < notes; i++) {
        const f0 = base * (0.9 + rnd() * 0.22);
        const f1 = f0 * (rnd() < 0.5 ? 1.12 + rnd() * 0.1 : 0.86 + rnd() * 0.08);
        toneBurst(kit, out, t, {
          freqFrom: f0,
          freqTo: f1,
          glide: 0.08 + rnd() * 0.06,
          cutoff: 3600,
          peak: 0.022 + rnd() * 0.026,
          attack: 0.018,
          decay: 0.045 + rnd() * 0.04,
          pan,
        });
        t += 0.14 + rnd() * 0.14;
      }
      next += 2.6 + rnd() * 4.2;
    }
  };
  return { out, sources, schedule };
}

/** Night: calm evening air with soft, distant rhythmic crickets. */
function buildNight(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 240, 0.5), makeGain(ctx, 0.38), out);
  chain(
    loopSource(kit, 'pink', rnd() * 11, sources),
    makeFilter(ctx, 'highpass', 220, 0.5),
    makeFilter(ctx, 'lowpass', 1050, 0.5),
    makeGain(ctx, 0.12),
    out,
  );

  const crickets = [
    { pan: -0.5, freq: 3820, next: 0 },
    { pan: 0.5, freq: 4120, next: 0 },
  ];
  const schedule = (now: number, until: number) => {
    for (const c of crickets) {
      if (c.next < now) c.next = now + 0.05 + rnd() * 0.15;
      while (c.next < until) {
        const pulses = 3 + Math.floor(rnd() * 2);
        const f = c.freq + (rnd() - 0.5) * 90;
        for (let i = 0; i < pulses; i++) {
          toneBurst(kit, out, c.next + i * 0.052, {
            freqFrom: f,
            freqTo: f * 1.02,
            glide: 0.02,
            cutoff: 4200,
            q: 0.8,
            peak: 0.016 + rnd() * 0.014,
            attack: 0.006,
            decay: 0.011,
            pan: c.pan,
          });
        }
        c.next += 0.9 + rnd() * 0.9;
      }
    }
  };
  return { out, sources, schedule };
}

/** Fan: smooth, steady bedroom air-hum with subtle low mechanical warmth. */
function buildFan(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  chain(
    loopSource(kit, 'pink', rnd() * 11, sources),
    makeFilter(ctx, 'highpass', 75, 0.5),
    makeFilter(ctx, 'peaking', 240, 0.8, 2.5),
    makeFilter(ctx, 'lowpass', 620, 0.65),
    makeGain(ctx, 0.72),
    out,
  );
  chain(loopSource(kit, 'brown', rnd() * 15, sources), makeFilter(ctx, 'lowpass', 220, 0.6), makeGain(ctx, 0.55), out);
  for (const [hz, vol] of [[58, 0.03], [116, 0.015]] as const) {
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = hz;
    chain(hum, makeGain(ctx, vol), out);
    hum.start();
    sources.push(hum);
  }
  return { out, sources };
}

/** Pink noise: balanced, warm 1/f noise with the harsh upper edge softened. */
function buildPink(kit: Kit, out: GainNode): Voice {
  const sources: AudioScheduledSourceNode[] = [];
  chain(
    loopSource(kit, 'pink', kit.rnd() * 11, sources),
    makeFilter(kit.ctx, 'highpass', 40, 0.6),
    makeFilter(kit.ctx, 'highshelf', 2500, 0.7, -3),
    makeFilter(kit.ctx, 'lowpass', 5500, 0.5),
    out,
  );
  return { out, sources };
}

/** Brown noise, velvety deep rumble with sub-bass below speaker range removed. */
function buildBrown(kit: Kit, out: GainNode): Voice {
  const sources: AudioScheduledSourceNode[] = [];
  chain(
    loopSource(kit, 'brown', kit.rnd() * 15, sources),
    makeFilter(kit.ctx, 'highpass', 32, 0.7),
    makeFilter(kit.ctx, 'lowpass', 650, 0.5),
    out,
  );
  return { out, sources };
}

/** White noise, with the top rolled off and softened so it's silky rather than fatiguing. */
function buildWhite(kit: Kit, out: GainNode): Voice {
  const sources: AudioScheduledSourceNode[] = [];
  chain(
    loopSource(kit, 'white', kit.rnd() * 9, sources),
    makeFilter(kit.ctx, 'highpass', 60, 0.5),
    makeFilter(kit.ctx, 'highshelf', 2400, 0.7, -4),
    makeFilter(kit.ctx, 'lowpass', 5200, 0.55),
    out,
  );
  return { out, sources };
}

const BUILDERS: Record<SoundId, (kit: Kit, out: GainNode) => Voice> = {
  rain: buildRain,
  tent: buildRain,
  thunder: buildThunder,
  waves: buildWaves,
  waterfall: buildStream,
  wind: buildWind,
  fire: buildFire,
  forest: buildForest,
  night: buildNight,
  chimes: buildForest,
  fan: buildFan,
  pink: buildPink,
  brown: buildBrown,
  white: buildWhite,
};

interface SampleLoop {
  buffer: AudioBuffer;
  loopEnd: number;
}

/**
 * Crossfades the tail of a decoded recording smoothly into its head in-place so `loopStart = 0`
 * and `loopEnd` form a seamless, click-free loop with zero extra memory allocation.
 */
export function makeSeamlessBuffer(buffer: AudioBuffer): SampleLoop {
  const n = buffer.length;
  const sr = buffer.sampleRate || 44100;
  const fade = Math.min(Math.round(0.4 * sr), Math.floor(n / 6));
  if (fade < 2 || n - fade < 2) return { buffer, loopEnd: n / sr };
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < fade; i++) {
      const a = (i / fade) * (Math.PI / 2);
      ch[i] = ch[i] * Math.sin(a) + ch[n - fade + i] * Math.cos(a);
    }
  }
  return { buffer, loopEnd: (n - fade) / sr };
}

/**
 * The background-sound engine on `ctx` (shared with the chime, so it is never suspended here).
 * Sampled channels load their MP3 lazily on first play and stay cached; synthesised noise channels
 * build their graph lazily on first play.
 */
export function createSoundEngine(ctx: AudioContext, rnd: () => number = Math.random): SoundEngine {
  const master = makeGain(ctx, 0);
  master.connect(ctx.destination);

  const buffers = new Map<NoiseKind, AudioBuffer>();
  const sampleBuffers = new Map<SoundId, SampleLoop>();
  const sampleLoads = new Map<SoundId, Promise<SampleLoop>>();
  const canDecode = typeof fetch === 'function' && typeof ctx.decodeAudioData === 'function';

  const kit: Kit = {
    ctx,
    rnd,
    noise: (kind) => {
      let b = buffers.get(kind);
      if (!b) {
        const data = loopNoise(kind, ctx.sampleRate, LOOP_SECONDS[kind], rnd);
        b = ctx.createBuffer(2, data[0].length, ctx.sampleRate);
        data.forEach((d, i) => b!.getChannelData(i).set(d));
        buffers.set(kind, b);
      }
      return b;
    },
  };

  const loadSample = (id: SoundId, url: string): Promise<SampleLoop> => {
    const existing = sampleLoads.get(id);
    if (existing) return existing;
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
        return res.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab))
      .then((buf) => {
        const loop = makeSeamlessBuffer(buf);
        sampleBuffers.set(id, loop);
        return loop;
      })
      .catch((err) => {
        sampleLoads.delete(id);
        throw err;
      });
    sampleLoads.set(id, p);
    return p;
  };

  const startSample = (sample: SampleLoop, voice: Voice) => {
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = sample.loopEnd;
    src.connect(voice.out);
    const offset = sample.loopEnd > 2 ? rnd() * (sample.loopEnd - 1) : 0;
    src.start(ctx.currentTime, offset);
    voice.sources.push(src);
  };

  const voices: Partial<Record<SoundId, Voice>> = {};
  const levels = Object.fromEntries(SOUND_IDS.map((id) => [id, 0])) as Record<SoundId, number>;
  /** Pending teardowns of channels that were turned off; cancelled if they come back on in time. */
  const teardowns: Partial<Record<SoundId, ReturnType<typeof setTimeout>>> = {};
  let pauseTeardown: ReturnType<typeof setTimeout> | null = null;
  let paused = false;
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const ramp = (p: AudioParam, value: number, tc: number) => p.setTargetAtTime(value, ctx.currentTime, tc);
  const active = () => !paused && !disposed && SOUND_IDS.some((id) => levels[id] > 0);

  /** Master level: 0 while paused, otherwise unity unless the channels together need headroom. */
  const masterTarget = () => {
    if (paused) return 0;
    const total = Math.sqrt(SOUND_IDS.reduce((s, id) => s + levels[id] * levels[id], 0));
    return total > MAX_TOTAL_LEVEL ? MAX_TOTAL_LEVEL / total : 1;
  };

  const tick = () => {
    const hidden = typeof document !== 'undefined' && document.hidden;
    const now = ctx.currentTime;
    const until = now + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    for (const id of SOUND_IDS) {
      if (levels[id] > 0) voices[id]?.schedule?.(now, until);
    }
  };

  /** Runs the burst scheduler only while a channel that needs it is on and nothing is paused. */
  const syncScheduler = () => {
    const needed = !paused && !disposed && SOUND_IDS.some((id) => levels[id] > 0 && voices[id]?.schedule);
    if (needed && !timer) timer = setInterval(tick, TICK_MS);
    else if (!needed && timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const cancelTeardown = (id: SoundId) => {
    const t = teardowns[id];
    if (t === undefined) return;
    clearTimeout(t);
    delete teardowns[id];
  };

  /** Stops and disconnects a channel's graph and forgets it (its noise buffers stay cached). */
  const teardown = (id: SoundId) => {
    cancelTeardown(id);
    const v = voices[id];
    if (!v) return;
    delete voices[id];
    for (const s of v.sources) {
      try {
        s.stop();
      } catch {
        // already stopped
      }
      s.disconnect();
    }
    v.out.disconnect();
  };

  /**
   * Moves channel `id` from level `prev` to its current level: builds its graph if it's needed and
   * missing (not while paused), ramps the gain, and schedules or cancels its teardown.
   */
  const apply = (id: SoundId, prev: number) => {
    const level = levels[id];
    if (level > 0) {
      cancelTeardown(id);
      if (!voices[id]) {
        if (paused) return;
        const url = canDecode ? SAMPLE_URLS[id] : undefined;
        if (url) {
          const out = makeGain(ctx, 0);
          out.connect(master);
          const voice: Voice = { out, sources: [] };
          voices[id] = voice;
          const cached = sampleBuffers.get(id);
          if (cached) {
            startSample(cached, voice);
            ramp(out.gain, level, TC_ON);
          } else {
            loadSample(id, url)
              .then((sample) => {
                if (disposed || paused || voices[id] !== voice || levels[id] <= 0) return;
                startSample(sample, voice);
                ramp(out.gain, levels[id], TC_ON);
              })
              .catch(() => {
                if (disposed || paused || voices[id] !== voice || levels[id] <= 0) return;
                const fallback = BUILDERS[id](kit, out);
                voice.sources.push(...fallback.sources);
                voice.schedule = fallback.schedule;
                ramp(out.gain, levels[id], TC_ON);
                syncScheduler();
              });
          }
          return;
        }
        const v = (voices[id] = BUILDERS[id](kit, makeGain(ctx, 0)));
        v.out.connect(master);
        ramp(v.out.gain, level, TC_ON);
        return;
      }
    }
    const v = voices[id];
    if (!v || level === prev) return;
    ramp(v.out.gain, level, prev === 0 ? TC_ON : level === 0 ? TC_OFF : TC_SLIDE);
    if (level === 0) teardowns[id] = setTimeout(() => teardown(id), TEARDOWN_MS);
  };

  return {
    setMix(mix) {
      if (disposed) return;
      for (const id of SOUND_IDS) {
        const prev = levels[id];
        levels[id] = channelLevel(mix, id);
        apply(id, prev);
      }
      ramp(master.gain, masterTarget(), TC_PAUSE);
      syncScheduler();
    },
    pauseAll() {
      if (disposed || paused) return;
      paused = true;
      ramp(master.gain, 0, TC_PAUSE);
      syncScheduler();
      // Drop any channels that were still loading so resume() rebuilds them cleanly.
      for (const id of SOUND_IDS) {
        if (voices[id]?.sources.length === 0) teardown(id);
      }
      // Once the fade is done, stop everything; resume rebuilds what's on.
      pauseTeardown = setTimeout(() => {
        pauseTeardown = null;
        for (const id of SOUND_IDS) teardown(id);
      }, TEARDOWN_MS);
    },
    resume() {
      if (disposed || !paused) return;
      paused = false;
      if (pauseTeardown) {
        clearTimeout(pauseTeardown);
        pauseTeardown = null;
      }
      // Channels still alive (a quick resume) carry on; torn-down ones are rebuilt and fade in.
      for (const id of SOUND_IDS) if (!voices[id]) apply(id, 0);
      ramp(master.gain, masterTarget(), TC_PAUSE);
      syncScheduler();
    },
    isRunning: active,
    dispose() {
      if (disposed) return;
      disposed = true;
      syncScheduler();
      if (pauseTeardown) clearTimeout(pauseTeardown);
      for (const id of SOUND_IDS) teardown(id);
      master.disconnect();
    },
  };
}
