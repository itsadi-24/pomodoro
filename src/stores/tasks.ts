import { create } from 'zustand';
import { db } from '@/lib/db';
import type { Task } from '@/lib/types';
import { useTimer } from './timer';

interface TasksState {
  /** Sorted by `order`. */
  tasks: Task[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (title: string, estimate?: number | null) => Promise<Task>;
  rename: (id: string, title: string) => Promise<void>;
  setEstimate: (id: string, n: number | null) => Promise<void>;
  toggleDone: (id: string, now?: number) => Promise<void>;
  move: (id: string, dir: -1 | 1) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

const clampEstimate = (n: number | null | undefined): number | null =>
  n == null || Number.isNaN(n) ? null : Math.min(12, Math.max(1, Math.round(n)));

const byOrder = (a: Task, b: Task) => a.order - b.order;

const releaseIfCurrent = (id: string) => {
  const timer = useTimer.getState();
  if (timer.currentTaskId === id) timer.setTask(null);
};

/** Not persisted: Dexie is the source of truth. */
export const useTasks = create<TasksState>()((set, get) => {
  const patch = async (id: string, changes: Partial<Task>) => {
    await db.tasks.update(id, changes);
    set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)) });
  };

  return {
    tasks: [],
    loaded: false,

    load: async () => {
      let rows: Task[];
      try {
        rows = await db.tasks.toArray();
      } catch (e) {
        // Don't leave the add input disabled forever; the caller decides how to report it.
        set({ tasks: [], loaded: true });
        throw e;
      }
      set({ tasks: rows.sort(byOrder), loaded: true });
      // A current task that was deleted (import/reset) or finished must not keep collecting sessions.
      const { currentTaskId, setTask } = useTimer.getState();
      if (currentTaskId && !rows.some((t) => t.id === currentTaskId && !t.done)) setTask(null);
    },

    add: async (title, estimate = null) => {
      const clean = title.trim();
      if (!clean) throw new Error('Task title is required');
      const tasks = get().tasks;
      const task: Task = {
        id: crypto.randomUUID(),
        title: clean,
        estimate: clampEstimate(estimate),
        done: false,
        doneAt: null,
        createdAt: Date.now(),
        order: tasks.length ? Math.max(...tasks.map((t) => t.order)) + 1 : 0,
      };
      await db.tasks.add(task);
      set({ tasks: [...get().tasks, task].sort(byOrder) });
      return task;
    },

    rename: async (id, title) => {
      const clean = title.trim();
      if (!clean) return;
      await patch(id, { title: clean });
    },

    setEstimate: (id, n) => patch(id, { estimate: clampEstimate(n) }),

    toggleDone: async (id, now = Date.now()) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      const done = !task.done;
      await patch(id, { done, doneAt: done ? now : null });
      if (done) releaseIfCurrent(id);
    },

    move: async (id, dir) => {
      const tasks = get().tasks;
      const i = tasks.findIndex((t) => t.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= tasks.length) return;
      const a = tasks[i];
      const b = tasks[j];
      await db.transaction('rw', db.tasks, async () => {
        await db.tasks.update(a.id, { order: b.order });
        await db.tasks.update(b.id, { order: a.order });
      });
      const next = tasks.map((t) => (t.id === a.id ? { ...t, order: b.order } : t.id === b.id ? { ...t, order: a.order } : t));
      set({ tasks: next.sort(byOrder) });
    },

    remove: async (id) => {
      await db.tasks.delete(id);
      set({ tasks: get().tasks.filter((t) => t.id !== id) });
      releaseIfCurrent(id);
    },
  };
});
