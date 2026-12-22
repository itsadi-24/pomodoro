import type { Settings } from '@/stores/settings';

type Ctor = typeof AudioContext;

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const C: Ctor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
  if (!C) return null;
  ctx ??= new C();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/**
 * The app's one AudioContext (the chime and background sounds share it), created on first use.
 * Call it from a user gesture the first time, or the browser keeps it suspended. Null where Web
 * Audio is missing (and on the server).
 */
export function getAudioContext(): AudioContext | null {
  return getCtx();
}

const unlockListeners = new Set<() => void>();

/** Runs `fn` on every unlockAudio() call (i.e. during a user gesture). Returns an unsubscribe. */
export function onAudioUnlock(fn: () => void): () => void {
  unlockListeners.add(fn);
  return () => {
    unlockListeners.delete(fn);
  };
}

/** Call from a user gesture (Start, Space...) so Safari lets the chime and sounds play later. */
export function unlockAudio(): void {
  getCtx();
  for (const fn of unlockListeners) fn();
}

/** One enveloped oscillator note. */
function tone(
  ac: AudioContext,
  out: AudioNode,
  freq: number,
  at: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  attack = 0.005,
) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

/** Target duration (seconds) for every notification chime. */
export const CHIME_DURATION_SEC = 4;

/** Plays the notification sound (~4 s), synthesized in code. */
export function playChime(kind: Settings['chime'], volume: number): void {
  if (kind === 'off' || volume <= 0) return;
  const ac = getCtx();
  if (!ac) return;
  const out = ac.createGain();
  out.gain.value = Math.min(1, Math.max(0, volume));
  out.connect(ac.destination);
  const t = ac.currentTime + 0.02;

  if (kind === 'bell') {
    // Three warm bell strikes decaying smoothly over 4 s.
    for (const offset of [0, 1.3, 2.6]) {
      const start = t + offset;
      const tail = CHIME_DURATION_SEC - offset;
      tone(ac, out, 659, start, tail, 'sine', 0.48);
      tone(ac, out, 659 * 2.76, start, Math.min(1.2, tail * 0.7), 'sine', 0.14);
      tone(ac, out, 659 * 5.4, start, Math.min(0.6, tail * 0.4), 'sine', 0.05);
    }
  } else if (kind === 'soft') {
    // Gentle rising & settling chord tones across 4 s.
    const notes: [number, number, number][] = [
      [523, 0, 1.8],
      [659, 0.95, 1.8],
      [784, 1.9, 1.8],
      [659, 2.75, 1.25],
    ];
    for (const [freq, offset, dur] of notes) {
      tone(ac, out, freq, t + offset, dur, 'sine', 0.32, 0.14);
    }
  } else {
    // Digital: four calm double-beeps spanning 4 s.
    for (let group = 0; group < 4; group++) {
      const base = t + group * 1.0;
      tone(ac, out, 1046, base, 0.12, 'square', 0.11);
      tone(ac, out, 1046, base + 0.22, 0.12, 'square', 0.11);
    }
    // Gentle closing chirp so the full pattern spans ~4 s.
    tone(ac, out, 1318, t + 3.7, 0.3, 'square', 0.08);
  }
}
