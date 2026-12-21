import type { Mode } from '@/lib/types';
import type { TodayCounts } from '@/stores/timer';
import { Glass } from '@/components/ui/Glass';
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

/** Glass segmented control: Focus / Short / Long, each with today's completed count (0 included). */
export function ModeTabs({ mode, counts, onSelect }: Props) {
  return (
    <Glass role="tablist" aria-label="Session type" className="flex gap-0.5 rounded-full p-1">
      {MODES.map(({ id, label }) => {
        const active = id === mode;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            onClick={blurAfterPointer(() => onSelect(id))}
            className={`ring-focus flex items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-3.5 pr-2 text-[13px] tracking-wide transition-colors duration-200 sm:pl-4 sm:pr-2.5 ${
              active
                ? 'bg-[color-mix(in_oklab,var(--accent)_24%,transparent)] text-text shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_30%,transparent)]'
                : 'text-muted hover:bg-white/[0.04] hover:text-text'
            }`}
          >
            {label}{' '}
            <span
              className={`min-w-[1.375rem] rounded-full px-1.5 py-px text-center text-[11px] font-medium tabular-nums ${
                active ? 'bg-[color-mix(in_oklab,var(--accent)_35%,transparent)] text-text' : 'bg-white/[0.06] text-faint'
              }`}
            >
              {counts[id]}
            </span>
          </button>
        );
      })}
    </Glass>
  );
}
