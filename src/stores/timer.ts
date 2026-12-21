import { safeLocalStorage } from '@/lib/storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Mode, SessionRecord } from '@/lib/types';
import { nextMode, remainingSec } from '@/lib/timer';
import { dayKey } from '@/lib/days';
import { addSession } from '@/lib/db';
import { useSettings } from './settings';

/** Sessions with less running time than this are not recorded. */
export const MIN_RECORD_SEC = 60;

export interface TodayCounts {
  day: string;
  focus: number;
  short: number;
  long: number;
}

export interface TimerState {
  mode: Mode;
  status: 'idle' | 'running' | 'paused';
  plannedSec: number;
  endsAt: number | null;
  remainingAtPause: number;
  /** When the current session was first started (null while idle). */
  startedAt: number | null;
  /** Running seconds accumulated before the current running segment. */
  focusedSecBeforePause: number;
  /** When the current running segment began (null unless running). */
  segmentStart: number | null;
  todayCounts: TodayCounts;
  /** The most recent break taken since the last completed focus (null if none). */
  lastBreak: 'short' | 'long' | null;
  /** The task shown as "Working on"; focus sessions are credited to it when recorded. */
  currentTaskId: string | null;
}

interface TimerActions {
  start: (now?: number) => void;
  pause: (now?: number) => void;
  reset: (now?: number) => void;
  skip: (now?: number) => void;
  setMode: (m: Mode, now?: number) => void;
  /** Completes the session if `now` is past `endsAt`; rolls today's counts at midnight. */
  tick: (now?: number) => void;
  /** Called on mount: settles a session that ended while the page was closed. */
  catchUp: (now?: number) => void;
  /** Back to a fresh idle focus session with zero counts (tests, "reset all data"). */
  hardReset: (now?: number) => void;
  /** Rebuilds today's counts from stored sessions (after import / reset). */
  recountToday: (sessions: SessionRecord[], now?: number) => void;
  /** Selects the task that focus sessions are credited to (null for none). */
  setTask: (id: string | null) => void;
  onComplete?: (finished: Mode, next: Mode) => void;
}

export type TimerStore = TimerState & TimerActions;

const plannedFor = (m: Mode) => useSettings.getState().durations[m] * 60;

const emptyCounts = (now: number): TodayCounts => ({ day: dayKey(now), focus: 0, short: 0, long: 0 });

const rollCounts = (c: TodayCounts, now: number): TodayCounts =>
  c.day === dayKey(now) ? c : emptyCounts(now);

const idleFields = (mode: Mode): Omit<TimerState, 'todayCounts' | 'lastBreak' | 'currentTaskId'> => ({
  mode,
  status: 'idle',
  plannedSec: plannedFor(mode),
  endsAt: null,
  remainingAtPause: 0,
  startedAt: null,
  focusedSecBeforePause: 0,
  segmentStart: null,
});

/** Running seconds so far (pauses excluded). */
function runningSec(s: TimerState, now: number): number {
  const live = s.status === 'running' && s.segmentStart !== null ? (now - s.segmentStart) / 1000 : 0;
  return s.focusedSecBeforePause + live;
}

function record(r: Omit<SessionRecord, 'id'>) {
  // Deterministic id: two tabs recording the same session collapse into one record.
  const taskId = r.mode === 'focus' ? useTimer.getState().currentTaskId : null;
  addSession({ id: `${r.mode}-${r.startedAt}`, ...r, ...(taskId ? { taskId } : {}) }).catch((err) => {
    console.error('Failed to save session', err);
  });
}

/** Records the current session as stopped early, if it ran long enough. */
function recordStopped(s: TimerState, now: number) {
  if (s.status === 'idle' || s.startedAt === null) return;
  const focusedSec = Math.round(runningSec(s, now));
  if (focusedSec < MIN_RECORD_SEC) return;
  record({
    mode: s.mode,
    startedAt: s.startedAt,
    endedAt: now,
    plannedSec: s.plannedSec,
    focusedSec,
    completed: false,
  });
}

/** Next mode after a completed session. */
function pickNext(finished: Mode, focusToday: number, lastBreak: TimerState['lastBreak']): Mode {
  const next = nextMode(finished, focusToday, useSettings.getState().longEvery);
  return next === 'long' && lastBreak === 'long' ? 'short' : next;
}

const SKIP_NEXT: Record<Mode, Mode> = { focus: 'short', short: 'long', long: 'focus' };

const breakAfter = (finished: Mode, prev: TimerState['lastBreak'], focusCompleted: boolean): TimerState['lastBreak'] =>
  finished === 'focus' ? (focusCompleted ? null : prev) : finished;

const shouldAutoStart = (m: Mode) => {
  const { autoStartBreaks, autoStartFocus } = useSettings.getState();
  return m === 'focus' ? autoStartFocus : autoStartBreaks;
};

const runningFields = (plannedSec: number, now: number): Partial<TimerState> => ({
  status: 'running',
  startedAt: now,
  segmentStart: now,
  focusedSecBeforePause: 0,
  endsAt: now + plannedSec * 1000,
  remainingAtPause: 0,
});

