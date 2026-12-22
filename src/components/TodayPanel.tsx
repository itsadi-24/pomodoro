'use client';

import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check, ChevronDown, Minus, MoreHorizontal, Plus } from 'lucide-react';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { useUi } from '@/stores/ui';
import { useToasts } from '@/stores/toasts';
import { confirmDialog } from '@/stores/confirm';
import { useSessions } from '@/hooks/useSessions';
import { taskSessionCounts } from '@/lib/insights';
import { dayKey } from '@/lib/days';
import type { Task } from '@/lib/types';
import { Glass } from '@/components/ui/Glass';
import { ADD_TASK_INPUT_ID } from '@/components/Drawer';

/** Runs a store write; on failure logs it and toasts. Resolves to whether it succeeded. */
async function attempt(p: Promise<unknown>): Promise<boolean> {
  try {
    await p;
    return true;
  } catch (err) {
    console.error(err);
    useToasts.getState().show({ text: "Couldn't save — try again." });
    return false;
  }
}

const menuItem =
  'flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm text-text outline-none transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.08] disabled:opacity-40 disabled:hover:bg-transparent';
const stepBtn =
  'ring-focus grid size-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text aria-disabled:opacity-30 aria-disabled:hover:bg-transparent';

function RowMenu({
  task,
  canUp,
  canDown,
  onEdit,
  onMove,
  onDelete,
}: {
  task: Task;
  canUp: boolean;
  canDown: boolean;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const setEstimate = useTasks((s) => s.setEstimate);

  // Counts as an open menu, so focus mode stays off while it's open.
  useEffect(() => {
    if (!open) return;
    useUi.getState().menuOpened();
    return () => useUi.getState().menuClosed();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };

  const onKey = (e: ReactKeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (j: number) => items[(j + items.length) % items.length]?.focus();
    switch (e.key) {
      case 'Escape':
        // Handled here, so the drawer stays open.
        e.preventDefault();
        close();
        break;
      case 'ArrowDown':
        e.preventDefault();
        go(i + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        go(i - 1);
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  const est = task.estimate;
  // Read at click time, so quick repeated clicks build on each other.
  const latest = () => useTasks.getState().tasks.find((t) => t.id === task.id)?.estimate ?? null;
  const act = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        aria-label={`More for ${task.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="ring-focus grid size-7 place-items-center rounded-full text-faint transition hover:bg-white/[0.08] hover:text-text"
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </button>
      {open && (
        <Glass
          ref={menu}
          role="menu"
          aria-label={`Actions for ${task.title}`}
          onKeyDown={onKey}
          className="absolute right-0 top-full z-30 mt-1 w-56 animate-rise bg-[rgba(12,13,30,0.92)] p-1.5"
        >
          <button role="menuitem" className={menuItem} onClick={act(onEdit)}>
            Edit
          </button>
          {!task.done && (
            <div className="flex items-center gap-1 px-3 py-1.5 text-sm text-text" role="group" aria-label="Set estimate">
              <span className="flex-1">Set estimate</span>
              <button
                aria-label="Decrease estimate"
                className={stepBtn}
                aria-disabled={est === null}
                onClick={() => {
                  const e = latest();
                  if (e === null) return;
                  void attempt(setEstimate(task.id, e <= 1 ? null : e - 1));
                }}
              >
                <Minus className="size-3.5" aria-hidden />
              </button>
              <span className="w-9 text-center text-xs tabular-nums text-muted" aria-live="polite">
                {est === null ? 'None' : est}
              </span>
              <button
                aria-label="Increase estimate"
                className={stepBtn}
                aria-disabled={est === 12}
                onClick={() => {
                  const e = latest();
                  if (e === 12) return;
                  void attempt(setEstimate(task.id, e === null ? 1 : e + 1));
                }}
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
          )}
          {!task.done && (
            <>
              <button role="menuitem" className={menuItem} disabled={!canUp} onClick={act(() => onMove(-1))}>
                Move up
              </button>
              <button role="menuitem" className={menuItem} disabled={!canDown} onClick={act(() => onMove(1))}>
                Move down
              </button>
            </>
          )}
          <div className="mx-2 my-1 h-px bg-hairline" />
          <button role="menuitem" className={`${menuItem} text-[#ff9aa8]`} onClick={act(onDelete)}>
            Delete
          </button>
        </Glass>
      )}
    </div>
  );
}

function TaskRow({
  task,
  count,
  canUp,
  canDown,
  onMove,
}: {
  task: Task;
  count: number;
  canUp: boolean;
  canDown: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  const { toggleDone, rename, remove } = useTasks.getState();
  const currentTaskId = useTimer((s) => s.currentTaskId);
  const setTask = useTimer((s) => s.setTask);
  const active = !task.done && currentTaskId === task.id;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    }
  }, [editing]);

  const startEdit = () => {
    cancelled.current = false;
    setDraft(task.title);
    setEditing(true);
  };
  const finish = () => {
    if (!cancelled.current && draft.trim()) void attempt(rename(task.id, draft));
    setEditing(false);
  };

  const progress = task.estimate === null ? `${count}` : `${count}/${task.estimate}`;

  return (
    <li
      className={`group flex items-center gap-2.5 rounded-xl border px-1.5 py-1.5 transition-colors ${
        active
          ? 'border-[color-mix(in_oklab,var(--accent)_40%,transparent)] bg-[color-mix(in_oklab,var(--accent)_10%,transparent)]'
          : 'border-transparent hover:bg-white/[0.04]'
      }`}
    >
      <button
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.done ? `Mark ${task.title} not done` : `Complete ${task.title}`}
        onClick={() => void attempt(toggleDone(task.id))}
        className={`ring-focus grid size-5 shrink-0 place-items-center rounded-full border transition ${
          task.done ? 'border-[var(--accent)] bg-[var(--accent)] text-ink-0' : 'border-white/25 hover:border-white/50'
        }`}
      >
        {task.done && <Check className="size-3" strokeWidth={3} aria-hidden />}
      </button>
      {editing ? (
        <input
          ref={input}
          aria-label="Edit task"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              input.current?.blur();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelled.current = true;
              setEditing(false);
            }
          }}
          className="min-w-0 flex-1 rounded-md bg-white/[0.06] px-2 py-1 text-sm text-text outline-none ring-1 ring-[var(--accent)]"
        />
      ) : task.done ? (
        <span
          onDoubleClick={startEdit}
          className="min-w-0 flex-1 select-none truncate text-sm text-faint line-through"
          title={task.title}
        >
          {task.title}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setTask(active ? null : task.id)}
          onDoubleClick={startEdit}
          aria-pressed={active}
          title={active ? `${task.title} — working on (click to clear)` : `${task.title} — click to work on this`}
          className={`ring-focus flex min-w-0 flex-1 items-center gap-1.5 rounded-md text-left text-sm ${active ? 'font-medium text-text' : 'text-text'}`}
        >
          {active && <span className="size-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />}
          <span className="min-w-0 truncate">{task.title}</span>
        </button>
      )}
      {!editing && (
        <span className="shrink-0 text-xs tabular-nums text-faint" title="Completed focus sessions">
          {progress}
        </span>
      )}
      <RowMenu
        task={task}
        canUp={canUp}
        canDown={canDown}
        onEdit={startEdit}
        onMove={onMove}
        onDelete={() => {
          void confirmDialog({
            title: `Delete "${task.title}"?`,
            message: 'This task will be removed from your list.',
            confirmLabel: 'Delete',
            destructive: true,
          }).then((ok) => {
            if (ok) void attempt(remove(task.id));
          });
        }}
      />
    </li>
  );
}

