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

export interface Task {
  id: string;
  title: string;
  estimate: number | null;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
  order: number;
}
