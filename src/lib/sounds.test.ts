import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DEFAULT_SETTINGS, SOUND_IDS, type SoundId, type SoundsSettings } from '@/stores/settings';
import { channelGain, channelLevel, createSoundEngine, loopNoise, soundsLabel } from './sounds';

const mixWith = (on: Partial<Record<SoundId, number>>, master = 0.7): SoundsSettings => ({
  master,
  channels: Object.fromEntries(
    SOUND_IDS.map((id) => [id, { on: id in on, vol: on[id] ?? 0.5 }]),
  ) as SoundsSettings['channels'],
});

// ---- A fake AudioContext that records the nodes it creates and every gain change. ----

type Call = [string, ...number[]];

class FakeParam {
  calls: Call[] = [];
  constructor(public value = 0) {}
  setValueAtTime(v: number, t: number) {
    this.calls.push(['set', v, t]);
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number, t: number, tc: number) {
    this.calls.push(['target', v, t, tc]);
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.calls.push(['linear', v, t]);
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.calls.push(['exp', v, t]);
    this.value = v;
    return this;
  }
  cancelScheduledValues(t: number) {
    this.calls.push(['cancel', t]);
    return this;
  }
}

class FakeNode {
  outputs: unknown[] = [];
  constructor(public kind: string) {}
  connect<T>(n: T): T {
    this.outputs.push(n);
    return n;
  }
  disconnect() {
    this.outputs = [];
  }
}

class FakeSource extends FakeNode {
  started = false;
  stopped = false;
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam(1);
  frequency = new FakeParam(440);
  type = 'sine';
  onended: (() => void) | null = null;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
  setPeriodicWave() {}
}

class FakeContext {
  nodes: FakeNode[] = [];
  currentTime = 0;
  sampleRate = 4000;
  state = 'running';
  destination = new FakeNode('destination');
  suspend = vi.fn(async () => {});
  resume = vi.fn(async () => {});
  private add<T extends FakeNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }
  createGain() {
    return this.add(Object.assign(new FakeNode('gain'), { gain: new FakeParam(1) }));
  }
  createBiquadFilter() {
    return this.add(
      Object.assign(new FakeNode('filter'), {
        type: 'lowpass',
        frequency: new FakeParam(350),
        Q: new FakeParam(1),
        gain: new FakeParam(0),
      }),
    );
  }
  createStereoPanner() {
    return this.add(Object.assign(new FakeNode('panner'), { pan: new FakeParam(0) }));
  }
  createBufferSource() {
    return this.add(new FakeSource('source'));
  }
  createOscillator() {
    return this.add(new FakeSource('oscillator'));
  }
  createPeriodicWave() {
    return {};
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (i: number) => data[i] };
  }
}

type Gain = FakeNode & { gain: FakeParam };
const gains = (c: FakeContext) => c.nodes.filter((n): n is Gain => n.kind === 'gain');
const master = (c: FakeContext) => gains(c).find((g) => g.outputs.includes(c.destination))!;
/** The per-channel gains: everything wired straight into the master gain. */
const channelGains = (c: FakeContext) => gains(c).filter((g) => g.outputs.includes(master(c)));
const lastTarget = (p: FakeParam) => [...p.calls].reverse().find((x) => x[0] === 'target');
const sources = (c: FakeContext) => c.nodes.filter((n): n is FakeSource => n.kind === 'source' || n.kind === 'oscillator');
/** Long-running sources: noise loops and LFOs (not one-shot bursts). */
const loops = (c: FakeContext) => sources(c).filter((s) => s.loop || s.kind === 'oscillator');

describe('channelGain', () => {
  it('is vol × master when on and 0 when off', () => {
    const mix = mixWith({ rain: 0.5 }, 0.8);
    expect(channelGain(mix, 'rain')).toBeCloseTo(0.4);
    expect(channelGain(mix, 'waves')).toBe(0);
    expect(channelGain(mixWith({ fire: 0 }), 'fire')).toBe(0);
  });
});

describe('soundsLabel', () => {
  it('names the channels that are on, in channel order', () => {
    expect(soundsLabel(mixWith({ waves: 0.5, rain: 0.5 }))).toBe('Rain + Waves');
    expect(soundsLabel(mixWith({ white: 0.5, brown: 0.5, fire: 0.5 }))).toBe('Fire + Brown noise + White noise');
  });
  it('is null when nothing is on', () => {
    expect(soundsLabel(DEFAULT_SETTINGS.sounds)).toBeNull();
  });
  it('lists only audible channels: on with volume 0, or master 0, is not playing', () => {
    expect(soundsLabel(mixWith({ rain: 0, wind: 0.4 }))).toBe('Wind');
    expect(soundsLabel(mixWith({ rain: 0.5 }, 0))).toBeNull();
  });
});

