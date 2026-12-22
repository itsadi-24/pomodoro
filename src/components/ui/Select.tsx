'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Glass } from '@/components/ui/Glass';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  tone?: string;
}

interface Props<T extends string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  prefix?: string;
  align?: 'left' | 'right';
}

/** Compact Night-glass dropdown select replacing crowded pill grids. */
export function Select<T extends string>({ value, options, onChange, ariaLabel, prefix, align = 'left' }: Props<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="ring-focus flex w-full items-center justify-between gap-2 rounded-lg border border-hairline bg-white/[0.04] px-2.5 py-1.5 text-left text-xs transition hover:bg-white/[0.08]"
      >
        <span className="min-w-0 truncate">
          {prefix && <span className="mr-1 text-faint">{prefix}</span>}
          <span className={current?.tone ?? 'text-text'}>{current?.label}</span>
        </span>
        <ChevronDown className={`size-3.5 shrink-0 text-faint transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <Glass
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full z-50 mt-1 max-h-56 min-w-[150px] overflow-y-auto animate-rise bg-[rgba(12,13,30,0.96)] p-1 shadow-2xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`ring-focus flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  active ? 'bg-white/[0.1] text-text' : 'text-muted hover:bg-white/[0.06] hover:text-text'
                }`}
              >
                <span className={`truncate ${opt.tone ?? ''}`}>{opt.label}</span>
                {active && <Check className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden />}
              </button>
            );
          })}
        </Glass>
      )}
    </div>
  );
}
