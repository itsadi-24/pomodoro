import type { Mode } from '@/lib/types';
import type { TodayCounts } from '@/stores/timer';
import { blurAfterPointer } from '@/components/ui/blurAfterPointer';

const MODES: { id: Mode; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' },
];

interface Props {
  mode: Mode;
  counts: TodayCounts;
  onSelect: (m: Mode) => void;
}

/** Quiet session tabs: Focus / Short / Long, each with today's completed count (0 included). */
export function ModeTabs({ mode, counts, onSelect }: Props) {
  return (
    <div role="tablist" aria-label="Session type" className="flex gap-1">
      {MODES.map(({ id, label }) => {
        const active = id === mode;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            onClick={blurAfterPointer(() => onSelect(id))}
            className={`ring-focus flex items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-3.5 pr-2 text-sm transition-colors duration-200 sm:pl-4 sm:pr-2.5 ${
              active
                ? 'bg-white/[0.1] text-text'
                : 'text-muted hover:bg-white/[0.04] hover:text-text'
            }`}
          >
            {label}{' '}
            <span
              className={`px-1 text-xs font-medium tabular-nums ${
                active ? 'text-[var(--accent)]' : 'text-faint'
              }`}
            >
              {counts[id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
