import type { ReactNode } from 'react';
import { Music2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { Glass } from '@/components/ui/Glass';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

interface Props {
  status: 'idle' | 'running' | 'paused';
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
  /** Opens the drawer at Sounds. */
  onMusic: () => void;
  /** What's playing, if anything: the track title and/or the background sounds ("Lofi · Rain + Waves"). */
  nowPlaying?: string | null;
  /** The mini timer button, where supported (Task 9). */
  miniTimer?: ReactNode;
  /** Focus mode: faded out, still in the tab order. */
  faded: boolean;
}

const round =
  'ring-focus grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.07] hover:text-text active:scale-95';

/** One glass pill: Music, Reset, the big accent Start/Pause, Skip, and the mini timer slot. */
export function BottomBar({ status, onToggle, onReset, onSkip, onMusic, nowPlaying, miniTimer, faded }: Props) {
  const running = status === 'running';
  const label = running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start';
  return (
    <div data-faded={faded} className="chrome flex shrink-0 justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-[clamp(0.75rem,2.8dvh,2rem)]">
      <Glass className="flex items-center gap-1 rounded-full p-1.5">
        <button
          onClick={blurAfterPointer(onMusic)}
          title={nowPlaying ? `Music & sounds: ${nowPlaying}` : 'Music & sounds'}
          aria-label={nowPlaying ? `Music and sounds: ${nowPlaying}` : 'Music and sounds'}
          className="ring-focus flex h-11 min-w-11 max-w-56 items-center justify-center gap-2 rounded-full px-3 text-[13px] text-muted transition hover:bg-white/[0.07] hover:text-text"
        >
          <Music2 className={`size-[18px] shrink-0 ${nowPlaying ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.75} aria-hidden />
          <span className="hidden truncate sm:inline">{nowPlaying ?? 'Music'}</span>
        </button>
        <button onClick={blurAfterPointer(onReset)} className={round} title="Reset (R)" aria-label="Reset">
          <RotateCcw className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
        <button
          onClick={blurAfterPointer(onToggle)}
          title={`${label} (Space)`}
          className="ring-focus mx-1 flex h-12 min-w-32 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 text-[15px] font-semibold tracking-wide text-[#120e26] shadow-[0_0_0_1px_rgba(255,255,255,0.12)_inset,0_10px_36px_-10px_var(--accent)] transition hover:brightness-110 active:scale-[0.98] sm:min-w-36"
        >
          {running ? <Pause className="size-[18px]" fill="currentColor" aria-hidden /> : <Play className="size-[18px]" fill="currentColor" aria-hidden />}
          {label}
        </button>
        <button onClick={blurAfterPointer(onSkip)} className={round} title="Skip (S)" aria-label="Skip">
          <SkipForward className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
        {miniTimer}
      </Glass>
    </div>
  );
}
