import { useEffect, useState } from 'react';
import { useTimer } from '@/stores/timer';
import { formatClock, remainingSec } from '@/lib/timer';
import type { Mode } from '@/lib/types';

const LABEL: Record<Mode, string> = { focus: 'Focus', short: 'Short Break', long: 'Long Break' };

/** Drives the timer: ticks every 250 ms and on tab return. Returns the current time for rendering. */
export function useTicker(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    useTimer.getState().catchUp();
    const step = () => {
      useTimer.getState().tick();
      setNow(Date.now());
    };
    // Re-render 4x/s only while running; idle/paused just needs a minute-level refresh (midnight rollover).
    let lastRender = 0;
    const id = window.setInterval(() => {
      const t = Date.now();
      const running = useTimer.getState().status === 'running';
      useTimer.getState().tick(t);
      if (running || t - lastRender >= 60_000) {
        lastRender = t;
        setNow(t);
      }
    }, 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') step();
    };
    document.addEventListener('visibilitychange', onVisible);
    // Refresh `now` together with any timer change (start/resume), so the clock never shows a stale extra second.
    const unsub = useTimer.subscribe(() => setNow(Date.now()));
    return () => {
      unsub();
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const status = useTimer((s) => s.status);
  const mode = useTimer((s) => s.mode);
  const endsAt = useTimer((s) => s.endsAt);
  const remainingAtPause = useTimer((s) => s.remainingAtPause);
  const plannedSec = useTimer((s) => s.plannedSec);

  // Background tabs throttle the interval to ~1/min; a one-shot timeout aimed at endsAt fires within ~1 s.
  useEffect(() => {
    if (status !== 'running' || endsAt === null) return;
    const id = window.setTimeout(() => useTimer.getState().tick(), Math.max(0, endsAt - Date.now() + 50));
    return () => window.clearTimeout(id);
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
