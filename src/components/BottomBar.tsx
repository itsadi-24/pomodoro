import type { ReactNode } from 'react';
import { CheckSquare, Music2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { Glass } from '@/components/ui/Glass';
import { Tooltip } from '@/components/ui/Tooltip';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

interface Props {
  status: 'idle' | 'running' | 'paused';
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
  /** Opens the drawer at Sounds. */
  onMusic: () => void;
  /** Opens the drawer at Tasks. */
  onTasks?: () => void;
  /** What's playing, if anything: the track title and/or the background sounds ("Lofi · Rain + Waves"). */
  nowPlaying?: string | null;
  /** The mini timer button, where supported (Task 9). */
  miniTimer?: ReactNode;
  /** Focus mode: faded out, still in the tab order. */
  faded: boolean;
}

const round =
  'ring-focus grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.07] hover:text-text active:scale-95';

/** One glass pill: Music, Tasks, Reset, the big accent Start/Pause, Skip, and the mini timer slot. */
export function BottomBar({ status, onToggle, onReset, onSkip, onMusic, onTasks, nowPlaying, miniTimer, faded }: Props) {
  const running = status === 'running';
  const label = running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start';
  return (
    <div data-faded={faded} className="chrome flex shrink-0 justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-[clamp(0.75rem,2.8dvh,2rem)]">
      <Glass className="flex items-center gap-1 rounded-full p-1.5">
        <Tooltip label={nowPlaying ? `Sounds: ${nowPlaying}` : 'Music & sounds (M)'}>
          <button
            onClick={blurAfterPointer(onMusic)}
            aria-label={nowPlaying ? `Music and sounds: ${nowPlaying}` : 'Music and sounds'}
            className={round}
          >
            <Music2 className={`size-[18px] shrink-0 ${nowPlaying ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.75} aria-hidden />
          </button>
        </Tooltip>
        {onTasks && (
          <Tooltip label="Tasks (T)">
            <button onClick={blurAfterPointer(onTasks)} className={round} aria-label="Tasks">
              <CheckSquare className="size-[18px]" strokeWidth={1.75} aria-hidden />
            </button>
          </Tooltip>
        )}
        <Tooltip label="Reset (R)">
          <button onClick={blurAfterPointer(onReset)} className={round} aria-label="Reset">
            <RotateCcw className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </button>
        </Tooltip>
        <Tooltip label={`${label} (Space)`}>
          <button
            onClick={blurAfterPointer(onToggle)}
            className="ring-focus mx-1 flex h-12 min-w-32 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-[15px] font-semibold tracking-wide text-[#120e26] shadow-[0_0_0_1px_rgba(255,255,255,0.12)_inset,0_10px_36px_-10px_var(--accent)] transition hover:brightness-110 active:scale-[0.98] sm:min-w-36"
          >
            {running ? <Pause className="size-[18px]" fill="currentColor" aria-hidden /> : <Play className="size-[18px]" fill="currentColor" aria-hidden />}
            {label}
          </button>
        </Tooltip>
        <Tooltip label="Skip (S)">
          <button onClick={blurAfterPointer(onSkip)} className={round} aria-label="Skip">
            <SkipForward className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </button>
        </Tooltip>
        {miniTimer}
      </Glass>
    </div>
  );
}
