'use client';

import type { ReactNode } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';

interface Props {
  /** Today's focus time and streak, which opens the calendar. */
  calendar: ReactNode;
  /** The mini timer button, where supported. */
  miniTimer?: ReactNode;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onShortcuts: () => void;
  /** Focus mode: faded out, still in the tab order. */
  faded: boolean;
}

export const topBarButton =
  'ring-focus grid size-9 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-text';

/** Wordmark left; today's progress, mini timer, fullscreen and shortcuts right. */
export function TopBar({ calendar, miniTimer, fullscreen, onToggleFullscreen, onShortcuts, faded }: Props) {
  const Icon = fullscreen ? Minimize : Maximize;
  return (
    <header data-faded={faded} className="chrome relative z-20 flex shrink-0 items-center justify-between gap-3 px-5 pt-3 sm:px-8 sm:pt-[clamp(0.75rem,2.2dvh,1.5rem)]">
      <h1 className="select-none font-serif text-2xl font-medium leading-none tracking-[-0.01em] text-text sm:text-[28px]">Pomodoro</h1>
      <div className="flex items-center gap-0.5 sm:gap-1">
        {calendar}
        {miniTimer}
        <Tooltip label={fullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'} side="bottom">
          <button
            onClick={onToggleFullscreen}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-pressed={fullscreen}
            className={topBarButton}
          >
            <Icon className="size-[17px]" strokeWidth={1.75} aria-hidden />
          </button>
        </Tooltip>
        <span className="hidden sm:inline-flex">
          <Tooltip label="Shortcuts (?)" side="bottom">
            <button onClick={onShortcuts} aria-label="Keyboard shortcuts" className={topBarButton}>
              <span aria-hidden className="text-[15px] font-medium leading-none">
                ?
              </span>
            </button>
          </Tooltip>
        </span>
      </div>
    </header>
  );
}
