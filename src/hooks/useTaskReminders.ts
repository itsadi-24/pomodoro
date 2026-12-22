'use client';

import { useEffect } from 'react';
import { useTasks } from '@/stores/tasks';
import { useSettings } from '@/stores/settings';
import { useToasts } from '@/stores/toasts';
import { openDrawer } from '@/components/Drawer';
import { dayKey } from '@/lib/days';
import { playChime } from '@/lib/chime';
import { notify } from '@/lib/notify';
import { safeLocalStorage } from '@/lib/storage';
import { formatReminderText, getDeadlineSummary } from '@/lib/reminders';

const STORAGE_KEY = 'pomodoro-task-reminders';

interface StoredReminders {
  day: string;
  seen: string[];
}

function readSeen(today: string): Set<string> {
  try {
    const raw = safeLocalStorage().getItem(STORAGE_KEY);
    if (typeof raw !== 'string') return new Set();
    const parsed = JSON.parse(raw) as Partial<StoredReminders>;
    if (parsed.day !== today || !Array.isArray(parsed.seen)) return new Set();
    return new Set(parsed.seen.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

function writeSeen(today: string, seen: Set<string>): void {
  try {
    safeLocalStorage().setItem(STORAGE_KEY, JSON.stringify({ day: today, seen: [...seen] }));
  } catch {
    // storage unavailable
  }
}

/** Checks scheduled tasks due today and tomorrow on app open and notifies once per day per task. */
export function useTaskReminders(): void {
  const tasks = useTasks((s) => s.tasks);
  const loaded = useTasks((s) => s.loaded);

  useEffect(() => {
    if (!loaded || tasks.length === 0) return;
    const today = dayKey(Date.now());
    const { dueToday, dueTomorrow } = getDeadlineSummary(tasks, today);
    if (dueToday.length === 0 && dueTomorrow.length === 0) return;

    const seen = readSeen(today);
    const freshToday = dueToday.filter((t) => !seen.has(`today:${t.id}`));
    const freshTomorrow = dueTomorrow.filter((t) => !seen.has(`tomorrow:${t.id}`));
    const text = formatReminderText(freshToday, freshTomorrow);
    if (!text) return;

    for (const t of freshToday) seen.add(`today:${t.id}`);
    for (const t of freshTomorrow) seen.add(`tomorrow:${t.id}`);
    writeSeen(today, seen);

    useToasts.getState().show({
      text,
      action: {
        label: 'View tasks',
        run: () => openDrawer('tasks'),
      },
    });
    const settings = useSettings.getState();
    playChime(settings.chime, settings.chimeVolume);
    if (settings.notifications) {
      notify('Task reminder', text);
    }
  }, [loaded, tasks]);
}
