import { SOUND_IDS, type SoundId, type SoundsSettings } from '@/stores/settings';

/**
 * Background sounds, synthesised with Web Audio: no audio files. Every channel is built from three
 * looped noise buffers (white, pink, brown) shaped with filters, slow LFOs and, for rain and fire,
 * short noise bursts scheduled a little ahead of time.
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

export const SOUND_NAMES: Record<SoundId, string> = {
  rain: 'Rain',
  waves: 'Waves',
  wind: 'Wind',
  fire: 'Fire',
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
 * Per-channel trim, so the six sound about equally loud at the same slider value. Set by rendering
 * each channel offline and comparing K-weighted loudness (BS.1770): at full (vol 1, master 1) the
 * noise beds come out near −19 LUFS, about level with music at the player's default volume; at the
 * defaults (vol 0.5, master 0.7) about −31 LUFS, a quiet bed under music. Rain sits ~1.5 dB and
 * white noise ~3 dB lower, because their top end reads as louder and harsher than it measures.
 */
const TRIM: Record<SoundId, number> = {
  rain: 0.32,
  waves: 0.62,
  wind: 0.8,
  fire: 0.63,
  brown: 0.52,
  white: 0.23,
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
/** Different, long-ish lengths so no two loops line up and repetition isn't noticeable. */
const LOOP_SECONDS: Record<NoiseKind, number> = { white: 5.3, pink: 6.7, brown: 7.9 };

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

function makeFilter(ctx: AudioContext, type: BiquadFilterType, freq: number, q: number): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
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

/**
 * One short, enveloped noise burst (a raindrop tick or a crackle) at time `t`: band-passed white
 * noise with a soft attack and an exponential tail, panned, into `out`. Its nodes disconnect
 * themselves when the source ends.
 */
function burst(
  kit: Kit,
  out: AudioNode,
  t: number,
  o: { freq: number; q: number; peak: number; attack: number; decay: number; pan: number },
) {
  const { ctx } = kit;
  const buf = kit.noise('white');
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const env = makeGain(ctx, 0);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(o.peak, t + o.attack);
  env.gain.setTargetAtTime(0, t + o.attack, o.decay);
  const nodes = [src, makeFilter(ctx, 'bandpass', o.freq, o.q), env, makePan(ctx, o.pan)];
  chain(...nodes, out);
  src.onended = () => {
    for (const n of nodes) n.disconnect();
  };
  src.start(t, kit.rnd() * Math.max(0, (buf.duration || 1) - 0.5));
  // Eight time constants: the tail is down by ~70 dB, so stopping there is silent.
  src.stop(t + o.attack + o.decay * 8);
}

/** Rain: a soft, band-limited pink "shhh" with a little low body, and sparse droplet ticks. */
function buildRain(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  chain(
    loopSource(kit, 'pink', rnd() * 6, sources),
    makeFilter(ctx, 'highpass', 450, 0.5),
    makeFilter(ctx, 'lowpass', 4500, 0.5),
    makeGain(ctx, 1),
    out,
  );
  chain(loopSource(kit, 'brown', rnd() * 6, sources), makeFilter(ctx, 'lowpass', 700, 0.5), makeGain(ctx, 0.35), out);

  const DROPS_PER_SEC = 14;
  let next = 0;
  const schedule = (now: number, until: number) => {
    if (next < now) next = now + 0.05 + rnd() * 0.1;
    while (next < until) {
      const heavy = rnd() < 0.12;
      burst(kit, out, next, {
        freq: heavy ? 900 + rnd() * 700 : 1600 * Math.pow(2, rnd() * 1.4),
        q: heavy ? 2 : 1.5 + rnd() * 2.5,
        peak: (heavy ? 6 : 5.4) * (0.3 + 0.7 * rnd() * rnd()),
        attack: 0.002,
        decay: heavy ? 0.02 + rnd() * 0.02 : 0.005 + rnd() * 0.012,
        pan: rnd() * 1.6 - 0.8,
      });
      next += -Math.log(1 - rnd()) / DROPS_PER_SEC;
    }
  };
  return { out, sources, schedule };
}

/** Waves: two low-passed pink layers that swell and brighten every ~10 s, over a steady low wash. */
function buildWaves(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  // A swell that rises a little faster than it falls (a smoothed, falling sawtooth), so it reads as
  // a wave coming in and drawing back rather than a plain sine wobble.
  const shape = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.35, 0.12]));
  const layer = (rate: number, pan: number, offset: number) => {
    const lp = makeFilter(ctx, 'lowpass', 750, 0.4);
    // Level 0.5 ± 0.42: never fully silent.
    const swell = makeGain(ctx, 0.5);
    chain(loopSource(kit, 'pink', offset, sources), lp, swell, makePan(ctx, pan), out);
    const lfo = ctx.createOscillator();
    lfo.setPeriodicWave(shape);
    lfo.frequency.value = rate;
    lfo.connect(makeGain(ctx, 0.42)).connect(swell.gain);
    lfo.connect(makeGain(ctx, 500)).connect(lp.frequency);
    lfo.start();
    sources.push(lfo);
  };
  layer(0.085, -0.35, rnd() * 6);
  layer(0.112, 0.35, rnd() * 6);
  chain(loopSource(kit, 'brown', rnd() * 7, sources), makeFilter(ctx, 'lowpass', 260, 0.5), makeGain(ctx, 0.45), out);
  return { out, sources };
}

