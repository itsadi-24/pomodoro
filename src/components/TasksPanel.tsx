'use client';

import { memo, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { taskStatus, useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { useAuth } from '@/hooks/useCloudSync';
import { useSessions } from '@/hooks/useSessions';
import { isSupabaseConfigured } from '@/lib/supabase';
import { taskSessionCounts } from '@/lib/insights';
import { addDays, dayKey } from '@/lib/days';
import type { Task, TaskStatus } from '@/lib/types';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { TaskComposer } from '@/components/tasks/TaskComposer';
import { TaskFilters, useTaskFilters } from '@/components/tasks/TaskFilters';
import { TaskRow } from '@/components/tasks/TaskRow';
import { STATUS_META, attempt, isDoneToday, isForToday, isOpenTask } from '@/components/tasks/meta';

type View = 'today' | 'all';
const VIEWS: { id: View; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'all', label: 'All' },
];

const byDoneAt = (a: Task, b: Task) => (b.doneAt ?? 0) - (a.doneAt ?? 0);

/** Swaps a task with its neighbour in the visible list, stepping over tasks that list doesn't show. */
async function swapWith(id: string, neighbourId: string): Promise<void> {
  const { tasks, move } = useTasks.getState();
  const from = tasks.findIndex((t) => t.id === id);
  const to = tasks.findIndex((t) => t.id === neighbourId);
  if (from < 0 || to < 0) return;
  for (let k = 0; k < Math.abs(to - from); k++) await move(id, to > from ? 1 : -1);
}

/**
 * The one task list. Today: what to work on now, plus what was completed today. All: everything by
 * status, with search and filters. `day` ("YYYY-MM-DD") rolls it over at midnight.
 */
export const TasksPanel = memo(function TasksPanel({ day }: { day?: string }) {
  const [mountedDay] = useState(() => dayKey(Date.now()));
  const today = day ?? mountedDay;
  const tasks = useTasks((s) => s.tasks);
  const currentTaskId = useTimer((s) => s.currentTaskId);
  const sessions = useSessions();
  const counts = useMemo(() => taskSessionCounts(sessions), [sessions]);
  const [view, setView] = useState<View>('today');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [closed, setClosed] = useState<Partial<Record<TaskStatus | 'today', boolean>>>({});
  const filters = useTaskFilters(tasks, today);

  const forToday = tasks.filter((t) => isForToday(t, today, currentTaskId));
  const doneToday = tasks.filter((t) => isDoneToday(t, today)).sort(byDoneAt);
  const later = tasks.filter((t) => isOpenTask(t) && !forToday.includes(t));
  const dueTomorrow = later.filter((t) => t.dueDate === addDays(today, 1)).length;

  const rows = (list: Task[], reorder = true) => (
    <ul className="flex flex-col gap-0.5">
      {list.map((t, i) => {
        const move = (neighbour: Task | undefined) =>
          reorder && neighbour ? () => void attempt(swapWith(t.id, neighbour.id)) : undefined;
        return (
          <TaskRow
            key={t.id}
            task={t}
            count={counts.get(t.id) ?? 0}
            today={today}
            showLabels={view === 'all'}
            expanded={expandedId === t.id}
            onExpand={(open) => setExpandedId(open ? t.id : null)}
            onMoveUp={move(list[i - 1])}
            onMoveDown={move(list[i + 1])}
          />
        );
      })}
    </ul>
  );

  return (
    <div className="flex flex-col gap-4 text-sm">
      <TaskComposer
        onAdded={(t) => {
          // Planned for later: show it where it went rather than letting it vanish.
          if (view === 'today' && !isForToday(t, today, currentTaskId) && !isDoneToday(t, today)) setView('all');
        }}
      />
      <SegmentedTabs label="Task view" tabs={VIEWS} value={view} onChange={setView} />

      {view === 'today' ? (
        <div className="flex flex-col gap-5">
          {forToday.length > 0 ? (
            rows(forToday)
          ) : (
            <p className="py-6 text-center text-muted">
              {tasks.length === 0 ? 'Plan your session — add a task above.' : 'Nothing left for today.'}
            </p>
          )}
          {later.length > 0 && (
            <button
              type="button"
              onClick={() => setView('all')}
              className="ring-focus self-start rounded-full px-2.5 py-1.5 text-muted transition hover:bg-white/[0.05] hover:text-text"
            >
              {later.length} more for later{dueTomorrow > 0 && `, ${dueTomorrow} due tomorrow`}
            </button>
          )}
          {doneToday.length > 0 && (
            <Group label="Completed today" count={doneToday.length} open={!closed.today} onToggle={() => setClosed((c) => ({ ...c, today: !c.today }))}>
              {rows(doneToday, false)}
            </Group>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <TaskFilters filters={filters} today={today} />
          {filters.filtered.length === 0 && (
            <p className="py-6 text-center text-muted">
              {tasks.length === 0 ? 'No tasks yet. Add one above.' : 'No tasks match your search or filters.'}
            </p>
          )}
          {STATUS_META.map(({ id, label }) => {
            const list = filters.filtered.filter((t) => taskStatus(t) === id);
            if (list.length === 0) return null;
            const finished = id === 'done' || id === 'canceled';
            // Finished groups start closed, unless a search or filter is looking for something.
            const isClosed = closed[id] ?? (finished && !filters.narrowing);
            return (
              <Group key={id} label={label} count={list.length} open={!isClosed} onToggle={() => setClosed((c) => ({ ...c, [id]: !isClosed }))}>
                {rows(finished ? [...list].sort(byDoneAt) : list, !finished)}
              </Group>
            );
          })}
        </div>
      )}

      <SyncNote />
    </div>
  );
});

function Group({ label, count, open, onToggle, children }: { label: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="ring-focus mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1 text-muted transition hover:text-text"
      >
        {label} ({count})
        <ChevronDown className={`size-4 text-faint transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
      </button>
      {open && children}
    </section>
  );
}

function SyncNote() {
  const user = useAuth((s) => s.user);
  const syncing = useAuth((s) => s.syncing);
  const error = useAuth((s) => s.error);
  return (
    <p className="px-2.5 text-xs text-faint">
      {user
        ? syncing
          ? 'Syncing…'
          : error
            ? 'Saved here. Not synced yet, will try again.'
            : `Synced as ${user.email}`
        : isSupabaseConfigured()
          ? 'Saved in this browser. Sign in from Settings to sync.'
          : 'Saved in this browser.'}
    </p>
  );
}
