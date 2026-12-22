'use client';

import { memo, useMemo, useState } from 'react';
import { BarChart } from '@/components/BarChart';
import { MonthCalendar } from '@/components/MonthCalendar';
import { HourChart } from '@/components/HourChart';
import { TaskBreakdown } from '@/components/TaskBreakdown';
import { YearHeatmap, longDate } from '@/components/YearHeatmap';
import { useTasks } from '@/stores/tasks';
import { byTask, focusByHour, yearGrid } from '@/lib/insights';
import { useSessions } from '@/hooks/useSessions';
import { useSettings } from '@/stores/settings';
import { addDays, dayKey, monthGrid } from '@/lib/days';
import { bestStreak, currentStreak, dayCounts, firstActivityDay } from '@/lib/streak';
import { statsByDay, summarize } from '@/lib/stats';
import { countsLine, dayLabel, fmtMin, monthLabel } from '@/lib/format';

type Tab = 'today' | '7d' | 'month' | '30d' | 'year';

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: 'month', label: 'Month' },
  { id: '30d', label: '30 days' },
  { id: 'year', label: 'Year' },
];

const lastDays = (todayKey: string, n: number) => Array.from({ length: n }, (_, i) => addDays(todayKey, i - n + 1));

/**
 * `day` (today's "YYYY-MM-DD") keeps the panel rolling over at midnight; without it the day is fixed
 * at mount. A day key rather than a timestamp, so timer ticks don't re-render the panel.
 */
