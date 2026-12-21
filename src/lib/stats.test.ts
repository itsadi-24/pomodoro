import { describe, it, expect } from 'vitest';
import { statsByDay, summarize } from './stats';
import { dayKey } from './days';
import type { SessionRecord } from './types';

const t = (d: number, h: number, m: number) => new Date(2026, 5, d, h, m).getTime();
const rec = (p: Partial<SessionRecord>): SessionRecord => ({
  id: Math.random().toString(), mode: 'focus', startedAt: t(1, 10, 0), endedAt: t(1, 10, 25),
  plannedSec: 1500, focusedSec: 1500, completed: true, ...p,
});

describe('statsByDay', () => {
  it('bucketsByStartDay', () => {
    const s = rec({ startedAt: t(1, 23, 50), endedAt: t(2, 0, 15), focusedSec: 1500 });
    const m = statsByDay([s]);
    expect(m.get(dayKey(t(1, 23, 50)))?.focusSec).toBe(1500);
    expect(m.has(dayKey(t(2, 0, 15)))).toBe(false);
  });
  it('counts completed vs stopped focus and breaks', () => {
    const m = statsByDay([
      rec({}),
      rec({ completed: false, focusedSec: 300 }),
      rec({ mode: 'short', focusedSec: 0 }),
      rec({ mode: 'long', focusedSec: 0 }),
      rec({ mode: 'short', completed: false, focusedSec: 0 }),
    ]);
    const d = m.get('2026-06-01')!;
    expect(d.focusSessions).toBe(1);
    expect(d.focusSec).toBe(1800);
    expect(d.stoppedFocusSec).toBe(300);
    expect(d.shortBreaks).toBe(1);
    expect(d.longBreaks).toBe(1);
  });
});

describe('summarize', () => {
  it('totals, average and best day', () => {
    const m = statsByDay([rec({}), rec({ startedAt: t(2, 9, 0), focusedSec: 600 })]);
    const s = summarize(m, ['2026-06-01', '2026-06-02', '2026-06-03']);
    expect(s.days).toBe(3);
    expect(s.focusSec).toBe(2100);
    expect(s.avgFocusSec).toBe(700);
    expect(s.bestDay).toBe('2026-06-01');
    expect(s.focusSessions).toBe(2);
  });
  it('empty', () => {
    const s = summarize(new Map(), []);
    expect(s.avgFocusSec).toBe(0);
    expect(s.bestDay).toBeNull();
  });
});
