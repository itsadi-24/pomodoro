import { describe, it, expect } from 'vitest';
import type { Task } from './types';
import { formatReminderText, getDeadlineSummary } from './reminders';

const mk = (id: string, title: string, dueDate: string | null, status: Task['status'] = 'todo'): Task => ({
  id,
  title,
  estimate: null,
  done: status === 'done',
  doneAt: status === 'done' ? 1 : null,
  createdAt: 1,
  order: 0,
  status,
  dueDate,
});

describe('reminders', () => {
  it('groups open scheduled tasks into overdue, dueToday, and dueTomorrow', () => {
    const tasks = [
      mk('1', 'Overdue', '2026-12-21'),
      mk('2', 'Today A', '2026-12-22'),
      mk('3', 'Tomorrow A', '2026-12-23'),
      mk('4', 'Later', '2026-12-28'),
      mk('5', 'Finished today', '2026-12-22', 'done'),
      mk('6', 'Canceled tomorrow', '2026-12-23', 'canceled'),
    ];
    const summary = getDeadlineSummary(tasks, '2026-12-22');
    expect(summary.overdue.map((t) => t.id)).toEqual(['1']);
    expect(summary.dueToday.map((t) => t.id)).toEqual(['2']);
    expect(summary.dueTomorrow.map((t) => t.id)).toEqual(['3']);
  });

  it('formats concise reminder text for today and tomorrow', () => {
    const today = [mk('1', 'Essay', '2026-12-22'), mk('2', 'Quiz', '2026-12-22'), mk('3', 'Notes', '2026-12-22')];
    const tomorrow = [mk('4', 'Lab', '2026-12-23')];
    expect(formatReminderText(today, tomorrow)).toBe('Due today: Essay, Quiz (+1 more) · Due tomorrow: Lab');
    expect(formatReminderText([], [])).toBeNull();
  });
});
