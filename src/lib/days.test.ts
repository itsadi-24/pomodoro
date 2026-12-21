import { describe, it, expect } from 'vitest';
import { dayKey, addDays, monthGrid } from './days';

describe('dayKey/addDays', () => {
  it('formats local day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
  });
  it('adds days across month/year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('monthGrid', () => {
  it('Dec 2026 starts Monday 2026-11-30', () => {
    const g = monthGrid(2026, 11);
    expect(g[0][0]).toBe('2026-11-30');
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g.flat()).toContain('2026-12-31');
  });
});