export const useTimer = create<TimerStore>()(
  persist(
    (set, get) => {
      const initialNow = Date.now();

      /** Ends a running session that reached endsAt. */
      const complete = (now: number) => {
        const s = get();
        if (s.status !== 'running' || s.endsAt === null || s.startedAt === null) return;
        const finished = s.mode;
        const endedAt = s.endsAt;
        record({
          mode: finished,
          startedAt: s.startedAt,
          endedAt,
          plannedSec: s.plannedSec,
          focusedSec: s.plannedSec,
          completed: true,
        });
        let counts = rollCounts(s.todayCounts, now);
        if (dayKey(s.startedAt) === counts.day) {
          counts = { ...counts, [finished]: counts[finished] + 1 };
        }
        const next = pickNext(finished, counts.focus, s.lastBreak);
        const base = { ...idleFields(next), todayCounts: counts, lastBreak: breakAfter(finished, s.lastBreak, true) };
        // A late-detected end (throttled background tab) shouldn't push the next session back:
        // anchor it at endsAt unless that session would already be over too.
        const anchor = now - endedAt < base.plannedSec * 1000 ? endedAt : now;
        set(shouldAutoStart(next) ? { ...base, ...runningFields(base.plannedSec, anchor) } : base);
        get().onComplete?.(finished, next);
      };

      const tick = (now = Date.now()) => {
        const s = get();
        if (s.status === 'running' && s.endsAt !== null && now >= s.endsAt) {
          complete(now);
          return;
        }
        const counts = rollCounts(s.todayCounts, now);
        if (counts !== s.todayCounts) set({ todayCounts: counts });
      };

      return {
        ...idleFields('focus'),
        todayCounts: emptyCounts(initialNow),
        lastBreak: null,
        currentTaskId: null,

        setTask: (id) => set({ currentTaskId: id }),

        start: (now = Date.now()) => {
          const s = get();
          if (s.status === 'running') return;
          if (s.status === 'paused') {
            set({ status: 'running', segmentStart: now, endsAt: now + s.remainingAtPause * 1000 });
            return;
          }
          const plannedSec = plannedFor(s.mode);
          set({ plannedSec, ...runningFields(plannedSec, now) });
        },

        pause: (now = Date.now()) => {
          const s = get();
          if (s.status !== 'running') return;
          set({
            status: 'paused',
            remainingAtPause: remainingSec(s, now),
            focusedSecBeforePause: runningSec(s, now),
            segmentStart: null,
            endsAt: null,
          });
        },

        reset: (now = Date.now()) => {
          const s = get();
          recordStopped(s, now);
          set({ ...idleFields(s.mode), todayCounts: rollCounts(s.todayCounts, now) });
        },

        skip: (now = Date.now()) => {
          const s = get();
          recordStopped(s, now);
          const counts = rollCounts(s.todayCounts, now);
          const next = SKIP_NEXT[s.mode];
          const base = { ...idleFields(next), todayCounts: counts, lastBreak: breakAfter(s.mode, s.lastBreak, false) };
          const auto = s.status !== 'idle' && shouldAutoStart(next);
          set(auto ? { ...base, ...runningFields(base.plannedSec, now) } : base);
        },

        setMode: (m, now = Date.now()) => {
          const s = get();
          recordStopped(s, now);
          set({ ...idleFields(m), todayCounts: rollCounts(s.todayCounts, now) });
        },

        tick,
        catchUp: tick,

        hardReset: (now = Date.now()) => {
          set({ ...idleFields('focus'), todayCounts: emptyCounts(now), lastBreak: null, currentTaskId: null });
        },

        recountToday: (sessions, now = Date.now()) => {
          const counts = emptyCounts(now);
          for (const r of sessions) {
            if (r.completed && dayKey(r.startedAt) === counts.day) counts[r.mode] += 1;
          }
          set({ todayCounts: counts });
        },
      };
    },
    {
      name: 'pomodoro-timer',
      storage: createJSONStorage(safeLocalStorage),
      partialize: (s): TimerState => ({
        mode: s.mode,
        status: s.status,
        plannedSec: s.plannedSec,
        endsAt: s.endsAt,
        remainingAtPause: s.remainingAtPause,
        startedAt: s.startedAt,
        focusedSecBeforePause: s.focusedSecBeforePause,
        segmentStart: s.segmentStart,
        todayCounts: s.todayCounts,
        lastBreak: s.lastBreak,
        currentTaskId: s.currentTaskId,
      }),
    },
  ),
);

// Durations edited while idle show at once; a running/paused session keeps its length.
useSettings.subscribe((settings, prev) => {
  if (settings.durations === prev.durations) return;
  const s = useTimer.getState();
  if (s.status === 'idle') useTimer.setState({ plannedSec: settings.durations[s.mode] * 60 });
});

// Settings and timer both hydrate synchronously from localStorage; line them up once.
if (useTimer.getState().status === 'idle') {
  useTimer.setState({ plannedSec: plannedFor(useTimer.getState().mode) });
}
