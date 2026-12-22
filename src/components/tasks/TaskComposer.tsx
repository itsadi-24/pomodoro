'use client';

import { useRef, useState } from 'react';
import { Plus, SlidersHorizontal, Tag, X } from 'lucide-react';
import { useTasks } from '@/stores/tasks';
import { ADD_TASK_INPUT_ID } from '@/components/Drawer';
import { DatePicker } from '@/components/ui/DatePicker';
import { Select } from '@/components/ui/Select';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';
import { attempt, priorityOptions, statusOptions } from './meta';

/** The add-a-task field, with status, priority, due date and labels behind its options button. */
export function TaskComposer({ onAdded }: { onAdded: (task: Task) => void }) {
  const add = useTasks((s) => s.add);
  const loaded = useTasks((s) => s.loaded);
  const [title, setTitle] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('none');
  const [due, setDue] = useState('');
  const [labels, setLabels] = useState<string[]>([]);
  const [labelDraft, setLabelDraft] = useState('');

  const addLabel = () => {
    const clean = labelDraft.trim().slice(0, 24);
    if (!clean) return;
    if (!labels.some((l) => l.toLowerCase() === clean.toLowerCase())) setLabels([...labels, clean]);
    setLabelDraft('');
  };

  // One add at a time: a fast double Enter mustn't add the task twice.
  const submitting = useRef(false);
  const submit = async () => {
    const text = title;
    if (!text.trim() || submitting.current) return;
    submitting.current = true;
    try {
      let task: Task | null = null;
      const saved = await attempt(
        add(text, null, {
          status,
          priority,
          dueDate: due || null,
          labels: labelDraft.trim() ? [...labels, labelDraft] : labels,
        }).then((t) => {
          task = t;
        }),
      );
      // Cleared only once saved, so a failed write keeps what was typed.
      if (!saved) return;
      setTitle((cur) => (cur === text ? '' : cur));
      setStatus('todo');
      setPriority('none');
      setDue('');
      setLabels([]);
      setLabelDraft('');
      if (task) onAdded(task);
    } finally {
      submitting.current = false;
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1 rounded-2xl border border-hairline bg-white/[0.05] py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-[var(--accent)]">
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
          className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-faint disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => setShowOptions((v) => !v)}
          aria-expanded={showOptions}
          aria-label="Task options"
          title="Status, priority, due date and labels"
          className={`ring-focus grid size-9 shrink-0 place-items-center rounded-full transition ${
            showOptions ? 'bg-white/[0.1] text-text' : 'text-faint hover:bg-white/[0.06] hover:text-text'
          }`}
        >
          <SlidersHorizontal className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          aria-label="Add task"
          disabled={!title.trim()}
          className="ring-focus grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[#120e26] transition hover:brightness-110 disabled:bg-white/[0.06] disabled:text-faint"
        >
          <Plus className="size-4" strokeWidth={2.5} aria-hidden />
        </button>
      </div>

      {showOptions && (
        <div className="flex animate-rise flex-col gap-2 rounded-2xl bg-white/[0.04] p-3">
          <div className="grid grid-cols-2 gap-2">
            <Select ariaLabel="New task status" prefix="Status:" value={status} onChange={setStatus} options={statusOptions} />
            <Select ariaLabel="New task priority" prefix="Priority:" align="right" value={priority} onChange={setPriority} options={priorityOptions} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DatePicker value={due} onChange={setDue} ariaLabel="Due date" placeholder="Due date" />
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-hairline bg-white/[0.04] px-2.5 py-1.5">
              <Tag className="size-3.5 shrink-0 text-faint" aria-hidden />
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
                aria-label="New task label"
                className="min-w-0 flex-1 bg-transparent text-xs text-text outline-none placeholder:text-faint"
              />
            </div>
          </div>
          {labels.length > 0 && <LabelChips labels={labels} onRemove={(l) => setLabels(labels.filter((x) => x !== l))} />}
        </div>
      )}
    </div>
  );
}

/** Removable label chips, shared by the composer and a task's details. */
export function LabelChips({ labels, onRemove }: { labels: string[]; onRemove: (label: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {labels.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onRemove(l)}
          aria-label={`Remove label ${l}`}
          className="ring-focus inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-xs text-text transition hover:bg-white/[0.14]"
        >
          #{l}
          <X className="size-3 text-faint" aria-hidden />
        </button>
      ))}
    </div>
  );
}
