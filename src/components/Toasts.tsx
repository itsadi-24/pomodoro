'use client';

import { X } from 'lucide-react';
import { useToasts } from '@/stores/toasts';
import { Glass } from '@/components/ui/Glass';

/** The one current toast: glass, bottom centre of the timer column, just above the bottom bar. */
export function Toasts() {
  const toast = useToasts((s) => s.current);
  const dismiss = useToasts((s) => s.dismiss);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-[5.75rem] z-20 flex justify-center px-4 sm:bottom-[6.75rem]">
      {toast && (
        <Glass
          key={toast.id}
          className="pointer-events-auto flex max-w-[min(720px,100%)] animate-rise items-center gap-3 rounded-2xl bg-[rgba(12,13,30,0.86)] py-2 pl-5 pr-2 text-sm text-text sm:rounded-full"
        >
          <span className="min-w-0 py-1 [overflow-wrap:anywhere] sm:truncate">{toast.text}</span>
          {toast.action && (
            <button
              onClick={() => {
                toast.action?.run();
                dismiss();
              }}
              className="ring-focus shrink-0 rounded-full bg-[color-mix(in_oklab,var(--accent)_22%,transparent)] px-3.5 py-1.5 text-[13px] font-medium text-text transition hover:bg-[color-mix(in_oklab,var(--accent)_32%,transparent)]"
            >
              {toast.action.label}
            </button>
          )}
          <button
            onClick={dismiss}
            aria-label="Dismiss"
            className="ring-focus grid size-8 shrink-0 place-items-center rounded-full text-faint transition hover:bg-white/[0.06] hover:text-text"
          >
            <X className="size-4" aria-hidden />
          </button>
        </Glass>
      )}
    </div>
  );
}
