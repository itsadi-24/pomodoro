import { describe, expect, it } from 'vitest';
import { byTask, focusByHour, heatLevel, taskSessionCounts, yearGrid } from './insights';
import { dayKey } from './days';
import type { SessionRecord, Task } from './types';

const at = (y: number, m: number, d: number, h: number, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

let n = 0;
const sess = (over: Partial<SessionRecord>): SessionRecord => ({
  id: `s${n++}`,
  mode: 'focus',
  startedAt: at(2026, 12, 21, 9),
  endedAt: at(2026, 12, 21, 9, 25),
  plannedSec: 1500,
  focusedSec: 1500,
  completed: true,
  ...over,
});
const task = (id: string, title: string): Task => ({
  id, title, estimate: null, done: false, doneAt: null, createdAt: 0, order: 0,
});

const KEYS = new Set(['2026-12-21']);

describe('focusByHour', () => {
  it('splits a session across hours proportionally', () => {
    const r = focusByHour(
      [sess({ startedAt: at(2026, 12, 21, 9, 40), endedAt: at(2026, 12, 21, 10, 20), focusedSec: 2400 })],
      KEYS,
    );
    expect(r).toHaveLength(24);
    expect(r[9]).toBeCloseTo(20);
    expect(r[10]).toBeCloseTo(20);
    expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(40);
  });

  it('scales to focusedSec when paused time lengthened wall time', () => {
    const r = focusByHour(
      [sess({ startedAt: at(2026, 12, 21, 9, 30), endedAt: at(2026, 12, 21, 10, 30), focusedSec: 1800, completed: false })],
      KEYS,
    );
    expect(r[9]).toBeCloseTo(15);
    expect(r[10]).toBeCloseTo(15);
  });

  it('ignores breaks and days outside keys', () => {
    const r = focusByHour(
      [
        sess({ mode: 'short' }),
        sess({ startedAt: at(2026, 12, 20, 9), endedAt: at(2026, 12, 20, 9, 25) }),
      ],
      KEYS,
    );
    expect(r.every((x) => x === 0)).toBe(true);
  });

  it('puts a zero-length session in its start hour', () => {
    const t = at(2026, 12, 21, 14, 5);
    const r = focusByHour([sess({ startedAt: t, endedAt: t, focusedSec: 300 })], KEYS);
    expect(r[14]).toBeCloseTo(5);
  });

  it('counts the after-midnight part of a session in hours 0+', () => {
    const r = focusByHour(
      [sess({ startedAt: at(2026, 12, 21, 23, 40), endedAt: at(2026, 12, 22, 0, 20), focusedSec: 2400 })],
      KEYS,
    );
    expect(r[23]).toBeCloseTo(20);
    expect(r[0]).toBeCloseTo(20);
  });
});

describe('byTask', () => {
  const tasks = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => task(id, `Task ${id}`));
  it('keeps top 5, adds No task row, sorts desc', () => {
    const ss = tasks.map((t, i) => sess({ taskId: t.id, focusedSec: (i + 1) * 600 }));
    ss.push(sess({ focusedSec: 4200 }));
    const r = byTask(ss, KEYS, tasks);
    expect(r).toHaveLength(6);
    expect(r.map((x) => x.taskId)).toEqual([null, 'f', 'e', 'd', 'c', 'b']);
    expect(r[0]).toMatchObject({ title: 'No task', minutes: 70, sessions: 1 });
    expect(r.find((x) => x.taskId === 'a')).toBeUndefined();
  });

  it('labels deleted tasks, counts stopped minutes but not sessions, omits zero rows', () => {
    const r = byTask(
      [
        sess({ taskId: 'gone', focusedSec: 600 }),
        sess({ taskId: 'gone', focusedSec: 300, completed: false }),
        sess({ taskId: 'a', focusedSec: 0, completed: false }),
        sess({ mode: 'long', taskId: 'a' }),
      ],
      KEYS,
      tasks,
    );
    expect(r).toEqual([{ taskId: 'gone', title: 'Deleted task', minutes: 15, sessions: 1 }]);
  });
});

describe('taskSessionCounts', () => {
  it('counts only completed focus sessions with a taskId', () => {
    const m = taskSessionCounts([
      sess({ taskId: 'a' }),
      sess({ taskId: 'a' }),
      sess({ taskId: 'a', completed: false }),
      sess({ taskId: 'a', mode: 'short' }),
      sess({ taskId: 'b' }),
      sess({}),
    ]);
    expect(m.get('a')).toBe(2);
    expect(m.get('b')).toBe(1);
    expect(m.size).toBe(2);
  });
});

describe('yearGridEndsToday', () => {
  const flat = (g: ReturnType<typeof yearGrid>) => g.flat().map((c) => c.key);

  it('ends on the week containing a Monday today', () => {
    const g = yearGrid('2026-12-21');
    expect(g).toHaveLength(53);
    g.forEach((col) => expect(col).toHaveLength(7));
    const last = g[52];
    expect(last[0]).toEqual({ key: '2026-12-21', future: false });
    expect(last.slice(1).every((c) => c.future)).toBe(true);
    expect(g[0][0].key).toBe('2025-12-22');
    expect(new Date(2025, 11, 22).getDay()).toBe(1);
  });

  it('includes the leap day', () => {
    const g = yearGrid('2028-02-29');
    expect(flat(g)).toContain('2028-02-29');
    expect(g[52][1]).toEqual({ key: '2028-02-29', future: false });
    expect(g[52][2]).toEqual({ key: '2028-03-01', future: true });
    expect(g[52][0].key).toBe('2028-02-28');
  });

  it('spans the New Year', () => {
    const g = yearGrid('2027-01-01');
    const keys = flat(g);
    expect(keys).toContain('2026-12-31');
    expect(keys).toContain('2027-01-01');
    expect(g[52][0].key).toBe('2026-12-28');
    expect(g[52].find((c) => c.key === '2027-01-01')?.future).toBe(false);
    expect(g[52][4].future).toBe(false);
    expect(g[52][5].future).toBe(true);
    expect(g.flat().every((c) => dayKey(new Date(c.key + 'T12:00').getTime()) === c.key)).toBe(true);
  });
});

describe('heatLevel', () => {
  it('has the right boundaries', () => {
    expect(heatLevel(0, 120)).toBe(0);
    expect(heatLevel(29, 120)).toBe(1);
    expect(heatLevel(30, 120)).toBe(2);
    expect(heatLevel(59, 120)).toBe(2);
    expect(heatLevel(60, 120)).toBe(3);
    expect(heatLevel(119, 120)).toBe(3);
    expect(heatLevel(120, 120)).toBe(4);
  });
});
