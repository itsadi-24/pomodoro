import { describe, it, expect } from 'vitest';
import { nextMode, remainingSec, formatClock } from './timer';

describe('nextMode', () => {
  it('goes to long break after longEvery focus sessions', () => {
    expect(nextMode('focus', 4, 4)).toBe('long');
    expect(nextMode('focus', 3, 4)).toBe('short');
  });
  it('returns to focus after breaks', () => {
    expect(nextMode('short', 1, 4)).toBe('focus');
    expect(nextMode('long', 4, 4)).toBe('focus');
  });
});

describe('remainingSec', () => {
  it('running counts down to endsAt', () => {
    const now = 1_000_000;
    expect(remainingSec({ status: 'running', endsAt: now + 90_000, remainingAtPause: 0, plannedSec: 1500 }, now)).toBe(90);
  });
  it('paused uses remainingAtPause', () => {
    expect(remainingSec({ status: 'paused', endsAt: null, remainingAtPause: 42, plannedSec: 1500 }, 5)).toBe(42);
  });
  it('idle uses plannedSec', () => {
    expect(remainingSec({ status: 'idle', endsAt: null, remainingAtPause: 0, plannedSec: 1500 }, 5)).toBe(1500);
  });
  it('never negative and rounds up', () => {
    const now = 1_000_000;
    expect(remainingSec({ status: 'running', endsAt: now - 5000, remainingAtPause: 0, plannedSec: 1500 }, now)).toBe(0);
    expect(remainingSec({ status: 'running', endsAt: now + 1500, remainingAtPause: 0, plannedSec: 1500 }, now)).toBe(2);
  });
});

describe('formatClock', () => {
  it('formats mm:ss', () => {
    expect(formatClock(1502)).toBe('25:02');
    expect(formatClock(59)).toBe('00:59');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(3600)).toBe('60:00');
  });
});
