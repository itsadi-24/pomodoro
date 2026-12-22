import { addDays, dayKey } from './days';
import type { DayStats } from './stats';
import type { SessionRecord, Task } from './types';

/** Earliest local "YYYY-MM-DD" across recorded sessions and tasks (or `fallback` if none exist). */
export function firstActivityDay(sessions: SessionRecord[], tasks: Task[], fallback: string): string {
  let min = Infinity;
  for (const s of sessions) {
    if (s.startedAt > 0 && s.startedAt < min) min = s.startedAt;
  }
  for (const t of tasks) {
    if (t.createdAt > 0 && t.createdAt < min) min = t.createdAt;
    if (t.doneAt !== null && t.doneAt > 0 && t.doneAt < min) min = t.doneAt;
  }
  return Number.isFinite(min) ? dayKey(min) : fallback;
}

export function dayCounts(d: DayStats | undefined): boolean {
  return !!d && (d.focusSessions >= 1 || d.focusSec >= 900);
}

/** Today not counting yet doesn't break the streak. */
export function currentStreak(byDay: Map<string, DayStats>, todayKey: string): number {
  let key = dayCounts(byDay.get(todayKey)) ? todayKey : addDays(todayKey, -1);
  let n = 0;
  while (dayCounts(byDay.get(key))) {
    n++;
    key = addDays(key, -1);
  }
  return n;
}

export function bestStreak(byDay: Map<string, DayStats>): number {
  const keys = [...byDay.keys()].filter((k) => dayCounts(byDay.get(k))).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of keys) {
    run = prev !== null && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}
