import type { Mode } from './types';

export function nextMode(current: Mode, completedFocusToday: number, longEvery: number): Mode {
  if (current !== 'focus') return 'focus';
  return completedFocusToday > 0 && completedFocusToday % longEvery === 0 ? 'long' : 'short';
}

export function remainingSec(
  state: {
    status: 'idle' | 'running' | 'paused';
    endsAt: number | null;
    remainingAtPause: number;
    plannedSec: number;
  },
  now: number,
): number {
  if (state.status === 'running' && state.endsAt !== null) {
    return Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  }
  if (state.status === 'paused') return Math.max(0, state.remainingAtPause);
  return state.plannedSec;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
