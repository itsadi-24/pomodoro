import { addDays } from './days';
import type { DayStats } from './stats';

/** "54 min" under an hour, "1 h 25 min" from an hour up. */
export function fmtMin(sec: number): string {
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "1h 40m", "25m", "0m". */
export function fmtDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "2 sessions · 1 short break · 4 min of stopped focus"; empty parts are left out except sessions. */
export function countsLine(d: Pick<DayStats, 'focusSessions' | 'shortBreaks' | 'longBreaks' | 'stoppedFocusSec'>): string {
  const parts = [plural(d.focusSessions, 'session')];
  if (d.shortBreaks > 0) parts.push(plural(d.shortBreaks, 'short break'));
  if (d.longBreaks > 0) parts.push(plural(d.longBreaks, 'long break'));
  const stopped = Math.floor(d.stoppedFocusSec / 60);
  if (stopped > 0) parts.push(`${stopped} min of stopped focus`);
  return parts.join(' · ');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Dec 2026" for a "YYYY-MM" key. */
export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Dec 15" for a "YYYY-MM-DD" key. */
export function dayLabel(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Yesterday", "Today", "Tomorrow", a weekday within the coming week, else "Dec 30" (with the year if it differs). */
export function relativeDay(key: string, today: string): string {
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  if (key > today && key < addDays(today, 7)) {
    const [y, m, d] = key.split('-').map(Number);
    return WEEKDAYS[new Date(y, m - 1, d).getDay()];
  }
  const year = key.slice(0, 4);
  return year === today.slice(0, 4) ? dayLabel(key) : `${dayLabel(key)}, ${year}`;
}
