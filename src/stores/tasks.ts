import { create } from 'zustand';
import { db } from '@/lib/db';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';
import { useTimer } from './timer';

export const taskStatus = (t: Task): TaskStatus => t.status ?? (t.done ? 'done' : 'todo');
export const taskPriority = (t: Task): TaskPriority => t.priority ?? 'none';

export interface TaskMeta {
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  labels?: string[];
}

interface TasksState {
  /** Sorted by `order`. */
  tasks: Task[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (title: string, estimate?: number | null, meta?: TaskMeta) => Promise<Task>;
  rename: (id: string, title: string) => Promise<void>;
  setEstimate: (id: string, n: number | null) => Promise<void>;
  setStatus: (id: string, status: TaskStatus, now?: number) => Promise<void>;
  setPriority: (id: string, priority: TaskPriority) => Promise<void>;
  setDueDate: (id: string, dueDate: string | null) => Promise<void>;
  setLabels: (id: string, labels: string[]) => Promise<void>;
  renameLabel: (oldLabel: string, newLabel: string) => Promise<void>;
  deleteLabel: (label: string) => Promise<void>;
  toggleDone: (id: string, now?: number) => Promise<void>;
  move: (id: string, dir: -1 | 1) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

let onUpsert: ((t: Task) => void) | null = null;
let onRemove: ((id: string) => void) | null = null;

/** Registers background cloud sync hooks for task mutations. */
export function setTaskSyncHooks(hooks: { upsert: (t: Task) => void; remove: (id: string) => void } | null): void {
  onUpsert = hooks?.upsert ?? null;
  onRemove = hooks?.remove ?? null;
}

const clampEstimate = (n: number | null | undefined): number | null =>
  n == null || Number.isNaN(n) ? null : Math.min(12, Math.max(1, Math.round(n)));

const cleanLabels = (labels?: string[]): string[] => {
  if (!labels) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of labels) {
    const clean = raw.trim().slice(0, 24);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
};

const byOrder = (a: Task, b: Task) => a.order - b.order;

const releaseIfCurrent = (id: string) => {
  const timer = useTimer.getState();
  if (timer.currentTaskId === id) timer.setTask(null);
};

/** Not persisted: Dexie is the source of truth (mirrored to Supabase when signed in). */
export const useTasks = create<TasksState>()((set, get) => {
  const patch = async (id: string, changes: Partial<Task>) => {
    await db.tasks.update(id, changes);
    let updated: Task | undefined;
    set({
      tasks: get().tasks.map((t) => {
        if (t.id !== id) return t;
        updated = { ...t, ...changes };
        return updated;
      }),
    });
    if (updated) onUpsert?.(updated);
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
      if (currentTaskId && !rows.some((t) => t.id === currentTaskId && !t.done && taskStatus(t) !== 'canceled')) setTask(null);
    },

    add: async (title, estimate = null, meta) => {
      const clean = title.trim();
      if (!clean) throw new Error('Task title is required');
      const tasks = get().tasks;
      const status: TaskStatus = meta?.status ?? 'todo';
      const done = status === 'done';
      const task: Task = {
        id: crypto.randomUUID(),
        title: clean,
        estimate: clampEstimate(estimate),
        done,
        doneAt: done ? Date.now() : null,
        createdAt: Date.now(),
        order: tasks.length ? Math.max(...tasks.map((t) => t.order)) + 1 : 0,
        ...(meta?.status !== undefined ? { status } : {}),
        ...(meta?.priority && meta.priority !== 'none' ? { priority: meta.priority } : {}),
        ...(meta?.dueDate ? { dueDate: meta.dueDate } : {}),
        ...(meta?.labels?.length ? { labels: cleanLabels(meta.labels) } : {}),
      };
      await db.tasks.add(task);
      set({ tasks: [...get().tasks, task].sort(byOrder) });
      onUpsert?.(task);
      return task;
    },

    rename: async (id, title) => {
      const clean = title.trim();
      if (!clean) return;
      await patch(id, { title: clean });
    },

    setEstimate: (id, n) => patch(id, { estimate: clampEstimate(n) }),

    setStatus: async (id, status, now = Date.now()) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      const done = status === 'done';
      await patch(id, { status, done, doneAt: done ? (task.doneAt ?? now) : null });
      if (done || status === 'canceled') releaseIfCurrent(id);
    },

    setPriority: (id, priority) => patch(id, { priority }),

    setDueDate: (id, dueDate) => patch(id, { dueDate: dueDate || null }),

    setLabels: (id, labels) => patch(id, { labels: cleanLabels(labels) }),

    renameLabel: async (oldLabel, newLabel) => {
      const target = oldLabel.trim().toLowerCase();
      const nextName = newLabel.trim().slice(0, 24);
      if (!target || !nextName) return;
      const affected = get().tasks.filter((t) => (t.labels ?? []).some((l) => l.toLowerCase() === target));
      if (affected.length === 0) return;
      const updates = affected.map((t) => ({
        task: t,
        labels: cleanLabels((t.labels ?? []).map((l) => (l.toLowerCase() === target ? nextName : l))),
      }));
      await db.transaction('rw', db.tasks, async () => {
        for (const u of updates) await db.tasks.update(u.task.id, { labels: u.labels });
      });
      const updatedMap = new Map(updates.map((u) => [u.task.id, { ...u.task, labels: u.labels }]));
      set({ tasks: get().tasks.map((t) => updatedMap.get(t.id) ?? t) });
      for (const u of updatedMap.values()) onUpsert?.(u);
    },

    deleteLabel: async (label) => {
      const target = label.trim().toLowerCase();
      if (!target) return;
      const affected = get().tasks.filter((t) => (t.labels ?? []).some((l) => l.toLowerCase() === target));
      if (affected.length === 0) return;
      const updates = affected.map((t) => ({
        task: t,
        labels: (t.labels ?? []).filter((l) => l.toLowerCase() !== target),
      }));
      await db.transaction('rw', db.tasks, async () => {
        for (const u of updates) await db.tasks.update(u.task.id, { labels: u.labels });
      });
      const updatedMap = new Map(updates.map((u) => [u.task.id, { ...u.task, labels: u.labels }]));
      set({ tasks: get().tasks.map((t) => updatedMap.get(t.id) ?? t) });
      for (const u of updatedMap.values()) onUpsert?.(u);
    },

    toggleDone: async (id, now = Date.now()) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      const done = !task.done;
      const status: TaskStatus = done ? 'done' : 'todo';
      await patch(id, { done, status, doneAt: done ? now : null });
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
      const nextA = { ...a, order: b.order };
      const nextB = { ...b, order: a.order };
      const next = tasks.map((t) => (t.id === a.id ? nextA : t.id === b.id ? nextB : t));
      set({ tasks: next.sort(byOrder) });
      onUpsert?.(nextA);
      onUpsert?.(nextB);
    },

    remove: async (id) => {
      await db.tasks.delete(id);
      set({ tasks: get().tasks.filter((t) => t.id !== id) });
      releaseIfCurrent(id);
      onRemove?.(id);
    },
  };
});