function Group({ label, count, open, onToggle, children }: { label: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="ring-focus flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-xs uppercase tracking-wider text-faint transition hover:text-muted"
      >
        <ChevronDown className={`size-3.5 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
        {label} ({count})
      </button>
      {open && <ul className="mt-1 animate-rise">{children}</ul>}
    </section>
  );
}

/** The drawer's Today tab: add, reorder, complete and estimate tasks. */
export const TodayPanel = memo(function TodayPanel() {
  const tasks = useTasks((s) => s.tasks);
  const loaded = useTasks((s) => s.loaded);
  const add = useTasks((s) => s.add);
  const move = useTasks((s) => s.move);
  const sessions = useSessions();
  const counts = useMemo(() => taskSessionCounts(sessions), [sessions]);
  const [title, setTitle] = useState('');
  // Re-read the clock each minute and on return to the tab, so "today" rolls over at midnight.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const [showToday, setShowToday] = useState(true);
  const [showEarlier, setShowEarlier] = useState(false);

  const todayKey = dayKey(now);
  const open = tasks.filter((t) => !t.done);
  const doneToday = tasks.filter((t) => t.done && t.doneAt !== null && dayKey(t.doneAt) >= todayKey).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const earlier = tasks.filter((t) => t.done && !doneToday.includes(t)).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

  // One add at a time: a fast double Enter mustn't add the task twice.
  const submitting = useRef(false);
  const submit = async () => {
    const text = title;
    if (!text.trim() || submitting.current) return;
    submitting.current = true;
    try {
      // Cleared only once saved, so a failed write keeps what was typed.
      if (await attempt(add(text))) setTitle((cur) => (cur === text ? '' : cur));
    } finally {
      submitting.current = false;
    }
  };

  // Moves past done neighbours, so the swap is visible among the open tasks.
  const moveOpen = (id: string, dir: -1 | 1) => {
    const i = tasks.findIndex((t) => t.id === id);
    let j = i + dir;
    while (j >= 0 && j < tasks.length && tasks[j].done) j += dir;
    if (j < 0 || j >= tasks.length) return;
    void attempt(
      (async () => {
        for (let k = 0; k < Math.abs(j - i); k++) await move(id, dir);
      })(),
    );
  };

  const row = (t: Task, i?: number) => (
    <TaskRow
      key={t.id}
      task={t}
      count={counts.get(t.id) ?? 0}
      canUp={i !== undefined && i > 0}
      canDown={i !== undefined && i < open.length - 1}
      onMove={(dir) => moveOpen(t.id, dir)}
    />
  );

  return (
    <div>
      <input
        id={ADD_TASK_INPUT_ID}
        aria-label="Add a task"
        placeholder="Add a task…"
        value={title}
        disabled={!loaded}
        maxLength={200}
        autoComplete="off"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void submit();
          }
        }}
        className="w-full rounded-xl border border-hairline bg-white/[0.04] px-3.5 py-2.5 text-sm text-text outline-none transition placeholder:text-faint focus:border-[var(--accent)] disabled:opacity-50"
      />

      {tasks.length === 0 ? (
        <p className="mt-6 text-center text-sm text-faint">Plan your session — add a task above.</p>
      ) : (
        <ul className="mt-4">{open.map((t, i) => row(t, i))}</ul>
      )}

      {doneToday.length > 0 && (
        <Group label="Completed today" count={doneToday.length} open={showToday} onToggle={() => setShowToday((v) => !v)}>
          {doneToday.map((t) => row(t))}
        </Group>
      )}
      {earlier.length > 0 && (
        <Group label="Earlier" count={earlier.length} open={showEarlier} onToggle={() => setShowEarlier((v) => !v)}>
          {earlier.map((t) => row(t))}
        </Group>
      )}
    </div>
  );
});
