import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useFocusMode, FOCUS_IDLE_MS } from './useFocusMode';

const fire = (type: string) => act(() => void window.dispatchEvent(new Event(type)));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useFocusMode', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('hides 4000 ms after activation with no input', () => {
    expect(FOCUS_IDLE_MS).toBe(4000);
    const { result } = renderHook(() => useFocusMode(true));
    expect(result.current).toBe(false);
    wait(3999);
    expect(result.current).toBe(false);
    wait(1);
    expect(result.current).toBe(true);
  });

  it.each(['pointermove', 'keydown', 'pointerdown', 'touchstart', 'focusin'])('%s reveals and restarts the 4 s', (type) => {
    const { result } = renderHook(() => useFocusMode(true));
    wait(4000);
    expect(result.current).toBe(true);
    fire(type);
    expect(result.current).toBe(false);
    wait(3000);
    fire(type);
    wait(3999);
    expect(result.current).toBe(false);
    wait(1);
    expect(result.current).toBe(true);
  });

  it('never hides while inactive', () => {
    const { result } = renderHook(() => useFocusMode(false));
    wait(20_000);
    expect(result.current).toBe(false);
  });

  it('reveals at once when deactivated, and restarts the 4 s when reactivated', () => {
    const { result, rerender } = renderHook(({ active }) => useFocusMode(active), { initialProps: { active: true } });
    wait(4000);
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
    rerender({ active: true });
    expect(result.current).toBe(false);
    wait(3999);
    expect(result.current).toBe(false);
    wait(1);
    expect(result.current).toBe(true);
  });
});
