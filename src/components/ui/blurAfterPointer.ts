import type { MouseEvent } from 'react';

/**
 * Wraps a click handler so a mouse or touch click blurs the button afterwards; a later Space then
 * goes back to start/pause instead of pressing the button again. Keyboard activation (detail 0,
 * no pointerType) keeps focus where it is.
 */
export function blurAfterPointer<E extends HTMLElement>(action: () => void) {
  return (e: MouseEvent<E>) => {
    const pointerType = (e.nativeEvent as Partial<PointerEvent>).pointerType;
    const target = e.currentTarget;
    action();
    if (e.detail > 0 || pointerType) target.blur();
  };
}
