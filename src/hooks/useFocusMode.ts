import { useEffect, useState } from 'react';

export const FOCUS_IDLE_MS = 4000;

const WAKE_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'focusin'] as const;

/**
 * Returns true once there has been no pointer, touch, key or focus input for FOCUS_IDLE_MS while
 * `active`; any of those inputs reveals again and restarts the wait. Never hidden while inactive.
 * Pass active = running && settings.focusMode && no drawer, sheet or menu open.
 */
export function useFocusMode(active: boolean): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!active) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(id);
      id = setTimeout(() => setHidden(true), FOCUS_IDLE_MS);
    };
    const wake = () => {
      setHidden(false);
      arm();
    };
    arm();
    for (const type of WAKE_EVENTS) window.addEventListener(type, wake, { passive: true, capture: true });
    return () => {
      clearTimeout(id);
      for (const type of WAKE_EVENTS) window.removeEventListener(type, wake, { capture: true });
      setHidden(false);
    };
  }, [active]);

  return active && hidden;
}
