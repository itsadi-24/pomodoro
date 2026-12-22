import type { ReactNode } from 'react';

interface Props {
  label: string;
  side?: 'top' | 'bottom';
  /** Off while what the button opened is showing. */
  disabled?: boolean;
  children: ReactNode;
}

/** Crisp Night-glass tooltip shown on hover or keyboard focus (replaces native browser `title`). */
export function Tooltip({ label, side = 'top', disabled, children }: Props) {
  const pos =
    side === 'top'
      ? 'bottom-full left-1/2 mb-2.5 -translate-x-1/2 translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0'
      : 'top-full left-1/2 mt-2 -translate-x-1/2 -translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0';
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        aria-hidden="true"
        className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg border border-white/10 bg-[rgba(12,13,30,0.92)] px-2.5 py-1 text-[11px] font-medium tracking-wide text-text opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-md transition duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 ${pos} ${disabled ? 'hidden' : 'max-sm:hidden'}`}
      >
        {label}
      </span>
    </span>
  );
}
