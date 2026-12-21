interface Props {
  /** 24 entries: focus minutes per local hour (unrounded). */
  hours: number[];
}

/** "When you focus": 24 bars, one per hour of day. */
export function HourChart({ hours }: Props) {
  const max = Math.max(...hours, 1);
  return (
    <div>
      <div className="flex h-24 items-end gap-[2px]">
        {hours.map((m, h) => {
          const label = `${h}:00 — ${Math.round(m)} min`;
          return (
            <div
              key={h}
              role="img"
              aria-label={label}
              title={label}
              className="flex h-full flex-1 items-end rounded-sm hover:bg-white/[0.06]"
            >
              <div
                className="w-full rounded-sm bg-[var(--accent)]"
                style={{ height: `${m > 0 ? Math.max(3, (m / max) * 100) : 0}%`, opacity: m > 0 ? 0.85 : 0 }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-faint" aria-hidden>
        <span>0</span>
        <span>6</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
    </div>
  );
}
