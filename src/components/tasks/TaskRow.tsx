'use client';

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Minus, Plus, Trash2 } from 'lucide-react';
import { taskPriority, taskStatus, useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { confirmDialog } from '@/stores/confirm';
import { DatePicker } from '@/components/ui/DatePicker';
import { Select } from '@/components/ui/Select';
import { relativeDay } from '@/lib/format';
import type { Task } from '@/lib/types';
import { LabelChips } from './TaskComposer';
import { PRIORITY_META, attempt, isOpenTask, priorityOptions, statusOptions } from './meta';

const smallBtn =
  'ring-focus grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text disabled:opacity-30 disabled:hover:bg-transparent aria-disabled:opacity-30 aria-disabled:hover:bg-transparent';

interface Props {
  task: Task;
  /** Completed focus sessions credited to it. */
  count: number;
  today: string;
  showLabels?: boolean;
  expanded: boolean;
  onExpand: (open: boolean) => void;
  /** Swaps it with its neighbour in the list; undefined where there is none. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

/** One task: complete it, click its title to work on it, or open its details. */
export function TaskRow({ task, count, today, showLabels, expanded, onExpand, onMoveUp, onMoveDown }: Props) {
  const currentTaskId = useTimer((s) => s.currentTaskId);
  const setTask = useTimer((s) => s.setTask);
  const toggle = useRef<HTMLButtonElement>(null);
  const status = taskStatus(task);
  const open = isOpenTask(task);
  const active = open && currentTaskId === task.id;
  const priority = PRIORITY_META.find((p) => p.id === taskPriority(task)) ?? PRIORITY_META[0];
  const overdue = open && Boolean(task.dueDate && task.dueDate < today);
  const est = task.estimate;
  const plainCount = `${count} ${count === 1 ? 'session' : 'sessions'}`;
  const sessions =
    est === null ? (count > 0 ? plainCount : null) : count > est ? `${plainCount}, ${est} planned` : `${count} of ${est} ${est === 1 ? 'session' : 'sessions'}`;
  const labels = showLabels ? (task.labels ?? []) : [];
  const hasMeta = (open && priority.id !== 'none') || Boolean(task.dueDate) || sessions !== null || labels.length > 0;

  const close = () => {
    onExpand(false);
    toggle.current?.focus({ preventScroll: true });
  };

  return (
    <li
      className={`rounded-2xl transition-colors ${
        active ? 'bg-[color-mix(in_oklab,var(--accent)_13%,transparent)]' : expanded ? 'bg-white/[0.04]' : 'hover:bg-white/[0.03]'
      }`}
    >
      <div className="flex items-start gap-3 px-2.5 py-2.5">
        <button
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.done ? `Mark ${task.title} not done` : `Complete ${task.title}`}
          onClick={() => void attempt(useTasks.getState().toggleDone(task.id))}
          className={`ring-focus mt-px grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition ${
            task.done
              ? 'border-[var(--accent)] bg-[var(--accent)] text-ink-0'
              : status === 'backlog'
                ? 'border-dashed border-white/30 hover:border-white/60'
                : 'border-white/30 hover:border-[var(--accent)]'
          }`}
        >
          {task.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
          {status === 'in_progress' && <span className="size-2 rounded-full bg-amber-300" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          {open ? (
            <button
              type="button"
              onClick={() => setTask(active ? null : task.id)}
              onDoubleClick={() => onExpand(true)}
              aria-pressed={active}
              title={active ? 'Working on this. Click to clear' : 'Click to work on this'}
              className={`ring-focus block w-full truncate rounded text-left text-[15px] leading-6 text-text ${active ? 'font-medium' : ''}`}
            >
              {task.title}
            </button>
          ) : (
            <span className="block truncate text-[15px] leading-6 text-faint line-through" title={task.title}>
              {task.title}
            </span>
          )}
          {hasMeta && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
              {task.dueDate && (
                <span className={overdue ? 'text-rose-300' : task.dueDate === today && open ? 'text-text' : ''} title={task.dueDate}>
                  {relativeDay(task.dueDate, today)}
                </span>
              )}
              {open && priority.id !== 'none' && <span className={priority.tone}>{priority.label}</span>}
              {sessions && <span className="tabular-nums">{sessions}</span>}
              {labels.map((l) => (
                <span key={l} className="text-muted">
                  #{l}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          ref={toggle}
          type="button"
          onClick={() => onExpand(!expanded)}
          aria-expanded={expanded}
          aria-label={`Edit details for ${task.title}`}
          className="ring-focus -my-0.5 grid size-7 shrink-0 place-items-center rounded-full text-faint transition hover:bg-white/[0.08] hover:text-text"
        >
          <ChevronDown className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>
      {expanded && <TaskDetails task={task} onClose={close} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />}
    </li>
  );
}

function TaskDetails({ task, onClose, onMoveUp, onMoveDown }: Pick<Props, 'task' | 'onMoveUp' | 'onMoveDown'> & { onClose: () => void }) {
  const { rename, setStatus, setPriority, setDueDate, setLabels, setEstimate, remove } = useTasks.getState();
  const [title, setTitle] = useState(task.title);
  // Renamed elsewhere while open: show that, so leaving the field can't undo it.
  const [seen, setSeen] = useState(task.title);
  if (seen !== task.title) {
    setSeen(task.title);
    setTitle(task.title);
  }
  const [labelDraft, setLabelDraft] = useState('');
  const cancelled = useRef(false);
  const labels = task.labels ?? [];
  const est = task.estimate;
  // Read at click time, so quick repeated clicks build on each other.
  const latestEstimate = () => useTasks.getState().tasks.find((t) => t.id === task.id)?.estimate ?? null;

  const finishTitle = () => {
    const clean = title.trim();
    if (cancelled.current || !clean) setTitle(task.title);
    else if (clean !== task.title) void attempt(rename(task.id, clean));
    cancelled.current = false;
  };

  const addLabel = () => {
    const clean = labelDraft.trim().slice(0, 24);
    if (!clean) return;
    if (!labels.some((l) => l.toLowerCase() === clean.toLowerCase())) void attempt(setLabels(task.id, [...labels, clean]));
    setLabelDraft('');
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    // An open dropdown or calendar in here closes itself first.
    if (e.currentTarget.querySelector('[aria-expanded="true"]')) return;
    // Handled here, so the panel stays open.
    e.preventDefault();
    onClose();
  };

  return (
    <div onKeyDown={onKeyDown} className="flex animate-rise flex-col gap-3 px-3 pb-3 pt-1 text-sm">
      <input
        value={title}
        maxLength={200}
        aria-label="Rename task"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={finishTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape' && title !== task.title) {
            // First Esc undoes the edit; the next one closes the details.
            e.preventDefault();
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
        className="w-full rounded-lg border border-hairline bg-white/[0.05] px-3 py-2 text-text outline-none transition-colors focus:border-[var(--accent)]"
      />
      <div className="grid grid-cols-2 gap-2">
        <Select ariaLabel={`Status for ${task.title}`} prefix="Status:" value={taskStatus(task)} onChange={(v) => void attempt(setStatus(task.id, v))} options={statusOptions} />
        <Select
          ariaLabel={`Priority for ${task.title}`}
          prefix="Priority:"
          align="right"
          value={taskPriority(task)}
          onChange={(v) => void attempt(setPriority(task.id, v))}
          options={priorityOptions}
        />
      </div>
      <div className="flex items-center gap-2">
        <DatePicker value={task.dueDate ?? ''} onChange={(v) => void attempt(setDueDate(task.id, v || null))} ariaLabel={`Due date for ${task.title}`} placeholder="Due date" />
        <input
          value={labelDraft}
          onChange={(e) => setLabelDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addLabel();
            }
          }}
          placeholder="Label, then Enter"
          aria-label={`Add label to ${task.title}`}
          className="min-w-0 flex-1 rounded-lg border border-hairline bg-white/[0.04] px-2.5 py-1.5 text-xs text-text outline-none placeholder:text-faint focus:border-[var(--accent)]"
        />
      </div>
      {labels.length > 0 && <LabelChips labels={labels} onRemove={(l) => void attempt(setLabels(task.id, labels.filter((x) => x !== l)))} />}
      {!task.done && (
        <div className="flex items-center gap-1 text-muted" role="group" aria-label="Set estimate">
          <span className="flex-1">Estimated sessions</span>
          <button
            type="button"
            aria-label="Decrease estimate"
            className={smallBtn}
            aria-disabled={est === null}
            onClick={() => {
              const e = latestEstimate();
              if (e !== null) void attempt(setEstimate(task.id, e <= 1 ? null : e - 1));
            }}
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <span className="w-10 text-center tabular-nums text-text" aria-live="polite">
            {est ?? 'None'}
          </span>
          <button
            type="button"
            aria-label="Increase estimate"
            className={smallBtn}
            aria-disabled={est === 12}
            onClick={() => {
              const e = latestEstimate();
              if (e !== 12) void attempt(setEstimate(task.id, e === null ? 1 : e + 1));
            }}
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="-mx-1 flex items-center gap-1">
        {!task.done && (
          <>
            <button type="button" aria-label="Move up" title="Move up" className={smallBtn} disabled={!onMoveUp} onClick={onMoveUp}>
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" aria-label="Move down" title="Move down" className={smallBtn} disabled={!onMoveDown} onClick={onMoveDown}>
              <ArrowDown className="size-4" aria-hidden />
            </button>
          </>
        )}
        <button
          type="button"
          aria-label={`Delete ${task.title}`}
          onClick={() => {
            void confirmDialog({
              title: `Delete "${task.title}"?`,
              message: 'This task will be removed from your list.',
              confirmLabel: 'Delete',
              destructive: true,
            }).then((ok) => {
              if (ok) void attempt(remove(task.id));
            });
          }}
          className="ring-focus ml-auto inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs text-rose-300 transition hover:bg-rose-500/15"
        >
          <Trash2 className="size-3.5" aria-hidden />
          Delete
        </button>
      </div>
    </div>
  );
}
