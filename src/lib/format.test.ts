import { describe, expect, it } from 'vitest';
import { relativeDay } from './format';

describe('relativeDay', () => {
  const day = (k: string) => relativeDay(k, '2026-12-22'); // a Tuesday
  it('names the days around today', () => {
    expect([day('2026-12-21'), day('2026-12-22'), day('2026-12-23')]).toEqual(['Yesterday', 'Today', 'Tomorrow']);
  });
  it('uses the weekday for the rest of the coming week', () => {
    expect(day('2026-12-24')).toBe('Thursday');
    expect(day('2026-12-28')).toBe('Monday');
  });
  it('uses the date beyond that, with the year when it differs', () => {
    expect(day('2026-12-29')).toBe('Dec 29');
    expect(day('2026-12-18')).toBe('Dec 18');
    expect(day('2027-01-05')).toBe('Jan 5, 2027');
  });
});
