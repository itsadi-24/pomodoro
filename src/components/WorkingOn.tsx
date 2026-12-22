'use client';

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { useUi } from '@/stores/ui';
import { Glass } from '@/components/ui/Glass';
import { openTasksAndFocusInput } from '@/components/Drawer';

const item =
  'flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:bg-white/[0.08] hover:bg-white/[0.06]';

/** The task under the clock: picks the one focus sessions are credited to (not-done tasks, No task, + New task…). */
export function WorkingOn() {
  const tasks = useTasks((s) => s.tasks);
  const loaded = useTasks((s) => s.loaded);
  const currentId = useTimer((s) => s.currentTaskId);
  const setTask = useTimer((s) => s.setTask);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const openTasks = tasks.filter((t) => !t.done);
  const current = tasks.find((t) => t.id === currentId) ?? null;
  const label = current?.title ?? (currentId && !loaded ? '…' : 'No task');

  // Counts as an open menu, so focus mode stays off while it's open.
  useEffect(() => {
    if (!open) return;
    useUi.getState().menuOpened();
    return () => useUi.getState().menuClosed();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const items = menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]');
    const checked = menu.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    (checked ?? items?.[0])?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };

  const choose = (id: string | null) => {
    setTask(id);
    close();
  };

  const onMenuKey = (e: ReactKeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (j: number) => items[(j + items.length) % items.length]?.focus();
    switch (e.key) {
      case 'Escape':
        // Handled here, so the drawer (if open) stays open.
        e.preventDefault();
        close();
        break;
      case 'ArrowDown':
        e.preventDefault();
        go(i + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        go(i - 1);
        break;
      case 'Home':
        e.preventDefault();
        go(0);
        break;
      case 'End':
        e.preventDefault();
        go(items.length - 1);
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  return (
    <div ref={root} className="relative flex justify-center">
      <button
        ref={trigger}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Working on: ${label}`}
        className="ring-focus group flex max-w-[min(26rem,86vw)] items-center gap-2 rounded-full px-4 py-1.5 text-[17px] transition hover:bg-white/[0.06]"
      >
        <span className="shrink-0 text-muted">Working on</span>
        <span className={`truncate ${current ? 'text-text' : 'text-faint'}`}>{label}</span>
        <ChevronDown
          className={`size-4 shrink-0 text-faint transition-transform duration-200 group-hover:text-muted ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open && (
        <Glass
          ref={menu}
          role="menu"
          aria-label="Working on"
          onKeyDown={onMenuKey}
          className="absolute bottom-full z-30 mb-2 w-72 max-w-[86vw] animate-rise bg-[rgba(12,13,30,0.85)] p-1.5"
        >
          <div className="max-h-64 overflow-y-auto overscroll-contain">
            {openTasks.map((t) => (
              <button key={t.id} role="menuitemradio" aria-checked={t.id === currentId} onClick={() => choose(t.id)} className={`${item} text-text`}>
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                {t.id === currentId && <Check className="size-4 shrink-0 text-[var(--accent)]" aria-hidden />}
              </button>
            ))}
            <button role="menuitemradio" aria-checked={currentId === null} onClick={() => choose(null)} className={`${item} text-muted`}>
              <span className="flex-1">No task</span>
              {currentId === null && <Check className="size-4 shrink-0 text-[var(--accent)]" aria-hidden />}
            </button>
          </div>
          <div className="mx-2 my-1 h-px bg-hairline" />
          <button
            role="menuitem"
            onClick={() => {
              close(false);
              openTasksAndFocusInput();
            }}
            className={`${item} text-muted`}
          >
            <Plus className="size-4 text-faint" aria-hidden />
            New task…
          </button>
        </Glass>
      )}
    </div>
  );
}
