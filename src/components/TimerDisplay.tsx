import { arcPath, ringFills } from '@/lib/ring';
import { formatClock } from '@/lib/timer';
import type { Mode } from '@/lib/types';

interface Props {
  remaining: number;
  planned: number;
  variant: 'ring' | 'numbers';
  mode: Mode;
  /** Focus sessions completed today, and how many make a cycle. */
  focusCount: number;
  longEvery: number;
  label: string;
}

const R = 95;
const BREAK_R = 87;
/** Halo strokes behind each lit arc, widest and faintest first. */
const GLOW = [
  { width: 12, opacity: 0.07 },
  { width: 7, opacity: 0.13 },
];
const MOVING = 'transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none';

/**
 * The hero clock. Ring: one arc per focus session before the long break. Finished arcs glow, the
 * current one fills; on a break a thin inner line counts the break instead. No filters, so a dash
 * change is a cheap repaint. Numerals are sized to the ring. Numbers: the numerals alone.
 */
export function TimerDisplay({ remaining, planned, variant, mode, focusCount, longEvery, label }: Props) {
  const progress = planned > 0 ? Math.min(1, Math.max(0, 1 - remaining / planned)) : 0;
  const ring = variant === 'ring';
  const clock = (
    <div className="flex flex-col items-center">
      <span
        className={`font-light tabular-nums leading-none tracking-[-0.035em] text-text [text-shadow:0_2px_32px_rgba(7,8,22,0.55)] ${
          ring ? 'text-[length:27cqi]' : 'text-[clamp(4rem,15dvh,10rem)]'
        }`}
        role="timer"
        aria-live="off"
      >
        {formatClock(remaining)}
      </span>
      <span className={`text-sm tabular-nums text-muted ${ring ? 'mt-[3cqi]' : 'mt-4'}`}>{label}</span>
    </div>
  );

  if (!ring) return <div className="py-6">{clock}</div>;

  return (
    <div className="@container relative grid aspect-square w-[min(480px,84vw,44dvh)] min-w-[210px] shrink-0 place-items-center">
      <svg viewBox="0 0 200 200" fill="none" strokeLinecap="round" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <circle cx="100" cy="100" r={R} fill="rgba(7,8,22,0.28)" />
        {ringFills(mode, focusCount, longEvery, progress).map((fill, i) => {
          const d = arcPath(i, longEvery, R);
          // pathLength 1: the dash is the arc's filled share, whatever its real length.
          const lit = { d, stroke: 'var(--accent)', pathLength: 1, strokeDasharray: '1 2', strokeDashoffset: 1 - fill, className: MOVING };
          return (
            <g key={i}>
              <path d={d} stroke="rgba(255,255,255,0.13)" strokeWidth="2.6" />
              {fill > 0 && (
                <>
                  {GLOW.map(({ width, opacity }) => (
                    <path key={width} {...lit} strokeWidth={width} opacity={opacity} />
                  ))}
                  <path {...lit} strokeWidth="2.6" />
                </>
              )}
            </g>
          );
        })}
        {mode !== 'focus' && (
          <g transform="rotate(-90 100 100)">
            <circle cx="100" cy="100" r={BREAK_R} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            {progress > 0 && (
              <circle
                cx="100"
                cy="100"
                r={BREAK_R}
                stroke="var(--text)"
                strokeWidth="1.4"
                pathLength={1}
                strokeDasharray="1 2"
                strokeDashoffset={1 - progress}
                className={MOVING}
              />
            )}
          </g>
        )}
      </svg>
      <div className="relative">{clock}</div>
    </div>
  );
}
