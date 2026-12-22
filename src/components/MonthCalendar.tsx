import { dayLabel, fmtDuration } from '@/lib/format';

interface Props {
  weeks: string[][];
  /** 0-based month being shown; keys from other months are faded. */
  month0: number;
  minutesByKey: Record<string, number>;
  goalMin: number;
  todayKey: string;
  /** Keys that count toward the study streak. */
  streakDays?: Set<string>;
  /** Earliest day the user started using the app; days before this are never marked missed. */
  startKey?: string;
  selected?: string | null;
  onSelect?: (key: string) => void;
}

const HEADS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monday-first month grid: focus minutes, streak hit/missed markers, and a mini goal bar per day. */
export function MonthCalendar({ weeks, month0, minutesByKey, goalMin, todayKey, streakDays, startKey, selected, onSelect }: Props) {
  return (
    <div>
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
          const isStreak = !other && !future && Boolean(streakDays?.has(key));
          const beforeStart = Boolean(startKey && key < startKey);
          const missed = !other && !beforeStart && key < todayKey && min === 0 && !isStreak;
          const isSelected = selected === key;
          const interactive = Boolean(onSelect && !other && !future);
          const cls = `flex aspect-square flex-col justify-between rounded-lg border p-1 text-left text-[10px] leading-tight transition ${
            isToday
              ? 'border-[var(--accent)] bg-white/10'
              : isSelected
                ? 'border-white/70 bg-white/[0.09]'
                : isStreak
                  ? 'border-emerald-400/30 bg-emerald-400/[0.06]'
                  : 'border-hairline bg-white/[0.03]'
          } ${future ? 'opacity-40' : beforeStart && !other ? 'opacity-50' : ''} ${other ? 'opacity-25' : ''} ${interactive ? 'ring-focus cursor-pointer hover:bg-white/[0.08]' : ''}`;
          const status = isStreak ? ', studied' : missed ? ', missed' : '';
          const body = (
            <>
              <span className="flex items-center justify-between gap-0.5">
                <span className={isToday ? 'font-semibold text-[var(--accent)]' : 'text-faint'}>{Number(key.slice(8))}</span>
                {isStreak && <span className="size-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden />}
                {missed && <span className="text-[9px] leading-none text-rose-300/60" aria-hidden>×</span>}
              </span>
              {/* A hair space: "1h 15m" has to fit a 40 px square. */}
              <span className="whitespace-nowrap tabular-nums tracking-tight text-text">{min > 0 ? fmtDuration(min).replace(' ', '\u200a') : ''}</span>
              <span className="h-1 overflow-hidden rounded-full bg-white/10">
                <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
              </span>
            </>
          );
          if (interactive) {
            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={`${dayLabel(key)}: ${min} min${status}`}
                onClick={() => onSelect?.(key)}
                className={cls}
              >
                {body}
              </button>
            );
          }
          return (
            <div key={key} role="gridcell" aria-current={isToday ? 'date' : undefined} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center gap-3 text-[10px] text-faint" aria-hidden>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          Studied
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[11px] leading-none text-rose-300/70">×</span>
          Missed
        </span>
      </div>
    </div>
  );
}
