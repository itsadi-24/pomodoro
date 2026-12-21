import { describe, it, expect } from 'vitest';
import { dayCounts, currentStreak, bestStreak } from './streak';
import { addDays } from './days';
import type { DayStats } from './stats';

const day = (key: string, focusSessions = 1, focusSec = 1500): DayStats => ({
  key, focusSec, stoppedFocusSec: 0, focusSessions, shortBreaks: 0, longBreaks: 0,
});
const mk = (keys: string[]) => new Map(keys.map((k) => [k, day(k)]));
const TODAY = '2026-06-10';

describe('dayCounts', () => {
  it('needs a completed focus or 900s', () => {
    expect(dayCounts(undefined)).toBe(false);
    expect(dayCounts(day('x', 0, 900))).toBe(true);
    expect(dayCounts(day('x', 0, 899))).toBe(false);
    expect(dayCounts(day('x', 1, 60))).toBe(true);
  });
});

describe('currentStreak', () => {
  it('counts today and previous days', () => {
    expect(currentStreak(mk([TODAY, addDays(TODAY, -1), addDays(TODAY, -2)]), TODAY)).toBe(3);
  });
  it('today empty does not break', () => {
    expect(currentStreak(mk([addDays(TODAY, -1), addDays(TODAY, -2)]), TODAY)).toBe(2);
  });
  it('gap resets', () => {
    expect(currentStreak(mk([TODAY, addDays(TODAY, -2)]), TODAY)).toBe(1);
    expect(currentStreak(mk([addDays(TODAY, -2)]), TODAY)).toBe(0);
  });
});

describe('bestStreak', () => {
  it('finds longest run', () => {
    const keys = ['2026-05-01', '2026-05-02', '2026-05-04', '2026-05-05', '2026-05-06', '2026-05-08'];
    expect(bestStreak(mk(keys))).toBe(3);
    expect(bestStreak(new Map())).toBe(0);
  });
});

describe('streakAcrossDst', () => {
  it('stays unbroken across EU and US DST changes', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(currentStreak(mk(['2026-03-28', '2026-03-29', '2026-03-30']), '2026-03-30')).toBe(3);
    expect(currentStreak(mk(['2026-03-07', '2026-03-08', '2026-03-09']), '2026-03-09')).toBe(3);
    expect(bestStreak(mk(['2026-03-28', '2026-03-29', '2026-03-30']))).toBe(3);
  });
});