/** Wind: two band-passed pink layers whose centre and level wander slowly (random walks). */
function buildWind(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const layers = [-0.5, 0.5].map((pan) => {
    const freq = 300 + rnd() * 300;
    const bp = makeFilter(ctx, 'bandpass', freq, 1);
    const level = 0.7;
    const g = makeGain(ctx, level);
    chain(loopSource(kit, 'pink', rnd() * 6, sources), bp, g, makePan(ctx, pan), out);
    return { bp, g, freq, level, next: 0 };
  });
  chain(loopSource(kit, 'brown', rnd() * 7, sources), makeFilter(ctx, 'lowpass', 320, 0.5), makeGain(ctx, 0.4), out);

  const schedule = (now: number, until: number) => {
    for (const l of layers) {
      if (l.next < now) l.next = now;
      while (l.next < until) {
        l.freq = Math.min(1000, Math.max(170, l.freq * Math.pow(2, gauss(rnd) * 0.4)));
        l.level = Math.min(1, Math.max(0.3, l.level + gauss(rnd) * 0.22));
        l.bp.frequency.setTargetAtTime(l.freq, l.next, 1.4);
        l.g.gain.setTargetAtTime(l.level, l.next, 1.8);
        l.next += 1.2 + rnd() * 1.8;
      }
    }
  };
  return { out, sources, schedule };
}

/** Fire: a low brown-noise roar that flickers, with irregular soft crackles and the odd pop. */
function buildFire(kit: Kit, out: GainNode): Voice {
  const { ctx, rnd } = kit;
  const sources: AudioScheduledSourceNode[] = [];
  const bed = makeGain(ctx, 0.9);
  chain(loopSource(kit, 'brown', rnd() * 7, sources), makeFilter(ctx, 'lowpass', 400, 0.5), bed, out);

  const CRACKLES_PER_SEC = 3.5;
  let nextCrackle = 0;
  let nextFlicker = 0;
  const crackle = (t: number) => {
    if (rnd() < 0.12) {
      // A pop: lower and a little longer.
      burst(kit, out, t, { freq: 350 + rnd() * 400, q: 1.2, peak: 0.35 + rnd() * 0.2, attack: 0.001, decay: 0.012 + rnd() * 0.015, pan: rnd() - 0.5 });
    } else {
      burst(kit, out, t, {
        freq: 1800 * Math.pow(2, rnd() * 1.5),
        q: 0.9,
        peak: 0.2 + 0.55 * rnd() * rnd(),
        attack: 0.0007,
        decay: 0.002 + rnd() * 0.006,
        pan: rnd() - 0.5,
      });
    }
  };
  const schedule = (now: number, until: number) => {
    if (nextCrackle < now) nextCrackle = now + 0.05 + rnd() * 0.2;
    while (nextCrackle < until) {
      crackle(nextCrackle);
      // Sometimes a little cluster of crackles.
      if (rnd() < 0.3) {
        let t = nextCrackle;
        for (let i = 0, n = 1 + Math.floor(rnd() * 4); i < n; i++) crackle((t += 0.012 + rnd() * 0.06));
      }
      nextCrackle += -Math.log(1 - rnd()) / CRACKLES_PER_SEC;
    }
    if (nextFlicker < now) nextFlicker = now;
    while (nextFlicker < until) {
      bed.gain.setTargetAtTime(0.75 + rnd() * 0.3, nextFlicker, 0.35);
      nextFlicker += 0.4 + rnd() * 0.6;
    }
  };
  return { out, sources, schedule };
}

/** Brown noise, with the sub-bass a speaker can't play taken out. */
function buildBrown(kit: Kit, out: GainNode): Voice {
  const sources: AudioScheduledSourceNode[] = [];
  chain(loopSource(kit, 'brown', kit.rnd() * 7, sources), makeFilter(kit.ctx, 'highpass', 30, 0.7), out);
  return { out, sources };
}

/** White noise, with the very top rolled off so it's a soft hiss rather than a sharp one. */
function buildWhite(kit: Kit, out: GainNode): Voice {
  const sources: AudioScheduledSourceNode[] = [];
  chain(loopSource(kit, 'white', kit.rnd() * 5, sources), makeFilter(kit.ctx, 'lowpass', 8000, 0.5), out);
  return { out, sources };
}

const BUILDERS: Record<SoundId, (kit: Kit, out: GainNode) => Voice> = {
  rain: buildRain,
  waves: buildWaves,
  wind: buildWind,
  fire: buildFire,
  brown: buildBrown,
  white: buildWhite,
};

/**
 * The background-sound engine on `ctx` (shared with the chime, so it is never suspended here).
 * Channel graphs are built the first time a channel is turned on and kept, silent, when it's off.
 */
export function createSoundEngine(ctx: AudioContext, rnd: () => number = Math.random): SoundEngine {
  const master = makeGain(ctx, 0);
  master.connect(ctx.destination);

  const buffers = new Map<NoiseKind, AudioBuffer>();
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
