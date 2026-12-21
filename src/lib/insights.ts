import { addDays, dayKey } from './days';
import type { SessionRecord, Task } from './types';

const HOUR_MS = 3_600_000;

/** Completed focus sessions per taskId (sessions without a task are ignored). */
export function taskSessionCounts(sessions: SessionRecord[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) {
    if (s.mode !== 'focus' || !s.completed || !s.taskId) continue;
    m.set(s.taskId, (m.get(s.taskId) ?? 0) + 1);
  }
  return m;
}

/**
 * Focused minutes per local hour (24 entries). Each focus session (completed or
 * stopped) whose start day is in `keys` has its focusedSec spread across
 * [startedAt, endedAt] in proportion to overlap with each local hour.
 */
export function focusByHour(sessions: SessionRecord[], keys: Set<string>): number[] {
  const out = new Array<number>(24).fill(0);
  for (const s of sessions) {
    if (s.mode !== 'focus' || s.focusedSec <= 0 || !keys.has(dayKey(s.startedAt))) continue;
    const minutes = s.focusedSec / 60;
    const wall = s.endedAt - s.startedAt;
    if (wall <= 0) {
      out[new Date(s.startedAt).getHours()] += minutes;
      continue;
    }
    let cursor = s.startedAt;
    while (cursor < s.endedAt) {
      const d = new Date(cursor);
      const next = Math.min(
        s.endedAt,
        new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime(),
      );
      // Guard against a non-advancing step (should not happen).
      const end = next > cursor ? next : cursor + HOUR_MS;
      out[d.getHours()] += (minutes * (Math.min(end, s.endedAt) - cursor)) / wall;
      cursor = end;
    }
  }
  return out;
}

export interface TaskRow {
  taskId: string | null;
  title: string;
  minutes: number;
  sessions: number;
}

/** Top 5 tasks by focused minutes plus a "No task" row when it has time. */
export function byTask(sessions: SessionRecord[], keys: Set<string>, tasks: Task[]): TaskRow[] {
  const titles = new Map(tasks.map((t) => [t.id, t.title]));
  const acc = new Map<string | null, { minutes: number; sessions: number }>();
  for (const s of sessions) {
    if (s.mode !== 'focus' || !keys.has(dayKey(s.startedAt))) continue;
    const id = s.taskId ?? null;
    const row = acc.get(id) ?? { minutes: 0, sessions: 0 };
    row.minutes += s.focusedSec / 60;
    if (s.completed) row.sessions += 1;
    acc.set(id, row);
  }
  const rows: TaskRow[] = [];
  for (const [taskId, v] of acc) {
    if (v.minutes <= 0) continue;
    rows.push({
      taskId,
      title: taskId === null ? 'No task' : (titles.get(taskId) ?? 'Deleted task'),
      ...v,
    });
  }
  const byMinutes = (a: TaskRow, b: TaskRow) => b.minutes - a.minutes;
  const named = rows.filter((r) => r.taskId !== null).sort(byMinutes).slice(0, 5);
  const none = rows.filter((r) => r.taskId === null);
  return [...named, ...none].sort(byMinutes);
}

export interface YearCell {
  key: string;
  future: boolean;
}

/** 53 Monday-first week columns; the last contains today. */
export function yearGrid(todayKey: string): YearCell[][] {
  const [y, m, d] = todayKey.split('-').map(Number);
  const weekdayMon0 = (new Date(y, m - 1, d).getDay() + 6) % 7;
  const lastMonday = addDays(todayKey, -weekdayMon0);
  const firstMonday = addDays(lastMonday, -52 * 7);
  const cols: YearCell[][] = [];
  for (let w = 0; w < 53; w++) {
    const col: YearCell[] = [];
    for (let i = 0; i < 7; i++) {
      const key = addDays(firstMonday, w * 7 + i);
      col.push({ key, future: key > todayKey });
    }
    cols.push(col);
  }
  return cols;
}

export function heatLevel(minutes: number, goalMin: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  const r = minutes / goalMin;
  if (r < 0.25) return 1;
  if (r < 0.5) return 2;
  if (r < 1) return 3;
  return 4;
}
