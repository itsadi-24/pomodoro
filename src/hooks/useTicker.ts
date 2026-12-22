import { useEffect, useState } from 'react';
import { useTimer } from '@/stores/timer';
import { formatClock, remainingSec } from '@/lib/timer';
import type { Mode } from '@/lib/types';

const LABEL: Record<Mode, string> = { focus: 'Focus', short: 'Short Break', long: 'Long Break' };

/** Drives the timer: ticks every 250 ms while running, rolls over at midnight, and catches up on tab return. */
export function useTicker(): number {
  const [now, setNow] = useState(() => Date.now());
  const status = useTimer((s) => s.status);
  const mode = useTimer((s) => s.mode);
  const endsAt = useTimer((s) => s.endsAt);
  const remainingAtPause = useTimer((s) => s.remainingAtPause);
  const plannedSec = useTimer((s) => s.plannedSec);

  // Initial catch-up, minute-level midnight rollover when idle/paused, visibility return, and store change sync.
  useEffect(() => {
    useTimer.getState().catchUp();
    const step = () => {
      const t = Date.now();
      useTimer.getState().tick(t);
      setNow(t);
    };
    const idleId = window.setInterval(() => {
      if (useTimer.getState().status !== 'running') step();
    }, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') step();
    };
    document.addEventListener('visibilitychange', onVisible);
    const unsub = useTimer.subscribe(() => setNow(Date.now()));
    return () => {
      unsub();
      window.clearInterval(idleId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Dedicated 250 ms clock while running + one-shot completion timeout (for throttled background tabs).
  useEffect(() => {
    if (status !== 'running') return;
    const step = () => {
      const t = Date.now();
      useTimer.getState().tick(t);
      setNow(t);
    };
    const id = window.setInterval(step, 250);
    const timeoutId =
      endsAt !== null
        ? window.setTimeout(() => useTimer.getState().tick(Date.now()), Math.max(0, endsAt - Date.now() + 50))
        : null;
    return () => {
      window.clearInterval(id);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [status, endsAt]);

  useEffect(() => {
    document.title =
      status === 'idle'
        ? 'Pomodoro'
        : `${formatClock(remainingSec({ status, endsAt, remainingAtPause, plannedSec }, now))} · ${LABEL[mode]}`;
  }, [now, status, mode, endsAt, remainingAtPause, plannedSec]);

  return now;
}

export { LABEL as MODE_LABEL };
