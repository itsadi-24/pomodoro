import { formatClock } from '@/lib/timer';

interface Props {
  remaining: number;
  planned: number;
  variant: 'ring' | 'numbers';
  label: string;
}

const R = 97;
const C = 2 * Math.PI * R;
/** Halo strokes behind the 1.6-unit arc, widest and faintest first. */
const GLOW = [
  { width: 9, opacity: 0.06 },
  { width: 5, opacity: 0.14 },
];

/**
 * The hero clock. Ring: a faint 10% track and a thin accent arc with a soft static glow (wider faint copies), the numerals
 * sized to the ring (container units), so about 9rem on desktop and 6rem on a phone. Numbers: the
 * numerals alone at the same sizes.
 */
export function TimerDisplay({ remaining, planned, variant, label }: Props) {
  const progress = planned > 0 ? Math.min(1, Math.max(0, 1 - remaining / planned)) : 0;
  const ring = variant === 'ring';
  const clock = (
    <div className="flex flex-col items-center">
      <span
        className={`font-light tabular-nums leading-none tracking-[-0.035em] text-text [text-shadow:0_2px_32px_rgba(7,8,22,0.55)] ${
          ring ? 'text-[length:28cqi]' : 'text-[clamp(4rem,13dvh,9rem)]'
        }`}
        role="timer"
        aria-live="off"
      >
        {formatClock(remaining)}
      </span>
      <span className={`text-[11px] font-medium uppercase tracking-[0.32em] text-muted ${ring ? 'mt-[3cqi]' : 'mt-4'}`}>{label}</span>
    </div>
  );

  if (!ring) return <div className="py-6">{clock}</div>;

  const arc = {
    cx: 100,
    cy: 100,
    r: R,
    fill: 'none',
    stroke: 'var(--accent)',
    strokeLinecap: 'round' as const,
    strokeDasharray: C,
    strokeDashoffset: C * (1 - progress),
    className: 'transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none',
  };

  return (
    <div className="@container relative grid aspect-square w-[min(460px,82vw,44dvh)] min-w-[210px] shrink-0 place-items-center">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90 overflow-visible" aria-hidden>
        <circle cx="100" cy="100" r={R} fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6" />
        {/* Glow: wider, faint copies of the arc behind it. No filter, so a dash change is a cheap repaint. */}
        {GLOW.map(({ width, opacity }) => (
          <circle key={width} {...arc} strokeWidth={width} opacity={progress > 0 ? opacity : 0} />
        ))}
        <circle {...arc} strokeWidth="1.6" opacity={progress > 0 ? 1 : 0} />
      </svg>
      {clock}
    </div>
  );
}