describe('loopNoise', () => {
  // Small deterministic generator, so the checks are repeatable.
  const seeded = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };

  it.each(['white', 'pink', 'brown'] as const)('%s loops without a jump at the seam', (kind) => {
    const sr = 8000;
    const [left] = loopNoise(kind, sr, 2, seeded(7));
    expect(left.length).toBe(2 * sr);
    let meanStep = 0;
    for (let i = 1; i < left.length; i++) meanStep += Math.abs(left[i] - left[i - 1]);
    meanStep /= left.length - 1;
    const seam = Math.abs(left[0] - left[left.length - 1]);
    // The wrap from the last sample back to the first is just another ordinary step.
    expect(seam).toBeLessThan(meanStep * 5);
  });

  it.each(['white', 'pink', 'brown'] as const)('%s is normalised and finite', (kind) => {
    const chans = loopNoise(kind, 8000, 2, seeded(3));
    expect(chans).toHaveLength(2);
    for (const ch of chans) {
      let sum = 0;
      for (const x of ch) {
        expect(Number.isFinite(x)).toBe(true);
        sum += x * x;
      }
      expect(Math.sqrt(sum / ch.length)).toBeCloseTo(0.25, 2);
    }
  });

  it('gives the two stereo channels different noise', () => {
    const [l, r] = loopNoise('pink', 8000, 1, seeded(5));
    expect(l.some((x, i) => x !== r[i])).toBe(true);
  });
});

