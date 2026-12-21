import { useEffect, useRef } from 'react';
import { useUi } from '@/stores/ui';

export interface ShortcutHandlers {
  toggle: () => void;
  skip: () => void;
  reset: () => void;
  fullscreen: () => void;
  music: () => void;
  /** D: open/close the drawer. */
  drawer: () => void;
  /** T: the drawer's Today tab, focusing the add-task input. */
  today: () => void;
  /** P: the mini timer, where supported. */
  miniTimer?: () => void;
  /** ?: the shortcut sheet. */
  sheet: () => void;
}

/** Inputs that take no text: sliders, checkboxes and the like keep the shortcuts working. */
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image']);

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type);
  const tag = target.tagName;
  return tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Elements whose own Space action (press, toggle, select) must win over start/pause, when the
 * keyboard put focus there. Focus a mouse click left behind doesn't count: Space goes back to the timer.
 */
function ownsSpace(target: EventTarget | null, pointerFocused: Element | null): boolean {
  return (
    target instanceof Element &&
    target !== pointerFocused &&
    target.matches('button, a[href], summary, [role], input:not([type="range"])')
  );
}

/**
 * Space start/pause, S skip, R reset, F fullscreen, M music, D drawer, T today, P mini timer,
 * ? shortcut sheet. Ignored while typing, and (except ?) while the sheet is open. Esc is handled by whatever it closes (sheet, menu, drawer),
 * so it also works from inside the drawer's inputs.
 */
export function useShortcuts(handlers: ShortcutHandlers): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    // Which element a pointer press focused (not :focus-visible: Chrome flips that on at the very
    // keydown we're judging). Focus that lands on, or around, the pressed element came from the mouse;
    // focus moved after a key press (Tab, arrows, a script reacting to a key) came from the keyboard.
    let pressed: Element | null = null;
    let pointerFocused: Element | null = null;
    const onPointerDown = (e: Event) => {
      pressed = e.target instanceof Element ? e.target : null;
    };
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target;
      pointerFocused = pressed && t instanceof Element && t.contains(pressed) ? t : null;
    };
    const onKeyCapture = () => {
      pressed = null;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target)) return;
      // The shortcut sheet is modal: only ? (and its own Esc) work while it's open.
      if (useUi.getState().sheet && e.key !== '?') return;
      const h = ref.current;
      switch (e.key.toLowerCase()) {
        case ' ':
          // A keyboard-focused button, link, tab, switch or menu item keeps its own Space behaviour.
          if (ownsSpace(e.target, pointerFocused)) return;
          e.preventDefault();
          h.toggle();
          break;
        case 's':
          h.skip();
          break;
        case 'r':
          h.reset();
          break;
        case 'f':
          h.fullscreen();
          break;
        case 'm':
          h.music();
          break;
        case 'd':
          h.drawer();
          break;
        case 't':
          // Don't type the "t" into the input it focuses.
          e.preventDefault();
          h.today();
          break;
        case 'p':
          h.miniTimer?.();
          break;
        case '?':
          h.sheet();
          break;
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('keydown', onKeyCapture, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('keydown', onKeyCapture, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}
