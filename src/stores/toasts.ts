import { create } from 'zustand';
import type { Mode, Task } from '@/lib/types';
import { useTasks } from './tasks';

export const TOAST_MS = 6000;

export interface Toast {
  id: string;
  text: string;
  action?: { label: string; run: () => void };
}

interface ToastStore {
  current: Toast | null;
  /** Shows a toast, replacing any current one; it dismisses itself after TOAST_MS. */
  show: (t: Omit<Toast, 'id'>) => void;
  dismiss: () => void;
}

let timeout: ReturnType<typeof setTimeout> | undefined;
let seq = 0;

/** One toast at a time: the newest replaces the oldest. */
export const useToasts = create<ToastStore>()((set) => ({
  current: null,
  show: (t) => {
    clearTimeout(timeout);
    const toast: Toast = { ...t, id: `toast-${++seq}` };
    set({ current: toast });
    timeout = setTimeout(() => set((s) => (s.current?.id === toast.id ? { current: null } : s)), TOAST_MS);
  },
  dismiss: () => {
    clearTimeout(timeout);
    set({ current: null });
  },
}));

/** Long titles are cut to 24 characters + "…" so the action button stays a button. */
const shortTitle = (t: string) => (t.length > 24 ? `${t.slice(0, 24).trimEnd()}…` : t);

const NEXT_LABEL: Record<Mode, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };

/** The end-of-session summary. `taskCount` includes the session that just finished. */
export function sessionToast(
  finished: Mode,
  next: Mode,
  ctx: { minutes: number; task: Task | null; taskCount: number },
): Omit<Toast, 'id'> {
  if (finished !== 'focus') return { text: "Break's over — ready when you are." };
  const { minutes, task, taskCount } = ctx;
  const what = task ? `on ${task.title}` : 'of focus';
  const toast: Omit<Toast, 'id'> = { text: `Nice work — ${minutes} min ${what}. ${NEXT_LABEL[next]} next.` };
  if (task && task.estimate !== null && taskCount === task.estimate) {
    const id = task.id;
    toast.action = {
      label: `Mark '${shortTitle(task.title)}' done`,
      run: () => {
        // The user may have ticked it off in the meantime; toggling again would undo that.
        const current = useTasks.getState().tasks.find((t) => t.id === id);
        if (current && !current.done) void useTasks.getState().toggleDone(id);
      },
    };
  }
  return toast;
}
