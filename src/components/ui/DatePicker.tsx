'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { Glass } from '@/components/ui/Glass';
import { dayKey, monthGrid } from '@/lib/days';
import { dayLabel, monthLabel } from '@/lib/format';

interface Props {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  min?: string;
  max?: string;
  align?: 'left' | 'right';
}

const HEADS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Custom Night-glass date picker replacing native browser `<input type="date">`. */
export function DatePicker({ value, onChange, ariaLabel, placeholder = 'Pick date', min, max, align = 'left' }: Props) {
  const [today] = useState(() => dayKey(Date.now()));
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const root = useRef<HTMLDivElement>(null);

  const [year, m1] = month.split('-').map(Number);
  const weeks = useMemo(() => monthGrid(year, m1 - 1), [year, m1]);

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

  const isDisabled = (k: string) => Boolean((min && k < min) || (max && k > max));

  const pick = (k: string) => {
    if (isDisabled(k)) return;
    onChange(k);
    setOpen(false);
  };

  const toggle = () => {
    if (!open) setMonth((value || min || max || today).slice(0, 7));
    setOpen((v) => !v);
  };

  return (
    <div ref={root} className="relative inline-block">
      <button
        type="button"
        onClick={toggle}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`ring-focus inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] tabular-nums transition ${
          value
            ? 'border-[color-mix(in_oklab,var(--accent)_40%,transparent)] bg-white/[0.06] text-text'
            : 'border-hairline bg-white/[0.04] text-faint hover:bg-white/[0.07] hover:text-muted'
        }`}
      >
        <Calendar className={`size-3 shrink-0 ${value ? 'text-[var(--accent)]' : 'text-faint'}`} aria-hidden />
        <span>{value ? `${dayLabel(value)}, ${value.slice(0, 4)}` : placeholder}</span>
      </button>

      {open && (
        <Glass
          role="dialog"
          aria-label={ariaLabel}
          className={`absolute top-full z-50 mt-1.5 w-[236px] animate-rise bg-[rgba(12,13,30,0.95)] p-3 shadow-2xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="Previous month"
              className="ring-focus grid size-6 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text"
            >
              <ChevronLeft className="size-3.5" aria-hidden />
            </button>
            <span className="font-serif text-sm font-medium text-text">{monthLabel(month)}</span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="Next month"
              className="ring-focus grid size-6 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-text"
            >
              <ChevronRight className="size-3.5" aria-hidden />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center">
            {HEADS.map((h) => (
              <span key={h} className="pb-1 text-[9px] font-medium uppercase tracking-wider text-faint">
                {h}
              </span>
            ))}
            {weeks.flat().map((key) => {
              const other = Number(key.slice(5, 7)) - 1 !== m1 - 1;
              const selected = key === value;
              const isToday = key === today;
              const disabled = isDisabled(key);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(key)}
                  aria-label={key}
                  aria-pressed={selected}
                  className={`ring-focus grid size-7 place-items-center rounded-lg text-[11px] tabular-nums transition ${
                    selected
                      ? 'bg-[var(--accent)] font-semibold text-[#120e26]'
                      : isToday
                        ? 'border border-[color-mix(in_oklab,var(--accent)_55%,transparent)] text-text hover:bg-white/[0.08]'
                        : other
                          ? 'text-faint/40 hover:bg-white/[0.05]'
                          : 'text-text/90 hover:bg-white/[0.08]'
                  } disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent`}
                >
                  {Number(key.slice(8))}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-hairline pt-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="ring-focus rounded px-1.5 py-0.5 text-faint transition hover:text-text"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={isDisabled(today)}
              onClick={() => pick(today)}
              className="ring-focus rounded px-1.5 py-0.5 text-[var(--accent)] transition hover:brightness-110 disabled:opacity-30"
            >
              Today
            </button>
          </div>
        </Glass>
      )}
    </div>
  );
}
