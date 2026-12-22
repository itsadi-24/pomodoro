import { CheckCircle2, Circle, CircleDashed, CircleDot, XCircle, type LucideIcon } from 'lucide-react';
import { taskStatus } from '@/stores/tasks';
import { useToasts } from '@/stores/toasts';
import { dayKey } from '@/lib/days';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';

export const STATUS_META: { id: TaskStatus; label: string; dot: string; Icon: LucideIcon }[] = [
  { id: 'in_progress', label: 'In Progress', dot: 'text-amber-300', Icon: CircleDot },
  { id: 'todo', label: 'Todo', dot: 'text-muted', Icon: Circle },
  { id: 'backlog', label: 'Backlog', dot: 'text-faint', Icon: CircleDashed },
  { id: 'done', label: 'Done', dot: 'text-emerald-400', Icon: CheckCircle2 },
  { id: 'canceled', label: 'Canceled', dot: 'text-rose-300/70', Icon: XCircle },
];

export const PRIORITY_META: { id: TaskPriority; label: string; tone: string }[] = [
  { id: 'none', label: 'None', tone: 'text-faint' },
  { id: 'low', label: 'Low', tone: 'text-sky-300' },
  { id: 'medium', label: 'Medium', tone: 'text-amber-300' },
  { id: 'high', label: 'High', tone: 'text-orange-300' },
  { id: 'urgent', label: 'Urgent', tone: 'text-rose-300' },
];

export const statusOptions = STATUS_META.map((m) => ({ value: m.id, label: m.label, tone: m.dot }));
export const priorityOptions = PRIORITY_META.map((p) => ({ value: p.id, label: p.label, tone: p.tone }));

export const isOpenTask = (t: Task) => {
  const s = taskStatus(t);
  return s !== 'done' && s !== 'canceled';
};

/**
 * Belongs in the Today view: being worked on, in progress, due by today, or simply on the to-do list
 * with no date. Backlog tasks and ones due later wait in All.
 */
export function isForToday(t: Task, today: string, currentTaskId: string | null): boolean {
  if (!isOpenTask(t)) return false;
  if (t.id === currentTaskId || taskStatus(t) === 'in_progress') return true;
  return t.dueDate ? t.dueDate <= today : taskStatus(t) !== 'backlog';
}

export const isDoneToday = (t: Task, today: string) => t.done && t.doneAt !== null && dayKey(t.doneAt) >= today;

/** Runs a store write; on failure logs it and toasts. Resolves to whether it succeeded. */
export async function attempt(p: Promise<unknown>): Promise<boolean> {
  try {
    await p;
    return true;
  } catch (err) {
    console.error(err);
    useToasts.getState().show({ text: "Couldn't save — try again." });
    return false;
  }
}
