'use client';

import { memo, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useSettings, type DrawerTab } from '@/stores/settings';
import { useUi } from '@/stores/ui';

const TITLES: Record<DrawerTab, string> = {
  tasks: 'Tasks',
  sounds: 'Sounds',
  stats: 'Stats',
  looks: 'Looks',
  settings: 'Settings',
};

/** The nav bar button that opens a panel; focus goes back to it when the panel closes. */
export const navButtonId = (tab: DrawerTab) => `nav-${tab}`;
export const DRAWER_ID = 'drawer';

/** At this width and up the drawer docks beside the timer; below it overlays. Matches the `dock` breakpoint. */
const DOCK_QUERY = '(min-width: 1100px)';

/** True when the viewport is wide enough for the docked drawer (false where matchMedia is missing). */
export function isDockedViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(DOCK_QUERY).matches;
}

function subscribeDock(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(DOCK_QUERY);
  mq.addEventListener?.('change', onChange);
  return () => mq.removeEventListener?.('change', onChange);
}

/** Live: is the drawer docked (≥ 1100 px) rather than an overlay? */
export function useDocked(): boolean {
  return useSyncExternalStore(subscribeDock, isDockedViewport, () => false);
}

const isField = (el: EventTarget | null): el is HTMLElement =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
export const ADD_TASK_INPUT_ID = 'add-task-input';

/** Opens the drawer, at `tab` if given (otherwise at the last tab). */
export function openDrawer(tab?: DrawerTab): void {
  const s = useSettings.getState();
  if (tab) s.set('drawerTab', tab);
  s.set('drawerOpen', true);
}

export function closeDrawer(): void {
  useSettings.getState().set('drawerOpen', false);
}

export function toggleDrawer(): void {
  if (useSettings.getState().drawerOpen) closeDrawer();
  else openDrawer();
}

/** Focuses the task list's "Add a task" input, if it is on the page. */
export function focusAddTaskInput(): void {
  // preventScroll: the drawer may still be sliding in; scrolling to it would shift the page.
  document.getElementById(ADD_TASK_INPUT_ID)?.focus({ preventScroll: true });
}

/** Opens the drawer at Tasks and, once it has rendered, focuses the add-task input (T key, "+ New task…"). */
export function openTasksAndFocusInput(): void {
  openDrawer('tasks');
  // Two frames: React commits the open drawer (no longer inert), then the input can take focus.
  requestAnimationFrame(() => requestAnimationFrame(focusAddTaskInput));
}

type Slots = Record<DrawerTab, ReactNode>;

/**
 * The right-hand glass panel; the nav bar picks what it shows. Open state and panel persist in
 * settings. At ≥ 1100 px it docks beside the timer; below that it overlays the timer (from the right
 * on tablets, a bottom sheet under 640 px) over a scrim, leaving the nav bar in reach. Esc and the
 * close button close it.
 */
export const Drawer = memo(function Drawer(slots: Slots) {
  const open = useSettings((s) => s.drawerOpen);
  const tab = useSettings((s) => s.drawerTab);
  const docked = useDocked();
  const ref = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // The shortcut sheet sits on top and closes first; a menu or inline edit inside handles its own Esc.
      if (e.key !== 'Escape' || e.defaultPrevented || useUi.getState().sheet) return;
      // Esc in a field inside only leaves the field; a second Esc closes the drawer.
      if (isField(e.target) && ref.current?.contains(e.target)) {
        e.target.blur();
        return;
      }
      closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Opening the overlay moves focus to its heading. The docked panel leaves focus where it was.
  const wasOpen = useRef(open);
  useEffect(() => {
    const opened = open && !wasOpen.current;
    wasOpen.current = open;
    if (opened && !isDockedViewport()) heading.current?.focus({ preventScroll: true });
  }, [open]);

  // Closing while focus is inside would drop it on <body>; hand it to its nav button instead.
  useEffect(() => {
    if (open) return;
    if (ref.current?.contains(document.activeElement)) {
      document.getElementById(navButtonId(useSettings.getState().drawerTab))?.focus({ preventScroll: true });
    }
  }, [open]);

  return (
    <>
      {/* Scrim for the overlay layouts; the docked drawer (≥ 1100 px) has none. */}
      <div
        aria-hidden
        onClick={closeDrawer}
        className={`fixed inset-0 z-30 bg-ink-0/55 transition-opacity duration-[240ms] ease-out motion-reduce:transition-none dock:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <aside
        ref={ref}
        id={DRAWER_ID}
        role={docked ? undefined : 'dialog'}
        aria-label="Panel"
        inert={!open}
        data-open={open}
        className={`glass fixed inset-x-0 bottom-[var(--nav-h)] z-40 flex h-[calc(88dvh-var(--nav-h))] flex-col rounded-b-none rounded-t-[22px] bg-[rgba(12,13,30,0.9)] transition-[translate,opacity] duration-[240ms] ease-out motion-reduce:transition-none sm:inset-x-auto sm:bottom-20 sm:right-4 sm:top-4 sm:h-auto sm:w-[var(--drawer-w)] sm:rounded-3xl dock:bottom-4 dock:bg-[rgba(12,13,30,0.66)] ${
          open ? 'translate-x-0 translate-y-0 opacity-100' : 'translate-y-[110%] opacity-0 sm:translate-x-[calc(100%+2rem)] sm:translate-y-0'
        }`}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/15 sm:hidden" />
        <div className="flex shrink-0 items-center justify-between px-6 pb-4 pt-4 sm:pt-6">
          <h2 ref={heading} tabIndex={-1} className="font-serif text-[28px] font-medium leading-none text-text outline-none">
            {TITLES[tab]}
          </h2>
          <button
            onClick={closeDrawer}
            aria-label="Close panel"
            title="Close (Esc)"
            className="ring-focus -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-faint transition hover:bg-white/[0.06] hover:text-text"
          >
            <X className="size-[18px]" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-8 [scrollbar-color:rgba(255,255,255,0.12)_transparent] [scrollbar-width:thin]">
          <div key={tab} className="animate-rise">
            {slots[tab]}
          </div>
        </div>
      </aside>
    </>
  );
});
