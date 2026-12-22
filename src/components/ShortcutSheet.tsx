'use client';

import { useEffect, useRef } from 'react';
import { Maximize, Minimize, X } from 'lucide-react';
import { useUi } from '@/stores/ui';
import { Glass } from '@/components/ui/Glass';
import { usePipSupported } from '@/hooks/usePipSupported';

const KEYS: { keys: string[]; action: string }[] = [
  { keys: ['Space'], action: 'Start / pause' },
  { keys: ['S'], action: 'Skip' },
  { keys: ['R'], action: 'Reset' },
  { keys: ['F'], action: 'Fullscreen' },
  { keys: ['M'], action: 'Play / pause music' },
  { keys: ['D'], action: 'Open / close the drawer' },
  { keys: ['T'], action: 'Today — add a task' },
  { keys: ['P'], action: 'Mini timer (Chrome/Edge)' },
  { keys: ['?'], action: 'This sheet' },
  { keys: ['Esc'], action: 'Close' },
];

const kbd =
  'inline-grid min-w-7 place-items-center rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-sans text-[11px] font-medium text-text shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]';

interface Props {
  fullscreen: boolean;
  onFullscreen: () => void;
}

/** The `?` sheet: every key, plus the fullscreen switch (which no longer has a button of its own). */
export function ShortcutSheet({ fullscreen, onFullscreen }: Props) {
  const open = useUi((s) => s.sheet === 'shortcuts');
  const close = useUi((s) => s.closeSheet);
  const dialog = useRef<HTMLDivElement>(null);
  // P only works where Document Picture-in-Picture exists (Chrome/Edge).
  const pip = usePipSupported();

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Marks it handled so the drawer underneath stays open.
      e.preventDefault();
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, [open, close]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden onClick={close} className="absolute inset-0 animate-fade bg-ink-0/60" />
      <Glass
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-sheet-title"
        tabIndex={-1}
        className="relative w-full max-w-[400px] animate-rise bg-[rgba(12,13,30,0.85)] p-6 outline-none"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="shortcut-sheet-title" className="font-serif text-[26px] font-medium leading-none text-text">
            Shortcuts
          </h2>
          <button
            onClick={close}
            aria-label="Close shortcuts"
            className="ring-focus -mr-2 grid size-9 place-items-center rounded-full text-faint transition hover:bg-white/[0.06] hover:text-text"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-2.5 text-sm">
          {KEYS.filter((k) => pip || !k.keys.includes('P')).map(({ keys, action }) => (
            <div key={action} className="contents">
              <dt className="flex justify-end gap-1">
                {keys.map((k) => (
                  <kbd key={k} className={kbd}>
                    {k}
                  </kbd>
                ))}
              </dt>
              <dd className="text-muted">{action}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-faint">Keys are ignored while you&apos;re typing.</p>
        <div className="mt-5 border-t border-hairline pt-4">
          <button
            onClick={onFullscreen}
            className="ring-focus inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-sm text-muted transition hover:bg-white/[0.08] hover:text-text"
          >
            {fullscreen ? <Minimize className="size-4" aria-hidden /> : <Maximize className="size-4" aria-hidden />}
            {fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          </button>
        </div>
      </Glass>
    </div>
  );
}
