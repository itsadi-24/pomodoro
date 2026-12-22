interface Props<T extends string> {
  label: string;
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

/** A full-width row of tabs inside a panel (task views, stats ranges). */
export function SegmentedTabs<T extends string>({ label, tabs, value, onChange }: Props<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 rounded-full bg-white/[0.05] p-1 text-[13px]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`ring-focus flex-1 whitespace-nowrap rounded-full px-1.5 py-1.5 transition-colors ${
            value === t.id ? 'bg-white/[0.12] text-text' : 'text-muted hover:text-text'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
