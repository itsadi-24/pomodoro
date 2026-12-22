'use client';

import { Flame, Maximize, Minimize, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { DRAWER_ID, DRAWER_TOGGLE_ID } from '@/components/Drawer';
import { Tooltip } from '@/components/ui/Tooltip';

interface Props {
  todayMin: number;
  goalMin: number;
  streak: number;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onShortcuts: () => void;
  /** Focus mode: faded out, still in the tab order. */
  faded: boolean;
}

/** "1h 40m", "25m", "0m". */
export function fmtDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

const iconBtn =
  'ring-focus grid size-9 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-text';

function GoalRing({ pct }: { pct: number }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 18 18" className="size-[18px] -rotate-90" aria-hidden>
      <circle cx="9" cy="9" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        opacity={pct > 0 ? 1 : 0}
      />
    </svg>
  );
}

/** Wordmark left; today's focus time, goal ring, streak, shortcuts and the drawer toggle right. */
export function TopBar({ todayMin, goalMin, streak, drawerOpen, onToggleDrawer, fullscreen, onToggleFullscreen, onShortcuts, faded }: Props) {
  const pct = goalMin > 0 ? Math.min(100, Math.round((todayMin / goalMin) * 100)) : 0;
  const days = `${streak} ${streak === 1 ? 'day' : 'days'}`;
  return (
    <header data-faded={faded} className="chrome flex shrink-0 items-center justify-between gap-4 px-5 pt-3 sm:px-8 sm:pt-[clamp(0.75rem,2.2dvh,1.5rem)]">
      <h1 className="select-none font-serif text-[26px] font-medium leading-none tracking-[-0.01em] text-text sm:text-[28px]">Pomodoro</h1>
      <div className="flex items-center gap-1 text-[13px] text-muted sm:gap-2">
        <span className="hidden tabular-nums sm:inline" title="Focus time today">
          <span className="text-text">{fmtDuration(todayMin)}</span> today
        </span>
        <span
          className="hidden items-center gap-1.5 tabular-nums sm:flex"
          title={`Daily goal: ${todayMin} of ${goalMin} min`}
          role="img"
          aria-label={`Daily goal ${pct}%`}
        >
          <GoalRing pct={pct} />
          {pct}%
        </span>
        <span className="flex items-center gap-1 px-1.5 tabular-nums sm:px-0" title={`Streak: ${days}`} role="img" aria-label={`Streak: ${days}`}>
          <Flame className={`size-4 ${streak > 0 ? 'text-orange-300' : 'text-faint'}`} strokeWidth={1.75} aria-hidden />
          <span className={streak > 0 ? 'text-text' : ''}>{streak}</span>
        </span>
        <span aria-hidden className="mx-1 hidden h-4 w-px bg-hairline sm:block" />
        <Tooltip label="Shortcuts (?)" side="bottom">
          <button onClick={onShortcuts} aria-label="Keyboard shortcuts" className={`${iconBtn} hidden sm:grid`}>
            <span aria-hidden className="text-[15px] font-medium leading-none">?</span>
          </button>
        </Tooltip>
        <Tooltip label={fullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'} side="bottom">
          <button
            onClick={onToggleFullscreen}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-pressed={fullscreen}
            className={iconBtn}
          >
            {fullscreen ? (
              <Minimize className="size-[17px]" strokeWidth={1.75} aria-hidden />
            ) : (
              <Maximize className="size-[17px]" strokeWidth={1.75} aria-hidden />
            )}
          </button>
        </Tooltip>
        <Tooltip label={drawerOpen ? 'Close panel (D)' : 'Open panel (D)'} side="bottom">
          <button
            id={DRAWER_TOGGLE_ID}
            onClick={onToggleDrawer}
            aria-label="Drawer"
            aria-expanded={drawerOpen}
            aria-controls={DRAWER_ID}
            className={iconBtn}
          >
            {drawerOpen ? (
              <PanelRightClose className="size-[18px]" strokeWidth={1.75} aria-hidden />
            ) : (
              <PanelRightOpen className="size-[18px]" strokeWidth={1.75} aria-hidden />
            )}
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
