import { describe, expect, it } from 'vitest';
import { arcPath, ringFills } from './ring';

describe('ringFills', () => {
  it('fills finished sessions and part of the current one', () => {
    expect(ringFills('focus', 2, 4, 0.25)).toEqual([1, 1, 0.25, 0]);
    expect(ringFills('focus', 0, 4, 0)).toEqual([0, 0, 0, 0]);
  });
  it('starts a new cycle after a full one', () => {
    expect(ringFills('focus', 4, 4, 0.5)).toEqual([0.5, 0, 0, 0]);
    expect(ringFills('focus', 5, 4, 0.5)).toEqual([1, 0.5, 0, 0]);
  });
  it('keeps finished sessions lit on breaks, ignoring the break progress', () => {
    expect(ringFills('short', 1, 4, 0.9)).toEqual([1, 0, 0, 0]);
    expect(ringFills('long', 4, 4, 0.9)).toEqual([1, 1, 1, 1]);
    expect(ringFills('short', 0, 4, 0.9)).toEqual([0, 0, 0, 0]);
  });
  it('follows the cycle length', () => {
    expect(ringFills('focus', 1, 2, 0.5)).toEqual([1, 0.5]);
    expect(ringFills('focus', 9, 10, 1)).toEqual(Array(10).fill(1));
  });
});

describe('arcPath', () => {
  it('draws from the top, clockwise, with a gap at each end', () => {
    const [x1, y1, x2, y2] = arcPath(0, 4, 95).match(/-?\d+\.?\d*/g)!.map(Number).filter((_, i) => [0, 1, 7, 8].includes(i));
    expect(x1).toBeGreaterThan(100);
    expect(y1).toBeLessThan(10);
    expect(x2).toBeGreaterThan(190);
    expect(y2).toBeLessThan(100);
  });
  it('uses the large-arc flag only past half a turn', () => {
    expect(arcPath(0, 2, 95)).toContain(' 0 0 1 ');
    expect(arcPath(0, 1, 95)).toContain(' 0 1 1 ');
  });
});