export const StatsPanel = memo(function StatsPanel({ day }: { day?: string }) {
  const [mountedDay] = useState(() => dayKey(Date.now()));
  const sessions = useSessions();
  const tasks = useTasks((s) => s.tasks);
  const goalMin = useSettings((s) => s.dailyGoalMin);
  const todayKey = day ?? mountedDay;
  const [tab, setTab] = useState<Tab>('today');
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);

  const byDay = useMemo(() => statsByDay(sessions), [sessions]);
  const months = useMemo(() => {
    const set = new Set([todayKey.slice(0, 7), ...[...byDay.keys()].map((k) => k.slice(0, 7))]);
    return [...set].sort().reverse();
  }, [byDay, todayKey]);

  const [year, m1] = month.split('-').map(Number);
  const weeks = useMemo(() => monthGrid(year, m1 - 1), [year, m1]);
  const grid = useMemo(() => yearGrid(todayKey), [todayKey]);
  const keys = useMemo(() => {
    if (tab === 'today') return [todayKey];
    if (tab === '7d') return lastDays(todayKey, 7);
    if (tab === '30d') return lastDays(todayKey, 30);
    if (tab === 'year') return grid.flat().filter((c) => !c.future).map((c) => c.key);
    return weeks.flat().filter((k) => k.startsWith(month) && k <= todayKey);
  }, [tab, todayKey, weeks, month, grid]);

  const sum = useMemo(() => summarize(byDay, keys), [byDay, keys]);
  const mins = (k: string) => Math.floor((byDay.get(k)?.focusSec ?? 0) / 60);
  const minutesByKey = useMemo(
    () => Object.fromEntries(keys.map((k) => [k, Math.floor((byDay.get(k)?.focusSec ?? 0) / 60)])),
    [byDay, keys],
  );
  const streakNow = useMemo(() => currentStreak(byDay, todayKey), [byDay, todayKey]);
  const streakBest = useMemo(() => bestStreak(byDay), [byDay]);
  const keySet = useMemo(() => new Set(keys), [keys]);
  const hasFocus = useMemo(
    () => sessions.some((s) => s.mode === 'focus' && s.focusedSec > 0 && keySet.has(dayKey(s.startedAt))),
    [sessions, keySet],
  );
  const hours = useMemo(() => focusByHour(sessions, keySet), [sessions, keySet]);
  const taskRows = useMemo(() => byTask(sessions, keySet, tasks), [sessions, keySet, tasks]);
  const pickedTasks = useMemo(() => (picked ? byTask(sessions, new Set([picked]), tasks) : []), [picked, sessions, tasks]);
  const streakDays = useMemo(
    () => new Set(keys.filter((k) => dayCounts(byDay.get(k)))),
    [keys, byDay],
  );
  const startKey = useMemo(() => firstActivityDay(sessions, tasks, todayKey), [sessions, tasks, todayKey]);
  const activeDays = keys.filter((k) => (byDay.get(k)?.focusSec ?? 0) > 0).length;
  const studiedDays = streakDays.size;
  const missedDays = keys.filter((k) => k < todayKey && k >= startKey && !dayCounts(byDay.get(k))).length;
  const countedTotal = studiedDays + missedDays;
  const consistencyPct = countedTotal > 0 ? Math.round((studiedDays / countedTotal) * 100) : 0;
  const yearBest = useMemo(() => {
    let best = 0;
    let run = 0;
    for (const k of keys) {
      run = dayCounts(byDay.get(k)) ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  }, [keys, byDay]);
  const pickedStats = picked ? byDay.get(picked) : undefined;
  const multi = tab !== 'today';
  const cell = 'rounded-xl border border-hairline bg-white/[0.04] px-3 py-2';
  const heading = 'mb-2 font-serif text-lg font-medium text-text';
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

  return (
    <div>
      <div role="tablist" className="glass mb-4 flex gap-0.5 !rounded-full p-1 text-xs">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setPicked(null);
            }}
            className={`ring-focus flex-1 whitespace-nowrap rounded-full px-1.5 py-1.5 transition ${tab === t.id ? 'bg-white/[0.14] text-text' : 'text-muted hover:text-text'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'month' && (
        <select
          aria-label="Month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="ring-focus mb-3 rounded-lg border border-hairline bg-white/[0.06] px-3 py-1.5 text-sm text-text outline-none [&>option]:bg-neutral-900"
        >
          {months.map((ym) => (
            <option key={ym} value={ym}>
              {monthLabel(ym)}
            </option>
          ))}
        </select>
      )}

      <p className="text-3xl font-light tabular-nums text-text">{tab === 'year' ? `${(sum.focusSec / 3600).toFixed(1)} h` : fmtMin(sum.focusSec)}</p>
      <p className="mb-4 mt-1 text-sm text-muted">{tab === 'year' ? `${days(activeDays)} active · best streak ${days(yearBest)}` : countsLine(sum)}</p>
      {tab === 'year' && <p className="-mt-3 mb-4 text-sm text-muted">{countsLine(sum)}</p>}

      {!hasFocus ? (
        <p className="glass mb-4 px-4 py-6 text-center text-sm text-muted">No focus sessions yet — start one and it&apos;ll show up here.</p>
      ) : (
        <>
          {tab === 'year' && (
            <section className="glass mb-4 p-3">
              <YearHeatmap
                key={todayKey}
                cols={grid}
                minutesByKey={minutesByKey}
                goalMin={goalMin}
                selected={picked}
                onSelect={setPicked}
              />
              <p className="mt-2 min-h-5 text-sm text-muted">
                {picked ? `${longDate(picked)}: ${mins(picked)} min` : 'Tap a day for details.'}
              </p>
              {picked && pickedTasks.length > 0 && (
                <div className="mt-2.5 border-t border-hairline pt-2.5">
                  <TaskBreakdown rows={pickedTasks} />
                </div>
              )}
            </section>
          )}

          {(tab === '7d' || tab === '30d') && (
            <section className="glass mb-4 p-3">
              <BarChart
                bars={keys.map((k) => ({ key: k, label: tab === '7d' ? dayLabel(k) : String(Number(k.slice(8))), minutes: mins(k) }))}
                goalMin={goalMin}
                selected={picked}
                onSelect={setPicked}
              />
              <p className="mt-2 min-h-5 text-sm text-muted">
                {picked
                  ? `${dayLabel(picked)}: ${fmtMin(pickedStats?.focusSec ?? 0)} · ${countsLine(pickedStats ?? summarize(byDay, []))}`
                  : 'Tap a bar for that day.'}
              </p>
              {picked && pickedTasks.length > 0 && (
                <div className="mt-2.5 border-t border-hairline pt-2.5">
                  <TaskBreakdown rows={pickedTasks} />
                </div>
              )}
            </section>
          )}

          {tab === 'month' && (
            <section className="glass mb-4 p-3">
              <MonthCalendar
                weeks={weeks}
                month0={m1 - 1}
                minutesByKey={Object.fromEntries(weeks.flat().map((k) => [k, mins(k)]))}
                goalMin={goalMin}
                todayKey={todayKey}
                streakDays={streakDays}
                startKey={startKey}
                selected={picked}
                onSelect={setPicked}
              />
              <p className="mt-2 min-h-5 text-sm text-muted">
                {picked
                  ? `${dayLabel(picked)}: ${fmtMin(pickedStats?.focusSec ?? 0)}${pickedStats ? ` · ${countsLine(pickedStats)}` : picked < todayKey && picked >= startKey ? ' · missed' : ''}`
                  : 'Tap a day for details.'}
              </p>
              {picked && pickedTasks.length > 0 && (
                <div className="mt-2.5 border-t border-hairline pt-2.5">
                  <TaskBreakdown rows={pickedTasks} />
                </div>
              )}
            </section>
          )}

          {multi && (
            <section className="glass mb-4 p-3">
              <h3 className={heading}>When you focus</h3>
              <HourChart hours={hours} />
            </section>
          )}

          {taskRows.length > 0 && (
            <section className="glass mb-4 p-3">
              <h3 className={heading}>By task</h3>
              <TaskBreakdown rows={taskRows} />
            </section>
          )}
        </>
      )}

      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className={cell}>
          <dt className="text-faint">Current streak</dt>
          <dd className="text-text">{days(streakNow)}</dd>
        </div>
        <div className={cell}>
          <dt className="text-faint">Best streak</dt>
          <dd className="text-text">{days(streakBest)}</dd>
        </div>
        {multi && (
          <>
            <div className={cell}>
              <dt className="text-faint">Daily average</dt>
              <dd className="text-text">{fmtMin(sum.avgFocusSec)}</dd>
            </div>
            <div className={cell}>
              <dt className="text-faint">Best day</dt>
              <dd className="text-text">{sum.bestDay ? `${dayLabel(sum.bestDay)} · ${fmtMin(byDay.get(sum.bestDay)?.focusSec ?? 0)}` : '–'}</dd>
            </div>
            <div className={cell}>
              <dt className="text-faint">Consistency</dt>
              <dd className="tabular-nums text-text">{consistencyPct}%</dd>
            </div>
            <div className={cell}>
              <dt className="text-faint">Missed days</dt>
              <dd className="tabular-nums text-text">{missedDays}</dd>
            </div>
          </>
        )}
      </dl>
      <p className="mt-3 text-xs text-faint">One session, or 15 focused minutes, keeps your streak alive.</p>
    </div>
  );
});
