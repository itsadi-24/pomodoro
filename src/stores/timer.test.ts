import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SessionRecord } from '@/lib/types';
import { dayKey } from '@/lib/days';

vi.mock('@/lib/db', () => ({ addSession: vi.fn(async () => {}) }));

import { addSession } from '@/lib/db';
import { useTimer } from './timer';
import { useSettings, DEFAULT_SETTINGS } from './settings';

const T0 = new Date(2026, 11, 21, 9, 0, 0).getTime();
const sec = (n: number) => n * 1000;
const recorded = () => vi.mocked(addSession).mock.calls.map((c) => c[0] as SessionRecord);
const t = () => useTimer.getState();

beforeEach(() => {
  vi.mocked(addSession).mockClear();
  useSettings.getState().replaceAll({ ...DEFAULT_SETTINGS });
  useTimer.getState().hardReset(T0);
});

describe('timer store', () => {
  it('completes at endsAt with one record and moves to short break, idle', () => {
    t().start(T0);
    expect(t().status).toBe('running');
    t().tick(T0 + sec(1500));
    const recs = recorded();
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({
      mode: 'focus',
      completed: true,
      plannedSec: 1500,
      focusedSec: 1500,
      startedAt: T0,
      endedAt: T0 + sec(1500),
    });
    expect(typeof recs[0].id).toBe('string');
    expect(t().mode).toBe('short');
    expect(t().status).toBe('idle');
    expect(t().plannedSec).toBe(300);
    expect(t().todayCounts.focus).toBe(1);
  });

  it('auto-starts the break when autoStartBreaks is on', () => {
    useSettings.getState().set('autoStartBreaks', true);
    t().start(T0);
    t().tick(T0 + sec(1500));
    expect(t().mode).toBe('short');
    expect(t().status).toBe('running');
  });

  it('a late-detected completion anchors the auto-started next session at endsAt', () => {
    useSettings.getState().set('autoStartBreaks', true);
    t().start(T0);
    const endsAt = T0 + sec(1500);
    t().tick(endsAt + sec(30));
    expect(t().status).toBe('running');
    expect(t().startedAt).toBe(endsAt);
    expect(t().endsAt).toBe(endsAt + sec(300));
  });

  it('a completion detected after the whole next session would have passed auto-starts from now', () => {
    useSettings.getState().set('autoStartBreaks', true);
    t().start(T0);
    const late = T0 + sec(1500) + sec(400);
    t().tick(late);
    expect(t().startedAt).toBe(late);
    expect(t().endsAt).toBe(late + sec(300));
  });

  it('does not complete before endsAt', () => {
    t().start(T0);
    t().tick(T0 + sec(1499));
    expect(recorded()).toHaveLength(0);
    expect(t().status).toBe('running');
  });

  it('calls onComplete with finished and next mode', () => {
    const cb = vi.fn();
    useTimer.setState({ onComplete: cb });
    t().start(T0);
    t().tick(T0 + sec(1500));
    expect(cb).toHaveBeenCalledWith('focus', 'short');
  });

  it('excludes paused time from focusedSec', () => {
    t().start(T0);
    t().pause(T0 + sec(100));
    expect(t().status).toBe('paused');
    t().start(T0 + sec(110));
    t().reset(T0 + sec(210));
    const recs = recorded();
    expect(recs).toHaveLength(1);
    expect(recs[0].focusedSec).toBe(200);
    expect(recs[0].completed).toBe(false);
  });

  it('completion after a pause ends 10 s later but focusedSec = plannedSec', () => {
    t().start(T0);
    t().pause(T0 + sec(100));
    t().start(T0 + sec(110));
    t().tick(T0 + sec(1509));
    expect(recorded()).toHaveLength(0);
    t().tick(T0 + sec(1510));
    expect(recorded()[0]).toMatchObject({ completed: true, focusedSec: 1500, endedAt: T0 + sec(1510) });
  });

  it('reset after 30 s records nothing', () => {
    t().start(T0);
    t().reset(T0 + sec(30));
    expect(recorded()).toHaveLength(0);
    expect(t().status).toBe('idle');
  });

  it('reset after 120 s records an uncompleted session, keeps mode, goes idle', () => {
    t().start(T0);
    t().reset(T0 + sec(120));
    expect(recorded()).toHaveLength(1);
    expect(recorded()[0]).toMatchObject({ mode: 'focus', completed: false, focusedSec: 120, endedAt: T0 + sec(120) });
    expect(t().mode).toBe('focus');
    expect(t().status).toBe('idle');
    expect(t().plannedSec).toBe(1500);
    expect(t().todayCounts.focus).toBe(0);
  });

  it('skip after 120 s records an uncompleted session and advances mode', () => {
    t().start(T0);
    t().skip(T0 + sec(120));
    expect(recorded()).toHaveLength(1);
    expect(recorded()[0]).toMatchObject({ mode: 'focus', completed: false, focusedSec: 120 });
    expect(t().mode).toBe('short');
    expect(t().status).toBe('idle');
    expect(t().todayCounts.focus).toBe(0);
  });

  it('skip cycles focus -> short -> long -> focus', () => {
    expect(t().mode).toBe('focus');
    t().skip(T0);
    expect(t().mode).toBe('short');
    expect(t().plannedSec).toBe(300);
    t().skip(T0);
    expect(t().mode).toBe('long');
    expect(t().plannedSec).toBe(900);
    t().skip(T0);
    expect(t().mode).toBe('focus');
    expect(t().plannedSec).toBe(1500);
  });

  it('catchUp records a completion at endsAt for a session that ended while away', () => {
    const endsAt = T0 + sec(1500);
    useTimer.setState({
      mode: 'focus',
      status: 'running',
      plannedSec: 1500,
      startedAt: T0,
      segmentStart: T0,
      endsAt,
      focusedSecBeforePause: 0,
      remainingAtPause: 0,
    });
    t().catchUp(endsAt + sec(600));
    expect(recorded()).toHaveLength(1);
    expect(recorded()[0]).toMatchObject({ completed: true, endedAt: endsAt, focusedSec: 1500 });
    expect(t().mode).toBe('short');
  });

  it('resets todayCounts when the day changes', () => {
    useTimer.setState({ todayCounts: { day: '2026-12-20', focus: 5, short: 3, long: 1 } });
    t().tick(T0);
    expect(t().todayCounts).toEqual({ day: dayKey(T0), focus: 0, short: 0, long: 0 });
  });

  it('long break after longEvery completed focus sessions', () => {
    useTimer.setState({ todayCounts: { day: dayKey(T0), focus: 3, short: 3, long: 0 } });
    t().start(T0);
    t().tick(T0 + sec(1500));
    expect(t().todayCounts.focus).toBe(4);
    expect(t().mode).toBe('long');
  });

  it('changing durations while running keeps plannedSec', () => {
    t().start(T0);
    useSettings.getState().set('durations', { focus: 50, short: 5, long: 15 });
    expect(t().plannedSec).toBe(1500);
  });

  it('while idle, setMode re-reads durations', () => {
    useSettings.getState().set('durations', { focus: 25, short: 7, long: 20 });
    t().setMode('short', T0);
    expect(t().plannedSec).toBe(420);
    t().setMode('long', T0);
    expect(t().plannedSec).toBe(1200);
  });

  it('setMode while running ends the session (recorded if >= 60 s)', () => {
    t().start(T0);
    t().setMode('long', T0 + sec(90));
    expect(recorded()).toHaveLength(1);
    expect(recorded()[0]).toMatchObject({ mode: 'focus', completed: false, focusedSec: 90 });
    expect(t().mode).toBe('long');
    expect(t().status).toBe('idle');
  });

  it('uses a deterministic session id so a second tab dedupes', () => {
    t().start(T0);
    const persisted = { ...t() };
    t().tick(T0 + sec(1500));
    useTimer.setState(persisted);
    t().tick(T0 + sec(1500));
    const ids = recorded().map((r) => r.id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(`focus-${T0}`);
    expect(ids[1]).toBe(ids[0]);
  });

  it('keeps the original startedAt in the id after a pause/resume', () => {
    t().start(T0);
    t().pause(T0 + sec(100));
    t().start(T0 + sec(200));
    t().tick(T0 + sec(200) + sec(1400));
    expect(recorded()[0].id).toBe(`focus-${T0}`);
  });

  it('skipping a focus right after a long break goes to a short break', () => {
    useSettings.getState().set('longEvery', 2);
    let now = T0;
    for (let i = 0; i < 2; i++) {
      t().setMode('focus', now);
      t().start(now);
      now += sec(1500);
      t().tick(now); // focus done
      if (i === 0) {
        expect(t().mode).toBe('short');
      }
    }
    expect(t().mode).toBe('long');
    t().start(now);
    now += sec(900);
    t().tick(now); // long break done
    expect(t().mode).toBe('focus');
    t().skip(now); // skip focus without completing
    expect(t().mode).toBe('short');
  });

  it('recountToday rebuilds today counts from stored sessions', () => {
    const mk = (mode: SessionRecord['mode'], startedAt: number, completed = true): SessionRecord => ({
      id: `${mode}-${startedAt}`, mode, startedAt, endedAt: startedAt + 1, plannedSec: 1, focusedSec: 1, completed,
    });
    t().recountToday(
      [mk('focus', T0), mk('focus', T0 + 1), mk('short', T0 + 2), mk('focus', T0 + 3, false), mk('focus', T0 - 86_400_000)],
      T0,
    );
    expect(t().todayCounts).toMatchObject({ focus: 2, short: 1, long: 0 });
  });
});

describe('task link', () => {
  it('credits a completed focus session to the current task', () => {
    t().setTask('t1');
    t().start(T0);
    t().tick(T0 + sec(1500));
    expect(recorded()[0].taskId).toBe('t1');
  });

  it('credits a skipped focus session (>= 60 s) to the current task', () => {
    t().setTask('t1');
    t().start(T0);
    t().skip(T0 + sec(90));
    expect(recorded()[0]).toMatchObject({ completed: false, taskId: 't1' });
  });

  it('never gives break sessions a taskId', () => {
    t().setTask('t1');
    t().setMode('short', T0);
    t().start(T0);
    t().tick(T0 + sec(300));
    expect(recorded()[0].mode).toBe('short');
    expect(recorded()[0].taskId).toBeUndefined();
  });

  it('omits taskId when no task is selected', () => {
    t().start(T0);
    t().tick(T0 + sec(1500));
    expect('taskId' in recorded()[0]).toBe(false);
  });

  it('hardReset clears the current task and it is persisted', () => {
    t().setTask('t1');
    expect(JSON.parse(localStorage.getItem('pomodoro-timer')!).state.currentTaskId).toBe('t1');
    t().hardReset(T0);
    expect(t().currentTaskId).toBeNull();
  });
});
