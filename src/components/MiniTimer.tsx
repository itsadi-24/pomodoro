'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pause, PictureInPicture2, Play } from 'lucide-react';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { ACCENT_HEX } from '@/lib/accents';
import { MODE_LABEL } from '@/hooks/useTicker';
import { formatClock, remainingSec } from '@/lib/timer';
import { openPip, pipSupported } from '@/lib/pip';
import { usePipSupported } from '@/hooks/usePipSupported';
import { Tooltip } from '@/components/ui/Tooltip';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

interface Props {
  win: Window;
  /** The page's own start/pause, so audio unlock and sounds behave the same. */
  onToggle: () => void;
}

/** The always-on-top view: mode, big time, a thin progress line and Start/Pause. Portalled into the PiP document. */
export function MiniTimer({ win, onToggle }: Props) {
  // Its own clock, on the PiP window's timer: the page's interval is throttled while its tab is hidden.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = win.setInterval(() => setNow(Date.now()), 250);
    return () => win.clearInterval(id);
  }, [win]);

  // The PiP document copied --accent when it opened; keep it in step with later changes.
  const accent = useSettings((s) => s.accent);
  useEffect(() => {
    win.document.documentElement.style.setProperty('--accent', ACCENT_HEX[accent]);
  }, [win, accent]);

  const mode = useTimer((s) => s.mode);
  const status = useTimer((s) => s.status);
  const endsAt = useTimer((s) => s.endsAt);
  const remainingAtPause = useTimer((s) => s.remainingAtPause);
  const plannedSec = useTimer((s) => s.plannedSec);
  const remaining = remainingSec({ status, endsAt, remainingAtPause, plannedSec }, now);
  const progress = plannedSec > 0 ? Math.min(1, Math.max(0, 1 - remaining / plannedSec)) : 0;
  const running = status === 'running';
  const label = running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start';

  return createPortal(
    <div
      className="fixed inset-0 flex flex-col items-center justify-center gap-2 px-4 text-text"
      style={{
        background:
          'radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--accent) 22%, var(--ink-1)), var(--ink-0) 75%)',
      }}
    >
      <p className="text-[11px] uppercase tracking-[0.2em] text-muted">{MODE_LABEL[mode]}</p>
      <p className="text-[44px] font-light leading-none tabular-nums" aria-live="off">
        {formatClock(remaining)}
      </p>
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${progress * 100}%` }} />
      </div>
      <button
        onClick={blurAfterPointer(onToggle)}
        className="ring-focus mt-1 flex h-9 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[13px] font-semibold text-[#120e26] transition hover:brightness-110 active:scale-[0.98]"
      >
        {running ? <Pause className="size-4" fill="currentColor" aria-hidden /> : <Play className="size-4" fill="currentColor" aria-hidden />}
        {label}
      </button>
    </div>,
    win.document.body,
  );
}

/**
 * Owns the single PiP window. `toggle` opens it (must run from a user gesture) or closes it;
 * closing the window itself (pagehide) resets the state, and so does leaving the tab.
 */
export function useMiniTimer(onToggleTimer: () => void) {
  const supported = usePipSupported();
  const [win, setWin] = useState<Window | null>(null);
  const winRef = useRef<Window | null>(null);
  const opening = useRef(false);
  const mounted = useRef(true);

  const toggle = useCallback(async () => {
    if (winRef.current) {
      winRef.current.close();
      return;
    }
    if (opening.current || !pipSupported()) return;
    opening.current = true;
    try {
      const w = await openPip();
      if (!w) return;
      // The page went away while the browser was opening it: don't leave an orphan window.
      if (!mounted.current) {
        w.close();
        return;
      }
      winRef.current = w;
      w.addEventListener('pagehide', () => {
        if (winRef.current === w) {
          winRef.current = null;
          setWin(null);
        }
      });
      setWin(w);
    } finally {
      opening.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const closeIt = () => winRef.current?.close();
    window.addEventListener('pagehide', closeIt);
    return () => {
      mounted.current = false;
      window.removeEventListener('pagehide', closeIt);
      closeIt();
    };
  }, []);

  return {
    supported,
    /** P key handler; undefined where unsupported. */
    onKey: supported ? () => void toggle() : undefined,
    button: supported ? (
      <Tooltip label="Mini timer (P)">
        <button
          onClick={(e) => blurAfterPointer(() => void toggle())(e)}
          className="ring-focus grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.07] hover:text-text active:scale-95 max-sm:hidden"
          aria-label="Mini timer"
          aria-pressed={win !== null}
        >
          <PictureInPicture2 className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
      </Tooltip>
    ) : null,
    portal: win ? <MiniTimer win={win} onToggle={onToggleTimer} /> : null,
  };
}
