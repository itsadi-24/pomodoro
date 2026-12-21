import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Task } from '@/lib/types';
import { useToasts, sessionToast, TOAST_MS } from './toasts';

const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Ch.4',
  estimate: 4,
  done: false,
  doneAt: null,
  createdAt: 0,
  order: 0,
  ...over,
});

describe('sessionToast', () => {
  it('names the task after a focus session', () => {
    const t = sessionToast('focus', 'short', { minutes: 25, task: task(), taskCount: 2 });
    expect(t.text).toBe('Nice work — 25 min on Ch.4. Short break next.');
    expect(t.action).toBeUndefined();
  });

  it('says "of focus" with no task, and names a long break', () => {
    expect(sessionToast('focus', 'short', { minutes: 25, task: null, taskCount: 0 }).text).toBe(
      'Nice work — 25 min of focus. Short break next.',
    );
    expect(sessionToast('focus', 'long', { minutes: 50, task: null, taskCount: 0 }).text).toBe(
      'Nice work — 50 min of focus. Long break next.',
    );
  });

  it('after a break', () => {
    expect(sessionToast('short', 'focus', { minutes: 5, task: null, taskCount: 0 }).text).toBe(
      "Break's over — ready when you are.",
    );
    expect(sessionToast('long', 'focus', { minutes: 15, task: task(), taskCount: 4 }).text).toBe(
      "Break's over — ready when you are.",
    );
  });

  it('offers "Mark done" when the session brings the task to its estimate', () => {
    const t = sessionToast('focus', 'short', { minutes: 25, task: task({ estimate: 4 }), taskCount: 4 });
    expect(t.action?.label).toBe("Mark 'Ch.4' done");
  });

  it('shortens a long title in the action label to 24 characters plus …', () => {
    const title = 'Write the quarterly report for the whole team';
    const t = sessionToast('focus', 'short', { minutes: 25, task: task({ title, estimate: 4 }), taskCount: 4 });
    expect(t.action?.label).toBe(`Mark '${title.slice(0, 24)}…' done`);
    const exact = 'x'.repeat(24);
    expect(sessionToast('focus', 'short', { minutes: 25, task: task({ title: exact, estimate: 4 }), taskCount: 4 }).action?.label).toBe(
      `Mark '${exact}' done`,
    );
  });

  it('offers no action without an estimate or below/past it', () => {
    expect(sessionToast('focus', 'short', { minutes: 25, task: task({ estimate: null }), taskCount: 4 }).action).toBeUndefined();
    expect(sessionToast('focus', 'short', { minutes: 25, task: task({ estimate: 4 }), taskCount: 3 }).action).toBeUndefined();
    expect(sessionToast('focus', 'short', { minutes: 25, task: task({ estimate: 4 }), taskCount: 5 }).action).toBeUndefined();
  });
});

describe('useToasts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToasts.getState().dismiss();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('show replaces the current toast', () => {
    useToasts.getState().show({ text: 'first' });
    const first = useToasts.getState().current;
    useToasts.getState().show({ text: 'second' });
    const second = useToasts.getState().current;
    expect(second?.text).toBe('second');
    expect(second?.id).not.toBe(first?.id);
  });

  it('auto-dismisses at 6000 ms, timed from the newest toast', () => {
    expect(TOAST_MS).toBe(6000);
    useToasts.getState().show({ text: 'first' });
    vi.advanceTimersByTime(4000);
    useToasts.getState().show({ text: 'second' });
    vi.advanceTimersByTime(5999);
    expect(useToasts.getState().current?.text).toBe('second');
    vi.advanceTimersByTime(1);
    expect(useToasts.getState().current).toBeNull();
  });

  it('dismiss clears it', () => {
    useToasts.getState().show({ text: 'x' });
    useToasts.getState().dismiss();
    expect(useToasts.getState().current).toBeNull();
  });
});
