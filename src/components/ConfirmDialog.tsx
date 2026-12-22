'use client';

import { useEffect, useRef } from 'react';
import { Glass } from '@/components/ui/Glass';
import { useConfirm } from '@/stores/confirm';

/** App-wide Night-glass confirmation dialog replacing native browser `window.confirm`. */
export function ConfirmDialog() {
  const current = useConfirm((s) => s.current);
  const answer = useConfirm((s) => s.answer);
  const confirmBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!current) return;
    confirmBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        answer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, answer]);

  if (!current) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden onClick={() => answer(false)} className="absolute inset-0 animate-fade bg-ink-0/65 backdrop-blur-[2px]" />
      <Glass
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="relative w-full max-w-[360px] animate-rise bg-[rgba(12,13,30,0.9)] p-5 shadow-2xl"
      >
        <h2 id="confirm-dialog-title" className="font-serif text-xl font-medium leading-snug text-text">
          {current.title}
        </h2>
        {current.message && <p className="mt-2 text-sm leading-relaxed text-muted">{current.message}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => answer(false)}
            className="ring-focus rounded-xl border border-hairline bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-muted transition hover:bg-white/[0.08] hover:text-text"
          >
            {current.cancelLabel ?? 'Cancel'}
          </button>
          <button
            ref={confirmBtn}
            type="button"
            onClick={() => answer(true)}
            className={`ring-focus rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              current.destructive
                ? 'border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                : 'bg-[var(--accent)] text-[#120e26] hover:brightness-110'
            }`}
          >
            {current.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </Glass>
    </div>
  );
}
