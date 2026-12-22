import { addDays } from './days';
import type { Task } from './types';
import { taskStatus } from '@/stores/tasks';

export interface DeadlineSummary {
  overdue: Task[];
  dueToday: Task[];
  dueTomorrow: Task[];
}

/** Splits open scheduled tasks into overdue, due today, and due tomorrow. */
export function getDeadlineSummary(tasks: Task[], today: string): DeadlineSummary {
  const tomorrow = addDays(today, 1);
  const overdue: Task[] = [];
  const dueToday: Task[] = [];
  const dueTomorrow: Task[] = [];
  for (const t of tasks) {
    if (!t.dueDate) continue;
    const s = taskStatus(t);
    if (s === 'done' || s === 'canceled') continue;
    if (t.dueDate < today) overdue.push(t);
    else if (t.dueDate === today) dueToday.push(t);
    else if (t.dueDate === tomorrow) dueTomorrow.push(t);
  }
  return { overdue, dueToday, dueTomorrow };
}

function listTitles(tasks: Task[]): string {
  const head = tasks.slice(0, 2).map((t) => t.title).join(', ');
  return tasks.length > 2 ? `${head} (+${tasks.length - 2} more)` : head;
}

/** Formats a concise reminder message for tasks due today and/or tomorrow. */
export function formatReminderText(dueToday: Task[], dueTomorrow: Task[]): string | null {
  const parts: string[] = [];
  if (dueToday.length > 0) parts.push(`Due today: ${listTitles(dueToday)}`);
  if (dueTomorrow.length > 0) parts.push(`Due tomorrow: ${listTitles(dueTomorrow)}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}
