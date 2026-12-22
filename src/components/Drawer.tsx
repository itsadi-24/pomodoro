'use client';

import { memo, useEffect, useRef, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { AudioLines, ChartNoAxesColumn, CheckSquare, ListTodo, Palette, Settings2, X, type LucideIcon } from 'lucide-react';
import { useSettings, type DrawerTab } from '@/stores/settings';
import { useUi } from '@/stores/ui';

const TABS: { id: DrawerTab; label: string; title: string; Icon: LucideIcon }[] = [
  { id: 'today', label: 'Today', title: 'Today', Icon: ListTodo },
  { id: 'tasks', label: 'Tasks', title: 'Tasks', Icon: CheckSquare },
  { id: 'stats', label: 'Stats', title: 'Stats', Icon: ChartNoAxesColumn },
  { id: 'sounds', label: 'Sounds', title: 'Sounds', Icon: AudioLines },
  { id: 'looks', label: 'Looks', title: 'Looks', Icon: Palette },
  { id: 'settings', label: 'Settings', title: 'Settings', Icon: Settings2 },
];

export const DRAWER_TOGGLE_ID = 'drawer-toggle';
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

/** Focuses the Today tab's "Add a task" input, if it is on the page. */
export function focusAddTaskInput(): void {
  // preventScroll: the drawer may still be sliding in; scrolling to it would shift the page.
  document.getElementById(ADD_TASK_INPUT_ID)?.focus({ preventScroll: true });
}

/** Opens the drawer at Today and, once it has rendered, focuses the add-task input (T key, "+ New task…"). */
export function openTodayAndFocusInput(): void {
  openDrawer('today');
  // Two frames: React commits the open drawer (no longer inert), then the input can take focus.
  requestAnimationFrame(() => requestAnimationFrame(focusAddTaskInput));
}

type Slots = Record<DrawerTab, ReactNode>;

/**
 * The right-hand glass drawer with Today · Stats · Sounds · Looks · Settings. Open state and tab
 * persist in settings. At ≥ 1100 px it docks beside the timer; below that it overlays (from the
 * right on tablets, a bottom sheet under 640 px) over a scrim. Esc and the close button close it.
 */
export const Drawer = memo(function Drawer(slots: Slots) {
  const open = useSettings((s) => s.drawerOpen);
  const tab = useSettings((s) => s.drawerTab);
  const set = useSettings((s) => s.set);
  const docked = useDocked();
  const ref = useRef<HTMLElement>(null);
  const tabRefs = useRef<Partial<Record<DrawerTab, HTMLButtonElement | null>>>({});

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

  // Opening the overlay (☰, D, Music…) moves focus into it, onto the active tab. The docked drawer
  // is not modal, so it leaves focus where it was. Later tab changes don't steal focus.
  const wasOpen = useRef(open);
  const latest = useRef({ docked, tab });
  useEffect(() => {
    latest.current = { docked, tab };
  });
  useEffect(() => {
    const opened = open && !wasOpen.current;
    wasOpen.current = open;
    if (opened && !latest.current.docked) tabRefs.current[latest.current.tab]?.focus({ preventScroll: true });
  }, [open]);

  // Closing while focus is inside would drop it on <body>; hand it to the toggle instead.
  useEffect(() => {
    if (open) return;
    if (ref.current?.contains(document.activeElement)) {
      document.getElementById(DRAWER_TOGGLE_ID)?.focus({ preventScroll: true });
    }
  }, [open]);

  const select = (id: DrawerTab) => set('drawerTab', id);

  const onTabKey = (e: ReactKeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + step + TABS.length) % TABS.length].id;
    select(next);
    tabRefs.current[next]?.focus();
  };

  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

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
        aria-modal={docked ? undefined : true}
        aria-label="Panel"
        inert={!open}
        data-open={open}
        className={`glass fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col rounded-b-none rounded-t-[22px] bg-[rgba(12,13,30,0.82)] transition-[translate,opacity] duration-[240ms] ease-out motion-reduce:transition-none sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-4 sm:h-auto sm:w-[var(--drawer-w)] sm:rounded-2xl dock:bg-[var(--glass)] ${
          open ? 'translate-x-0 translate-y-0 opacity-100' : 'translate-y-full opacity-0 sm:translate-x-[calc(100%+2rem)] sm:translate-y-0'
        }`}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/15 sm:hidden" />
        <div className="flex items-start gap-1 px-2.5 pt-2 sm:px-3 sm:pt-3">
          <div
            role="tablist"
            aria-label="Drawer sections"
            className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none]"
            onKeyDown={onTabKey}
          >
            {TABS.map(({ id, label, Icon }) => {
              const active = id === tab;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  role="tab"
                  id={`drawer-tab-${id}`}
                  aria-selected={active}
                  aria-controls="drawer-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(id)}
                  className={`ring-focus group flex min-w-[3.1rem] flex-1 shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] tracking-wide transition-colors sm:text-[11px] ${
                    active ? 'bg-white/[0.06] text-text' : 'text-faint hover:bg-white/[0.03] hover:text-muted'
                  }`}
                >
                  <Icon className={`size-[18px] ${active ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.75} aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
          <button
            onClick={closeDrawer}
            aria-label="Close drawer"
            title="Close (Esc)"
            className="ring-focus grid size-9 shrink-0 place-items-center rounded-full text-faint transition hover:bg-white/[0.06] hover:text-text"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="mx-5 mt-3 h-px shrink-0 bg-hairline" />
        <div
          role="tabpanel"
          id="drawer-panel"
          aria-labelledby={`drawer-tab-${current.id}`}
          className="flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-5 [scrollbar-color:rgba(255,255,255,0.12)_transparent] [scrollbar-width:thin]"
        >
          <h2 key={current.id} className="mb-5 animate-rise font-serif text-[26px] font-medium leading-none text-text">
            {current.title}
          </h2>
          <div key={`${current.id}-body`} className="animate-rise">
            {slots[current.id]}
          </div>
        </div>
      </aside>
    </>
  );
});
