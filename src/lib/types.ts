export type Mode = 'focus' | 'short' | 'long';

export interface SessionRecord {
  id: string;
  mode: Mode;
  startedAt: number;
  endedAt: number;
  plannedSec: number;
  focusedSec: number;
  completed: boolean;
  taskId?: string;
}

/** Durations in minutes. */
export interface Durations {
  focus: number;
  short: number;
  long: number;
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done' | 'canceled';
export type TaskPriority = 'none' | 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: string;
  title: string;
  estimate: number | null;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
  order: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  labels?: string[];
}
