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

/** Plays the end-of-session sound, synthesized in code. */
export function playChime(kind: Settings['chime'], volume: number): void {
  if (kind === 'off' || volume <= 0) return;
  const ac = getCtx();
  if (!ac) return;
  const out = ac.createGain();
  out.gain.value = Math.min(1, Math.max(0, volume));
  out.connect(ac.destination);
  const t = ac.currentTime + 0.02;

  if (kind === 'bell') {
    // Two bell strikes: a fundamental plus inharmonic partials, long decay.
    for (const start of [t, t + 0.9]) {
      tone(ac, out, 659, start, 2.2, 'sine', 0.5);
      tone(ac, out, 659 * 2.76, start, 1.2, 'sine', 0.15);
      tone(ac, out, 659 * 5.4, start, 0.6, 'sine', 0.06);
    }
  } else if (kind === 'soft') {
    // Gentle rising major third, slow attack.
    tone(ac, out, 523, t, 1.4, 'sine', 0.35, 0.12);
    tone(ac, out, 659, t + 0.45, 1.8, 'sine', 0.35, 0.12);
  } else {
    // Digital: three short square beeps.
    for (let i = 0; i < 3; i++) tone(ac, out, 1046, t + i * 0.22, 0.12, 'square', 0.12);
  }
}
