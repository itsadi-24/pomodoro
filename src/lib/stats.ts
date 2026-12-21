import { dayKey } from './days';
import type { SessionRecord } from './types';

export interface DayStats {
  key: string;
  focusSec: number;
  stoppedFocusSec: number;
  focusSessions: number;
  shortBreaks: number;
  longBreaks: number;
}

const empty = (key: string): DayStats => ({
  key, focusSec: 0, stoppedFocusSec: 0, focusSessions: 0, shortBreaks: 0, longBreaks: 0,
});

/** Buckets by the local day the session started. */
export function statsByDay(sessions: SessionRecord[]): Map<string, DayStats> {
  const map = new Map<string, DayStats>();
  for (const s of sessions) {
    const key = dayKey(s.startedAt);
    let d = map.get(key);
    if (!d) {
      d = empty(key);
      map.set(key, d);
    }
    if (s.mode === 'focus') {
      d.focusSec += s.focusedSec;
      if (s.completed) d.focusSessions += 1;
      else d.stoppedFocusSec += s.focusedSec;
    } else if (s.completed) {
      if (s.mode === 'short') d.shortBreaks += 1;
      else d.longBreaks += 1;
    }
  }
  return map;
}

export function summarize(
  byDay: Map<string, DayStats>,
  keys: string[],
): DayStats & { days: number; avgFocusSec: number; bestDay: string | null } {
  const total = empty(keys[0] ?? '');
  let bestDay: string | null = null;
  let bestSec = 0;
  for (const k of keys) {
    const d = byDay.get(k);
    if (!d) continue;
    total.focusSec += d.focusSec;
    total.stoppedFocusSec += d.stoppedFocusSec;
    total.focusSessions += d.focusSessions;
    total.shortBreaks += d.shortBreaks;
    total.longBreaks += d.longBreaks;
    if (d.focusSec > bestSec) {
      bestSec = d.focusSec;
      bestDay = k;
    }
  }
  return {
    ...total,
    days: keys.length,
    avgFocusSec: keys.length ? total.focusSec / keys.length : 0,
    bestDay,
  };
}
