interface Props {
  weeks: string[][];
  /** 0-based month being shown; keys from other months are faded. */
  month0: number;
  minutesByKey: Record<string, number>;
  goalMin: number;
  todayKey: string;
}

const HEADS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monday-first month grid: focus minutes and a mini goal bar per day. */
export function MonthCalendar({ weeks, month0, minutesByKey, goalMin, todayKey }: Props) {
  return (
    <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Month calendar">
      {HEADS.map((h) => (
        <div key={h} className="pb-1 text-center text-[10px] uppercase tracking-wide text-faint">
          {h}
        </div>
      ))}
      {weeks.flat().map((key) => {
        const min = minutesByKey[key] ?? 0;
        const isToday = key === todayKey;
        const future = key > todayKey;
        const other = Number(key.slice(5, 7)) - 1 !== month0;
        const pct = Math.min(100, goalMin > 0 ? (min / goalMin) * 100 : 0);
        return (
          <div
            key={key}
            role="gridcell"
            aria-current={isToday ? 'date' : undefined}
            className={`flex aspect-square flex-col justify-between rounded-lg border p-1 text-[10px] leading-tight ${
              isToday ? 'border-[var(--accent)] bg-white/10' : 'border-hairline bg-white/[0.03]'
            } ${future ? 'opacity-40' : ''} ${other ? 'opacity-25' : ''}`}
          >
            <span className={isToday ? 'font-semibold text-[var(--accent)]' : 'text-faint'}>{Number(key.slice(8))}</span>
            <span className="tabular-nums text-text">{min > 0 ? min : ''}</span>
            <span className="h-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
