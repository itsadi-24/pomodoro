'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Circle, Flame, X } from 'lucide-react';
import { Glass } from '@/components/ui/Glass';
import { Tooltip } from '@/components/ui/Tooltip';
import { MonthCalendar } from '@/components/MonthCalendar';
import { TaskBreakdown } from '@/components/TaskBreakdown';
import { openDrawer } from '@/components/Drawer';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';
import { useSessions } from '@/hooks/useSessions';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useUi } from '@/stores/ui';
import { dayKey, monthGrid } from '@/lib/days';
import { statsByDay } from '@/lib/stats';
import { bestStreak, currentStreak, dayCounts, firstActivityDay } from '@/lib/streak';
import { byTask } from '@/lib/insights';
import { countsLine, dayLabel, fmtDuration, fmtMin, monthLabel } from '@/lib/format';

interface Props {
  todayKey: string;
  todayMin: number;
}

function GoalRing({ pct }: { pct: number }) {
  return (
    <svg viewBox="0 0 18 18" fill="none" strokeWidth="2.2" className="size-[18px] shrink-0 -rotate-90" aria-hidden>
      <circle cx="9" cy="9" r="7" stroke="rgba(255,255,255,0.16)" />
      {pct > 0 && <circle cx="9" cy="9" r="7" stroke="var(--accent)" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 200`} />}
    </svg>
  );
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Today's focus time against the goal, with the streak. Opens a calendar of past records, streaks and tasks. */
export function QuickCalendar({ todayKey, todayMin }: Props) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(todayKey);
  const root = useRef<HTMLDivElement>(null);

  const sessions = useSessions();
  const tasks = useTasks((s) => s.tasks);
  const goalMin = useSettings((s) => s.dailyGoalMin);

  const pct = goalMin > 0 ? Math.min(100, Math.round((todayMin / goalMin) * 100)) : 0;

  const currentMonth = todayKey.slice(0, 7);
  const [year, m1] = month.split('-').map(Number);
  const weeks = useMemo(() => monthGrid(year, m1 - 1), [year, m1]);
  const monthKeys = useMemo(() => weeks.flat().filter((k) => k.startsWith(month) && k <= todayKey), [weeks, month, todayKey]);

  const byDay = useMemo(() => statsByDay(sessions), [sessions]);
  const minutesByKey = useMemo(
    () => Object.fromEntries(weeks.flat().map((k) => [k, Math.floor((byDay.get(k)?.focusSec ?? 0) / 60)])),
    [weeks, byDay],
  );
  const streakDays = useMemo(() => new Set(monthKeys.filter((k) => dayCounts(byDay.get(k)))), [monthKeys, byDay]);
  const startKey = useMemo(() => firstActivityDay(sessions, tasks, todayKey), [sessions, tasks, todayKey]);
  const streakNow = useMemo(() => currentStreak(byDay, todayKey), [byDay, todayKey]);
  const streakBest = useMemo(() => bestStreak(byDay), [byDay]);
  const studiedCount = streakDays.size;
  const missedCount = monthKeys.filter((k) => k < todayKey && k >= startKey && !dayCounts(byDay.get(k))).length;

  const pickedStats = picked ? byDay.get(picked) : undefined;
  const pickedTasks = useMemo(() => (picked ? byTask(sessions, new Set([picked]), tasks) : []), [picked, sessions, tasks]);
  const pickedDoneTasks = useMemo(
    () => (picked ? tasks.filter((t) => t.done && t.doneAt !== null && dayKey(t.doneAt) === picked) : []),
    [picked, tasks],
  );
  const pickedLeftTasks = useMemo(
    () =>
      picked
        ? tasks.filter(
            (t) =>
              dayKey(t.createdAt) === picked &&
              (!t.done || (t.doneAt !== null && dayKey(t.doneAt) > picked)),
          )
        : [],
    [picked, tasks],
  );

  // Keep focus mode awake while the calendar popover is open.
  useEffect(() => {
    if (!open) return;
    useUi.getState().menuOpened();
    return () => useUi.getState().menuClosed();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) {
      setMonth(todayKey.slice(0, 7));
      setPicked(todayKey);
    }
    setOpen((v) => !v);
  };

  return (
    <div
      ref={root}
      className="relative"
    >
      {open && (
        <Glass
          role="dialog"
          aria-label="Study calendar"
          className="fixed right-4 top-16 z-30 max-h-[calc(100dvh-5rem)] w-[376px] max-w-[calc(100vw-2rem)] animate-rise overflow-y-auto bg-[rgba(12,13,30,0.94)] p-4 text-left sm:absolute sm:right-0 sm:top-full sm:mt-2"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMonth((m) => shiftMonth(m, -1));
                  setPicked(null);
                }}
                aria-label="Previous month"
                className="ring-focus grid size-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <h3 className="min-w-[6.25rem] text-center font-serif text-base font-medium text-text">{monthLabel(month)}</h3>
              <button
                type="button"
                onClick={() => {
                  setMonth((m) => shiftMonth(m, 1));
                  setPicked(null);
                }}
                disabled={month >= currentMonth}
                aria-label="Next month"
                className="ring-focus grid size-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close calendar"
              className="ring-focus grid size-7 place-items-center rounded-full text-faint transition hover:bg-white/[0.08] hover:text-text"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <dl className="mb-3 grid grid-cols-4 text-center text-sm">
            <div className="py-1">
              <dt className="text-xs text-faint">Streak</dt>
              <dd className="tabular-nums text-text">{streakNow}d</dd>
            </div>
            <div className="py-1">
              <dt className="text-xs text-faint">Best</dt>
              <dd className="tabular-nums text-text">{streakBest}d</dd>
            </div>
            <div className="py-1">
              <dt className="text-xs text-faint">Studied</dt>
              <dd className="tabular-nums text-emerald-300">{studiedCount}</dd>
            </div>
            <div className="py-1">
              <dt className="text-xs text-faint">Missed</dt>
              <dd className="tabular-nums text-rose-300/80">{missedCount}</dd>
            </div>
          </dl>

          <MonthCalendar
            weeks={weeks}
            month0={m1 - 1}
            minutesByKey={minutesByKey}
            goalMin={goalMin}
            todayKey={todayKey}
            streakDays={streakDays}
            startKey={startKey}
            selected={picked}
            onSelect={setPicked}
          />

          <div className="mt-3 border-t border-hairline pt-2.5">
            {picked ? (
              <>
                <p className="text-xs text-muted">
                  {dayLabel(picked)}: {fmtMin(pickedStats?.focusSec ?? 0)}
                  {pickedStats ? ` · ${countsLine(pickedStats)}` : picked < todayKey && picked >= startKey ? ' · missed' : ''}
                </p>
                {pickedTasks.length > 0 && (
                  <div className="mt-2 max-h-24 overflow-y-auto pr-1">
                    <TaskBreakdown rows={pickedTasks} />
                  </div>
                )}
                {(pickedDoneTasks.length > 0 || pickedLeftTasks.length > 0) && (
                  <div className="mt-2.5 border-t border-hairline pt-2">
                    <p className="mb-1.5 flex items-center justify-between text-[11px] text-faint">
                      <span>Tasks</span>
                      <span className="tabular-nums">
                        {pickedDoneTasks.length > 0 && <span className="text-emerald-300/90">{pickedDoneTasks.length} done</span>}
                        {pickedDoneTasks.length > 0 && pickedLeftTasks.length > 0 && ' · '}
                        {pickedLeftTasks.length > 0 && <span className="text-rose-300/80">{pickedLeftTasks.length} left</span>}
                      </span>
                    </p>
                    <ul className="max-h-24 space-y-1 overflow-y-auto pr-1 text-xs">
                      {pickedDoneTasks.map((t) => (
                        <li key={t.id} className="flex items-center gap-1.5 text-text/90">
                          <Check className="size-3 shrink-0 text-emerald-400" strokeWidth={2.5} aria-hidden />
                          <span className="min-w-0 truncate">{t.title}</span>
                        </li>
                      ))}
                      {pickedLeftTasks.map((t) => (
                        <li key={t.id} className="flex items-center gap-1.5 text-faint">
                          <Circle className="size-3 shrink-0 text-rose-300/60" strokeWidth={2} aria-hidden />
                          <span className="min-w-0 truncate">{t.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-faint">Tap a day for records and tasks.</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openDrawer('stats');
            }}
            className="ring-focus mt-3 w-full rounded-lg border border-hairline bg-white/[0.04] py-1.5 text-xs text-muted transition hover:bg-white/[0.08] hover:text-text"
          >
            Open full stats
          </button>
        </Glass>
      )}

      <Tooltip label="Calendar and streaks" side="bottom" disabled={open}>
        <button
          type="button"
          onClick={blurAfterPointer(toggle)}
          aria-label="Study calendar"
          aria-describedby="today-progress"
          aria-expanded={open}
          className={`ring-focus flex h-9 items-center gap-2 rounded-full px-3 text-[13px] tabular-nums text-muted transition hover:bg-white/[0.06] ${open ? 'bg-white/[0.08]' : ''}`}
        >
          <GoalRing pct={pct} />
          <span>
            <span className="text-text">{fmtDuration(todayMin)}</span>
            <span className="max-sm:hidden"> of {fmtDuration(goalMin)}</span>
          </span>
          {streakNow > 0 && (
            <span className="inline-flex items-center gap-0.5 text-text">
              <Flame className="size-3.5 text-orange-300" strokeWidth={1.75} aria-hidden />
              {streakNow}
            </span>
          )}
        </button>
      </Tooltip>
      <span id="today-progress" hidden>
        {`${fmtDuration(todayMin)} of ${fmtDuration(goalMin)} today, ${streakNow} day streak`}
      </span>
    </div>
  );
}