describe('createSoundEngine', () => {
  let ctx: FakeContext;
  const engine = () => createSoundEngine(ctx as unknown as AudioContext);

  beforeEach(() => {
    vi.useFakeTimers();
    ctx = new FakeContext();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds nothing until a channel is on', () => {
    const e = engine();
    e.setMix(DEFAULT_SETTINGS.sounds);
    expect(channelGains(ctx)).toHaveLength(0);
    expect(sources(ctx)).toHaveLength(0);
    expect(e.isRunning()).toBe(false);
  });

  it('turning rain on creates the rain graph once and fades it in', () => {
    const e = engine();
    const mix = mixWith({ rain: 0.5 });
    e.setMix(mix);
    expect(channelGains(ctx)).toHaveLength(1);
    const g = channelGains(ctx)[0];
    expect(lastTarget(g.gain)?.[1]).toBeCloseTo(channelLevel(mix, 'rain'));
    expect(sources(ctx).every((s) => s.started)).toBe(true);
    expect(e.isRunning()).toBe(true);

    const count = ctx.nodes.length;
    e.setMix(mix);
    e.setMix({ ...mix });
    expect(ctx.nodes.length).toBe(count);
  });

  it('a volume change ramps the existing gain with setTargetAtTime and adds no nodes', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5 }));
    const count = ctx.nodes.length;
    const g = channelGains(ctx)[0];
    const before = g.gain.calls.length;
    const quieter = mixWith({ rain: 0.2 });
    e.setMix(quieter);
    expect(ctx.nodes.length).toBe(count);
    expect(g.gain.calls.length).toBeGreaterThan(before);
    expect(lastTarget(g.gain)?.[1]).toBeCloseTo(channelLevel(quieter, 'rain'));
    expect(channelLevel(quieter, 'rain')).toBeLessThan(channelLevel(mixWith({ rain: 0.5 }), 'rain'));
    // Never a hard jump: no setValueAtTime on the channel gain after it was built.
    expect(g.gain.calls.slice(before).every((c) => c[0] === 'target')).toBe(true);
  });

  it('turning a channel off ramps its gain to 0; back on within the fade window reuses the graph', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5 }));
    const count = ctx.nodes.length;
    e.setMix(mixWith({}));
    expect(lastTarget(channelGains(ctx)[0].gain)?.[1]).toBe(0);
    expect(e.isRunning()).toBe(false);
    vi.advanceTimersByTime(500);
    e.setMix(mixWith({ rain: 0.5 }));
    expect(channelGains(ctx)).toHaveLength(1);
    expect(ctx.nodes.length).toBe(count);
    // The cancelled teardown never fires.
    vi.advanceTimersByTime(5000);
    expect(loops(ctx).every((s) => !s.stopped)).toBe(true);
    expect(channelGains(ctx)).toHaveLength(1);
  });

  it('once the off fade has settled, the channel is stopped and disconnected; turning it on rebuilds it', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5, brown: 0.5 }));
    const rainGain = channelGains(ctx)[0];
    const brownLoop = loops(ctx).at(-1)!;
    e.setMix(mixWith({ brown: 0.5 }));
    vi.advanceTimersByTime(1100);
    // Rain's long-running sources are stopped and disconnected, and its gain left the master.
    const stopped = loops(ctx).filter((s) => s.stopped);
    expect(stopped).toHaveLength(loops(ctx).length - 1);
    expect(stopped.every((s) => s.outputs.length === 0)).toBe(true);
    expect(rainGain.outputs).toHaveLength(0);
    expect(channelGains(ctx)).toHaveLength(1);
    // Brown, still on, is untouched.
    expect(brownLoop.stopped).toBe(false);

    const count = ctx.nodes.length;
    e.setMix(mixWith({ rain: 0.5, brown: 0.5 }));
    expect(ctx.nodes.length).toBeGreaterThan(count);
    expect(channelGains(ctx)).toHaveLength(2);
  });

  it('burst nodes disconnect themselves when the burst ends', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5 }));
    const before = ctx.nodes.length;
    ctx.currentTime = 1;
    vi.advanceTimersByTime(300);
    const drops = sources(ctx).filter((s) => !s.loop && ctx.nodes.indexOf(s) >= before);
    expect(drops.length).toBeGreaterThan(0);
    const drop = drops[0];
    const chainNodes = ctx.nodes.slice(ctx.nodes.indexOf(drop), ctx.nodes.indexOf(drop) + 4);
    expect(chainNodes.every((n) => n.outputs.length === 1)).toBe(true);
    drop.onended?.();
    expect(chainNodes.every((n) => n.outputs.length === 0)).toBe(true);
  });

  it('every channel builds its own graph and all six can play together', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5, waves: 0.5, wind: 0.5, fire: 0.5, brown: 0.5, white: 0.5 }));
    expect(channelGains(ctx)).toHaveLength(6);
    for (const g of channelGains(ctx)) expect(lastTarget(g.gain)?.[1]).toBeGreaterThan(0);
  });

  it('calibrated levels stay comfortable: louder sliders are louder, and nothing exceeds unity', () => {
    for (const id of SOUND_IDS) {
      const lo = channelLevel(mixWith({ [id]: 0.3 }), id);
      const hi = channelLevel(mixWith({ [id]: 0.9 }), id);
      expect(hi).toBeGreaterThan(lo);
      expect(channelLevel(mixWith({ [id]: 1 }, 1), id)).toBeLessThanOrEqual(1);
    }
  });

  it('schedules rain drops ahead while rain is on, and stops when it is off', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5 }));
    const count = ctx.nodes.length;
    ctx.currentTime = 1;
    vi.advanceTimersByTime(1000);
    const afterOn = ctx.nodes.length;
    expect(afterOn).toBeGreaterThan(count);

    e.setMix(mixWith({}));
    ctx.currentTime = 3;
    vi.advanceTimersByTime(2000);
    expect(ctx.nodes.length).toBe(afterOn);
  });

  it('pauseAll fades the master to 0 without suspending the shared context, and stops scheduling', () => {
    const e = engine();
    e.setMix(mixWith({ fire: 0.5 }));
    e.pauseAll();
    expect(lastTarget(master(ctx).gain)?.[1]).toBe(0);
    expect(ctx.suspend).not.toHaveBeenCalled();
    expect(e.isRunning()).toBe(false);

    const count = ctx.nodes.length;
    ctx.currentTime = 2;
    vi.advanceTimersByTime(2000);
    expect(ctx.nodes.length).toBe(count);

    // After the fade, everything is torn down.
    expect(loops(ctx).every((s) => s.stopped)).toBe(true);
    expect(channelGains(ctx)).toHaveLength(0);

    e.resume();
    expect(lastTarget(master(ctx).gain)?.[1]).toBeGreaterThan(0);
    expect(e.isRunning()).toBe(true);
    // Rebuilt: a fresh fire graph, fading in.
    expect(channelGains(ctx)).toHaveLength(1);
    expect(lastTarget(channelGains(ctx)[0].gain)?.[1]).toBeCloseTo(channelLevel(mixWith({ fire: 0.5 }), 'fire'));
    const rebuilt = ctx.nodes.length;
    expect(rebuilt).toBeGreaterThan(count);
    ctx.currentTime = 4;
    vi.advanceTimersByTime(2000);
    expect(ctx.nodes.length).toBeGreaterThan(rebuilt);
  });

  it('a quick resume after Pause all keeps the graph (no teardown, no rebuild)', () => {
    const e = engine();
    e.setMix(mixWith({ waves: 0.5 }));
    const count = ctx.nodes.length;
    e.pauseAll();
    vi.advanceTimersByTime(400);
    e.resume();
    vi.advanceTimersByTime(5000);
    expect(ctx.nodes.length).toBe(count);
    expect(loops(ctx).every((s) => !s.stopped)).toBe(true);
  });

  it('a mix change while paused stays silent, builds nothing, and plays on resume', () => {
    const e = engine();
    e.pauseAll();
    e.setMix(mixWith({ waves: 0.5 }));
    expect(lastTarget(master(ctx).gain)?.[1] ?? master(ctx).gain.value).toBe(0);
    expect(e.isRunning()).toBe(false);
    expect(channelGains(ctx)).toHaveLength(0);
    e.resume();
    expect(channelGains(ctx)).toHaveLength(1);
    expect(e.isRunning()).toBe(true);
  });

  it('dispose stops every source and the scheduler', () => {
    const e = engine();
    e.setMix(mixWith({ rain: 0.5, wind: 0.5 }));
    e.dispose();
    expect(loops(ctx).every((s) => s.stopped && s.outputs.length === 0)).toBe(true);
    const count = ctx.nodes.length;
    ctx.currentTime = 5;
    vi.advanceTimersByTime(3000);
    expect(ctx.nodes.length).toBe(count);
    expect(e.isRunning()).toBe(false);
  });
});
