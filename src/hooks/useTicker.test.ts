import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTimer } from '@/stores/timer';
import { remainingSec } from '@/lib/timer';
import { useTicker } from './useTicker';

describe('useTicker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useTimer.getState().hardReset(Date.now());
  });
  afterEach(() => {
    useTimer.getState().hardReset(Date.now());
    vi.useRealTimers();
  });

  it('ticks down continuously while running in the active tab and handles pause/resume cleanly', () => {
    const { result } = renderHook(() => useTicker());
    expect(remainingSec(useTimer.getState(), result.current)).toBe(1500);

    act(() => useTimer.getState().start(Date.now()));
    act(() => vi.advanceTimersByTime(3000));
    expect(remainingSec(useTimer.getState(), result.current)).toBe(1497);
    expect(document.title).toBe('24:57 · Focus');

    act(() => useTimer.getState().pause(Date.now()));
    act(() => vi.advanceTimersByTime(5000));
    expect(remainingSec(useTimer.getState(), result.current)).toBe(1497);

    act(() => useTimer.getState().start(Date.now()));
    act(() => vi.advanceTimersByTime(2000));
    expect(remainingSec(useTimer.getState(), result.current)).toBe(1495);
    expect(document.title).toBe('24:55 · Focus');
  });
});
