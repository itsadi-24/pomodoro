import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

interface Props {
  status: 'idle' | 'running' | 'paused';
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
  /** Focus mode: faded out, still in the tab order. */
  faded: boolean;
}

const round =
  'ring-focus grid size-12 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white/[0.07] hover:text-text active:scale-95';

/** The timer's own controls: Reset, the big accent Start/Pause, Skip. */
export function BottomBar({ status, onToggle, onReset, onSkip, faded }: Props) {
  const running = status === 'running';
  const label = running ? 'Pause' : status === 'paused' ? 'Resume' : 'Start';
  return (
    <div data-faded={faded} className="chrome flex shrink-0 items-center justify-center gap-3">
      <Tooltip label="Reset (R)">
        <button onClick={blurAfterPointer(onReset)} className={round} aria-label="Reset">
          <RotateCcw className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </Tooltip>
      <Tooltip label={`${label} (Space)`}>
        <button
          onClick={blurAfterPointer(onToggle)}
          className="ring-focus flex h-[52px] min-w-40 items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] px-8 text-base font-semibold text-[#120e26] shadow-[0_0_0_1px_rgba(255,255,255,0.12)_inset,0_10px_36px_-10px_var(--accent)] transition hover:brightness-110 active:scale-[0.98]"
        >
          {running ? <Pause className="size-[18px]" fill="currentColor" aria-hidden /> : <Play className="size-[18px]" fill="currentColor" aria-hidden />}
          {label}
        </button>
      </Tooltip>
      <Tooltip label="Skip (S)">
        <button onClick={blurAfterPointer(onSkip)} className={round} aria-label="Skip">
          <SkipForward className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </Tooltip>
    </div>
  );
}
