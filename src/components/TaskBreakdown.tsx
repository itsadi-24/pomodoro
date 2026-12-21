import type { TaskRow } from '@/lib/insights';

/** "By task": horizontal bars with minutes and session counts. */
export function TaskBreakdown({ rows }: { rows: TaskRow[] }) {
  const max = Math.max(...rows.map((r) => r.minutes), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.taskId ?? 'none'}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className={`min-w-0 truncate ${r.taskId === null ? 'text-muted' : 'text-text'}`}>{r.title}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted">
              {Math.round(r.minutes)} min{r.sessions > 0 && ` · ${r.sessions} ${r.sessions === 1 ? 'session' : 'sessions'}`}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${(r.minutes / max) * 100}%`, opacity: r.taskId === null ? 0.45 : 0.9 }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
